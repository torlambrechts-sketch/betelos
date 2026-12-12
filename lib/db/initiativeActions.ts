"use server";
// Initiatives (F4): create, edit, delete; link to and unlink from key results ("Add work"). Every write has Undo.
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { notify } from "./notify";
import { teamsOf } from "./initiativeTeams";
import { db } from "@/db/client";
import { initiatives, krInitiatives, keyResults, objectives, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { initiativeRows, initiativeThreads, type InitiativeRow } from "./initiatives";
import { tasksOf, type TaskRow } from "./tasks";
import { canSee } from "./visibility";
import { canAddTask } from "@/lib/domain/tasks";
import type { ThreadRow } from "@/components/betelos/home/types";
import { canManageInitiative, workDone, workNotMoving, INITIATIVE_STATUSES } from "@/lib/domain/initiatives";
import { canCreateObjective, canEditKr } from "@/lib/domain/okrEdit";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);
const Input = z.object({
  title: z.string().trim().min(1).max(120), brief: z.string().trim().max(2000).default(""), ownerId: Id.nullable().default(null),
  status: z.enum(INITIATIVE_STATUSES).default("not_started"),
  plannedHours: z.coerce.number().min(0).max(1e6).default(0), spentHours: z.coerce.number().min(0).max(1e6).default(0),
  milestone: z.string().trim().max(120).default(""), milestoneDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
});

async function ownerOk(ctx: Ctx, id: string | null) { return !id || !!(await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, id))))[0]; }

/** New initiative in a unit (leads and admins), optionally linked to a key result at once. */
export async function createInitiative(slug: string, unitId: string, input: z.input<typeof Input>, krId?: string | null): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = Input.safeParse(input); if (!v.success) return { ok: false, message: t("init.err.input") };
  if (!canCreateObjective(ctx.actor, unitId) && !(krId && (await krEditable(ctx, krId)))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (!(await ownerOk(ctx, v.data.ownerId))) return { ok: false, message: t("okrEdit.err.invalid") };
  const r = await writeWithEvents.insert(ctx, "initiatives", { ...v.data, unitId }, { section: "initiatives", unitId });
  const ops = [...r.undo];
  if (krId && (await krEditable(ctx, krId))) ops.unshift(...(await writeWithEvents.insert(ctx, "krInitiatives", { keyResultId: krId, initiativeId: r.id }, { section: "okrs", unitId })).undo);
  return { ok: true, id: r.id, message: t("init.toast.added", { title: v.data.title }), undo: signUndo({ kind: "ops", ops }) };
}

async function load(ctx: Ctx, id: string) {
  const [i] = await db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, ctx.org.id), eq(initiatives.id, Id.parse(id))));
  return i && canManageInitiative(ctx.actor, i) ? i : null;
}

export async function updateInitiative(slug: string, id: string, input: z.input<typeof Input>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const i = await load(ctx, id); if (!i) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const v = Input.safeParse(input); if (!v.success) return { ok: false, message: t("init.err.input") };
  if (!(await ownerOk(ctx, v.data.ownerId))) return { ok: false, message: t("okrEdit.err.invalid") };
  const ops = await writeWithEvents.update(ctx, "initiatives", i.id, v.data, { section: "initiatives", unitId: i.unitId });
  // F12: a status change reaches the contributing teams' contacts.
  if (v.data.status && v.data.status !== i.status) after(async () => {
    const teams = await teamsOf(ctx, i);
    await notify(ctx.org.id, teams.contacts, "status_change", { title: t("init.n.status", { who: ctx.me.name, title: v.data.title, status: t(`init.status.${v.data.status}`) }), link: `strategy?tab=initiatives&open=init:${i.id}` }, ctx.me.id);
  });
  return { ok: true, message: t("init.toast.saved", { title: v.data.title }), undo: signUndo({ kind: "ops", ops }) };
}

export async function deleteInitiative(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const i = await load(ctx, id); if (!i) return { ok: false, message: t("okrEdit.err.notAllowed") };
  // Design rule 5: an initiative goes to the trash for 30 days with its links; the daily job purges it.
  const ops = await writeWithEvents.update(ctx, "initiatives", i.id, { deletedAt: new Date() }, { section: "initiatives", kind: "removed", unitId: i.unitId });
  return { ok: true, message: t("init.toast.deleted", { title: i.title }), undo: signUndo({ kind: "ops", ops }) };
}

