import { ListPage, KrDrawer, InitiativeDrawer, FollowUpWork, NewTaskButton, PeriodPicker, UnitPicker } from "@/components/betelos";
import { getCtx } from "@/lib/db/context";
import { pageInfo } from "@/lib/db/views";
import { followUpWork } from "@/lib/db/workList";
import { fill } from "@/lib/domain/format";

/** Follow-up (w-follow-me, w-follow-all): tasks and help requests in one box. For me (my tasks, to me and my teams, sent by me) or All (by team). */
export default async function FollowUp({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ tab?: string; period?: string; team?: string }> }) {
  const { org } = await params;
  const sp = await searchParams;
  const mine = sp.tab !== "all";
  const ctx = await getCtx(org);
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const info = await pageInfo(ctx, "follow-up", { tab: mine ? "mine" : "all" });
  const team = sp.team && sp.team !== "all" ? sp.team : undefined;
  const d = await followUpWork(ctx, mine, sp.period, team);
  // Header: Period picker · Team picker · New task (primary).
  const picker = <UnitPicker label={t("work.team")} param="team" value={team ?? "all"} options={[{ value: "all", label: t(mine ? "work.myTeams" : "work.allTeams") }, ...d.myTeams]} />;
  return (
    <ListPage kicker={d.kicker} title={info.tab?.label ?? info.page?.label ?? ""} help={info.page?.help} helpLabel={t("app.help")}
      actions={<><PeriodPicker period={d.period} />{picker}<NewTaskButton parents={d.parents} /></>}>
      <FollowUpWork key={`${mine}-${team ?? ""}`} groups={d.groups} mine={mine} teams={d.teams} />
      <KrDrawer krs={d.krs} />
      <InitiativeDrawer rows={d.initiatives} threads={d.threads} />
    </ListPage>
  );
}
