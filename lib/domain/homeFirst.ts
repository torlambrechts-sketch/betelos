// Home: action first (F21). Rules behind the Needs you card, My work, What changed and the home visits; loaders in lib/db/homeFirst.ts.

const DAY = 86_400_000;

/** A Home tab as stored in `home_visits`: "company", "me" or "team:<unit id>". */
export const homeTab = (tab: "company" | "me" | "team", teamId?: string | null) => (tab === "team" ? `team:${teamId ?? ""}` : tab);

/**
 * AC85: a visit to a Home tab. What changed starts at the previous visit; a first visit shows the last 7 days.
 * Opening the tab again within 30 minutes (a refresh after acting) keeps the start, so the box does not empty itself while you work.
 */
export function nextVisit(row: { seenAt: number; sinceAt: number | null } | null, now: number): { seenAt: number; sinceAt: number | null; since: number } {
  if (!row) return { seenAt: now, sinceAt: null, since: now - 7 * DAY };
  const sinceAt = now - row.seenAt > 30 * 60_000 ? row.seenAt : row.sinceAt;
  return { seenAt: now, sinceAt, since: sinceAt ?? now - 7 * DAY };
}

export type WorkGroup = "overdue" | "today" | "week";
export const WORK_GROUPS: WorkGroup[] = ["overdue", "today", "week"];

/**
 * AC65: My work groups a person's open tasks (owned or collaborating) as Overdue · Today · This week (the next 7 days).
 * Done tasks leave the list, and so do tasks due later or with no due date (they stay in Follow-up). Within a group, the earliest due first.
 */
export function workGroups<T extends { status: string; dueOn: string | null }>(tasks: T[], today: string): { group: WorkGroup; tasks: T[] }[] {
  const week = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * DAY).toISOString().slice(0, 10);
  const of = (x: T): WorkGroup | null => (!x.dueOn ? null : x.dueOn < today ? "overdue" : x.dueOn === today ? "today" : x.dueOn <= week ? "week" : null);
  const open = tasks.filter((x) => x.status !== "done").sort((a, b) => (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999"));
  return WORK_GROUPS.map((group) => ({ group, tasks: open.filter((x) => of(x) === group) })).filter((g) => g.tasks.length > 0);
}

export type NeedsKind = "checkins" | "asks" | "decisions" | "overdue" | "blocked";
/** AC81: the cells of the Needs you card, in order: Company and Me, or a team (Needs us). */
export const NEEDS_KINDS = { person: ["checkins", "asks", "decisions", "overdue"], team: ["checkins", "asks", "blocked", "decisions"] } as const satisfies Record<string, NeedsKind[]>;

/** One cell: its count and the oldest item (the one waiting longest). Items carry `at` (ms, when it started waiting). */
export function needsCell<T extends { at: number }>(items: T[]): { count: number; oldest: T | null } {
  return { count: items.length, oldest: items.reduce<T | null>((o, x) => (!o || x.at < o.at ? x : o), null) };
}

/** AC81: the card reads "Nothing waits on you this week." when every count is 0. */
export const nothingWaits = (cells: { count: number }[]) => cells.every((c) => c.count === 0);

/** AC85: at most 5 rows, newest first. */
export function latest<T extends { at: number }>(rows: T[], since: number, n = 5): T[] {
  return rows.filter((r) => r.at > since).sort((a, b) => b.at - a.at).slice(0, n);
}
