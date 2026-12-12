import "server-only";
// Home, action first (F21): one loader for Home › Company, Home › Me and the team page Overview (w-home-company, w-home-me, w-team-overview).
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { homeVisits, initiativeTeams, taskCollaborators } from "@/db/schema";
import type { Ctx } from "./context";
import { load, myTeams, periodPick } from "./home";
import { helpItems, type HelpItem, type About } from "./workList";
import { allTasks } from "./tasks";
import { initiativeRows, initiativeThreads, outlineWork } from "./initiatives";
import { changesSince } from "./history";
import { updateFeed } from "./initiativeUpdates";
import { getMembers } from "./queries";
import { fill } from "@/lib/domain/format";
import { descendantIds, treeOrder } from "@/lib/domain/units";
import { homeTab, nextVisit, workGroups, needsCell, NEEDS_KINDS, type NeedsKind, type WorkGroup } from "@/lib/domain/homeFirst";
import { teamHelp } from "@/lib/domain/workList";
import { taskOverdue, canSetTaskStatus } from "@/lib/domain/tasks";
import { avgProgress, biggestMove, confidenceOf, confidenceSeries, confidenceTone, dueFor, formatValue, health, history, lastWeeks, worst, addWeeks } from "@/lib/domain/okr";
import type { Kr } from "@/lib/domain/okr";
import type { ObjectiveRow, Tile, TimelineRow, UnitLine, FeedRow, P } from "@/components/betelos/home/types";

type D = Awaited<ReturnType<typeof load>>;
export type HomeTab = "company" | "me" | "team";

/** What a Needs you cell does: open a side window, follow a link, answer a help request in place, or mark a task done in place. */
export type NeedsAction =
  | { type: "open"; label: string; open: string }
  | { type: "link"; label: string; href: string }
  | { type: "help"; help: HelpItem }
  | { type: "done"; label: string; taskId: string; more: { label: string; href: string } };
export type NeedsCell = { kind: NeedsKind; count: number; label: string; title: string | null; meta: string; action: NeedsAction | null };
export type MyTask = { id: string; title: string; about: About; dueLabel: string; overdue: boolean; status: string; helping: string | null; canStatus: boolean };
export type MyCheckIn = { krId: string; title: string; objective: string };
export type CheckInLine = { person: P; done: boolean; label: string };

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const stamp = (ms: number) => { const d = new Date(ms); return `${d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })} ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}`; };

/** AC85: record that the person opened this tab; returns where What changed starts. */
async function visit(ctx: Ctx, tab: string): Promise<{ since: number; first: boolean }> {
  const now = Date.now();
  const [row] = await db.select().from(homeVisits).where(and(eq(homeVisits.orgId, ctx.org.id), eq(homeVisits.personId, ctx.me.id), eq(homeVisits.tab, tab)));
  const next = nextVisit(row ? { seenAt: row.seenAt.getTime(), sinceAt: row.sinceAt?.getTime() ?? null } : null, now);
  const values = { seenAt: new Date(next.seenAt), sinceAt: next.sinceAt === null ? null : new Date(next.sinceAt) };
  // Bookkeeping, not a tracked change: no event and no Undo.
  if (row) await db.update(homeVisits).set(values).where(eq(homeVisits.id, row.id));
  else await db.insert(homeVisits).values({ orgId: ctx.org.id, personId: ctx.me.id, tab, ...values }).onConflictDoNothing();
  return { since: next.since, first: next.sinceAt === null };
}

