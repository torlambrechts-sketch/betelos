import "server-only";
// Tasks (F19): rows for the initiative Tasks tab, the key result Work tab and the Show switch tree, and counts per initiative.
import { and, eq, asc, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { tasks, taskCollaborators, initiatives } from "@/db/schema";
import { contribByInitiative } from "./initiativeTeams";
import { worksOnInitiative } from "@/lib/domain/initiatives";
import type { Ctx } from "./context";
import { getPeople } from "./queries";
import { helpRowsFor, type HelpRow } from "./helpRequests";
import { initiativeThreads } from "./initiatives";
import type { ThreadRow } from "@/components/betelos/home/types";
import { canEditTask, canJoinTask, canSetTaskStatus, canTakeTask, taskCounts, taskOverdue, type TaskStatus } from "@/lib/domain/tasks";

export type TaskRow = {
  id: string; title: string; status: TaskStatus; blockedReason: string; dueOn: string | null; dueLabel: string; overdue: boolean;
  owner: { id: string; name: string; initials: string; color: string } | null; initiativeId: string | null; keyResultId: string | null; canEdit: boolean;
  /** F13/F20 (AC75): change its status (tick to complete), and take it (assign to me). */
  canStatus: boolean; canTake: boolean;
  /** F19 Work together: people who joined, whether I did, and whether I may. */
  collaborators: string[]; joined: boolean; canJoin: boolean;
  /** F19: help requests about the task, and its discussion thread (AC64). */
  help: HelpRow[]; threads: ThreadRow[];
};
export type TaskCount = { open: number; done: number; blocked: number; total: number };

/** Every task in the organisation, in list order. */
export const allTasks = (ctx: Ctx) => db.select().from(tasks).where(eq(tasks.orgId, ctx.org.id)).orderBy(asc(tasks.sort), asc(tasks.createdAt));
type Raw = Awaited<ReturnType<typeof allTasks>>[number];

/** Counts per initiative (AC58), calculated from its tasks. */
export function countsByInitiative(raw: Raw[]): Map<string, TaskCount> {
  const by = new Map<string, Raw[]>();
  for (const x of raw) if (x.initiativeId) by.set(x.initiativeId, [...(by.get(x.initiativeId) ?? []), x]);
  return new Map([...by].map(([id, ts]) => [id, taskCounts(ts)]));
}

/** Rows for display. `manages(task)` says whether the actor manages the task's parent (initiative managers, key result editors). */
export async function taskRows(ctx: Ctx, raw: Raw[], manages: (x: Raw) => boolean): Promise<TaskRow[]> {
  const ids = raw.map((x) => x.id);
  const initIds = [...new Set(raw.map((x) => x.initiativeId).filter((x): x is string => !!x))];
  const [people, collabs, help, threads, inits, contrib] = await Promise.all([getPeople(ctx.org.id), raw.length ? db.select().from(taskCollaborators).where(and(eq(taskCollaborators.orgId, ctx.org.id), inArray(taskCollaborators.taskId, ids))) : [],
    helpRowsFor(ctx, { taskIds: ids }), initiativeThreads(ctx, ids, "task"),
    initIds.length ? db.select({ id: initiatives.id, unitId: initiatives.unitId, ownerId: initiatives.ownerId }).from(initiatives).where(and(eq(initiatives.orgId, ctx.org.id), inArray(initiatives.id, initIds))) : [],
    contribByInitiative(ctx)]);
  // F13/F20: on an initiative, the owning and contributing teams work on its tasks; on a key result, anyone who can change things.
  const works = new Map(inits.map((i) => [i.id, worksOnInitiative(ctx.actor, i, (contrib.get(i.id) ?? []).map((c) => c.unitId))]));
  const worksOn = (x: Raw) => (x.initiativeId ? works.get(x.initiativeId) ?? false : true);
  const today = new Date().toISOString().slice(0, 10);
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return raw.map((x) => {
    const p = people.find((y) => y.id === x.ownerId);
    return {
      id: x.id, title: x.title, status: x.status, blockedReason: x.blockedReason, dueOn: x.dueOn, dueLabel: x.dueOn ? day(x.dueOn) : "", overdue: taskOverdue(x, today),
      owner: p ? { id: p.id, name: p.name, initials: p.initials, color: p.color } : null, initiativeId: x.initiativeId, keyResultId: x.keyResultId,
      canEdit: canEditTask(ctx.actor, x, manages(x)),
      canStatus: canSetTaskStatus(ctx.actor, x, manages(x), worksOn(x), collabs.filter((c) => c.taskId === x.id).map((c) => c.personId)),
      canTake: canTakeTask(ctx.actor, x, worksOn(x)),
      collaborators: collabs.filter((c) => c.taskId === x.id).map((c) => people.find((y) => y.id === c.personId)?.name ?? "").filter(Boolean),
      joined: collabs.some((c) => c.taskId === x.id && c.personId === ctx.me.id), canJoin: canJoinTask(ctx.actor) && x.ownerId !== ctx.me.id,
      help: help.get(x.id) ?? [], threads: threads[x.id] ?? [],
    };
  });
}

/** One parent's tasks (and whether the actor manages it). */
export async function tasksOf(ctx: Ctx, parent: { initiativeId?: string; keyResultId?: string }, manages: boolean): Promise<TaskRow[]> {
  const col = parent.initiativeId ? tasks.initiativeId : tasks.keyResultId;
  const raw = await db.select().from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(col, (parent.initiativeId ?? parent.keyResultId)!))).orderBy(asc(tasks.sort), asc(tasks.createdAt));
  return taskRows(ctx, raw, () => manages);
}
