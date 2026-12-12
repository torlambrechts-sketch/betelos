import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { krShares } from "@/db/schema";
import type { Ctx } from "./context";
import { load, myTeams } from "./home";
import { getMembers } from "./queries";
import { initiativeRows, initiativeThreads, type InitiativeRow } from "./initiatives";
import { allTasks, taskRows, type TaskRow } from "./tasks";
import { checkInAgenda, tasksOnKr, roster, isTeam, teamOrder, onTrack, workRelation, helpersOf } from "@/lib/domain/teams";
import { descendantIds } from "@/lib/domain/units";
import { canEditUnit } from "@/lib/domain/permissions";
import { formatValue } from "@/lib/domain/okr";
import type { TeamInfo } from "@/components/betelos/home/types";

/** Per unit: members (as avatars), what its objectives support, its OKR counts and the roster (lead, members, contributors). Plus key result rows for the drawer. */
export async function teamInfo(ctx: Ctx) {
  const d = await load(ctx);
  const ms = await getMembers(ctx.org.id, d.units.map((u) => u.id));
  const memberships = new Map<string, string[]>();
  for (const m of ms) memberships.set(m.personId, [...(memberships.get(m.personId) ?? []), m.unitId]);
  const supported = new Set<string>();
  const out: Record<string, TeamInfo> = {};
  for (const u of d.units) {
    const memberIds = ms.filter((m) => m.unitId === u.id).map((m) => m.personId);
    const krs = d.krs.filter((k) => k.unitId === u.id);
    const objs = d.objs.filter((o) => o.unitId === u.id);
    const sup = [...new Set(objs.flatMap((o) => (o.supportsKrId ? [o.supportsKrId] : [])))].map((id) => d.krById.get(id)).filter((k) => !!k);
    sup.forEach((k) => supported.add(k.id));
    out[u.id] = {
      people: [u.leadId, ...memberIds.filter((id) => id !== u.leadId)].map(d.p).filter((p) => !!p),
      supports: sup.map((k) => ({ krId: k.id, title: k.title })),
      objectives: objs.length, krs: krs.length,
      roster: roster({ id: u.id, leadId: u.leadId }, memberIds, krs, memberships).map((r) => ({
        person: d.p(r.personId)!, title: d.people.find((p) => p.id === r.personId)?.title ?? "", role: r.role, owns: r.owns, with: r.with,
        alsoIn: r.alsoIn.map((id) => d.unitById.get(id)?.name ?? "").filter(Boolean),
      })).filter((r) => r.person),
    };
  }
  return { teams: out, krs: d.krs.filter((k) => supported.has(k.id)).map(d.row) };
}

const dayLabel = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
type P = { id: string; name: string; initials: string; color: string };

/** Everything the team rules need, loaded once: OKR data, memberships (a team includes the units under it), initiatives and tasks. */
async function teamData(ctx: Ctx) {
  const d = await load(ctx);
  const [ms, inits, raw, mine] = await Promise.all([getMembers(ctx.org.id, d.units.map((u) => u.id)), initiativeRows(ctx), allTasks(ctx), myTeams(ctx)]);
  const memberIds = (teamId: string) => { const ids = new Set(descendantIds(d.units, teamId)); return new Set(ms.filter((m) => ids.has(m.unitId)).map((m) => m.personId)); };
  return { d, ms, inits, raw, mine: mine.map((u) => u.id), memberIds };
}

export type TeamListRow = {
  id: string; name: string; parent: string; lead: P | null; members: number; mine: boolean;
  onTrack: { on: number; all: number } | null; checkedIn: { done: number; all: number }; blocked: number; helpFrom: number; helpTo: number; contributing: string[];
};