/** AC83: the three answer tiles; the first carries the 8-week confidence sparkline. */
function tiles(d: D, ks: Kr[], o: { me?: boolean; krsHref: string; t: (k: string, v?: Record<string, string | number>) => string }): Tile[] {
  const { ci, week } = d, { t } = o;
  const h = health(ks, ci, week);
  const conf = confidenceOf(ks, ci, week), prev = confidenceOf(ks, ci, addWeeks(week, -1));
  const trend = prev === null || conf === null || conf === prev ? t("home.a.unchanged") : conf > prev ? t("home.a.up", { n: conf - prev }) : t("home.a.down", { n: prev - conf });
  const move = biggestMove(ks, ci, week), bad = worst(ks, ci, week);
  const badRow = bad ? d.row(bad) : null;
  const moveText = (() => {
    if (!move) return "";
    const [now, before] = history(move.kr.id, ci, week);
    const diff = (now?.value ?? 0) - (before?.value ?? move.kr.startValue);
    return `${diff < 0 ? "−" : "+"}${formatValue(Math.abs(diff), move.kr.format)}`;
  })();
  const updated = ks.filter((k) => ci.some((c) => c.keyResultId === k.id && c.week === week)).length;
  const spark = confidenceSeries(ks, ci, lastWeeks(week, 8)).map((x) => x.value);
  return [
    { id: "on-track", question: t(o.me ? "home.q.myKrs" : "home.q.onTrack"), answer: t("home.a.onOf", { on: h.on, all: h.total }), tone: confidenceTone(conf),
      detail: t(o.me ? "home.a.myConfidence" : "home.a.confidence", { c: conf === null ? "—" : conf > 0 ? `+${conf}` : conf, trend }), action: t(o.me ? "home.a.openMine" : "home.a.seeAll"), href: o.krsHref, spark },
    { id: "moved", question: t("home.q.moved"), answer: move ? `${move.kr.title} ${moveText}` : t("home.a.noMoves"), tone: !move ? "ns" : move.delta >= 0 ? "on" : "off",
      detail: t(move ? "home.a.movedDetail" : "home.a.movedNone", { n: updated, m: ks.length - updated }), action: move ? t("home.a.openKr") : undefined, openKr: move?.kr.id },
    { id: "look", question: t("home.q.look"), answer: badRow?.title ?? t("home.a.nothingLook"), tone: badRow?.tone ?? "on",
      detail: badRow ? `${t(`okr.status.${badRow.status ?? "none"}`)}: ${badRow.valueText}.` : t("home.a.nothingLookD"), action: bad ? t("home.a.openDetail") : undefined, openKr: bad?.id },
  ];
}

/** Decisions waiting on these key results: target change requests and suggestions (only those the viewer decides, unless `any`). */
function decisions(d: D, ks: Kr[], any = false) {
  return ks.map(d.row).flatMap((r) => [
    ...(r.changes ?? []).filter((c) => c.status === "pending" && (any || c.canDecide)).map((c) => ({ at: 0, krId: r.id, title: d.t("needs.change", { kr: r.title }), meta: [c.by?.name, c.atLabel].filter(Boolean).join(" · ") })),
    ...(r.suggestions ?? []).filter((x) => x.status === "pending" && (any || x.canDecide)).map((x) => ({ at: 0, krId: r.id, title: d.t("needs.suggestion", { kr: r.title }), meta: [x.by?.name, x.atLabel].filter(Boolean).join(" · ") })),
  ]);
}

/**
 * One Home tab, action first (AC80): the Needs you card, three answer tiles, the key results by objective,
 * the tab's main and side boxes, and What changed since the person last opened the tab.
 */
