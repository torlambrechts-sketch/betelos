"use server";
import { and, eq, inArray, isNull, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { objectives, keyResults, krContributors, checkIns, units, people, pillars, members } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canCreateObjective, canEditObjective, canEditKr, cleanContributors, contributorDiff, targetError, baselineLocked, mergeFields } from "@/lib/domain/okrEdit";
import { KR_FORMATS, DECISIONS, KR_DIRECTIONS, OBJECTIVE_KINDS, CADENCES } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import { ownerInUnit } from "@/lib/domain/okr";
import type { Result } from "./actions";
import { objectiveOpen, periodForNew, objectivePeriod, getPeriods } from "./periods";
import { canCarry, carriedKrs } from "@/lib/domain/carryOver";
import { canGrade, needsReason } from "@/lib/domain/grading";
import { latest, progress, weekOf, handOverError } from "@/lib/domain/okr";
import { notify } from "./notify";
import { newState } from "@/lib/domain/approval";
import { canApproveChange, needsApproval, guardedChanges } from "@/lib/domain/changes";
import { limitsOf, overHardCap, tagsNotAllowed } from "@/lib/domain/limits";
import { privateError, canRestore, inTrash } from "@/lib/domain/visibility";
import { VISIBILITIES } from "@/lib/domain/enums";
import { templateKrs } from "@/lib/domain/templates";
import { DraftKr } from "@/lib/domain/drafts";
import { getUnits } from "./queries";
import { dueError, periodEnd } from "@/lib/domain/timeline";
import { mergeText } from "@/lib/domain/merge";

const id = z.string().min(1);
const optId = z.string().nullable().transform((v) => v || null);
const ObjectiveInput = z.object({ unitId: id, title: z.string().trim().min(1).max(120), ownerId: optId, supportsKrId: optId, pillarId: optId, periodId: optId.optional(), kind: z.enum(OBJECTIVE_KINDS).default("committed"), visibility: z.enum(VISIBILITIES).default("public"), privateReason: z.string().trim().max(300).default(""),
  coOwnerIds: z.array(id).max(2).default([]), tags: z.array(z.string().trim().min(1).max(24)).max(6).default([]), /** F2/F5: more supports links. */ alsoSupports: z.array(id).max(5).default([]) });
/** AC20: the values an edit form started from (compared field by field, never written). */
const Base = z.record(z.string(), z.unknown()).optional();
const KrInput = z.object({
  title: z.string().trim().min(1).max(120), ownerId: optId, contributorIds: z.array(id).max(20).default([]),
  format: z.enum(KR_FORMATS), startValue: z.coerce.number().finite(), target: z.coerce.number().finite(),
  direction: z.enum(KR_DIRECTIONS).default("increase"), weight: z.coerce.number().int().min(1).max(3).default(1),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().or(z.literal("")).transform((v) => v || null), cadence: z.enum(CADENCES).default("weekly"),
});

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
/** Every extra supports link is a key result in this org (F2/F5). */
const allInOrg = async (ctx: Ctx, ids: string[]) => { for (const x of ids) if (!(await inOrg(ctx, keyResults, x))) return false; return true; };
const inOrg = async <T extends typeof units | typeof people | typeof pillars | typeof keyResults>(ctx: Ctx, table: T, rowId: string | null) =>
  !rowId || (await db.select({ id: table.id }).from(table as typeof units).where(and(eq((table as typeof units).orgId, ctx.org.id), eq((table as typeof units).id, rowId)))).length > 0;
const getObjective = async (ctx: Ctx, objId: string) => (await db.select().from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, objId))))[0];
const getKr = async (ctx: Ctx, krId: string) => (await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId))))[0];

/** Objectives that support these key results lose the link when they go (set null); undo puts it back. */
/** The error message when tags are not on the org's locked tag list (F2), else null. */
function tagsError(ctx: Ctx, tags: string[]): string | null {
  const lim = limitsOf(ctx.org.settings);
  const bad = tagsNotAllowed(tags, lim);
  return bad.length ? tr(ctx)("limits.err.tags", { tags: bad.join(", "), allowed: lim.tags.join(", ") }) : null;
}

