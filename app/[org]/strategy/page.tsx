import { levelsOf } from "@/lib/domain/tasks";
import { pickView, levelsFromLink, displayOf } from "@/lib/domain/companyViews";
import { initiativeThreads, outlineWork } from "@/lib/db/initiatives";
import { OverviewPage, ListPage, ContentBox, EmptyState, StrategyStatement, PillarGrid, HowWeWork, StrategyPeriod, FoundationDiscussion, FoundationEditButton, ShareLinkButton, KrDrawer, ObjectiveDrawer, OutlineTree, CompanyOverview, NewButton, PeriodPicker, ClosedNote, PeriodHistory, Initiatives, CompanyMap, AlignmentViews, PageViewSwitch, LinkButton, ChangesBox } from "@/components/betelos";
import { getPrefs } from "@/lib/db/queries";
import { initiativesPage } from "@/lib/db/initiatives";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { foundation, companyOkrs, history, alignmentMatrix, orgChart } from "@/lib/db/strategy";
import { fill } from "@/lib/domain/format";
import { changesFor } from "@/lib/db/homeFirst";
import { newMenuData } from "@/lib/db/templates";

/**
 * Strategy › Foundation: purpose, ambition, pillars with their company objectives, how we work, the strategy period (read-only).
 * Strategy › Company OKRs: the top unit's objectives by pillar, with how many team objectives support each (?period=).
 * Strategy › History: how each closed period ended.
 */
