import { ListPage, SectionSwitch, PublishApprovedButton, OutlineTree, UnitPicker, KrDrawer, ContentBox, EmptyState, KrKanban, NewObjectiveButton, ObjectiveDrawer, PeriodPicker, ClosedNote, NoAccessNote, CloseList, PlanningBoard, KickoffThread, RetroList, AccuracyBox, TrashList, PlanningSession, OkrHeatMap, CompanyMap, ShareLinkButton, PageToolbar, PageViewSwitch, MoreMenu, CoverageStrip, AsksToUs, CycleOverview, CloseReadiness } from "@/components/betelos";
import { getPrefs } from "@/lib/db/queries";
import { redirect } from "next/navigation";
import { sessionData } from "@/lib/db/session";
import { getPeriods } from "@/lib/db/periods";
import { getCtx } from "@/lib/db/context";
import { openDenied } from "@/lib/db/visibility";
import { pageInfo } from "@/lib/db/views";
import { outline, pillarMap, okrHeatMap, companyOkrs, planningExtras } from "@/lib/db/strategy";
import { trashList } from "@/lib/db/trash";
import { fill } from "@/lib/domain/format";
import { OUTLINE_GROUPS, type OutlineGroup } from "@/lib/domain/outline";
import { submittedSessions } from "@/lib/db/reviews";
import { cycleOverview } from "@/lib/db/cycleOverview";
import { outlineWork } from "@/lib/db/initiatives";
import { levelsOf } from "@/lib/domain/tasks";

/** The OKR views of the Execution page: one view switch at the right end of the page toolbar (spec v15, AC39). */
const OKR_VIEWS = ["table", "cards", "kanban", "timeline", "columns", "heatmap", "map"] as const;
type OkrView = (typeof OKR_VIEWS)[number];
/** The Cycle page's stages, shown in the same place: its view switch. */
const STAGES = ["overview", "planning", "session", "close", "trash"] as const;
/** Links from before v15 (?tab=outline …) still open the right view; Strategy is now Table grouped by strategic priority. */
const LEGACY: Record<string, OkrView> = { outline: "table", strategy: "table", kanban: "kanban", heatmap: "heatmap", map: "map" };

/**
 * Strategy › Execution: every objective and key result for my teams, the whole organisation or one unit, in one period (?period=).
 * Page tabs: Execution · Cycle. Views (Table · Cards · Kanban · Timeline · Columns · Heat map · Map) sit in the toolbar's view switch,
 * kept per person and in the link (?view=); group by, sort and fields are in Display. Cycle (?tab=planning|session|close|trash)
 * runs the OKR cycle, its stages in the same view switch.
 */
