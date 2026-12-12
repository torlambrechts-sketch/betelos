"use server";
// Help requests (F19, AC10, AC60, AC61): ask a person or a team for help on a key result, initiative or task; accept, decline, withdraw, mark done.
// Every write goes through the event log with Undo; the people involved hear about it in the Inbox.
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { db } from "@/db/client";
import { helpRequests, tasks, taskCollaborators, initiatives, keyResults, objectives, people, units, members } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canSee } from "./visibility";
import { notify } from "./notify";
import { sendAskMail } from "./mail";
import { getMemberships } from "./queries";
import { krPeriod } from "./periods";
import { isOpen } from "@/lib/domain/periods";
import { canAcceptHelp, canDeclineHelp, canWithdrawHelp, canFinishHelp, canOfferHelp, canAcceptOffer, canRemindHelp } from "@/lib/domain/helpRequests";
import { readOnly } from "@/lib/domain/permissions";
import { canManageInitiative } from "@/lib/domain/initiatives";
import { canEditKr } from "@/lib/domain/okrEdit";
import { canEditTask } from "@/lib/domain/tasks";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);
const AskInput = z.object({
  about: z.object({ kind: z.enum(["kr", "initiative", "task"]), id: Id }),
  to: z.object({ kind: z.enum(["person", "unit"]), id: Id }),
  text: z.string().trim().min(1).max(500),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  /** AC60: mark the task Blocked until someone helps (the request text is the reason). */
  blockTask: z.boolean().default(false),
});

type About = { kind: "kr" | "initiative" | "task"; id: string; title: string; unitId: string | null; link: string; krId: string | null; task?: typeof tasks.$inferSelect; manages: boolean };

/** What a request is about: title, unit, where to open it and whether I manage it. Null when not in this org, trashed or not visible to me (F13). */
async function aboutOf(ctx: Ctx, kind: About["kind"], id: string): Promise<About | null> {
  const org = ctx.org.id;
  if (kind === "task") {
    const [x] = await db.select().from(tasks).where(and(eq(tasks.orgId, org), eq(tasks.id, id)));
    if (!x) return null;
    const p = await aboutOf(ctx, x.initiativeId ? "initiative" : "kr", (x.initiativeId ?? x.keyResultId)!);
    return p ? { kind, id, title: x.title, unitId: p.unitId, link: p.link, krId: p.krId, task: x, manages: p.manages } : null;
  }
  if (kind === "initiative") {
    const [i] = await db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, org), eq(initiatives.id, id)));
    return i && (await canSee(ctx, "initiative", i.id))
      ? { kind, id, title: i.title, unitId: i.unitId, link: `strategy?tab=initiatives&open=init:${i.id}`, krId: null, manages: canManageInitiative(ctx.actor, i) } : null;
  }
  const [k] = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, org), eq(keyResults.id, id)));
  if (!k || !(await canSee(ctx, "kr", k.id))) return null;
  const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, org), eq(objectives.id, k.objectiveId)));
  return { kind, id, title: k.title, unitId: k.unitId, link: `home?tab=team&open=kr:${k.id}`, krId: k.id, manages: !!o && canEditKr(ctx.actor, o, k) };
}

/** Who hears about a new request: the person asked, or everyone in the asked team (members and its lead). */
async function recipients(ctx: Ctx, to: { toPersonId: string | null; toUnitId: string | null }) {
  if (to.toPersonId) return [to.toPersonId];
  const [u] = await db.select({ leadId: units.leadId }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, to.toUnitId!)));
  const ms = await db.select({ p: members.personId }).from(members).where(and(eq(members.orgId, ctx.org.id), eq(members.unitId, to.toUnitId!)));
  return [u?.leadId ?? null, ...ms.map((m) => m.p)];
}

const myUnits = async (ctx: Ctx) => [...new Set([...(await getMemberships(ctx.org.id, ctx.me.id)).map((m) => m.unitId), ...ctx.actor.leadOf])];