export default async function Strategy({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; period?: string; view?: string; show?: string; group?: string; sort?: string; fields?: string; expand?: string; changes?: string; since?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const company = sp.tab === "company";
  const info = await pageInfo(ctx, "strategy", { tab: company ? "company" : sp.tab === "history" || sp.tab === "alignment" || sp.tab === "initiatives" ? sp.tab : "foundation" });
  if (sp.tab === "history") {
    // AC85 See all from a Home tab's What changed: the same changes, all of them, above the period history.
    const since = Number(sp.changes ? sp.since : NaN);
    const ch = sp.changes && Number.isFinite(since) ? await changesFor(ctx, sp.changes, since) : null;
    const h = await history(ctx);
    const objectives = h.flatMap((p) => p.company);
    const krs = h.flatMap((p) => p.krs);
    return (
      <ListPage kicker={ctx.org.name} title={info.tab?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}>
        {ch && <ChangesBox boxKey="strategy.changes" title={t("changes.box", { scope: ch.label })} since={t("changes.boxSub", { n: ch.rows.length, when: new Date(since).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) })} rows={ch.rows} />}
        <PeriodHistory periods={h} />
        <KrDrawer krs={krs} />
        <ObjectiveDrawer objectives={objectives} krs={krs} options={{ units: [], krs: [], pillars: [], rootUnitId: null }} />
      </ListPage>
    );
  }
  if (sp.tab === "initiatives") {
    const w = await initiativesPage(ctx);
    return (
      <ListPage kicker={ctx.org.name} title={info.tab?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}>
        <Initiatives rows={w.rows} work={w.work} threads={w.threads} units={w.units} capacity={w.capacity} levels={levelsOf((await getPrefs(ctx))["show:strategy.initiatives"], "strategy.initiatives")} />
      </ListPage>
    );
  }
  if (sp.tab === "alignment") {
    const [a, c, units] = await Promise.all([alignmentMatrix(ctx, sp.period), companyOkrs(ctx, sp.period), orgChart(ctx, sp.period)]);
    return (
      <ListPage kicker={ctx.org.name} title={info.tab?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        countdown={a.period?.countdown} actions={<PeriodPicker period={a.period} />}>
        <AlignmentViews matrix={{ cols: a.cols, rows: a.rows }} map={c.map} objectives={c.objectives} krs={c.krs} units={units} />
        <KrDrawer krs={a.krs} />
        <ObjectiveDrawer objectives={a.objectives} krs={a.krs} options={a.edit} />
      </ListPage>
    );
  }
  if (company) {
    const c = await companyOkrs(ctx, sp.period);
    const [prefs, work, notes] = await Promise.all([getPrefs(ctx), outlineWork(ctx, c.krs), c.map.periodId ? initiativeThreads(ctx, [c.map.periodId], "map") : Promise.resolve({} as Record<string, never[]>)]);
    // F22 (AC94): Overview the first time, the person's last view after that; a link opens the view, Show and Display it was shared with.
    const view = pickView(sp.view, prefs["view:strategy.company"]);
    const levels = levelsFromLink(sp.show) ?? levelsOf(prefs["show:strategy.company"], "strategy.company");
    const display = displayOf(prefs["display:strategy.company"], { group: sp.group, sort: sp.sort, fields: sp.fields, expand: sp.expand });
    const o = c.overview;
    // F23: the New menu's rights, templates and the page's items (AC102–AC104).
    const create = await newMenuData(ctx, { objectives: c.objectives, krs: c.objectives.flatMap((x) => x.krIds.map((id) => ({ id, title: c.krs.find((k) => k.id === id)?.title ?? "", objectiveId: x.id }))), work });
    const switcher = <PageViewSwitch value={view} fallback="overview" prefKey="view:strategy.company" drop={["start", "path", "mapview", "depth", "colour", "layers"]}
      options={(["overview", "rows", "cards", "columns", "map"] as const).map((v) => ({ value: v, label: t(`company.view.${v}`) }))} />;
    const pillarOf = Object.fromEntries(c.groups.flatMap((g, i) => g.objectives.map((x) => [x.id, { key: g.id, label: g.title, order: i }])));
    // PLAT-AC-44 (spec v29): the summary strip stays on every view, Columns and Map included.
    return (
      <ListPage kicker={c.kicker} title={info.tab?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
        actions={<><PeriodPicker period={c.period} /><LinkButton href={`/${org}/reports?tab=review`}>{t("overview.startReview")}</LinkButton><NewButton data={create} options={c.edit} page={info.tab?.label ?? ""} /></>}
        countdown={c.period?.countdown}
        summary={c.objectives.length ? { label: t("overview.company"), items: [
            { value: `${o.progress}%`, label: t("overview.progress"), sub: o.expected != null ? t("overview.expected", { n: o.expected }) : undefined, tone: o.expected == null ? undefined : o.progress >= o.expected ? "ok" : o.progress >= o.expected - 15 ? "risk" : "off" },
            { value: `${o.health.on} · ${o.health.risk} · ${o.health.off}`, label: t("overview.split"), sub: t("overview.splitSub", { n: o.health.none }) },
            { value: o.confidence ?? "—", label: t("overview.confidence"), sub: o.confidenceChange != null ? t("overview.change", { n: `${o.confidenceChange > 0 ? "+" : ""}${o.confidenceChange}` }) : undefined, tone: o.confidenceChange != null && o.confidenceChange < 0 ? "risk" : undefined },
            { value: o.checkInRate != null ? `${o.checkInRate}%` : "—", label: t("overview.rate") },
          ] } : undefined}>
        <ClosedNote period={c.period} />
        {!c.objectives.length ? <ContentBox boxKey="strategy.company" title={info.tab?.label ?? ""}><EmptyState title={t("company.empty")} /></ContentBox>
          : view === "overview" ? <CompanyOverview objectives={c.objectives} krs={c.krs} work={work} expected={o.expected} switcher={switcher} />
          : view === "map" ? <CompanyMap map={c.map} objectives={c.objectives} krs={c.krs} switcher={switcher} notes={c.map.periodId ? notes[c.map.periodId] ?? [] : []} />
          : <OutlineTree boxKey="strategy.company" title={info.tab?.label ?? ""} objectives={c.objectives} krs={c.krs} switcher={switcher} linkable group="pillar" groups={["pillar"]}
              view={view === "rows" ? "table" : view} levels={levels} work={work} display={display} options={c.edit} pillars={pillarOf}
              columnsView={{ krs: c.krs, work, pillars: c.groups.map((g) => ({ id: g.id, title: g.title, objectives: g.objectives })), teams: c.map.teams, options: c.edit }} />}
        <KrDrawer krs={c.krs} />
        <ObjectiveDrawer objectives={c.objectives} krs={c.krs} options={c.edit} />
      </ListPage>
    );
  }
  const d = await foundation(ctx);
  const shell = { kicker: [ctx.org.name, d?.horizon].filter(Boolean).join(" · "), title: info.tab?.label ?? info.page?.label ?? "", help: info.page?.help, helpLabel: t("app.help"), actions: <><ShareLinkButton />{d?.canEdit && <FoundationEditButton value={d.edit} />}</> };
  if (!d) return <OverviewPage {...shell} main={<ContentBox boxKey="strategy.empty" title={t("strategy.pillars")}><EmptyState title={t("strategy.empty")} sub={t("strategy.emptySub")} /></ContentBox>} />;
  return (
    <OverviewPage {...shell}
      header={<><StrategyStatement purpose={d.purpose} ambition={d.ambition} horizon={d.horizon} /><PillarGrid pillars={d.pillars} /></>}
      row={[<HowWeWork key="how" items={d.howWeWork} />, <StrategyPeriod key="period" period={d.period} />, <FoundationDiscussion key="talk" threads={d.discussion} />]}>
      <KrDrawer krs={d.krs} />
    </OverviewPage>
  );
}