/** AC69 Teams › All teams: every team with its lead, members, health, blocked tasks, help both ways and what it contributes to; mine first. */
export async function allTeams(ctx: Ctx): Promise<TeamListRow[]> {
  if (ctx.actor.viewer) return [];
  const { d, inits, raw, mine, memberIds } = await teamData(ctx);
  // Teams are the units under the top; someone whose own unit is the top (the CEO in the group) sees it listed too.
  const rows = d.units.filter((u) => isTeam(u) || mine.includes(u.id)).map((u): TeamListRow => {
    const people = memberIds(u.id);
    const ks = d.under(u.id);
    const own = new Set(ks.map((k) => k.id));
    const authors = new Set(d.ci.filter((c) => c.week === d.week && own.has(c.keyResultId) && c.authorId).map((c) => c.authorId!));
    const ownInits = new Set(inits.filter((i) => i.unitId === u.id).map((i) => i.id));
    return {
      id: u.id, name: u.name, parent: u.parentId ? d.unitById.get(u.parentId)?.name ?? "" : "", lead: d.p(u.leadId), members: people.size, mine: mine.includes(u.id),
      onTrack: onTrack(ks.map((k) => d.row(k).status)),
      checkedIn: { done: [...people].filter((id) => authors.has(id)).length, all: people.size },
      blocked: raw.filter((x) => x.status === "blocked" && ((x.initiativeId && ownInits.has(x.initiativeId)) || (x.keyResultId && own.has(x.keyResultId)))).length,
      helpFrom: d.asksFrom([u.id]).length, helpTo: d.asksTo([u.id]).length,
      contributing: inits.filter((i) => workRelation(i, u.id, people) === "contributing").map((i) => i.title),
    };
  });
  return teamOrder(rows, mine);
}

export type WorkItem = { init: InitiativeRow; relation: "ours" | "contributing"; ownerTeam: string; /** AC73: what a named contributing team delivers. */ delivers: string | null; tasks: (TaskRow & { doerTeam: string | null })[] };
export type MemberRow = { person: P; title: string; lead: boolean; krs: number; open: number; blocked: number; last: string | null; doing: string | null; blockedOn: string | null };
export type HelperRow = { person: P; team: string; on: string[] };

