import "server-only";
// Help requests and tasks as lists (F19, F20): the team page's Help wanted tab (AC79) and Follow-up (For me, All).
import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { helpRequests, initiatives } from "@/db/schema";
import type { Ctx } from "./context";
import { load, periodPick } from "./home";
import { allTasks } from "./tasks";
import { getMemberships, getMembers } from "./queries";
import { initiativeRows, initiativeThreads } from "./initiatives";
import { canAcceptHelp, canDeclineHelp, canWithdrawHelp, canFinishHelp, canOfferHelp, canAcceptOffer, canRemindHelp, helpOverdue, type HelpStatus } from "@/lib/domain/helpRequests";
import { taskOverdue, canAddTask, type TaskStatus } from "@/lib/domain/tasks";
import { teamHelp, forMe, byTeam } from "@/lib/domain/workList";
import { descendantIds, treeOrder } from "@/lib/domain/units";
import type { P } from "@/components/betelos/home/types";

type D = Awaited<ReturnType<typeof load>>;
type About = { kind: "kr" | "initiative" | "task"; title: string; unitId: string; open: string };

export type HelpItem = {
  id: string; text: string; about: About; from: P | null; fromUnit: string; to: string; toUnitId: string | null; toPersonId: string | null;
  status: HelpStatus; helper: string | null; helperId: string | null; at: number; offeredBy: string | null; overdue: boolean; since: string; sinceLabel: string;
  canAccept: boolean; canDecline: boolean; canOffer: boolean; canAcceptOffer: boolean; canRemind: boolean; canWithdraw: boolean; canFinish: boolean;
};
export type TaskItem = { id: string; title: string; about: About; owner: P | null; ownerId: string | null; dueOn: string | null; dueLabel: string; overdue: boolean; status: TaskStatus };

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const day = (d: Date) => new Date(d).toISOString().slice(0, 10);

/** What each key result, initiative and task is (title, unit, what a row opens). Key results only when visible and in the period (`d`). */
async function aboutMap(ctx: Ctx, d: D) {
  const [inits, ts] = await Promise.all([db.select().from(initiatives).where(and(eq(initiatives.orgId, ctx.org.id), isNull(initiatives.deletedAt))), allTasks(ctx)]);
  const m = new Map<string, About>();
  for (const k of d.krs) m.set(k.id, { kind: "kr", title: k.title, unitId: k.unitId, open: `kr:${k.id}` });
  for (const i of inits) m.set(i.id, { kind: "initiative", title: i.title, unitId: i.unitId, open: `init:${i.id}` });
  for (const x of ts) { const p = m.get((x.initiativeId ?? x.keyResultId)!); if (p) m.set(x.id, { kind: "task", title: x.title, unitId: p.unitId, open: p.open }); }
  return { m, ts };
}

/** Every help request I can see (withdrawn and declined ones drop out), oldest first. */
export type { About };
export async function helpItems(ctx: Ctx, d: D): Promise<HelpItem[]> {
  const [{ m }, rows, ms] = await Promise.all([aboutMap(ctx, d), db.select().from(helpRequests).where(and(eq(helpRequests.orgId, ctx.org.id), ne(helpRequests.status, "withdrawn"), ne(helpRequests.status, "declined"))).orderBy(helpRequests.createdAt), getMemberships(ctx.org.id, ctx.me.id)]);
  const mine = [...new Set([...ms.map((x) => x.unitId), ...ctx.actor.leadOf])];
  const today = day(new Date());
  return rows.flatMap((r) => {
    const about = m.get((r.taskId ?? r.initiativeId ?? r.keyResultId)!);
    if (!about) return [];
    const since = day(r.createdAt);
    return [{
      id: r.id, text: r.text, about, from: d.p(r.fromPersonId), fromUnit: d.unitById.get(about.unitId)?.name ?? "",
      to: r.toUnitId ? d.unitById.get(r.toUnitId)?.name ?? "" : d.p(r.toPersonId)?.name ?? "", toUnitId: r.toUnitId, toPersonId: r.toPersonId,
      status: r.status, helper: d.p(r.acceptedById)?.name ?? null, helperId: r.acceptedById, at: r.createdAt.getTime(), offeredBy: d.p(r.offeredById)?.name ?? null, overdue: helpOverdue(r, since, today), since, sinceLabel: dayLabel(since),
      canAccept: canAcceptHelp(ctx.actor, r, mine), canDecline: canDeclineHelp(ctx.actor, r, mine), canOffer: canOfferHelp(ctx.actor, r, mine), canAcceptOffer: canAcceptOffer(ctx.actor, r),
      canRemind: canRemindHelp(ctx.actor, r, about.unitId), canWithdraw: canWithdrawHelp(ctx.actor, r), canFinish: canFinishHelp(ctx.actor, r),
    }];
  });
}

