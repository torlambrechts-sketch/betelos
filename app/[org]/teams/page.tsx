import { HelpWanted, InitiativeDrawer, TeamCheckInStep, TeamCheckInAgenda, TeamFollowButton, NudgeButton, LinkButton, TeamCheckInButton, OverviewPage, ListPage, UnitPicker, ContentBox, EmptyState, AnswerTile, KrDrawer, TeamHeader, TeamTree, AsksToUs, NewObjectiveButton, ObjectiveDrawer, FeedItem, PeriodPicker, ClosedNote, HealthPanel, OutlineTree, TeamsList, TeamWork, TeamMembers, WhoIsOnWhat } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { getPrefs } from "@/lib/db/queries";
import { teamHome } from "@/lib/db/home";
import { healthPanel } from "@/lib/db/health";
import { outline } from "@/lib/db/strategy";
import { outlineWork } from "@/lib/db/initiatives";
import { allTeams, teamPage, teamCheckIn } from "@/lib/db/teams";
import { teamHelpList } from "@/lib/db/workList";
import { levelsOf } from "@/lib/domain/tasks";
import { canEditUnit } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import { isoWeek, weekOf } from "@/lib/domain/okr";
import type { Tile } from "@/components/betelos";

const TABS = ["overview", "okrs", "work", "help", "members", "checkin"] as const;

/**
 * Teams (F20): with no team chosen, All teams (AC69); with ?unit=<team>, the team page and its tabs
 * Overview (AC71, the former Home › My team), OKRs (AC72), Work (AC73), Help wanted (AC79) and Members (AC76).
 */