/** The team page (AC71–AC79): Work, Members, Helping us and the key results shared with other teams. Overview and OKRs reuse teamHome and outline. */
export async function teamPage(ctx: Ctx, teamId: string) {
  const { d, ms, inits, raw, memberIds } = await teamData(ctx);
  const unit = d.unitById.get(teamId);
  if (!unit || ctx.actor.viewer) return null;
  const people = memberIds(teamId);
  const ks = d.under(teamId);
  const teamOf = (personId: string) => { const m = ms.find((x) => x.personId === personId); return m ? d.unitById.get(m.unitId)?.name ?? null : null; };
  // Work (AC73, AC77): initiatives we own (all their tasks) and those we contribute to, as a named team or through our people (the tasks our people do).
  const work: WorkItem[] = inits.flatMap((i) => {
    const relation = workRelation(i, teamId, people);
    if (!relation) return [];
    const tasks = (relation === "ours" ? i.tasks : i.tasks.filter((x) => x.owner && people.has(x.owner.id)))
      .map((x) => ({ ...x, doerTeam: x.owner && !people.has(x.owner.id) ? teamOf(x.owner.id) : null }));
    return [{ init: i, relation, ownerTeam: d.unitById.get(i.unitId)?.name ?? "", delivers: i.teams.find((c) => c.unitId === teamId)?.delivers || null, tasks }];
  });
  const ours = inits.filter((i) => i.unitId === teamId);
  const ourTasks = ours.flatMap((i) => i.tasks);
  // Tasks of the team's own key results, for Members and who is on what.
  const krTasks = await taskRows(ctx, raw.filter((x) => x.keyResultId && ks.some((k) => k.id === x.keyResultId)), () => false);
  const everyTask = [...work.flatMap((w) => w.tasks), ...krTasks];
  const lastOf = (personId: string) => { const c = d.ci.filter((x) => x.authorId === personId && ks.some((k) => k.id === x.keyResultId)).sort((a, b) => +b.createdAt - +a.createdAt)[0]; return c ? dayLabel(c.createdAt) : null; };
  const members: MemberRow[] = [...people].map((id) => {
    const mine = everyTask.filter((x) => x.owner?.id === id && x.status !== "done");
    return {
      person: d.p(id)!, title: d.people.find((p) => p.id === id)?.title ?? "", lead: unit.leadId === id, krs: ks.filter((k) => k.ownerId === id).length,
      open: mine.length, blocked: mine.filter((x) => x.status === "blocked").length, last: lastOf(id),
      doing: mine.find((x) => x.status === "doing")?.title ?? null, blockedOn: mine.find((x) => x.status === "blocked")?.title ?? null,
    };
  }).filter((m) => m.person).sort((a, b) => Number(b.lead) - Number(a.lead) || a.person.name.localeCompare(b.person.name));
  // AC76 Helping us: people from other teams on our tasks.
  const helpers: HelperRow[] = helpersOf([...ourTasks, ...krTasks], people).map((h) => ({ person: d.p(h.personId)!, team: teamOf(h.personId) ?? "", on: h.titles })).filter((h) => h.person);
  // AC72: our key results shared with other teams name them.
  const shares = await db.select().from(krShares).where(eq(krShares.orgId, ctx.org.id));
  const sharedWith = Object.fromEntries(ks.map((k) => [k.id, shares.filter((x) => x.keyResultId === k.id && x.unitId !== teamId).map((x) => d.unitById.get(x.unitId)?.name ?? "").filter(Boolean)]).filter(([, n]) => (n as string[]).length));
  // AC72 "Shared with us": other teams' key results shared with this team, with our share of the target.
  const inTeam = new Set(descendantIds(d.units, teamId));
  const sharedIn = Object.fromEntries(shares.flatMap((x) => {
    const k = d.krById.get(x.keyResultId);
    if (!k || !inTeam.has(x.unitId) || inTeam.has(k.unitId)) return [];
    return [[k.id, { share: formatValue(x.target, k.format), target: formatValue(k.target, k.format), owner: d.unitById.get(k.unitId)?.name ?? "" }]];
  })) as Record<string, { share: string; target: string; owner: string }>;
  const weekStart = Date.parse(`${d.week}T00:00:00Z`);
  return {
    unit: { id: unit.id, name: unit.name },
    work, members, helpers, sharedWith: sharedWith as Record<string, string[]>, sharedIn,
    threads: await initiativeThreads(ctx, work.map((w) => w.init.id)),
    tiles: {
      onTrack: onTrack(ks.map((k) => d.row(k).status)),
      blocked: everyTask.filter((x) => x.status === "blocked"),
      helpFrom: d.asksFrom([teamId]).length, helpTo: d.asksTo([teamId]).length,
      moved: raw.filter((x) => x.status === "done" && +x.updatedAt >= weekStart && ((x.initiativeId && ours.some((i) => i.id === x.initiativeId)) || (x.keyResultId && ks.some((k) => k.id === x.keyResultId)))).length,
    },
    asksFrom: d.asksFrom([teamId]),
  };
}

/** Team check-in (F20, w-team-checkin): the team's key results in walk order, each with the tasks on it (its own and its initiatives'), blocked first. */
export async function teamCheckIn<K extends { id: string; ownerId?: string | null; owner?: { id: string } | null }>(ctx: Ctx, teamId: string, krs: K[]) {
  const { inits, raw } = await teamData(ctx);
  const initKrs = new Map(inits.map((i) => [i.id, i.krs.map((k) => k.id)]));
  const managed = new Set(inits.filter((i) => i.canManage).map((i) => i.id));
  const lead = canEditUnit(ctx.actor, teamId);
  const owns = new Set(krs.filter((k) => lead || k.owner?.id === ctx.me.id).map((k) => k.id));
  const agenda = checkInAgenda(krs, raw, initKrs);
  const open = raw.filter((x) => x.status !== "done" && krs.some((k) => tasksOnKr(k.id, [x], initKrs).length));
  const rows = await taskRows(ctx, open, (x) => (x.keyResultId ? owns.has(x.keyResultId) : managed.has(x.initiativeId ?? "")));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const order = { blocked: 0, doing: 1, todo: 2, done: 3 } as const;
  return agenda.map((k) => ({
    id: k.id, blocked: k.blocked, canAdd: owns.has(k.id),
    tasks: tasksOnKr(k.id, open, initKrs).map((x) => byId.get(x.id)!).filter(Boolean).sort((a, b) => order[a.status] - order[b.status]),
  }));
}
