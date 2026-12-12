"use server";
// Tasks (F19, slice 61a): add, change status (Blocked needs a reason), rename, delete. Every write goes through the event log with Undo.
import { and, eq, max, isNull } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { notify } from "./notify";
import { db } from "@/db/client";
import { tasks, taskCollaborators, initiatives, keyResults, objectives, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canSee } from "./visibility";
import { canManageInitiative, worksOnInitiative } from "@/lib/domain/initiatives";
import { teamsOf } from "./initiativeTeams";
import { canEditKr } from "@/lib/domain/okrEdit";
import { TASK_STATUSES, canAddTask, canEditTask, canJoinTask, canTakeTask, canSetTaskStatus, teamList, defaultDue, taskStatusError, oneParent } from "@/lib/domain/tasks";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);
const Parent = z.object({ initiativeId: Id.nullable().default(null), keyResultId: Id.nullable().default(null) }).refine(oneParent);
const AddInput = z.object({ title: z.string().trim().min(1).max(200), ownerId: Id.nullable().optional(), dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() });

/**
 * The parent of a task: its unit, whether the actor manages it, and whether they work on it (F13/F20: owning or contributing unit).
 * `who` names who may work there, for AC93 refusals. Null when not in this org, in the trash, or not visible (F13 `canSee`).
 */
async function parentOf(ctx: Ctx, p: { initiativeId: string | null; keyResultId: string | null }) {
  if (p.initiativeId) {
    const [i] = await db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, ctx.org.id), eq(initiatives.id, p.initiativeId)));
    if (!i || !(await canSee(ctx, "initiative", i.id))) return null;
    const teams = await teamsOf(ctx, i);
    return { unitId: i.unitId, manages: canManageInitiative(ctx.actor, i), works: worksOnInitiative(ctx.actor, i, teams.unitIds), who: teams.names, link: `strategy?tab=initiatives&open=init:${i.id}` };
  }
  const [k] = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id), eq(keyResults.id, p.keyResultId!)));
  if (!k || !(await canSee(ctx, "kr", k.id))) return null;
  const [o] = await db.select({ unitId: objectives.unitId, ownerId: objectives.ownerId, coOwnerIds: objectives.coOwnerIds, delegates: objectives.delegates }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), eq(objectives.id, k.objectiveId)));
  return { unitId: k.unitId, manages: !!o && canEditKr(ctx.actor, o, k), works: true, who: [] as string[], link: `home?tab=team&open=kr:${k.id}` };
}

type Parent = NonNullable<Awaited<ReturnType<typeof parentOf>>>;
/** AC93: the refusal names who can — the teams for add, take and complete; the task's owner, creator and the owning team's managers for edit and delete. */
function refuse(ctx: Ctx, p: Parent, what: "add" | "take" | "status" | "edit" | "delete"): Result {
  const t = tr(ctx);
  if ((what === "edit" || what === "delete") || !p.who.length) return { ok: false, message: p.who.length ? t("task.err.editWho", { team: p.who[0]! }) : t("okrEdit.err.notAllowed") };
  return { ok: false, message: t("task.err.who", { teams: teamList(p.who, t("word.or")), what: t(`task.what.${what}`) }) };
}

async function collaboratorIds(ctx: Ctx, taskId: string) {
  return (await db.select({ p: taskCollaborators.personId }).from(taskCollaborators).where(and(eq(taskCollaborators.orgId, ctx.org.id), eq(taskCollaborators.taskId, taskId)))).map((c) => c.p);
}

async function load(ctx: Ctx, id: string) {
  const [x] = await db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(tasks.id, Id.parse(id))));
  if (!x) return null;
  const p = await parentOf(ctx, x);
  return p ? { task: x, parent: p } : null;
}

