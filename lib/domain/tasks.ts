// Tasks (F19): the light work items under an initiative, or under a key result for small actions.
// Statuses, counts for initiatives (calculated, never typed in), grouping for the Tasks tab and the Show switch levels.
import type { Actor } from "./permissions";

export const TASK_STATUSES = ["todo", "doing", "blocked", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
/** The Tasks tab order (w-side-initiative-tasks): what needs help first, done last. */
export const TASK_GROUPS: TaskStatus[] = ["blocked", "doing", "todo", "done"];

export type TaskLike = { status: TaskStatus; initiativeId?: string | null; keyResultId?: string | null; dueOn?: string | null };

/** AC57: a task has exactly one parent, an initiative or a key result. */
export const oneParent = (t: { initiativeId?: string | null; keyResultId?: string | null }) => !!t.initiativeId !== !!t.keyResultId;

/** AC58: an initiative's counts, calculated from its tasks. Open = not done (blocked ones included). */
export function taskCounts(ts: TaskLike[]): { open: number; done: number; blocked: number; total: number } {
  const done = ts.filter((t) => t.status === "done").length;
  return { open: ts.length - done, done, blocked: ts.filter((t) => t.status === "blocked").length, total: ts.length };
}

/** Blocked needs a reason (a help request comes with slice 62). Null = fine, else the string key. */
export function taskStatusError(status: TaskStatus, reason: string): string | null {
  return status === "blocked" && reason.trim().length < 3 ? "task.err.reason" : null;
}

/** The default due date of a quick-added task: a week from today (YYYY-MM-DD). */
export const defaultDue = (today: string) => new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);

/** Overdue: not done and due before today. */
export const taskOverdue = (t: TaskLike, today: string) => t.status !== "done" && !!t.dueOn && t.dueOn < today;

const readOnly = (a: Actor) => !!a.viewer || !!a.commenter;

/**
 * F13 "Edit, hand over or delete a task": its owner or creator, or whoever manages its parent
 * (for an initiative: admins, the CEO, the owning unit's lead and the initiative owner; for a key result: its editors).
 * Read-only people (board viewers, commenters) never do.
 */
export const canEditTask = (a: Actor, t: { ownerId: string | null; createdBy?: string | null }, managesParent: boolean) =>
  !readOnly(a) && (managesParent || (!!t.ownerId && t.ownerId === a.personId) || (!!t.createdBy && t.createdBy === a.personId));
/** F13 "Add a task": on an initiative, people in its owning or a contributing unit (`works`, see `worksOnInitiative`); on a key result, anyone who can change things (AC57). */
export const canAddTask = (a: Actor, works = true) => !readOnly(a) && works;
/** F13 "Take a task (assign to me)": people who work on the parent, when the task is not theirs already (AC75). */
export const canTakeTask = (a: Actor, t: { ownerId: string | null }, works: boolean) => !readOnly(a) && works && t.ownerId !== a.personId;
/** F13 "Complete a task" (any status change): who may edit it, or someone in the owning or a contributing unit who collaborates on it (AC75). */
export const canSetTaskStatus = (a: Actor, t: { ownerId: string | null; createdBy?: string | null }, managesParent: boolean, works: boolean, collaboratorIds: string[]) =>
  canEditTask(a, t, managesParent) || (!readOnly(a) && works && collaboratorIds.includes(a.personId));

/** Joining a task as a collaborator (F19 Work together, AC93): anyone with access who is not read-only. */
export const canJoinTask = (a: Actor) => !readOnly(a);

/** AC93: the teams that may work on an initiative's tasks, for the refusal message ("Sales, Legal or Security"). */
export function teamList(names: string[], or: string): string {
  const n = [...new Set(names.filter(Boolean))];
  return n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} ${or} ${n[n.length - 1]}`;
}

/** Levels of the Show switch (F19, AC59) and each page's default. */
export const LEVELS = ["objectives", "krs", "initiatives", "tasks"] as const;
export type Level = (typeof LEVELS)[number];
export const PAGE_LEVELS: Record<string, Level[]> = { execution: ["objectives", "krs"], "strategy.company": ["objectives", "krs"], teamOkrs: ["objectives", "krs"], teamWork: ["initiatives", "tasks"], "strategy.initiatives": ["initiatives"], "settings.templates": ["objectives", "krs", "initiatives", "tasks"], planning: ["objectives", "krs"], close: ["objectives", "krs"], home: ["objectives", "krs"] };
/** Levels a page offers in its Show switch (pages keep their purpose); every level unless listed. */
export const PAGE_OFFERS: Record<string, Level[]> = { "strategy.initiatives": ["initiatives", "tasks"] };

/** The levels saved for a page: only known ones, at least one; else the page default. */
export function levelsOf(saved: unknown, page: string): Level[] {
  const def = PAGE_LEVELS[page] ?? ["objectives", "krs"];
  if (!Array.isArray(saved)) return def;
  const ok = (PAGE_OFFERS[page] ?? LEVELS).filter((l) => saved.includes(l));
  return ok.length ? ok : def;
}

/** Levels next to each other nest as a tree; a lower level without its parent lists flat, with what it belongs to (AC59). */
export const nests = (levels: Level[], child: Level) => {
  const i = LEVELS.indexOf(child);
  return i > 0 && levels.includes(LEVELS[i - 1]!);
};