export default async function Teams({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ unit?: string; tab?: string; period?: string; view?: string; step?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as (typeof TABS)[number]) : "overview";
  // The team check-in opens from the Overview tab, which stays selected (w-team-checkin).
  const info = await pageInfo(ctx, "teams", { tab: sp.unit ? (tab === "checkin" ? "overview" : tab) : undefined });
  const help = { help: info.page?.help, helpLabel: t("app.help") };

  if (!sp.unit) {
    const rows = await allTeams(ctx);
    return <ListPage kicker={ctx.org.name} title={t("team.box")} {...help}>
      {rows.length ? <TeamsList rows={rows} /> : <ContentBox boxKey="teams.all" title={t("team.box")}><EmptyState title={t("team.none")} sub={t("team.noneSub")} /></ContentBox>}
    </ListPage>;
  }

  const [d, p] = await Promise.all([teamHome(ctx, sp.unit, sp.period), teamPage(ctx, sp.unit)]);
  if (!d || !p) return <ListPage kicker={ctx.org.name} title={t("team.box")} {...help}><ContentBox boxKey="teams.missing" title={t("team.missing")}><EmptyState title={t("team.missing")} sub={t("team.missingSub")} /></ContentBox></ListPage>;
  const label = info.item?.kind === "tab" ? info.item.label : "";
  const shell = { kicker: t("team.kicker", { team: label, period: d.period?.label ?? "" }), title: p.unit.name, countdown: d.period?.countdown, ...help };
  // AC70: someone in several teams picks which; the picker sits on every tab.
  const picker = d.teams.length > 1 && d.teams.some((u) => u.id === p.unit.id)
    ? <UnitPicker label={t("team.pickMine")} options={d.teams.map((u) => ({ value: u.id, label: u.name }))} value={p.unit.id} param="unit" /> : null;
  const q = (x: string) => `teams?tab=${x}&unit=${p.unit.id}`;
  const teamKrs = d.krs.filter((k) => d.teamKrIds.includes(k.id));
  // The team page header is the same on every tab: period, team picker, Team check-in (primary).
  const head = <><PeriodPicker period={d.period} />{picker}<TeamFollowButton unitId={p.unit.id} periodId={d.period?.value} /><TeamCheckInButton krs={teamKrs} unitId={p.unit.id} /></>;

  if (tab === "checkin") {
    // Team page · Team check-in (w-team-checkin, AC71): one key result at a time with its blocked tasks; End check-in returns to Overview.
    const items = await teamCheckIn(ctx, p.unit.id, teamKrs);
    const step = Math.max(1, Number(sp.step) || 1);
    return (
      <OverviewPage {...shell} title={t("teamCheckIn.pageTitle")}
        actions={<><PeriodPicker period={d.period} /><LinkButton variant="primary" href={`/${org}/${q("overview")}`}>{t("teamCheckIn.end")}</LinkButton></>}
        main={<TeamCheckInStep unitId={p.unit.id} team={p.unit.name} week={t("teamCheckIn.week", { n: isoWeek(weekOf(new Date())) })} krs={teamKrs} items={items} step={step} />}
        side={<TeamCheckInAgenda unitId={p.unit.id} krs={teamKrs} items={items} step={step} />}>
        <KrDrawer krs={d.krs} />
      </OverviewPage>
    );
  }

  if (tab === "overview") {
    const tl = p.tiles;
    const tiles: Tile[] = [
      { id: "on", question: t("team.tile.onTrack"), answer: tl.onTrack ? t("team.tile.onTrackA", { on: tl.onTrack.on, all: tl.onTrack.all }) : t("team.tile.onTrackNone"), detail: t("team.tile.onTrackD", { team: p.unit.name }), tone: !tl.onTrack ? "ns" : tl.onTrack.on * 2 >= tl.onTrack.all ? "on" : "risk", href: q("okrs") },
      { id: "blocked", question: t("team.tile.blocked"), answer: tl.blocked.length === 0 ? t("team.tile.blockedNone") : tl.blocked.length === 1 ? t("team.tile.blocked1") : t("team.tile.blockedA", { n: tl.blocked.length }), detail: tl.blocked.slice(0, 2).map((x) => x.title).join(" · "), tone: tl.blocked.length ? "off" : "on", href: q("work") },
      { id: "help", question: t("team.tile.help"), answer: t("team.tile.helpA", { n: tl.helpFrom + tl.helpTo }), detail: t("team.tile.helpD", { from: tl.helpFrom, to: tl.helpTo }), tone: tl.helpTo ? "risk" : "ns", href: q("help") },
      { id: "moved", question: t("team.tile.moved"), answer: t("team.tile.movedA", { n: tl.moved }), detail: t("team.tile.movedD"), tone: tl.moved ? "on" : "ns", href: q("work") },
    ];
    return (
      <OverviewPage {...shell}
        actions={<>{head}<LinkButton href={`/${org}/execution?tab=session&team=${d.unit.id}`}>{t("session.open")}</LinkButton><NewObjectiveButton options={d.edit} defaultUnitId={d.unit.id} /></>}
        header={<><ClosedNote period={d.period} /><TeamHeader unit={d.unit} people={d.members.map((m) => m.person)} /></>}
        tiles={tiles.map((x) => <AnswerTile key={x.id} tile={x} />)}
        main={<>
          <TeamTree objectives={d.objectives} krs={d.krs} teamKrIds={d.teamKrIds} members={d.members} view={sp.view === "members" ? "members" : "okrs"} />
          <WhoIsOnWhat members={p.members} helpers={p.helpers} />
          <AsksToUs title={t("team.help.to")} asks={d.asks} />
          <AsksToUs boxKey="teams.help.from" title={t("team.help.from")} asks={p.asksFrom} empty={t("team.help.fromNone")} />
          <HealthPanel {...await healthPanel(ctx, d.unit.id)} />
          <ContentBox boxKey="home.team.week" title={t("home.team.week")} actions={d.canNudge ? <NudgeButton unitId={d.unit.id} /> : undefined} sub={[d.completion.total ? t("home.team.completion", { done: d.completion.done, total: d.completion.total }) : "", d.feedTotal > d.feed.length ? t("home.team.latest", { n: d.feed.length, all: d.feedTotal }) : ""].filter(Boolean).join(" · ")}>
            {d.feed.length ? <div className="grid grid-cols-2 gap-x-6">{d.feed.map((f) => <FeedItem key={f.id} item={f} />)}</div> : <EmptyState title={t("home.team.noFeed")} />}
          </ContentBox>
        </>}>
        <KrDrawer krs={d.krs} />
        <ObjectiveDrawer objectives={d.objectives} krs={d.krs} options={d.edit} />
      </OverviewPage>
    );
  }

  if (tab === "okrs") {
    const prefs = await getPrefs(ctx);
    const o = await outline(ctx, p.unit.id, sp.period);
    const notes = Object.fromEntries(Object.entries(p.sharedWith).map(([k, names]) => [k, t("team.shared", { teams: names.join(", ") })]));
    // AC72: a "Shared with us" group lists other teams' key results we share, with our share.
    const sharedIds = new Set(Object.keys(p.sharedIn));
    const all = sharedIds.size ? await outline(ctx, "all", sp.period) : null;
    const sk = all ? all.krs.filter((k) => sharedIds.has(k.id)) : [];
    const so = all ? all.objectives.filter((x) => x.krIds.some((id) => sharedIds.has(id))).map((x) => ({ ...x, krIds: x.krIds.filter((id) => sharedIds.has(id)) })) : [];
    const shareNotes = Object.fromEntries(Object.entries(p.sharedIn).map(([k, v]) => [k, t("team.sharedIn", v)]));
    return <ListPage {...shell} actions={<>{head}<NewObjectiveButton options={o.edit} defaultUnitId={p.unit.id} /></>}>
      {o.objectives.length
        ? <OutlineTree objectives={o.objectives} krs={o.krs} boxKey="teams.okrs" levels={levelsOf(prefs["show:teams.okrs"], "teamOkrs")} showPage="teamOkrs" work={await outlineWork(ctx, o.krs)} options={o.edit} krNote={notes} />
        : <ContentBox boxKey="teams.okrs" title={t("outline.title")}><EmptyState title={t("home.team.noOkrs")} /></ContentBox>}
      {sk.length > 0 && <OutlineTree objectives={so} krs={sk} boxKey="teams.shared" title={t("team.sharedWithUs")} krNote={shareNotes} />}
      <KrDrawer krs={[...o.krs, ...sk.filter((k) => !o.krs.some((x) => x.id === k.id))]} />
      <ObjectiveDrawer objectives={o.objectives} krs={o.krs} options={o.edit} />
    </ListPage>;
  }

  if (tab === "work") {
    const prefs = await getPrefs(ctx);
    return <ListPage {...shell} actions={head}>
      <TeamWork items={p.work} levels={levelsOf(prefs["show:teams.work"], "teamWork")} threads={p.threads} />
    </ListPage>;
  }

  if (tab === "help") {
    // Team page · Help wanted (w-team-help, AC79): to us and from us, with Accept, Decline, Offer help, Remind, Withdraw and Mark done.
    const h = await teamHelpList(ctx, p.unit.id, sp.period);
    return <ListPage {...shell} actions={head}>
      <HelpWanted to={h.to} from={h.from} />
      <KrDrawer krs={h.krs} />
      <InitiativeDrawer rows={h.initiatives} threads={h.threads} />
    </ListPage>;
  }


  return <ListPage {...shell} actions={head}>
    <TeamMembers members={p.members} helpers={p.helpers} manageHref={canEditUnit(ctx.actor, p.unit.id) ? `/${org}/settings/organization?tab=teams` : null} />
  </ListPage>;
}