/** F2: the owner must be a member of the owning unit (or a unit under it). */
async function ownerError(ctx: Ctx, ownerId: string | null, unitId: string): Promise<string | null> {
  if (!ownerId) return null;
  const [us, ms] = await Promise.all([
    db.select({ id: units.id, parentId: units.parentId, leadId: units.leadId }).from(units).where(eq(units.orgId, ctx.org.id)),
    db.select({ unitId: members.unitId, personId: members.personId }).from(members).where(eq(members.orgId, ctx.org.id)),
  ]);
  return ownerInUnit(ownerId, unitId, us, ms) ? null : tr(ctx)("okrEdit.err.ownerUnit");
}

/** A new objective in a unit. Admins and the unit's leads. */
export async function createObjective(slug: string, input: z.input<typeof ObjectiveInput>, drafted?: z.input<typeof DraftKr>[]): Promise<Result & { id?: string }> {
  let ctx = await getCtx(slug); const t = tr(ctx);
  const v = ObjectiveInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("okrEdit.err.title") };
  const pe = privateError(v.data); if (pe) return { ok: false, message: t(pe) };
  if (!canCreateObjective(ctx.actor, v.data.unitId)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await inOrg(ctx, units, v.data.unitId)) || !(await inOrg(ctx, people, v.data.ownerId)) || !(await inOrg(ctx, keyResults, v.data.supportsKrId)) || !(await inOrg(ctx, pillars, v.data.pillarId)) || !(await allInOrg(ctx, v.data.alsoSupports))) return { ok: false, message: t("okrEdit.err.invalid") };
  const oe = await ownerError(ctx, v.data.ownerId, v.data.unitId); if (oe) return { ok: false, message: oe };
  const periodId = await periodForNew(ctx, v.data.periodId);
  if (periodId === false) return { ok: false, message: t("period.err.closed") };
  const tagErr = tagsError(ctx, v.data.tags);
  if (tagErr) return { ok: false, message: tagErr };
  // P13: the org's hard cap on objectives per unit and period (the soft limit only warns).
  const lim = limitsOf(ctx.org.settings);
  if (lim.hardCap != null) {
    const same = await db.select({ id: objectives.id }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.unitId, v.data.unitId), isNull(objectives.deletedAt), periodId ? eq(objectives.periodId, periodId) : isNull(objectives.periodId)));
    if (overHardCap(same.length, lim)) return { ok: false, message: t("limits.err.capReached", { n: lim.hardCap }) };
  }
  const [m] = await db.select({ n: max(objectives.sort) }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.unitId, v.data.unitId)));
  const state = periodId ? (await getPeriods(ctx.org.id)).find((p) => p.id === periodId)?.state : null;
  // F14: an accepted AI draft is logged with source "ai". (Templates are used through the New menu, F23: lib/db/createActions.)
  if (drafted?.length) ctx = { ...ctx, source: "ai" };
  const r = await writeWithEvents.insert(ctx, "objectives", { ...v.data, alsoSupports: [...new Set(v.data.alsoSupports)].filter((x) => x !== v.data.supportsKrId), privateReason: v.data.visibility === "private" ? v.data.privateReason : "", periodId, approval: newState(state), sort: (m?.n ?? 0) + 1 }, { section: "okrs", unitId: v.data.unitId });
  // Or from an accepted draft (F8): the drafted key results, baselines left at their suggested start.
  const dk = z.array(DraftKr).max(4).safeParse(drafted ?? []);
  const extra = dk.success ? templateKrs({ krs: dk.data }) : [];
  const ops = [...r.undo];
  for (const k of extra) {
    const kr = await writeWithEvents.insert(ctx, "keyResults", { ...k, objectiveId: r.id, unitId: v.data.unitId, ownerId: v.data.ownerId }, { section: "okrs", unitId: v.data.unitId });
    ops.unshift(...kr.undo);
  }
  return { ok: true, id: r.id, message: t(extra.length ? "drafts.toast.created" : "okrEdit.toast.objAdded", { title: v.data.title, n: extra.length }), undo: signUndo({ kind: "ops", ops }) };
}