/** AC61 (and AC60 from Blocked): ask a person or a team for help. It reaches them in the Inbox with status Open. */
export async function askForHelp(slug: string, input: z.input<typeof AskInput>): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = AskInput.safeParse(input);
  if (!v.success) return { ok: false, message: t(v.error.issues.some((i) => i.path[0] === "text") ? "help.err.text" : "err.invalid") };
  if (readOnly(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const a = await aboutOf(ctx, v.data.about.kind, v.data.about.id);
  if (!a) return { ok: false, message: t("checkin.err.notFound") };
  if (a.krId && !isOpen(await krPeriod(ctx, a.krId))) return { ok: false, message: t("period.err.closed") };
  const { to } = v.data;
  const toOk = to.kind === "person"
    ? (await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, to.id))))[0] && to.id !== ctx.me.id
    : (await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, to.id))))[0];
  if (!toOk) return { ok: false, message: t("help.err.to") };
  if (v.data.blockTask && (!a.task || !canEditTask(ctx.actor, a.task, a.manages))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const meta = { section: "help", unitId: a.unitId };
  const target = to.kind === "person" ? { toPersonId: to.id, toUnitId: null } : { toPersonId: null, toUnitId: to.id };
  const r = await writeWithEvents.insert(ctx, "helpRequests", {
    fromPersonId: ctx.me.id, ...target, keyResultId: a.kind === "kr" ? a.id : null, initiativeId: a.kind === "initiative" ? a.id : null, taskId: a.kind === "task" ? a.id : null,
    text: v.data.text, dueOn: v.data.dueOn, status: "open",
  }, meta);
  const ops: UndoOp[] = [...r.undo];
  if (v.data.blockTask && a.task) ops.push(...await writeWithEvents.update(ctx, "tasks", a.task.id, { status: "blocked", blockedReason: v.data.text }, { section: "tasks", unitId: a.unitId }));
  after(async () => {
    await notify(ctx.org.id, await recipients(ctx, target), "ask", { title: t("help.n.asked", { who: ctx.me.name, title: a.title }), body: v.data.text, link: a.link }, ctx.me.id);
    if (a.kind === "kr") await sendAskMail(ctx, r.id, "sent");
  });
  return { ok: true, id: r.id, message: t(v.data.blockTask ? "help.toast.sentBlocked" : "help.toast.sent"), undo: signUndo({ kind: "ops", ops }) };
}

async function load(ctx: Ctx, id: string) {
  const [h] = await db.select().from(helpRequests).where(and(eq(helpRequests.orgId, ctx.org.id), eq(helpRequests.id, Id.parse(id))));
  if (!h) return null;
  const kind = h.taskId ? "task" : h.initiativeId ? "initiative" : "kr";
  const a = await aboutOf(ctx, kind, (h.taskId ?? h.initiativeId ?? h.keyResultId)!);
  if (!a) return null;
  if (a.krId && !isOpen(await krPeriod(ctx, a.krId))) return { h, a, closed: true };
  return { h, a, closed: false };
}

/** AC61: the person asked, or any member of the asked team who is not read-only, accepts; the first accept takes it.
 *  About a task, the helper joins it as a collaborator; otherwise they are named as the helper. */
export async function acceptHelp(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.closed) return { ok: false, message: t("period.err.closed") };
  if (x.h.status !== "open") return { ok: false, message: t("help.err.taken") };
  if (!canAcceptHelp(ctx.actor, x.h, await myUnits(ctx))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const meta = { section: "help", unitId: x.a.unitId };
  const ops = await writeWithEvents.update(ctx, "helpRequests", x.h.id, { status: "accepted", acceptedById: ctx.me.id }, meta);
  if (x.a.task && x.a.task.ownerId !== ctx.me.id) {
    const [already] = await db.select().from(taskCollaborators).where(and(eq(taskCollaborators.orgId, ctx.org.id), eq(taskCollaborators.taskId, x.a.task.id), eq(taskCollaborators.personId, ctx.me.id)));
    if (!already) ops.push(...(await writeWithEvents.insert(ctx, "taskCollaborators", { taskId: x.a.task.id, personId: ctx.me.id }, { section: "tasks", unitId: x.a.unitId })).undo);
  }
  after(async () => {
    await notify(ctx.org.id, [x.h.fromPersonId], "ask", { title: t("help.n.accepted", { who: ctx.me.name, title: x.a.title }), body: x.h.text, link: x.a.link }, ctx.me.id);
    if (x.a.kind === "kr") await sendAskMail(ctx, x.h.id, "accepted");
  });
  return { ok: true, message: x.a.task ? t("help.toast.acceptedTask", { title: x.a.title }) : t("follow.toast.accepted", { text: x.h.text }), undo: signUndo({ kind: "ops", ops }) };
}