async function krEditable(ctx: Ctx, krId: string) {
  const [k] = await db.select({ id: keyResults.id, objectiveId: keyResults.objectiveId, unitId: keyResults.unitId, ownerId: keyResults.ownerId }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  if (!k) return null;
  const [o] = await db.select({ unitId: objectives.unitId, ownerId: objectives.ownerId, coOwnerIds: objectives.coOwnerIds, delegates: objectives.delegates }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, k.objectiveId)));
  return o && canEditKr(ctx.actor, o, k) ? k : null;
}

/** "Add work" › link an existing initiative to a key result. */
export async function linkInitiative(slug: string, krId: string, initiativeId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const k = await krEditable(ctx, krId); if (!k) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [i] = await db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, ctx.org.id), eq(initiatives.id, Id.parse(initiativeId))));
  if (!i) return { ok: false, message: t("okrEdit.err.invalid") };
  const [dup] = await db.select().from(krInitiatives).where(and(eq(krInitiatives.keyResultId, krId), eq(krInitiatives.initiativeId, i.id)));
  if (dup) return { ok: false, message: t("init.err.linked") };
  const r = await writeWithEvents.insert(ctx, "krInitiatives", { keyResultId: krId, initiativeId: i.id }, { section: "okrs", unitId: k.unitId });
  return { ok: true, message: t("init.toast.linked", { title: i.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

export async function unlinkInitiative(slug: string, krId: string, initiativeId: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const k = await krEditable(ctx, krId); if (!k) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [l] = await db.select().from(krInitiatives).where(and(eq(krInitiatives.orgId, ctx.org.id), eq(krInitiatives.keyResultId, krId), eq(krInitiatives.initiativeId, initiativeId)));
  if (!l) return { ok: false, message: "" };
  const ops = await writeWithEvents.remove(ctx, "krInitiatives", l.id, [], { section: "okrs", unitId: k.unitId });
  return { ok: true, message: t("init.toast.unlinked"), undo: signUndo({ kind: "ops", ops }) };
}

/** A key result's Work: its linked initiatives, the share done, the signal, and what can still be linked. */
export async function krWork(slug: string, krId: string, progress: number): Promise<{ rows: InitiativeRow[]; threads: Record<string, ThreadRow[]>; done: number | null; notMoving: boolean; blocked: number; canEdit: boolean; options: { value: string; label: string }[]; tasks: TaskRow[]; canAddTask: boolean; completion: { done: number; all: number } }> {
  const ctx = await getCtx(slug);
  if (!(await canSee(ctx, "kr", krId))) return { rows: [], threads: {}, done: null, notMoving: false, blocked: 0, canEdit: false, options: [], tasks: [], canAddTask: false, completion: { done: 0, all: 0 } };
  const editable = await krEditable(ctx, krId);
  const [own] = await db.select({ ownerId: keyResults.ownerId }).from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, krId)));
  // F19: the key result's own tasks (small actions); AC68: completion of all its tasks shows beside it, progress never moves.
  const krTasks = await tasksOf(ctx, { keyResultId: krId }, !!editable || own?.ownerId === ctx.me.id);
  const links = await db.select().from(krInitiatives).where(and(eq(krInitiatives.orgId, ctx.org.id), eq(krInitiatives.keyResultId, krId)));
  const all = await initiativeRows(ctx);
  const rows = all.filter((r) => links.some((l) => l.initiativeId === r.id));
  const done = workDone(rows.map((r) => ({ ...r, weight: links.find((l) => l.initiativeId === r.id)?.weight ?? 1 })));
  const all2 = [...krTasks, ...rows.flatMap((r) => r.tasks)];
  return { rows, threads: await initiativeThreads(ctx, rows.map((r) => r.id)), done, notMoving: workNotMoving(done, progress), blocked: rows.reduce((a, r) => a + r.tasksBlocked + (r.status === "blocked" ? 1 : 0), 0) + krTasks.filter((x) => x.status === "blocked").length,
    tasks: krTasks, canAddTask: canAddTask(ctx.actor), completion: { done: all2.filter((x) => x.status === "done").length, all: all2.length },
    canEdit: !!editable, options: all.filter((r) => !rows.some((x) => x.id === r.id)).map((r) => ({ value: r.id, label: `${r.title} · ${r.unitName}` })) };
}