/** Change an objective's title, owner, what it supports and its pillar (not its unit). `base` is what the form started from (AC20). */
export async function updateObjective(slug: string, objId: string, input: z.input<typeof ObjectiveInput>, base?: Record<string, unknown>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = ObjectiveInput.safeParse(input);
  const b = Base.safeParse(base);
  if (!v.success || !b.success) return { ok: false, message: t("okrEdit.err.title") };
  const o = await getObjective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  // AC20: saved per field; only a field both people changed to different values is refused.
  const saved = { title: o.title, ownerId: o.ownerId, supportsKrId: o.supportsKrId, pillarId: o.pillarId, kind: o.kind, visibility: o.visibility, privateReason: o.privateReason, coOwnerIds: o.coOwnerIds ?? [], tags: o.tags ?? [], alsoSupports: o.alsoSupports ?? [] };
  const m = b.data ? mergeFields(b.data, saved, v.data) : { merged: v.data, conflicts: [] };
  if (m.conflicts.length) return { ok: false, message: t("okrEdit.err.staleFields", { fields: m.conflicts.map((f) => t(`okrEdit.field.${String(f)}`)).join(", ") }) };
  const d = m.merged;
  const pe = privateError(d); if (pe) return { ok: false, message: t(pe) };
  // F2: with a locked tag list, new tags must come from it (tags the objective already had stay).
  const tagErr = tagsError(ctx, d.tags.filter((x) => !(o.tags ?? []).includes(x)));
  if (tagErr) return { ok: false, message: tagErr };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  if (!(await inOrg(ctx, people, d.ownerId)) || !(await inOrg(ctx, keyResults, d.supportsKrId)) || !(await inOrg(ctx, pillars, d.pillarId)) || !(await allInOrg(ctx, d.alsoSupports))) return { ok: false, message: t("okrEdit.err.invalid") };
  if (d.ownerId !== o.ownerId) { const oe = await ownerError(ctx, d.ownerId, o.unitId); if (oe) return { ok: false, message: oe }; }
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { title: d.title, ownerId: d.ownerId, supportsKrId: d.supportsKrId, pillarId: d.pillarId, kind: d.kind, visibility: d.visibility, privateReason: d.visibility === "private" ? d.privateReason : "", coOwnerIds: d.coOwnerIds.filter((x) => x !== d.ownerId), tags: [...new Set(d.tags)], alsoSupports: [...new Set(d.alsoSupports)].filter((x) => x !== d.supportsKrId) }, { section: "okrs" });
  return { ok: true, message: t("okrEdit.toast.saved", { title: d.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Save an objective's description on its own (AC20). `base` is the text the editor started from; when someone saved in between, both changes are merged. */
export async function saveDescription(slug: string, objId: string, text: string, base: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = z.object({ text: z.string().max(4000), base: z.string().max(4000) }).safeParse({ text, base });
  if (!v.success) return { ok: false, message: t("desc.err.long") };
  const o = await getObjective(ctx, objId);
  if (!o || o.deletedAt) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const m = mergeText(v.data.base.replace(/\r/g, ""), v.data.text.replace(/\r/g, "").trim(), o.description);
  if (m.text === o.description) return { ok: true, message: t("desc.toast.same") };
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { description: m.text }, { section: "okrs" });
  return { ok: true, message: t(m.merged ? "desc.toast.merged" : "desc.toast.saved", { title: o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Map (AC33): link a team objective to a company key result it supports; logged in History, with Undo. */
export async function linkSupports(slug: string, objId: string, krId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o || o.deletedAt) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const [k] = await db.select({ id: keyResults.id, title: keyResults.title, objectiveId: keyResults.objectiveId }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!k || k.objectiveId === o.id) return { ok: false, message: t("okrEdit.err.invalid") };
  if (o.supportsKrId === k.id) return { ok: false, message: t("map.err.already") };
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { supportsKrId: k.id }, { section: "okrs" });
  return { ok: true, message: t("map.toast.linked", { title: o.title, kr: k.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Timeline (AC28): move an objective's due date inside its period; logged in History, with Undo. */
export async function setObjectiveDue(slug: string, objId: string, dueOn: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o || o.deletedAt) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const per = (await getPeriods(ctx.org.id)).find((p) => p.id === o.periodId);
  if (per) { const e = dueError(dueOn, per.startOn, periodEnd(per.startOn, per.weeks)); if (e) return { ok: false, message: t(e) }; }
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { dueOn }, { section: "okrs" });
  return { ok: true, message: t("timeline.toast", { title: o.title, date: dueOn }), undo: signUndo({ kind: "ops", ops }) };
}

/** Delete an objective: it moves to the trash for 30 days with its key results and check-ins (AC16); a delete event is logged and Undo or Restore brings it back. */
export async function deleteObjective(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o || o.deletedAt) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { deletedAt: new Date() }, { section: "okrs", kind: "removed" });
  return { ok: true, message: t("okrEdit.toast.deleted", { title: o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Restore an objective from the trash (within 30 days); whoever may edit it. */
export async function restoreObjective(slug: string, objId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o || !inTrash(o.deletedAt, new Date())) return { ok: false, message: t("checkin.err.notFound") };
  if (!canRestore(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { deletedAt: null }, { section: "okrs", kind: "added" });
  return { ok: true, message: t("trash.toast.restored", { title: o.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** A new key result under an objective. Whoever may edit the objective. */
export async function createKr(slug: string, objId: string, input: z.input<typeof KrInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = KrInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "target") ? "okrEdit.err.target" : "okrEdit.err.title") };
  const bad = targetError(v.data.direction, v.data.startValue, v.data.target);
  if (bad) return { ok: false, message: t(bad) };
  const o = await getObjective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const contributors = cleanContributors(v.data.contributorIds, v.data.ownerId);
  for (const pid of [v.data.ownerId, ...contributors]) if (!(await inOrg(ctx, people, pid))) return { ok: false, message: t("okrEdit.err.invalid") };
  const [m] = await db.select({ n: max(keyResults.sort) }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, objId)));
  const { title, ownerId, format, startValue, target, direction, weight, dueOn, cadence } = v.data;
  const kr = { title, ownerId, format, startValue, target, direction, weight, dueOn, cadence };
  const r = await writeWithEvents.insert(ctx, "keyResults", { ...kr, objectiveId: objId, unitId: o.unitId, sort: (m?.n ?? 0) + 1 }, { section: "okrs", unitId: o.unitId });
  for (const pid of contributors) await writeWithEvents.insert(ctx, "krContributors", { keyResultId: r.id, personId: pid }, { section: "okrs", unitId: o.unitId });
  // F10: a key result added to a committed objective mid-period waits for the approver (rejecting it takes it away again).
  const per = await objectivePeriod(ctx, o.id);
  const pending = needsApproval({ committed: o.kind !== "aspirational", running: per?.state === "current", approver: canApproveChange(ctx.actor, o.unitId, await getUnits(ctx.org.id)) }, limitsOf(ctx.org.settings).targetApproval);
  if (pending) await writeWithEvents.insert(ctx, "changeRequests", { keyResultId: r.id, kind: "add", before: 0, after: kr.target, reason: t("change.addReason"), requestedBy: ctx.me.id, status: "pending" }, { section: "change", unitId: o.unitId });
  // Deleting the key result takes its contributors (and its change request) with it.
  return { ok: true, message: t(pending ? "change.toast.addPending" : "okrEdit.toast.krAdded", { title: kr.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Change a key result: title, owner, contributors, format, start and target. Check-ins stay; progress follows. */
export async function updateKr(slug: string, krId: string, input: z.input<typeof KrInput>, base?: Record<string, unknown>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = KrInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "target") ? "okrEdit.err.target" : "okrEdit.err.title") };
  const b = Base.safeParse(base);
  if (!b.success) return { ok: false, message: t("okrEdit.err.invalid") };
  const k = await getKr(ctx, krId);
  if (!k) return { ok: false, message: t("checkin.err.notFound") };
  const current = await db.select().from(krContributors).where(and(eq(krContributors.orgId, ctx.org.id), eq(krContributors.keyResultId, krId)));
  // AC20: saved per field. Fields this form did not change keep what is saved now (someone else's change survives);
  // a field both changed to different values is refused.
  const saved = { title: k.title, ownerId: k.ownerId, contributorIds: current.map((c) => c.personId), format: k.format, startValue: k.startValue, target: k.target, direction: k.direction ?? "increase", weight: k.weight ?? 1, dueOn: k.dueOn ?? null, cadence: k.cadence ?? "weekly" };
  const m = b.data ? mergeFields(b.data, saved, v.data) : { merged: v.data, conflicts: [] };
  if (m.conflicts.length) return { ok: false, message: t("okrEdit.err.staleFields", { fields: m.conflicts.map((f) => t(`okrEdit.field.${String(f)}`)).join(", ") }) };
  const d = m.merged;
  const bad = targetError(d.direction, d.startValue, d.target);
  if (bad) return { ok: false, message: t(bad) };
  const cis = await db.select({ id: checkIns.id }).from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), eq(checkIns.keyResultId, krId)));
  if (baselineLocked(cis.length) && d.startValue !== k.startValue) return { ok: false, message: t("okrEdit.err.baselineLocked") };
  const o = await getObjective(ctx, k.objectiveId);
  if (!o || !canEditKr(ctx.actor, o, k)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  // A committed key result's target, due date, owner and weight change mid-period through a change request, unless the editor can approve it (F10, AC12).
  if (d.target !== k.target || guardedChanges({ dueOn: k.dueOn ?? null, ownerId: k.ownerId, weight: k.weight ?? 1 }, { dueOn: d.dueOn ?? null, ownerId: d.ownerId ?? null, weight: d.weight }).length) {
    const per = await objectivePeriod(ctx, o.id);
    const approver = canApproveChange(ctx.actor, k.unitId, await getUnits(ctx.org.id));
    if (needsApproval({ committed: o.kind !== "aspirational", running: per?.state === "current", approver }, limitsOf(ctx.org.settings).targetApproval)) return { ok: false, message: t("change.err.useRequest") };
  }
  const contributors = cleanContributors(d.contributorIds, d.ownerId);
  for (const pid of [d.ownerId, ...contributors]) if (!(await inOrg(ctx, people, pid))) return { ok: false, message: t("okrEdit.err.invalid") };
  const { title, ownerId, format, startValue, target, direction, weight, dueOn, cadence } = d;
  const patch = { title, ownerId, format, startValue, target, direction, weight, dueOn, cadence };
  const meta = { section: "okrs", unitId: k.unitId };
  const ops: UndoOp[] = await writeWithEvents.update(ctx, "keyResults", krId, patch, meta);
  const diff = contributorDiff(current.map((c) => c.personId), contributors);
  for (const c of current.filter((c) => diff.remove.includes(c.personId))) ops.push(...(await writeWithEvents.remove(ctx, "krContributors", c.id, [], meta)));
  for (const pid of diff.add) ops.push(...(await writeWithEvents.insert(ctx, "krContributors", { keyResultId: krId, personId: pid }, meta)).undo);
  return { ok: true, message: t("okrEdit.toast.saved", { title: patch.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Delete a key result: it moves to the trash for 30 days with its check-ins, contributors and asks (design rule 5); Undo brings it back. KR owners delete their own (F13). */
export async function deleteKr(slug: string, krId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const k = await getKr(ctx, krId);
  if (!k) return { ok: false, message: t("checkin.err.notFound") };
  const o = await getObjective(ctx, k.objectiveId);
  if (!o || !canEditKr(ctx.actor, o, k)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const ops = await writeWithEvents.update(ctx, "keyResults", krId, { deletedAt: new Date() }, { section: "okrs", kind: "removed", unitId: k.unitId });
  return { ok: true, message: t("okrEdit.toast.deleted", { title: k.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Copy an objective into the next period with its unfinished key results. Returns the undo ops, or an error string key. */
async function carryInto(ctx: Ctx, o: typeof objectives.$inferSelect): Promise<{ error: string } | { ops: UndoOp[]; id: string; label: string; n: number }> {
  const [per, ps, already] = await Promise.all([
    objectivePeriod(ctx, o.id), getPeriods(ctx.org.id),
    db.select({ id: objectives.id }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.carriedFromId, o.id))),
  ]);
  const next = ps.find((p) => p.state === "next");
  if (!canCarry({ periodState: per?.state ?? "current", hasNext: !!next, carried: already.length > 0, canEdit: true })) return { error: already.length ? "carry.err.done" : "carry.err.notNow" };
  const ks = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, o.id)));
  const ids = ks.map((k) => k.id);
  const [cs, cis] = ids.length ? await Promise.all([
    db.select().from(krContributors).where(and(eq(krContributors.orgId, ctx.org.id), inArray(krContributors.keyResultId, ids))),
    db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), inArray(checkIns.keyResultId, ids))),
  ]) : [[], []];
  const week = weekOf(new Date());
  const plan = carriedKrs(ks.map((k) => {
    const value = latest(k.id, cis, week)?.value ?? k.startValue;
    return { id: k.id, title: k.title, ownerId: k.ownerId, contributorIds: cs.filter((c) => c.keyResultId === k.id).map((c) => c.personId), format: k.format, target: k.target, value, progress: progress(k, value), sort: k.sort, direction: k.direction, weight: k.weight };
  }));
  const meta = { section: "okrs", unitId: o.unitId };
  const r = await writeWithEvents.insert(ctx, "objectives", { unitId: o.unitId, title: o.title, ownerId: o.ownerId, pillarId: o.pillarId, kind: o.kind, periodId: next!.id, carriedFromId: o.id, approval: "draft", sort: o.sort }, meta);
  for (const k of plan) {
    const kr = await writeWithEvents.insert(ctx, "keyResults", { objectiveId: r.id, unitId: o.unitId, title: k.title, ownerId: k.ownerId, format: k.format, startValue: k.startValue, target: k.target, direction: k.direction, weight: k.weight, sort: k.sort }, meta);
    for (const pid of k.contributorIds) await writeWithEvents.insert(ctx, "krContributors", { keyResultId: kr.id, personId: pid }, meta);
  }
  // Deleting the copied objective takes its key results and contributors with it.
  return { ops: r.undo, id: r.id, label: next!.label, n: plan.length };
}

/** Carry an objective of the current period into the next one, with its unfinished key results (start = latest value, same target). Undo removes the copy. */
export async function carryOver(slug: string, objId: string): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const c = await carryInto(ctx, o);
  if ("error" in c) return { ok: false, message: t(c.error) };
  return { ok: true, id: c.id, message: t("carry.toast", { title: o.title, label: c.label, n: c.n }), undo: signUndo({ kind: "ops", ops: c.ops }) };
}

const GradeInput = z.object({
  decision: z.enum(DECISIONS),
  learning: z.string().trim().max(200).default(""),
  worked: z.string().trim().max(200).default(""),
  notWorked: z.string().trim().max(200).default(""),
  krs: z.array(z.object({ id, score: z.coerce.number().min(0).max(1), reason: z.string().trim().max(200).default("") })).max(20),
});

/** Grade an objective at close: a score per key result (adjusted ones need a reason), a decision and what we learned. "Carry over" also carries it. Undo reverses all of it. */
export async function gradeObjective(slug: string, objId: string, input: z.input<typeof GradeInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = GradeInput.safeParse(input);
  if (!v.success) return { ok: false, message: t("grade.err.invalid") };
  const o = await getObjective(ctx, objId);
  if (!o) return { ok: false, message: t("checkin.err.notFound") };
  if (!canGrade(ctx.actor, o, (await objectivePeriod(ctx, objId))?.state ?? null)) return { ok: false, message: t("grade.err.notAllowed") };
  const ks = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.objectiveId, objId)));
  const cis = ks.length ? await db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), inArray(checkIns.keyResultId, ks.map((k) => k.id)))) : [];
  const week = weekOf(new Date());
  const meta = { section: "close", unitId: o.unitId };
  // AC13: "carry over" needs a next period to carry into (or a draft already there); checked before anything is saved.
  if (v.data.decision === "carry") {
    const [ps, already] = await Promise.all([getPeriods(ctx.org.id), db.select({ id: objectives.id }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.carriedFromId, o.id)))]);
    if (!already.length && !ps.some((p) => p.state === "next")) return { ok: false, message: t("carry.err.notNow") };
  }
  const ops: UndoOp[] = [];
  for (const g of v.data.krs) {
    const k = ks.find((x) => x.id === g.id);
    if (!k) return { ok: false, message: t("grade.err.invalid") };
    const p = progress(k, latest(k.id, cis, week)?.value ?? k.startValue);
    const adjusted = needsReason(g.score, p);
    if (adjusted && g.reason.length < 3) return { ok: false, message: t("grade.err.reason", { title: k.title }) };
    ops.push(...(await writeWithEvents.update(ctx, "keyResults", k.id, { score: adjusted ? g.score : null, scoreReason: adjusted ? g.reason : "" }, meta)));
  }
  ops.push(...(await writeWithEvents.update(ctx, "objectives", objId, { decision: v.data.decision, learning: v.data.learning, retroWorked: v.data.worked, retroNotWorked: v.data.notWorked }, meta)));
  let carried = "";
  if (v.data.decision === "carry") {
    const c = await carryInto(ctx, o);
    if ("ops" in c) { ops.push(...c.ops); carried = c.label; }
  }
  return { ok: true, message: t(carried ? "grade.toastCarried" : "grade.toast", { title: o.title, label: carried }), undo: signUndo({ kind: "ops", ops }) };
}