/** Every task on a visible key result of the period or on an initiative. */
export async function taskItems(ctx: Ctx, d: D): Promise<TaskItem[]> {
  const { m, ts } = await aboutMap(ctx, d);
  const today = day(new Date());
  return ts.flatMap((x) => {
    const about = m.get((x.initiativeId ?? x.keyResultId)!);
    return about ? [{ id: x.id, title: x.title, about, owner: d.p(x.ownerId), ownerId: x.ownerId, dueOn: x.dueOn, dueLabel: x.dueOn ? dayLabel(x.dueOn) : "", overdue: taskOverdue(x, today), status: x.status }] : [];
  });
}

/** The key results and initiatives these rows open, for the page's side windows. */
async function drawers(ctx: Ctx, d: D, items: { about: About }[]) {
  const krIds = new Set(items.filter((x) => x.about.kind !== "initiative" && x.about.open.startsWith("kr:")).map((x) => x.about.open.slice(3)));
  const initIds = [...new Set(items.filter((x) => x.about.open.startsWith("init:")).map((x) => x.about.open.slice(5)))];
  const inits = initIds.length ? await initiativeRows(ctx, initIds) : [];
  return { krs: d.krs.filter((k) => krIds.has(k.id)).map(d.row), initiatives: inits, threads: inits.length ? await initiativeThreads(ctx, initIds) : {} };
}

/** Team page › Help wanted (F20, AC79): requests to the team (or its people) and from it. */
export async function teamHelpList(ctx: Ctx, teamId: string, periodId?: string) {
  const d = await load(ctx, periodId);
  const teamIds = descendantIds(d.units, teamId);
  const people = (await getMembers(ctx.org.id, teamIds)).map((m) => m.personId);
  const lead = d.unitById.get(teamId)?.leadId;
  const { to, from } = teamHelp(await helpItems(ctx, d), teamIds, [...people, ...(lead ? [lead] : [])]);
  return { to, from, ...(await drawers(ctx, d, [...to, ...from])) };
}

/** Follow-up (F19): For me groups (my tasks, to me and my teams, sent by me) or All grouped by team; a team picker narrows to one team. */
export async function followUpWork(ctx: Ctx, mine: boolean, periodId?: string, teamId?: string) {
  const d = await load(ctx, periodId);
  const [helps, tasks, ms] = await Promise.all([helpItems(ctx, d), taskItems(ctx, d), getMemberships(ctx.org.id, ctx.me.id)]);
  const inTeam = <X extends { about: About }>(xs: X[]) => (teamId ? xs.filter((x) => descendantIds(d.units, teamId).includes(x.about.unitId)) : xs);
  const myUnits = [...new Set([...ms.map((m) => m.unitId), ...ctx.actor.leadOf])];
  const order = treeOrder(d.units).map((u) => u.id);
  const groups = mine
    ? (() => { const g = forMe(inTeam(tasks), inTeam(helps), ctx.me.id, myUnits); return [{ id: "tasks", label: ctx.t["work.myTasks"] ?? "", tasks: g.tasks, helps: [] }, { id: "toMe", label: ctx.t["work.toMe"] ?? "", tasks: [], helps: g.toMe }, { id: "sent", label: ctx.t["work.sent"] ?? "", tasks: [], helps: g.sent }]; })()
    : byTeam(inTeam(tasks), inTeam(helps), order).map((g) => ({ id: g.unitId, label: d.unitById.get(g.unitId)?.name ?? "", tasks: g.tasks, helps: g.helps }));
  const all = groups.flatMap((g) => [...g.tasks, ...g.helps]);
  // New task: the key results and initiatives a task may go on.
  const [inits] = await Promise.all([db.select({ id: initiatives.id, title: initiatives.title }).from(initiatives).where(and(eq(initiatives.orgId, ctx.org.id), isNull(initiatives.deletedAt)))]);
  return {
    groups, teams: groups.map((g) => g.label), period: periodPick(d), myTeams: myUnits.map((id) => d.unitById.get(id)).filter((u) => !!u).map((u) => ({ value: u!.id, label: u!.name })),
    parents: canAddTask(ctx.actor) ? [...d.krs.map((k) => ({ value: `kr:${k.id}`, label: `${ctx.t["help.kind.kr"]} · ${k.title}` })), ...inits.map((i) => ({ value: `init:${i.id}`, label: `${ctx.t["help.kind.initiative"]} · ${i.title}` }))] : [],
    kicker: [d.per?.label, mine ? ctx.me.name : ctx.org.name].filter(Boolean).join(" · "),
    ...(await drawers(ctx, d, all)),
  };
}