export default async function Execution({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ scope?: string; tab?: string; view?: string; group?: string; period?: string; team?: string; open?: string; change?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  // v31: the template library moved to Settings › OKRs › Templates (F23).
  if (sp.tab === "library") redirect(`/${org}/settings/okrs?tab=templates`);
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const prefs = await getPrefs(ctx);
  const stage = (STAGES as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as (typeof STAGES)[number]) : null;
  const isView = (v: unknown): v is OkrView => typeof v === "string" && (OKR_VIEWS as readonly string[]).includes(v);
  const view: OkrView | null = stage ? null : isView(sp.view) ? sp.view : LEGACY[sp.tab ?? ""] ?? (isView(prefs["view:execution"]) ? prefs["view:execution"] : "table");
  const isGroup = (g: unknown): g is OutlineGroup => typeof g === "string" && (OUTLINE_GROUPS as readonly string[]).includes(g);
  const group: OutlineGroup = isGroup(sp.group) ? sp.group : sp.tab === "strategy" ? "pillar" : isGroup(prefs["group:execution.outline"]) ? prefs["group:execution.outline"] : "none";
  const info = await pageInfo(ctx, "execution", { tab: stage ?? undefined });
  // Planning works on the next period (all units by default, so reviewers see every set).
  const next = stage === "planning" ? (await getPeriods(ctx.org.id)).find((p) => p.state === "next") ?? null : null;
  const d = await outline(ctx, sp.scope ?? (stage === "planning" || stage === "overview" ? "all" : "mine"), next?.id ?? sp.period, { retros: stage === "close" });
  const s = stage === "session" ? await sessionData(ctx, sp.team) : null;
  const pillars = view === "table" || view === "cards" ? await pillarMap(ctx, d.period?.value) : {};
  const heat = view === "heatmap" ? await okrHeatMap(ctx, d.period?.value) : null;
  const map = view === "map" ? await companyOkrs(ctx, d.period?.value) : null;
  const extras = next ? await planningExtras(ctx, next.id) : null;
  // The Show switch (AC59): kept per person; Table loads every level so switching needs no reload.
  const levels = levelsOf(prefs["show:execution.outline"], "execution");
  const work = view === "table" || view === "cards" || view === "kanban" ? await outlineWork(ctx, d.krs) : undefined;

  // Cycle's stages are its sections: the section switch at the left of the toolbar (spec v16).
  const switcher = stage
    ? <SectionSwitch />
    : <PageViewSwitch value={view!} fallback="table" drop={["tab"]} prefKey="view:execution" options={OKR_VIEWS.map((v) => ({ value: v, label: t(`view.${v}`) }))} />;
  const exportHref = `/${org}/execution/export?${new URLSearchParams({ scope: d.scope, ...(d.period ? { period: d.period.value } : {}) })}`;
  const list = view === "table" || view === "cards" || view === "timeline" || view === "columns" ? view : null;

  return (
    <ListPage kicker={s?.next && s.unit ? t("session.kicker", { team: s.unit.name, period: s.next.label }) : d.kicker} countdown={stage === "overview" ? null : d.period?.countdown} title={stage && info.item?.kind === "tab" ? info.item.label : info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
      actions={s ? <UnitPicker label={t("session.team")} options={s.options} value={s.unit?.id ?? ""} param="team" />
        : <>{stage !== "planning" && stage !== "overview" && <PeriodPicker period={d.period} />}{view && <UnitPicker label={t("outline.scope")} options={d.options} value={d.scope} param="scope" disabled={view === "heatmap" || view === "map"} />}{view && <ShareLinkButton label={t("share.view")} />}<NewObjectiveButton options={d.edit} />{next && ctx.actor.isAdmin && <PublishApprovedButton objectives={d.objectives} periodId={next.id} />}{view && <MoreMenu items={[{ label: t("export.csv"), href: exportHref, download: true }]} />}</>}>
      <ClosedNote period={d.period} />
      <NoAccessNote denied={await openDenied(ctx, sp.open)} objectiveId={sp.open?.startsWith("obj:") ? sp.open.slice(4) : null} />
      {stage ? <>
        {s ? (s.next && s.unit ? <><PageToolbar>{switcher}</PageToolbar><PlanningSession data={s} /></> : <><PageToolbar>{switcher}</PageToolbar><ContentBox boxKey="execution.session" title={t("session.title")}><EmptyState title={t("approval.noNext")} /></ContentBox></>)
          : stage === "overview" ? <CycleOverview data={await cycleOverview(ctx)} toolbar={<PageToolbar>{switcher}</PageToolbar>} change={sp.change} />
          : stage === "trash" ? <TrashList rows={await trashList(ctx)} toolbar={switcher} />
          : stage === "planning" ? (next ? <><PlanningBoard objectives={d.objectives} teams={d.units} periodLabel={next.label} toolbar={switcher} sessions={Object.fromEntries([...(await submittedSessions(ctx, next.id))].map(([u, s]) => [u, s.atLabel]))} /><CoverageStrip coverage={extras!.coverage} unlinked={extras!.unlinked} unlinkedHref={`/${org}/strategy?tab=alignment&period=${next.id}`} /><AsksToUs boxKey="execution.planning.asks" title={t("planning.asks")} asks={extras!.asks} /><KickoffThread periodId={next.id} periodLabel={next.label} threads={extras!.kickoff} /></>
            : <><PageToolbar>{switcher}</PageToolbar><ContentBox boxKey="execution.planning" title={t("approval.boardEmpty")}><EmptyState title={t("approval.noNext")} /></ContentBox></>)
          : <>
            <CloseList objectives={d.objectives} krs={d.krs} nextLabel={d.nextLabel} toolbar={switcher} />
            {d.readiness && <CloseReadiness rows={d.readiness} />}
            {d.retros && d.period && <><RetroList rows={d.retros.rows} periodId={d.period.value} /><AccuracyBox points={d.retros.points} accuracy={d.retros.accuracy} /></>}
          </>}
      </>
        : heat ? <OkrHeatMap cols={heat.cols} rows={heat.rows} switcher={switcher} />
        : map ? <>{map.objectives.length ? <CompanyMap map={map.map} objectives={map.objectives} krs={map.krs} switcher={switcher} /> : <><PageToolbar>{switcher}</PageToolbar><ContentBox boxKey="execution.map" title={t("map.map")}><EmptyState title={t("company.empty")} /></ContentBox></>}</>
        : !d.objectives.length ? <><PageToolbar>{switcher}</PageToolbar><ContentBox boxKey="execution.outline" title={t("outline.title")}><EmptyState title={t("outline.empty")} /></ContentBox></>
        : view === "kanban" ? <KrKanban krs={d.krs} only={d.boardKrIds} switcher={switcher} objectives={d.objectives} levels={levels} work={work} />
        : <OutlineTree objectives={d.objectives} krs={d.krs} linkable view={list ?? "table"} switcher={switcher} pillars={pillars} group={group} options={d.edit} levels={levels} work={work} />}
      <KrDrawer krs={map ? map.krs : d.krs} />
      <ObjectiveDrawer objectives={map ? map.objectives : d.objectives} krs={map ? map.krs : d.krs} options={d.edit} />
    </ListPage>
  );
}