/** Bulk edit (P2): change owner, due date or check-in cadence on several key results in one step; each needs edit rights on its objective; one Undo puts everything back. */
export async function bulkUpdateKrs(slug: string, krIds: string[], change: { ownerId?: string; dueOn?: string; cadence?: string }): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const ids = z.array(z.string().min(1)).min(1).max(200).safeParse(krIds);
  const c = z.object({ ownerId: z.string().min(1).optional(), dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), cadence: z.enum(CADENCES).optional() }).safeParse(change);
  if (!ids.success) return { ok: false, message: t("bulk.err.none") };
  if (!c.success || (!c.data.ownerId && !c.data.dueOn && !c.data.cadence)) return { ok: false, message: t("bulk.err.nothing") };
  if (c.data.ownerId) {
    const [owner] = await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, c.data.ownerId)));
    if (!owner) return { ok: false, message: t("checkin.err.notFound") };
  }
  const krs = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), inArray(keyResults.id, ids.data)));
  if (krs.length !== ids.data.length) return { ok: false, message: t("checkin.err.notFound") };
  for (const k of krs) {
    const o = await getObjective(ctx, k.objectiveId);
    if (!o || o.deletedAt || !canEditObjective(ctx.actor, o)) return { ok: false, message: t("bulk.err.notAllowed", { title: k.title }) };
    if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  }
  const patch = Object.fromEntries(Object.entries(c.data).filter(([, v]) => v !== undefined));
  const ops: UndoOp[] = [];
  for (const k of krs) ops.push(...(await writeWithEvents.update(ctx, "keyResults", k.id, patch, { section: "okrs" })));
  return { ok: true, message: t("bulk.toast", { n: krs.length }), undo: signUndo({ kind: "ops", ops }) };
}

