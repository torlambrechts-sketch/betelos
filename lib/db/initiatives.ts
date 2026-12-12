import "server-only";
// Initiatives (F4): Strategy › Initiatives list and workload, and the "Work" a key result links to.
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { initiatives, krInitiatives, keyResults, objectives, comments, initiativeUpdates } from "@/db/schema";
import { canSeeObjective } from "@/lib/domain/visibility";
import type { Ctx } from "./context";
import { getUnits, getPeople } from "./queries";
import { completion, canManageInitiative, canPostInitiativeUpdate, canEditInitiativeUpdate, canManageInitiativeTeams, worksOnInitiative, teamTaskCounts, workload, capacityOf, capacityTone } from "@/lib/domain/initiatives";
import { threads } from "@/lib/domain/discussion";
import { canAddTask, teamList } from "@/lib/domain/tasks";
import { contribByInitiative } from "./initiativeTeams";
import { isTeam } from "@/lib/domain/teams";
import { fill } from "@/lib/domain/format";
import { allTasks, countsByInitiative, taskRows, type TaskRow } from "./tasks";
import { helpRowsFor, type HelpRow } from "./helpRequests";
import type { ThreadRow } from "@/components/betelos/home/types";

export type InitiativeRow = {
  id: string; title: string; brief: string; unitId: string; unitName: string; owner: { id: string; name: string; initials: string; color: string } | null;
  status: (typeof initiatives.$inferSelect)["status"]; tasksOpen: number; tasksDone: number; tasksBlocked: number; plannedHours: number; spentHours: number;
  milestone: string; milestoneDate: string | null; done: number; krs: { id: string; title: string; unitId: string }[]; canManage: boolean;
  /** F19: its tasks, in list order (counts above are calculated from them). */
  tasks: TaskRow[]; canAddTask: boolean;
  /** F19: help requests about the initiative itself (requests about a task sit on the task). */
  help: HelpRow[];
  /** F19 / AC66: updates, newest first, and whether I may post one (F13). */
  updates: UpdateRow[]; canPostUpdate: boolean;
  /** F20 (AC74): contributing teams with their contact, what they deliver and their tasks done / open; who may add or remove them. */
  teams: ContribTeam[]; canManageTeams: boolean;
  /** AC93: when I may not add tasks, the note naming the teams who can. */
  who: string;
};
export type ContribTeam = { id: string; unitId: string; name: string; contact: { id: string; name: string; initials: string; color: string } | null; delivers: string; done: number; open: number };
/** The choices of the Add contributing team form (teams other than the owning one, and people by home team). */
export type TeamChoices = { teams: { value: string; label: string }[]; people: { value: string; label: string; unitId: string | null }[] };

export type UpdateRow = { id: string; initiativeId: string; author: { name: string; initials: string; color: string } | null; text: string; helpNeeded: string; atLabel: string; at: number; canEdit: boolean };