export async function homeFirst(ctx: Ctx, tab: HomeTab, o: { periodId?: string; teamId?: string } = {}) {
  const d = await load(ctx, o.periodId);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const today = new Date().toISOString().slice(0, 10);
  const open = d.per?.open !== false;
  const root = treeOrder(d.units)[0] ?? null;
  const team = tab === "team" && o.teamId ? d.unitById.get(o.teamId) ?? null : null;
  const teamIds = team ? descendantIds(d.units, team.id) : [];
  const [helps, raw, collabs, contribs, mine, members, been] = await Promise.all([
    helpItems(ctx, d), allTasks(ctx),
    db.select().from(taskCollaborators).where(eq(taskCollaborators.orgId, ctx.org.id)),
    db.select().from(initiativeTeams).where(eq(initiativeTeams.orgId, ctx.org.id)),
    myTeams(ctx), team ? getMembers(ctx.org.id, teamIds) : Promise.resolve([]),
    visit(ctx, homeTab(tab, team?.id)),
  ]);
  const myUnits = [...new Set([...mine.map((u) => u.id), ...ctx.actor.leadOf])];
  const collabOf = (taskId: string) => collabs.filter((c) => c.taskId === taskId).map((c) => c.personId);
  const inits = await initiativeRows(ctx);
  const teamPeople = new Set([...members.map((m) => m.personId), ...(team?.leadId ? [team.leadId] : [])]);

  // The tab's key results: the company's (top unit), mine (owner or contributor), or the team's (and the units under it).
  const ks: Kr[] = tab === "company" ? d.krs.filter((k) => k.unitId === root?.id)
    : tab === "me" ? d.krs.filter((k) => k.ownerId === ctx.me.id || k.contributorIds.includes(ctx.me.id))
    : team ? d.under(team.id) : [];
  const krIds = new Set(ks.map((k) => k.id));
  // Initiatives and tasks of the tab: on its key results; for a team also the ones it owns or contributes to; for me the ones I own, do or help on.
  const contributing = new Set(contribs.filter((c) => teamIds.includes(c.unitId)).map((c) => c.initiativeId));
  const tabInits = inits.filter((i) => i.krs.some((k) => krIds.has(k.id)) || (team && (teamIds.includes(i.unitId) || contributing.has(i.id))) || (tab === "me" && i.owner?.id === ctx.me.id));
  const initIds = new Set(tabInits.map((i) => i.id));
  const myTaskIds = new Set(raw.filter((x) => x.ownerId === ctx.me.id || collabOf(x.id).includes(ctx.me.id)).map((x) => x.id));
  const tabTasks = raw.filter((x) => (x.initiativeId && initIds.has(x.initiativeId)) || (x.keyResultId && krIds.has(x.keyResultId)) || (tab === "me" && myTaskIds.has(x.id)));

  // The objectives of the tab's key results, each with only those key results (AC84).
  const objIds = [...new Set(ks.map((k) => k.objectiveId))];
  const objectives: ObjectiveRow[] = d.objs.filter((x) => objIds.includes(x.id)).map((x) => {
    const own = ks.filter((k) => k.objectiveId === x.id);
    return { ...d.objRow(x, own.map((k) => k.id)), progress: avgProgress(own, d.ci, d.week) };
  });
  const krRows = ks.map(d.row);

  // Needs you (AC81): one cell per kind, each with its count, oldest item, when and action.
  const kinds: readonly NeedsKind[] = tab === "team" ? NEEDS_KINDS.team : NEEDS_KINDS.person;
  const cellOf = (kind: NeedsKind): NeedsCell => {
    const label = t(`needs.${tab === "team" ? "team" : "me"}.${kind}`);
    const empty = (meta: string, action: NeedsAction | null = null): NeedsCell => ({ kind, count: 0, label, title: null, meta, action });
    if (kind === "checkins") {
      if (tab === "team") {
        const owing = [...teamPeople].filter((id) => dueFor(id, ks, d.ci, d.week).length > 0);
        const names = owing.map((id) => d.p(id)?.name ?? "").filter(Boolean);
        const action: NeedsAction = { type: "link", label: t("needs.teamCheckIn"), href: `teams?tab=checkin&unit=${team?.id ?? ""}` };
        return owing.length && open ? { kind, count: owing.length, label, title: names.slice(0, 3).join(", "), meta: t("needs.dueThisWeek"), action } : empty(t("needs.none.checkins"));
      }
      const due = open ? dueFor(ctx.me.id, d.krs, d.ci, d.week) : [];
      const c = needsCell(due.map((k, i) => ({ at: i, k })));
      return c.oldest ? { kind, count: c.count, label, title: c.oldest.k.title, meta: t("needs.dueThisWeek"), action: { type: "open", label: t("needs.checkIn"), open: `kr:${c.oldest.k.id}` } } : empty(t("needs.none.checkins"));
    }
    if (kind === "asks") {
      const to = tab === "team" ? teamHelp(helps, teamIds, [...teamPeople]).to : helps.filter((h) => h.from?.id !== ctx.me.id && (h.toPersonId === ctx.me.id || (!!h.toUnitId && myUnits.includes(h.toUnitId))));
      const c = needsCell(to.filter((h) => h.status === "open"));
      return c.oldest ? { kind, count: c.count, label, title: c.oldest.text, meta: `${c.oldest.from?.name ?? c.oldest.fromUnit} · ${t("needs.since", { date: c.oldest.sinceLabel })}`, action: { type: "help", help: c.oldest } } : empty(t("needs.none.asks"));
    }
    if (kind === "decisions") {
      const c = needsCell(decisions(d, tab === "team" ? ks : d.krs, tab === "team"));
      return c.oldest ? { kind, count: c.count, label, title: c.oldest.title, meta: c.oldest.meta, action: { type: "open", label: t("needs.review"), open: `kr:${c.oldest.krId}` } } : empty(t("needs.none.decisions"));
    }
    if (kind === "blocked") {
      const c = needsCell(tabTasks.filter((x) => x.status === "blocked").map((x) => ({ at: x.updatedAt.getTime(), x })));
      const where = (x: (typeof raw)[number]) => (x.initiativeId ? `init:${x.initiativeId}` : `kr:${x.keyResultId}`);
      return c.oldest ? { kind, count: c.count, label, title: c.oldest.x.title, meta: [c.oldest.x.blockedReason, d.p(c.oldest.x.ownerId)?.name].filter(Boolean).join(" · "), action: { type: "open", label: t("needs.openBlocked"), open: where(c.oldest.x) } } : empty(t("needs.none.blocked"));
    }
    // Overdue tasks I own or help on; Mark done in place, or open My work.
    const late = raw.filter((x) => myTaskIds.has(x.id) && taskOverdue(x, today)).map((x) => ({ at: Date.parse(`${x.dueOn}T00:00:00Z`), x }));
    const c = needsCell(late);
    const more = { label: t("needs.openWork"), href: "home?tab=me#home-work" };
    return c.oldest ? { kind, count: c.count, label, title: c.oldest.x.title, meta: t("needs.dueOn", { date: dayLabel(c.oldest.x.dueOn!) }), action: { type: "done", label: t("needs.markDone"), taskId: c.oldest.x.id, more } } : empty(t("needs.none.overdue"), { type: "link", label: more.label, href: more.href });
  };
  const needs = kinds.map(cellOf);

  // What changed since the last visit (AC85): at most 5 rows; See all opens Strategy › History filtered the same way.
  const scope = { krs: [...krIds], initiatives: [...initIds], tasks: tabTasks.map((x) => x.id) };
  const changes: TimelineRow[] = await changesSince(ctx, scope, been.since, 5);
  const sinceLabel = been.first ? t("changes.last7") : t("changes.since", { when: stamp(been.since) });

  // Help wanted (AC86).
  const openHelp = helps.filter((h) => h.status === "open");
  const help = tab === "company" ? { kind: "company" as const, items: [...openHelp].sort((a, b) => a.at - b.at).slice(0, 3), total: openHelp.length }
    : tab === "team" ? { kind: "team" as const, ...teamHelp(helps, teamIds, [...teamPeople]) }
    : { kind: "me" as const, asked: helps.filter((h) => h.from?.id === ctx.me.id && h.status !== "done"), give: helps.filter((h) => h.helperId === ctx.me.id && h.status === "accepted") };

  // My work (AC65): my check-ins due and my tasks due this week, owned or helping, overdue first.
  const aboutOf = (x: (typeof raw)[number]): About => {
    const i = x.initiativeId ? inits.find((y) => y.id === x.initiativeId) : null;
    const k = x.keyResultId ? d.krById.get(x.keyResultId) : null;
    return i ? { kind: "initiative", title: i.title, unitId: i.unitId, open: `init:${i.id}` } : { kind: "kr", title: k?.title ?? "", unitId: k?.unitId ?? "", open: `kr:${x.keyResultId}` };
  };
  const myWork = tab === "me" ? {
    checkIns: (open ? dueFor(ctx.me.id, d.krs, d.ci, d.week) : []).map((k): MyCheckIn => ({ krId: k.id, title: k.title, objective: d.objs.find((x) => x.id === k.objectiveId)?.title ?? "" })),
    groups: workGroups(raw.filter((x) => myTaskIds.has(x.id)), today).map((g: { group: WorkGroup; tasks: typeof raw }) => ({
      group: g.group,
      tasks: g.tasks.map((x): MyTask => ({ id: x.id, title: x.title, about: aboutOf(x), dueLabel: x.dueOn ? dayLabel(x.dueOn) : "", overdue: taskOverdue(x, today), status: x.status,
        helping: x.ownerId !== ctx.me.id ? d.p(x.ownerId)?.name ?? "" : null,
        canStatus: canSetTaskStatus(ctx.actor, x, false, false, collabOf(x.id)) })),
    })),
  } : null;

  // Teams (AC87): every team with its status bar and confidence; a click opens its page.
  const teams: UnitLine[] = tab === "company" ? treeOrder(d.units).filter((u) => u.id !== root?.id).map((u) => {
    const under = d.under(u.id); const c = confidenceOf(under, d.ci, d.week);
    return { id: u.id, name: u.name, lead: d.p(u.leadId), people: [], members: 0, confidence: c, tone: confidenceTone(c), progress: avgProgress(under, d.ci, d.week), krs: under.length };
  }).filter((l) => l.krs > 0) : [];

  // Team: check-ins this week (who has, who has not) and initiative updates, including initiatives we contribute to.
  const checkIns: CheckInLine[] = team ? [...teamPeople].flatMap((id) => {
    const owns = ks.filter((k) => k.ownerId === id || k.contributorIds.includes(id));
    if (!owns.length || !d.p(id)) return [];
    const due = dueFor(id, ks, d.ci, d.week).length;
    const last = d.ci.filter((c) => c.authorId === id && krIds.has(c.keyResultId) && c.week === d.week).sort((a, b) => +b.createdAt - +a.createdAt)[0];
    return [{ person: d.p(id)!, done: due === 0, label: due === 0 ? (last ? t("checkins.doneOn", { day: last.createdAt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }) }) : t("checkins.upToDate")) : t("checkins.due", { n: due }) }];
  }).sort((a, b) => Number(a.done) - Number(b.done) || a.person.name.localeCompare(b.person.name)) : [];
  const updates: FeedRow[] = team ? (await updateFeed(ctx, teamIds, d.week, d.p, [...contributing])).sort((a, b) => b.at - a.at).map((x) => x.row) : [];

  // Side windows the page opens: key results (with the ones help requests and decisions point at) and initiatives.
  const opens = [...needs.flatMap((c) => (c.action?.type === "open" ? [c.action.open] : c.action?.type === "help" ? [c.action.help.about.open] : [])),
    ...(myWork?.groups.flatMap((g) => g.tasks.map((x) => x.about.open)) ?? []), ...(myWork?.checkIns.map((c) => `kr:${c.krId}`) ?? []),
    ...[help.kind === "company" ? help.items : help.kind === "team" ? [...help.to, ...help.from] : [...help.asked, ...help.give]].flat().map((h) => h.about.open),
    ...updates.map((u) => (u.update ? `init:${u.update.initiativeId}` : ""))];
  const drawerKrIds = new Set([...krIds, ...opens.filter((x) => x.startsWith("kr:")).map((x) => x.slice(3))]);
  const drawerInitIds = [...new Set(opens.filter((x) => x.startsWith("init:")).map((x) => x.slice(5)))];
  const drawerInits = drawerInitIds.length ? await initiativeRows(ctx, drawerInitIds) : [];
  return {
    period: periodPick(d), open, team: team ? { id: team.id, name: team.name } : null,
    needs, tiles: tiles(d, ks, { me: tab === "me", t, krsHref: tab === "company" ? "home?tab=company#home-krs" : tab === "me" ? "home?tab=me#home-krs" : `teams?tab=okrs&unit=${team?.id ?? ""}` }),
    objectives, krs: krRows, work: await outlineWork(ctx, krRows),
    changes, sinceLabel, seeAll: `strategy?tab=history&changes=${encodeURIComponent(homeTab(tab, team?.id))}&since=${been.since}`,
    help, myWork, teams, checkIns, updates,
    drawers: { krs: d.krs.filter((k) => drawerKrIds.has(k.id)).map(d.row), initiatives: drawerInits, threads: drawerInits.length ? await initiativeThreads(ctx, drawerInitIds) : {} },
  };
}