/** F2: hand an objective over to a new owner with a note. The note is posted to its Discussion, the new owner is told; one Undo. */
export async function handOver(slug: string, objId: string, toId: string, note: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o || o.deletedAt) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditObjective(ctx.actor, o)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const err = handOverError({ ownerId: o.ownerId, toId: String(toId ?? ""), note: String(note ?? "") }); if (err) return { ok: false, message: t(err) };
  const [to] = await db.select({ id: people.id, name: people.name }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, toId)));
  if (!to) return { ok: false, message: t("okrEdit.err.invalid") };
  { const oe = await ownerError(ctx, to.id, o.unitId); if (oe) return { ok: false, message: oe }; }
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { ownerId: to.id, coOwnerIds: (o.coOwnerIds ?? []).filter((x: string) => x !== to.id) }, { section: "okrs" });
  const c = await writeWithEvents.insert(ctx, "comments", { on: "objective", entityId: objId, kind: "comment", authorId: ctx.me.id, body: t("handover.comment", { name: to.name, note: note.trim() }) }, { section: "okrs" });
  await notify(ctx.org.id, [to.id], "mention", { title: t("handover.n.title", { title: o.title }), body: note.trim(), link: `execution?scope=all&open=obj:${objId}` }, ctx.me.id);
  return { ok: true, message: t("handover.toast", { title: o.title, name: to.name }), undo: signUndo({ kind: "ops", ops: [...ops, ...c.undo] }) };
}

/** F2: Kanban by team: move an objective to another team after a confirm. The owner stays when they belong to the new team, else the team's lead owns it. */
export async function moveObjectiveUnit(slug: string, objId: string, unitId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const o = await getObjective(ctx, objId);
  if (!o || o.deletedAt) return { ok: false, message: t("checkin.err.notFound") };
  if (o.unitId === unitId) return { ok: false, message: t("okrEdit.err.invalid") };
  if (!canEditObjective(ctx.actor, o) || !canCreateObjective(ctx.actor, String(unitId ?? ""))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await objectiveOpen(ctx, o.id))) return { ok: false, message: t("period.err.closed") };
  const [u] = await db.select({ id: units.id, name: units.name, leadId: units.leadId }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, unitId)));
  if (!u) return { ok: false, message: t("okrEdit.err.invalid") };
  const ownerId = o.ownerId && !(await ownerError(ctx, o.ownerId, u.id)) ? o.ownerId : u.leadId ?? null;
  const ops = await writeWithEvents.update(ctx, "objectives", objId, { unitId: u.id, ownerId }, { section: "okrs" });
  return { ok: true, message: t("kanban.moved", { title: o.title, to: u.name }), undo: signUndo({ kind: "ops", ops }) };
}