const dayLabel = (d: Date) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export async function initiativeRows(ctx: Ctx, ids?: string[]): Promise<InitiativeRow[]> {
  const [rows, links, units, people, krs, raw] = await Promise.all([
    db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, ctx.org.id), ids ? inArray(initiatives.id, ids.length ? ids : ["-"]) : undefined)),
    db.select().from(krInitiatives).where(eq(krInitiatives.orgId, ctx.org.id)),
    getUnits(ctx.org.id), getPeople(ctx.org.id),
    db.select({ id: keyResults.id, title: keyResults.title, unitId: keyResults.unitId, objectiveId: keyResults.objectiveId }).from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, ctx.org.id))),
    allTasks(ctx),
  ]);
  const contrib = await contribByInitiative(ctx);
  const ups = await db.select().from(initiativeUpdates).where(eq(initiativeUpdates.orgId, ctx.org.id)).orderBy(desc(initiativeUpdates.createdAt));
  // AC58: open, done and blocked counts come from the tasks, never typed in.
  const counts = countsByInitiative(raw);
  const mine = raw.filter((x) => x.initiativeId && rows.some((r) => r.id === x.initiativeId));
  const managed = new Set(rows.filter((r) => canManageInitiative(ctx.actor, r)).map((r) => r.id));
  const [trows, help] = await Promise.all([taskRows(ctx, mine, (x) => managed.has(x.initiativeId!)), helpRowsFor(ctx, { initiativeIds: rows.map((r) => r.id) })]);
  // AC15: key results of objectives the viewer cannot see (private ones) are left out of the linked list.
  const objs = await db.select().from(objectives).where(eq(objectives.orgId, ctx.org.id));
  const seen = new Set(objs.filter((o) => canSeeObjective(ctx.actor, o, units)).map((o) => o.id));
  const visible = krs.filter((k) => seen.has(k.objectiveId));
  const person = (id: string | null) => { const p = people.find((x) => x.id === id); return p ? { id: p.id, name: p.name, initials: p.initials, color: p.color } : null; };
  const cu = (id: string) => (contrib.get(id) ?? []).map((c) => c.unitId);
  const uname = (id: string) => units.find((u) => u.id === id)?.name ?? "";
  return rows.sort((a, b) => a.title.localeCompare(b.title)).map((i) => {
    const c = counts.get(i.id) ?? { open: 0, done: 0, blocked: 0, total: 0 };
    return {
    id: i.id, title: i.title, brief: i.brief, unitId: i.unitId, unitName: units.find((u) => u.id === i.unitId)?.name ?? "", owner: person(i.ownerId),
    status: i.status, tasksOpen: c.open, tasksDone: c.done, tasksBlocked: c.blocked, plannedHours: i.plannedHours, spentHours: i.spentHours,
    milestone: i.milestone, milestoneDate: i.milestoneDate, done: Math.round(completion({ status: i.status, tasksOpen: c.open, tasksDone: c.done }) * 100),
    krs: links.filter((l) => l.initiativeId === i.id).map((l) => visible.find((k) => k.id === l.keyResultId)).filter((k) => !!k).map((k) => ({ id: k.id, title: k.title, unitId: k.unitId })),
    canManage: !ctx.actor.viewer && canManageInitiative(ctx.actor, i), canAddTask: canAddTask(ctx.actor, worksOnInitiative(ctx.actor, i, cu(i.id))),
    tasks: trows.filter((x) => x.initiativeId === i.id), help: help.get(i.id) ?? [],
    updates: ups.filter((u) => u.initiativeId === i.id).map((u) => ({ id: u.id, initiativeId: u.initiativeId, author: person(u.authorId), text: u.text, helpNeeded: u.helpNeeded, atLabel: dayLabel(u.createdAt), at: +u.createdAt, canEdit: canEditInitiativeUpdate(ctx.actor, u) })),
    canPostUpdate: canPostInitiativeUpdate(ctx.actor, i, cu(i.id)),
    teams: (contrib.get(i.id) ?? []).map((c) => ({ id: c.id, unitId: c.unitId, name: uname(c.unitId), contact: person(c.contactId), delivers: c.delivers,
      ...teamTaskCounts(raw.filter((x) => x.initiativeId === i.id), (pid) => people.find((p) => p.id === pid)?.homeUnitId, c.unitId) })),
    canManageTeams: canManageInitiativeTeams(ctx.actor, i),
    who: fill(ctx.t["task.who"] ?? "", { teams: teamList([uname(i.unitId), ...cu(i.id).map(uname)], ctx.t["word.or"] ?? "or") }),
  };
  });
}

/** Strategy › Initiatives › Workload: each person's open linked work. */
export async function workloadRows(ctx: Ctx, rows: InitiativeRow[]) {
  const people = await getPeople(ctx.org.id);
  return workload(rows.map((r) => ({ ownerId: r.owner?.id ?? null, status: r.status, plannedHours: r.plannedHours, spentHours: r.spentHours, krs: r.krs.length })))
    .map((w) => { const p = people.find((x) => x.id === w.personId)!; return { ...w, id: w.personId, person: { id: p.id, name: p.name, initials: p.initials, color: p.color } }; });
}