/** Strategy › History › Changes (AC85 See all): every change on a Home tab's things since `since`. */
export async function changesFor(ctx: Ctx, tabKey: string, since: number) {
  const d = await load(ctx);
  const [kind, teamId] = tabKey.split(":") as [string, string | undefined];
  const root = treeOrder(d.units)[0];
  const ks = kind === "company" ? d.krs.filter((k) => k.unitId === root?.id) : kind === "me" ? d.krs.filter((k) => k.ownerId === ctx.me.id || k.contributorIds.includes(ctx.me.id)) : teamId && d.unitById.has(teamId) ? d.under(teamId) : [];
  const krIds = new Set(ks.map((k) => k.id));
  const [inits, raw, collabs, contribs] = await Promise.all([initiativeRows(ctx), allTasks(ctx), db.select().from(taskCollaborators).where(eq(taskCollaborators.orgId, ctx.org.id)),
    db.select().from(initiativeTeams).where(and(eq(initiativeTeams.orgId, ctx.org.id), inArray(initiativeTeams.unitId, teamId ? descendantIds(d.units, teamId) : [""])))]);
  const teamIds = teamId ? descendantIds(d.units, teamId) : [];
  const initIds = new Set(inits.filter((i) => i.krs.some((k) => krIds.has(k.id)) || (teamId && (teamIds.includes(i.unitId) || contribs.some((c) => c.initiativeId === i.id))) || (kind === "me" && i.owner?.id === ctx.me.id)).map((i) => i.id));
  const tasks = raw.filter((x) => (x.initiativeId && initIds.has(x.initiativeId)) || (x.keyResultId && krIds.has(x.keyResultId)) || (kind === "me" && (x.ownerId === ctx.me.id || collabs.some((c) => c.taskId === x.id && c.personId === ctx.me.id))));
  const label = kind === "company" ? ctx.org.name : kind === "me" ? ctx.me.name : d.unitById.get(teamId ?? "")?.name ?? "";
  return { label, rows: await changesSince(ctx, { krs: [...krIds], initiatives: [...initIds], tasks: tasks.map((x) => x.id) }, since) };
}
