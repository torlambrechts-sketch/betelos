import { HomePage, NeedsYouCard, ChangesBox, HomeHelp, MyWork, ContentBox, EmptyState, AnswerTile, UnitLines, KrDrawer, ObjectiveDrawer, InitiativeDrawer, OutlineTree, PeriodPicker, ClosedNote, CheckInAll, OverviewPage } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { getPrefs } from "@/lib/db/queries";
import { myTeamTarget, homeKicker } from "@/lib/db/home";
import { homeFirst } from "@/lib/db/homeFirst";
import { redirect } from "next/navigation";
import { myHealthDue } from "@/lib/db/healthCore";
import { levelsOf } from "@/lib/domain/tasks";
import { fill } from "@/lib/domain/format";

const TABS = ["company", "team", "me"] as const;
/** AC84: the key results box on every Home tab: key result, owner, status, progress, last check-in (no Unit column). */
const FIELDS = ["people", "status", "progress", "last"] as const;
const NO_OPTIONS = { units: [], krs: [], pillars: [], rootUnitId: null };

/** Home, action first (F21): Company and Me on the Home template; My team opens the team page (AC70), whose Overview uses the same template. */
export default async function Home({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; team?: string; period?: string; open?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? sp.tab! : "company";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "home", { tab });
  const active = info.item?.kind === "tab" ? info.item : null;
  const shell = { kicker: homeKicker(ctx), title: active?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help") };

  if (tab === "team") {
    // AC70: My team is the team page of my team (one page, not a copy); with several teams, the page offers a picker.
    // Links that name a team (?team=, e.g. from Alignment or the map) open that team's page; open side windows and the period carry over.
    const target = await myTeamTarget(ctx, sp.team);
    if (target) redirect(`/${org}/teams?${new URLSearchParams({ tab: "overview", unit: target, ...(sp.open ? { open: sp.open } : {}), ...(sp.period ? { period: sp.period } : {}) })}`);
    return <OverviewPage {...shell} main={<ContentBox boxKey="home.team" title={t("home.team.okrs")}><EmptyState title={t("home.team.noUnit")} sub={t("home.team.noUnitSub")} /></ContentBox>} />;
  }

  const me = tab === "me";
  const [d, prefs] = await Promise.all([homeFirst(ctx, me ? "me" : "company", { periodId: sp.period }), getPrefs(ctx)]);
  const boxKey = me ? "home.me.krs" : "home.company.krs";
  const krBox = d.objectives.length
    ? <OutlineTree objectives={d.objectives} krs={d.krs} boxKey={boxKey} title={t(me ? "home.krs.me" : "home.krs.company")} levels={levelsOf(prefs[`show:${boxKey}`], "home")} showPage="home" work={d.work} fields={[...FIELDS]} />
    : <ContentBox boxKey={boxKey} title={t(me ? "home.krs.me" : "home.krs.company")}><EmptyState title={t(me ? "home.me.noKrs" : "home.noKrs")} /></ContentBox>;
  const inits = [...d.work.initiatives, ...d.drawers.initiatives.filter((i) => !d.work.initiatives.some((x) => x.id === i.id))];
  return (
    <HomePage {...shell} countdown={d.period?.countdown}
      actions={<><PeriodPicker period={d.period} />{me && <CheckInAll krs={d.krs.filter((k) => d.myWork?.checkIns.some((c) => c.krId === k.id))} health={await myHealthDue(ctx)} />}</>}
      needs={<>{d.period?.open === false && <ClosedNote period={d.period} />}<NeedsYouCard cells={d.needs} since={d.sinceLabel} /></>}
      tiles={d.tiles.map((x) => <AnswerTile key={x.id} tile={x} />)}
      main={<><div id="home-krs">{krBox}</div>{d.myWork && <MyWork checkIns={d.myWork.checkIns} groups={d.myWork.groups} />}</>}
      side={<>
        <HomeHelp help={d.help} />
        <ChangesBox rows={d.changes} since={d.sinceLabel} seeAll={d.seeAll} />
        {!me && <ContentBox boxKey="home.teams" title={t("home.teams")} sub={String(d.teams.length)}><UnitLines units={d.teams} link /></ContentBox>}
      </>}>
      <KrDrawer krs={d.drawers.krs} />
      <ObjectiveDrawer objectives={d.objectives} krs={d.krs} options={NO_OPTIONS} />
      <InitiativeDrawer rows={inits} threads={{ ...d.work.threads, ...d.drawers.threads }} />
    </HomePage>
  );
}