/** AC57: add a task to an initiative or a key result. Owner: me unless given; due: a week from today unless given; status To do. */
export async function addTask(slug: string, parent: z.input<typeof Parent>, input: z.input<typeof AddInput>): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const pv = Parent.safeParse(parent); const v = AddInput.safeParse(input);
  if (!pv.success) return { ok: false, message: t("err.invalid") };
  if (!v.success) return { ok: false, message: t("task.err.title") };
  const p = await parentOf(ctx, pv.data);
  if (!p) return { ok: false, message: t("checkin.err.notFound") };
  if (!canAddTask(ctx.actor, p.works)) return refuse(ctx, p, "add");
  const ownerId = v.data.ownerId ?? ctx.me.id;
  if (!(await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, ownerId))))[0]) return { ok: false, message: t("okrEdit.err.invalid") };
  const col = pv.data.initiativeId ? tasks.initiativeId : tasks.keyResultId;
  const [last] = await db.select({ n: max(tasks.sort) }).from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(col, (pv.data.initiativeId ?? pv.data.keyResultId)!)));
  const today = new Date().toISOString().slice(0, 10);
  const r = await writeWithEvents.insert(ctx, "tasks", { ...pv.data, title: v.data.title, ownerId, dueOn: v.data.dueOn ?? defaultDue(today), status: "todo", sort: (last?.n ?? 0) + 1 }, { section: "tasks", unitId: p.unitId });
  return { ok: true, id: r.id, message: t("task.toast.added", { title: v.data.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Change a task's status; Blocked needs a reason (the Blocked form also sends a help request, AC60). Tick to complete is status Done.
 *  Its owner and collaborators hear about it (AC63). */
export async function setTaskStatus(slug: string, id: string, status: string, reason = ""): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const s = z.enum(TASK_STATUSES).safeParse(status); const why = z.string().max(300).safeParse(reason);
  if (!s.success || !why.success) return { ok: false, message: t("err.invalid") };
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (!canSetTaskStatus(ctx.actor, x.task, x.parent.manages, x.parent.works, await collaboratorIds(ctx, x.task.id))) return refuse(ctx, x.parent, "status");
  const e = taskStatusError(s.data, why.data); if (e) return { ok: false, message: t(e) };
  if (x.task.status === s.data && s.data !== "blocked") return { ok: true, message: t("task.toast.same") };
  const ops = await writeWithEvents.update(ctx, "tasks", x.task.id, { status: s.data, blockedReason: s.data === "blocked" ? why.data.trim() : "" }, { section: "tasks", unitId: x.parent.unitId });
  after(async () => {
    const cs = await db.select({ p: taskCollaborators.personId }).from(taskCollaborators).where(and(eq(taskCollaborators.orgId, ctx.org.id), eq(taskCollaborators.taskId, x.task.id)));
    await notify(ctx.org.id, [x.task.ownerId, ...cs.map((c) => c.p)], "task", { title: t("task.n.status", { who: ctx.me.name, title: x.task.title, status: t(`task.status.${s.data}`) }), body: why.data.trim(), link: x.parent.link }, ctx.me.id);
  });
  return { ok: true, message: t(`task.toast.${s.data}`, { title: x.task.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Change a task's title, owner or due date. */
export async function updateTask(slug: string, id: string, input: z.input<typeof AddInput>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = AddInput.safeParse(input); if (!v.success) return { ok: false, message: t("task.err.title") };
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditTask(ctx.actor, x.task, x.parent.manages)) return refuse(ctx, x.parent, "edit");
  if (v.data.ownerId && !(await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, v.data.ownerId))))[0]) return { ok: false, message: t("okrEdit.err.invalid") };
  const ops = await writeWithEvents.update(ctx, "tasks", x.task.id, { title: v.data.title, ...(v.data.ownerId !== undefined ? { ownerId: v.data.ownerId } : {}), ...(v.data.dueOn !== undefined ? { dueOn: v.data.dueOn } : {}) }, { section: "tasks", unitId: x.parent.unitId });
  return { ok: true, message: t("task.toast.saved", { title: v.data.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** Delete a task (after a confirm). Undo brings it back. */
export async function deleteTask(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditTask(ctx.actor, x.task, x.parent.manages)) return refuse(ctx, x.parent, "delete");
  const ops = await writeWithEvents.remove(ctx, "tasks", x.task.id, [], { section: "tasks", unitId: x.parent.unitId });
  return { ok: true, message: t("task.toast.deleted", { title: x.task.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** AC75: take a task (assign it to me). People in the owning or a contributing team may; the previous owner hears about it. Undo hands it back. */
export async function takeTask(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (x.task.ownerId === ctx.me.id) return { ok: true, message: t("task.toast.taken", { title: x.task.title }) };
  if (!canTakeTask(ctx.actor, x.task, x.parent.works)) return refuse(ctx, x.parent, "take");
  const ops = await writeWithEvents.update(ctx, "tasks", x.task.id, { ownerId: ctx.me.id }, { section: "tasks", unitId: x.parent.unitId });
  after(async () => { await notify(ctx.org.id, [x.task.ownerId], "task", { title: t("task.n.taken", { who: ctx.me.name, title: x.task.title }), link: x.parent.link }, ctx.me.id); });
  return { ok: true, message: t("task.toast.taken", { title: x.task.title }), undo: signUndo({ kind: "ops", ops }) };
}

/** F19 Work together: anyone with access joins a task as a collaborator, and leaves it again. Undo reverses either. */
export async function joinTask(slug: string, id: string, join: boolean): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (!canJoinTask(ctx.actor)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const [row] = await db.select().from(taskCollaborators).where(and(eq(taskCollaborators.orgId, ctx.org.id), eq(taskCollaborators.taskId, x.task.id), eq(taskCollaborators.personId, ctx.me.id)));
  if (join === !!row) return { ok: true, message: t(join ? "task.toast.joined" : "task.toast.left", { title: x.task.title }) };
  const meta = { section: "tasks", unitId: x.parent.unitId };
  const ops = join
    ? (await writeWithEvents.insert(ctx, "taskCollaborators", { taskId: x.task.id, personId: ctx.me.id }, meta)).undo
    : await writeWithEvents.remove(ctx, "taskCollaborators", row!.id, [], meta);
  return { ok: true, message: t(join ? "task.toast.joined" : "task.toast.left", { title: x.task.title }), undo: signUndo({ kind: "ops", ops }) };
}