/** The initiative threads (F4: shown in the initiative and in the key result side window). */
export async function initiativeThreads(ctx: Ctx, ids: string[], on: "initiative" | "period" | "task" | "map" = "initiative"): Promise<Record<string, ThreadRow[]>> {
  if (!ids.length) return {};
  const [cms, people] = await Promise.all([db.select().from(comments).where(and(eq(comments.orgId, ctx.org.id), eq(comments.on, on), inArray(comments.entityId, ids))), getPeople(ctx.org.id)]);
  const p = (id: string | null) => { const x = people.find((y) => y.id === id); return x ? { id: x.id, name: x.name, initials: x.initials, color: x.color } : null; };
  const day = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const reply = (c: (typeof cms)[number]) => ({ id: c.id, author: p(c.authorId), body: c.body, atLabel: day(c.createdAt) });
  return Object.fromEntries(ids.map((id) => [id, threads(cms.filter((c) => c.entityId === id)).map((c) => ({ ...reply(c), kind: c.kind, resolved: !!c.resolvedAt, replies: c.replies.map(reply) }))]));
}

/** Everything Strategy › Initiatives shows: the list, the workload, threads, and the units the actor may add initiatives to. */
export async function initiativesPage(ctx: Ctx) {
  const rows = await initiativeRows(ctx);
  const [work, threadsById, units] = await Promise.all([workloadRows(ctx, rows), initiativeThreads(ctx, rows.map((r) => r.id)), getUnits(ctx.org.id)]);
  const may = ctx.actor.viewer ? [] : units.filter((u) => ctx.actor.isAdmin || ctx.actor.leadOf.includes(u.id));
  // Capacity (F4): planned hours of each team's open initiatives against what the team can give in a 13-week period.
  const capacity = units.filter((u) => rows.some((r) => r.unitId === u.id)).map((u) => {
    const planned = rows.filter((r) => r.unitId === u.id && r.status !== "done").reduce((a, r) => a + r.plannedHours, 0);
    const cap = capacityOf({ capacityHours: u.capacityHours, headcount: u.memberCount }, 13);
    return { id: u.id, name: u.name, planned, capacity: cap, tone: capacityTone(planned, cap) };
  });
  return { rows, work, threads: threadsById, capacity, units: may.map((u) => ({ value: u.id, label: u.name })) };
}

/** What the Show switch adds below key results (AC59): their linked initiatives (with tasks) and the key results' own tasks. */
export type OutlineWork = { initiatives: InitiativeRow[]; krTasks: TaskRow[]; threads: Record<string, ThreadRow[]> };
export async function outlineWork(ctx: Ctx, krs: { id: string; canEdit?: boolean }[]): Promise<OutlineWork> {
  const ids = new Set(krs.map((k) => k.id));
  const [links, raw] = await Promise.all([db.select().from(krInitiatives).where(eq(krInitiatives.orgId, ctx.org.id)), allTasks(ctx)]);
  const initIds = [...new Set(links.filter((l) => ids.has(l.keyResultId)).map((l) => l.initiativeId))];
  const editable = new Set(krs.filter((k) => k.canEdit).map((k) => k.id));
  const [initiatives, krTasks, threads] = await Promise.all([
    initiativeRows(ctx, initIds),
    taskRows(ctx, raw.filter((x) => x.keyResultId && ids.has(x.keyResultId)), (x) => editable.has(x.keyResultId!)),
    initiativeThreads(ctx, initIds),
  ]);
  return { initiatives, krTasks, threads };
}

/** F20: choices for the Add contributing team form — every team (units under the top) and people with their home team. */
export async function teamChoices(ctx: Ctx): Promise<TeamChoices> {
  const [units, people] = await Promise.all([getUnits(ctx.org.id), getPeople(ctx.org.id)]);
  return {
    teams: units.filter(isTeam).sort((a, b) => a.name.localeCompare(b.name)).map((u) => ({ value: u.id, label: u.name })),
    people: people.slice().sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ value: p.id, label: p.name, unitId: p.homeUnitId ?? null })),
  };
}
