import { headers } from "next/headers";
import { feedKey } from "@/lib/db/calendarFeed";
import { ListPage, SectionSwitch, PageToolbar, TemplateLibrary, NewTemplateButton, ImportOkrs, CycleSettings, WordingSettings, LimitsSettings, RulesSettings, CycleHistory } from "@/components/betelos";
import { cycleHistory } from "@/lib/db/history";
import { limitsOf } from "@/lib/domain/limits";
import { rulesOf } from "@/lib/domain/orgRules";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { importRef } from "@/lib/db/okrImport";
import { getPeriods, periodDates } from "@/lib/db/periods";
import { checkInDayOf, timeZoneOf } from "@/lib/domain/cycle";
import { canManageOrg } from "@/lib/domain/permissions";
import { fill } from "@/lib/domain/format";
import { newMenuData } from "@/lib/db/templates";
import { companyOkrs } from "@/lib/db/strategy";
import { getPrefs } from "@/lib/db/queries";
import { levelsOf } from "@/lib/domain/tasks";

const TABS = ["cycle", "templates", "import"] as const;

/** Settings › OKRs: how OKRs work in the org. Cycle (F1), Templates (F17, F23) and Import (F15 wave 1). */
export default async function OkrSettings({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as (typeof TABS)[number]) ? sp.tab! : "cycle";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "settings/okrs", { tab });
  const admin = canManageOrg(ctx.actor);
  const [ref, ps] = await Promise.all([admin && tab === "import" ? importRef(ctx) : { units: [], people: [] }, getPeriods(ctx.org.id)]);
  const cur = ps.find((p) => p.state === "current"), next = ps.find((p) => p.state === "next");
  const period = next ?? cur;
  const brief = (p: typeof cur) => (p ? { label: p.label, weeks: p.weeks, dates: periodDates(p), startOn: p.startOn } : null);
  const day = checkInDayOf(ctx.org.settings);
  const origin = process.env.APP_URL ?? `https://${(await headers()).get("host") ?? ""}`;
  // Templates: Use template needs where things may go, so the company's OKRs this period are the items to put them under.
  const company = tab === "templates" ? await companyOkrs(ctx) : null;
  const create = company ? await newMenuData(ctx, { objectives: company.objectives, krs: company.objectives.flatMap((x) => x.krIds.map((id) => ({ id, title: company.krs.find((k) => k.id === id)?.title ?? "", objectiveId: x.id }))) }) : null;
  const levels = tab === "templates" ? levelsOf((await getPrefs(ctx))["show:settings.templates"], "settings.templates") : [];
  return (
    <ListPage kicker={ctx.org.name} title={info.item?.kind === "tab" ? info.item.label : info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
      actions={tab === "templates" && !ctx.actor.viewer && !ctx.actor.commenter ? <NewTemplateButton /> : undefined}>
      <PageToolbar><SectionSwitch /></PageToolbar>
      {tab === "cycle" && <CycleSettings key={`${day}-${next?.weeks}-${timeZoneOf(ctx.org.settings)}`} checkInDay={day} timeZone={timeZoneOf(ctx.org.settings)} current={brief(cur)} next={brief(next)} canEdit={admin} feedUrl={`${origin}/${ctx.org.slug}/calendar.ics?key=${feedKey(ctx.org.id)}`} />}
      {tab === "cycle" && <WordingSettings key={JSON.stringify(ctx.org.settings?.terms ?? {}) + JSON.stringify(ctx.org.settings?.thresholds ?? {})} objective={ctx.org.settings?.terms?.objective ?? "Objective"} keyResult={ctx.org.settings?.terms?.keyResult ?? "Key result"} risk={ctx.org.settings?.thresholds?.risk ?? 10} off={ctx.org.settings?.thresholds?.off ?? 25} canEdit={admin} />}
      {tab === "cycle" && <LimitsSettings key={`limits:${JSON.stringify(ctx.org.settings?.limits ?? {})}`} limits={limitsOf(ctx.org.settings)} canEdit={admin} />}
      {tab === "cycle" && <RulesSettings key={`rules:${JSON.stringify(ctx.org.settings?.rules ?? {})}`} rules={rulesOf(ctx.org.settings)} canEdit={admin} />}
      {tab === "cycle" && <CycleHistory rows={await cycleHistory(ctx)} />}
      {create && company && <TemplateLibrary data={create} options={company.edit} levels={levels} />}
      {tab === "import" && <ImportOkrs refData={ref} period={period?.label ?? ""} canImport={admin} />}
    </ListPage>
  );
}
