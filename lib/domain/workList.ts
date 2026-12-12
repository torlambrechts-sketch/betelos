// Follow-up and Help wanted lists (F19, F20): which group each task and help request sits in, and in what order.
import { helpSide } from "./helpRequests";

type Help = { status: string; overdue: boolean; since: string; from: { id: string } | null; toUnitId: string | null; toPersonId: string | null; about: { unitId: string } };
type Task = { status: string; overdue: boolean; dueOn: string | null; ownerId: string | null; about: { unitId: string } };

const STATUS_RANK: Record<string, number> = { open: 0, accepted: 1, done: 2 };
/** Help requests: Open first (overdue before the rest), then Accepted, then Done; oldest first within. */
export const helpOrder = (a: Help, b: Help) =>
  (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3) || Number(b.overdue) - Number(a.overdue) || a.since.localeCompare(b.since);
/** Tasks: overdue first, then open before done, then by due day (no due day last). */
export const taskOrder = (a: Task, b: Task) =>
  Number(b.overdue) - Number(a.overdue) || Number(a.status === "done") - Number(b.status === "done") || (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999");

/** F20 Help wanted: requests to the team (open or accepted) and from it (open, accepted or done). */
export function teamHelp<H extends Help>(helps: H[], teamIds: string[], teamPeople: string[]) {
  const side = (h: H) => helpSide({ toUnitId: h.toUnitId, toPersonId: h.toPersonId, fromUnitId: h.about.unitId }, teamIds, teamPeople);
  return {
    to: helps.filter((h) => side(h) === "to" && h.status !== "done").sort(helpOrder),
    from: helps.filter((h) => side(h) === "from").sort(helpOrder),
  };
}

/** Follow-up › For me: my tasks, help requests to me and my teams, help requests I sent. */
export function forMe<T extends Task, H extends Help>(tasks: T[], helps: H[], me: string, myUnitIds: string[]) {
  return {
    tasks: tasks.filter((x) => x.ownerId === me).sort(taskOrder),
    toMe: helps.filter((h) => h.from?.id !== me && (h.toPersonId === me || (!!h.toUnitId && myUnitIds.includes(h.toUnitId)))).sort(helpOrder),
    sent: helps.filter((h) => h.from?.id === me).sort(helpOrder),
  };
}

/** Follow-up › All: tasks and help requests grouped by the team they belong to, teams in the given order. */
export function byTeam<T extends Task, H extends Help>(tasks: T[], helps: H[], teamOrder: string[]) {
  const ids = [...new Set([...tasks.map((x) => x.about.unitId), ...helps.map((h) => h.about.unitId)])].sort((a, b) => teamOrder.indexOf(a) - teamOrder.indexOf(b));
  return ids.map((id) => ({ unitId: id, tasks: tasks.filter((x) => x.about.unitId === id).sort(taskOrder), helps: helps.filter((h) => h.about.unitId === id).sort(helpOrder) }));
}