/** AC10 / AC61: decline with a reason; the asker is told, and a key result asking for help shows a risk flag. */
export async function declineHelp(slug: string, id: string, reason: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const why = z.string().trim().min(1).max(500).safeParse(reason);
  if (!why.success) return { ok: false, message: t("follow.err.reason") };
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.closed) return { ok: false, message: t("period.err.closed") };
  if (!canDeclineHelp(ctx.actor, x.h, await myUnits(ctx))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "helpRequests", x.h.id, { status: "declined", declineReason: why.data }, { section: "help", unitId: x.a.unitId });
  const krOwner = x.a.krId ? (await db.select({ o: keyResults.ownerId }).from(keyResults).where(eq(keyResults.id, x.a.krId)))[0]?.o : null;
  await notify(ctx.org.id, [x.h.fromPersonId, x.a.kind === "kr" ? krOwner : null], "ask", { title: t("follow.n.declined", { name: ctx.me.name, text: x.h.text }), body: why.data, link: x.a.link }, ctx.me.id);
  return { ok: true, message: t("follow.toast.declined", { text: x.h.text }), undo: signUndo({ kind: "ops", ops }) };
}

/** AC61: the asker withdraws a request nobody has finished. */
export async function withdrawHelp(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.closed) return { ok: false, message: t("period.err.closed") };
  if (!canWithdrawHelp(ctx.actor, x.h)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "helpRequests", x.h.id, { status: "withdrawn" }, { section: "help", unitId: x.a.unitId });
  return { ok: true, message: t("help.toast.withdrawn", { text: x.h.text }), undo: signUndo({ kind: "ops", ops }) };
}

/** AC61: the asker (or the helper who took it) marks the request Done. */
export async function finishHelp(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.closed) return { ok: false, message: t("period.err.closed") };
  if (!canFinishHelp(ctx.actor, x.h)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "helpRequests", x.h.id, { status: "done" }, { section: "help", unitId: x.a.unitId });
  after(async () => {
    await notify(ctx.org.id, [x.h.fromPersonId, x.h.acceptedById], "ask", { title: t("help.n.done", { who: ctx.me.name, title: x.a.title }), body: x.h.text, link: x.a.link }, ctx.me.id);
    if (x.a.kind === "kr") await sendAskMail(ctx, x.h.id, "done");
  });
  return { ok: true, message: t("follow.toast.done", { text: x.h.text }), undo: signUndo({ kind: "ops", ops }) };
}

/** F19 / AC79: anyone in the organisation offers to help; the asker gets an offer to accept. */
export async function offerHelp(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.closed) return { ok: false, message: t("period.err.closed") };
  if (!canOfferHelp(ctx.actor, x.h, await myUnits(ctx))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "helpRequests", x.h.id, { offeredById: ctx.me.id }, { section: "help", unitId: x.a.unitId });
  after(() => notify(ctx.org.id, [x.h.fromPersonId], "ask", { title: t("help.n.offered", { who: ctx.me.name, title: x.a.title }), body: x.h.text, link: x.a.link }, ctx.me.id));
  return { ok: true, message: t("help.toast.offered", { text: x.h.text }), undo: signUndo({ kind: "ops", ops }) };
}

/** F19: the asker accepts an offer; the offerer becomes the helper (accepted by). About a task, the helper joins it. */
export async function acceptOffer(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.closed) return { ok: false, message: t("period.err.closed") };
  if (!canAcceptOffer(ctx.actor, x.h)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const helper = x.h.offeredById!;
  const ops = await writeWithEvents.update(ctx, "helpRequests", x.h.id, { status: "accepted", acceptedById: helper, offeredById: null }, { section: "help", unitId: x.a.unitId });
  if (x.a.task && x.a.task.ownerId !== helper) {
    const [already] = await db.select().from(taskCollaborators).where(and(eq(taskCollaborators.orgId, ctx.org.id), eq(taskCollaborators.taskId, x.a.task.id), eq(taskCollaborators.personId, helper)));
    if (!already) ops.push(...(await writeWithEvents.insert(ctx, "taskCollaborators", { taskId: x.a.task.id, personId: helper }, { section: "tasks", unitId: x.a.unitId })).undo);
  }
  after(() => notify(ctx.org.id, [helper], "ask", { title: t("help.n.offerAccepted", { who: ctx.me.name, title: x.a.title }), body: x.h.text, link: x.a.link }, ctx.me.id));
  return { ok: true, message: t("help.toast.offerAccepted", { text: x.h.text }), undo: signUndo({ kind: "ops", ops }) };
}

/** F20 Help wanted › From us: remind the person or team asked. The reminder is a notification only, so Undo has nothing to take back. */
export async function remindHelp(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.closed) return { ok: false, message: t("period.err.closed") };
  if (!canRemindHelp(ctx.actor, x.h, x.a.unitId)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const to = await notify(ctx.org.id, await recipients(ctx, x.h), "ask", { title: t("help.n.reminded", { who: ctx.me.name, title: x.a.title }), body: x.h.text, link: x.a.link }, ctx.me.id);
  return { ok: true, message: t("help.toast.reminded", { n: to.length }) };
}
