"use client";
import { useMemo, useState } from "react";
import { useT } from "../Strings";
import { useItem } from "../drawer/useItem";
import { setNewContext } from "../create/selection";
import { ContentBox } from "../ContentBox";
import { FilterBar } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { Button } from "../Button";
import { Icon } from "../Icon";
import { ProgressBar } from "../ProgressBar";
import { StatusPill } from "../StatusPill";
import { TrendLine } from "../overview/Charts";
import { Chip } from "../home/TeamTree";
import { KrStatus } from "../home/Okr";
import { INIT_PILL, taskSummary, InitiativeDrawer } from "./Initiatives";
import { objectiveTone } from "@/lib/domain/timeline";
import { against, weekBrief } from "@/lib/domain/companyViews";
import type { KrRow, ObjectiveRow } from "../home/types";
import type { OutlineWork } from "@/lib/db/initiatives";

const PILL = { on: "on_track", risk: "at_risk", off: "off_track", done: "completed", ns: "not_started" } as const;
const OPEN = new Set(["open", "accepted"]);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}`;

/**
 * Strategy › Company OKRs · Overview (F22, AC95): objectives against the expected line, their key results with points against expected,
 * the initiatives under a selected key result, and a side panel saying why the selected key result reads the way it does.
 * The box has its own switch: Brief (the week in words) · Objectives · Decisions (change and help requests waiting).
 */
export function CompanyOverview({ objectives, krs, work, expected, switcher }: { objectives: ObjectiveRow[]; krs: KrRow[]; work: OutlineWork; expected: number | null; switcher: React.ReactNode }) {
  const t = useT();
  const { open } = useItem();
  const byId = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"brief" | "objectives" | "decisions">("objectives");
  const shown = objectives.filter((o) => !q || `${o.title} ${o.krIds.map((id) => byId.get(id)?.title ?? "").join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const [openObj, setOpenObj] = useState<string | null>(objectives[0]?.id ?? null);
  const [sel, setSel] = useState<string | null>(objectives[0]?.krIds[0] ?? null);
  const kr = sel ? byId.get(sel) : undefined;
  const companyKrs = objectives.flatMap((o) => o.krIds.map((id) => byId.get(id)).filter((k): k is KrRow => !!k));
  // Decisions: target change requests and help requests waiting on the company's key results and their initiatives.
  const decisions = [
    ...companyKrs.flatMap((k) => (k.changes ?? []).filter((c) => c.status === "pending").map((c) => ({ key: `chg:${c.id}`, kind: t("company.decision.change"), title: k.title, text: `${c.beforeText} → ${c.afterText}${c.reason ? ` · ${c.reason}` : ""}`, open: `kr:${k.id}` }))),
    ...companyKrs.flatMap((k) => (k.followUps ?? []).filter((f) => f.kind === "ask" && OPEN.has(f.status)).map((f) => ({ key: `ask:${f.id}`, kind: t("company.decision.help", { to: f.toUnit ?? f.owner?.name ?? "" }), title: f.text, text: k.title, open: `kr:${k.id}` }))),
    ...work.initiatives.flatMap((i) => i.help.filter((h) => OPEN.has(h.status)).map((h) => ({ key: `help:${h.id}`, kind: t("company.decision.help", { to: h.to }), title: h.text, text: i.title, open: `init:${i.id}` }))),
  ];
  const brief = weekBrief(companyKrs);
  const tone = (o: ObjectiveRow) => objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null));
  return (<>
    <div data-page-toolbar><FilterBar filterSetId="strategy.company.overview" placeholder={t("outline.search")} q={q} onQ={setQ} filters={[]} values={{}} onValues={() => {}}
      count={t(shown.length === 1 ? "count.objectives1" : "count.objectivesN", { n: shown.length })} action={switcher} /></div>
    <div className="grid grid-cols-3 items-start gap-6" data-company-overview>
      <div className="col-span-2">
        <ContentBox boxKey="strategy.company.overview" title={t("company.overview.title")} sub={t("company.overview.sub", { n: shown.length })}
          tools={<ViewSwitch label={t("company.overview.switch")} value={mode} onChange={(v) => setMode(v as typeof mode)}
            options={[{ value: "brief", label: t("company.brief") }, { value: "objectives", label: t("company.objectives") }, { value: "decisions", label: decisions.length ? t("company.decisionsN", { n: decisions.length }) : t("company.decisions") }]} />}>
          {mode === "brief" && <ul className="m-0 flex list-none flex-col gap-3 p-6 text-sm text-fg" data-brief>{brief.map((b) => <li key={b.key}>{t(b.key, b.vars)}</li>)}</ul>}
          {mode === "decisions" && (decisions.length ? <ul className="m-0 flex list-none flex-col p-2" data-decisions>{decisions.map((d) => (
            <li key={d.key} className="flex items-center gap-3 border-b border-line-subtle px-4 py-3 last:border-0">
              <span className="flex min-w-0 flex-1 flex-col"><span className="text-xs font-bold uppercase tracking-caps text-fg-muted">{d.kind}</span><b className="truncate text-sm text-fg">{d.title}</b><span className="truncate text-xs text-fg-2">{d.text}</span></span>
              <Button variant="ghost" onClick={() => open(d.open)}>{t("common.open")}</Button>
            </li>))}</ul> : <p className="m-0 px-6 py-4 text-sm text-fg-muted">{t("company.decisions.none")}</p>)}
          {mode === "objectives" && <ul className="m-0 flex list-none flex-col p-2" data-overview-objectives>{shown.map((o) => {
            const isOpen = openObj === o.id;
            return <li key={o.id} className="border-b border-line-subtle last:border-0" data-overview-objective={o.title}>
              <div className="flex items-center gap-3 px-3 py-3">
                <button type="button" aria-expanded={isOpen} aria-label={t(isOpen ? "common.collapse" : "common.expand")} onClick={() => setOpenObj(isOpen ? null : o.id)}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-accent"><Icon name={isOpen ? "chevron-down" : "chevron-right"} size={16} /></button>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <b className="truncate text-sm text-fg">{o.title}</b>
                  <span className="truncate text-xs text-fg-muted">{[o.owner?.name, t(o.krIds.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: o.krIds.length }), o.supportedBy !== undefined ? t(o.supportedBy === 1 ? "company.teams1" : "company.teamsN", { n: o.supportedBy }) : null].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="flex w-48 flex-col gap-1">
                  <ProgressBar value={o.progress ?? 0} status={PILL[tone(o)]} width="full" expected={expected} label={t("okr.progressOf", { n: o.progress ?? 0 })} />
                  <span className="text-xs text-fg-2" data-against-expected>{expected != null ? t("company.ofExpected", { n: o.progress ?? 0, e: expected }) : `${o.progress ?? 0}%`}</span>
                </span>
                <StatusPill status={PILL[tone(o)]} label={t(`okr.tone.${tone(o)}`)} dot />
                <Button variant="ghost" onClick={() => open(`obj:${o.id}`)}>{t("company.openObjective")}</Button>
              </div>
              {isOpen && <ul className="m-0 flex list-none flex-col gap-1 pb-3 pl-12 pr-3">{o.krIds.map((id) => byId.get(id)).filter((k): k is KrRow => !!k).map((k) => {
                const pts = against(k.progress, k.expectedPct);
                const inits = work.initiatives.filter((i) => i.krs.some((x) => x.id === k.id));
                return <li key={k.id} className="flex flex-col">
                  <div data-overview-kr={k.title} onClick={() => { setSel(k.id); setNewContext(`kr:${k.id}`); }}
                    className={`flex cursor-pointer items-center gap-3 rounded-control px-3 py-2 ${sel === k.id ? "bg-selected" : "hover:bg-page"}`}>
                    <Chip kind="kr" label={t("show.chip.kr")} />
                    <button type="button" aria-pressed={sel === k.id} onClick={(e) => { e.stopPropagation(); setSel(k.id); setNewContext(`kr:${k.id}`); }} className="flex min-w-0 flex-1 cursor-pointer flex-col rounded-control text-left"><span className="truncate text-sm text-fg">{k.title}</span><span className="truncate text-xs text-fg-muted">{[k.owner?.name, k.valueShort ?? k.valueText].filter(Boolean).join(" · ")}</span></button>
                    {pts != null && <span className={`whitespace-nowrap text-xs font-semibold ${pts < 0 ? "text-danger-fg" : "text-fg-2"}`} data-pts={pts}>{t("company.pts", { n: signed(pts) })}</span>}
                    <KrStatus status={k.status} override={k.override} progress={k.progress} />
                    <Button variant="ghost" onClick={(e) => { e.stopPropagation(); open(`kr:${k.id}`); }}>{t("company.quickView")}</Button>
                  </div>
                  {sel === k.id && <ul className="m-0 flex list-none flex-col gap-1 py-1 pl-10" data-overview-inits>{inits.length ? inits.map((i) => (
                    <li key={i.id}><button type="button" onClick={() => open(`init:${i.id}`)} className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left hover:bg-page" data-overview-init={i.title}>
                      <Chip kind="init" label={t("show.chip.init")} /><span className="flex-1 truncate text-sm text-fg">{i.title}</span>
                      <span className="text-xs text-fg-2">{taskSummary(t, i)}</span><StatusPill status={INIT_PILL[i.status]} label={t(`init.status.${i.status}`)} />
                    </button></li>)) : <li className="px-3 py-2 text-xs text-fg-muted">{t("columns.noWork")}</li>}</ul>}
                </li>;
              })}</ul>}
            </li>;
          })}</ul>}
        </ContentBox>
      </div>
      <ContentBox boxKey="strategy.company.why" title={kr?.title ?? t("company.why.empty")} sub={kr ? [kr.objective, kr.owner?.name].filter(Boolean).join(" · ") : undefined}>
        {kr ? <WhyPanel kr={kr} onOpen={() => open(`kr:${kr.id}`)} /> : <p className="m-0 px-6 py-4 text-sm text-fg-muted">{t("company.why.pick")}</p>}
      </ContentBox>
    </div>
    <InitiativeDrawer rows={work.initiatives} threads={work.threads} />
  </>);
}

/** The side panel (AC95): value now, expected by now, against expected, confidence and its change, the latest check-in note, progress by week. */
function WhyPanel({ kr, onOpen }: { kr: KrRow; onOpen: () => void }) {
  const t = useT();
  const pts = against(kr.progress, kr.expectedPct);
  const last = kr.history.find((c) => !c.skipped);
  const prevConf = kr.history.filter((c) => c.confidence != null)[1]?.confidence ?? null;
  const conf = kr.confidence ?? null;
  const cell = (label: string, value: React.ReactNode, sub?: string, key?: string) => (
    <div className="flex flex-col gap-1" data-why={key}><span className="text-xs font-semibold text-fg-muted">{label}</span><b className="text-lg text-fg">{value}</b>{sub && <span className="text-xs text-fg-2">{sub}</span>}</div>
  );
  return (
    <div className="flex flex-col gap-4 p-6" data-why-panel>
      <div className="grid grid-cols-2 gap-4">
        {cell(t("company.why.now"), kr.valueNow ?? kr.valueText, kr.targetText ? t("company.why.ofTarget", { target: kr.targetText }) : undefined, "now")}
        {cell(t("company.why.expected"), kr.expectedText ?? "—", kr.expectedPct != null ? t("company.why.way", { n: kr.expectedPct }) : undefined, "expected")}
        {cell(t("company.why.against"), pts != null ? t("company.pts", { n: signed(pts) }) : "—", pts != null ? t(pts < 0 ? "company.why.below" : "company.why.above") : undefined, "against")}
        {cell(t("company.why.confidence"), conf ?? "—", conf != null && prevConf != null ? t(conf < prevConf ? "company.why.down" : conf > prevConf ? "company.why.up" : "company.why.same", { n: prevConf }) : undefined, "confidence")}
      </div>
      <div className="flex flex-col gap-1" data-why="note"><span className="text-xs font-semibold text-fg-muted">{t("company.why.reads")}</span>
        <p className="m-0 text-sm text-fg">{last?.note || t("company.why.noNote")}</p>
        {last && <span className="text-xs text-fg-muted">{t("company.why.by", { name: last.author?.name ?? "", day: last.atLabel })}</span>}
      </div>
      {kr.trend && <div className="flex flex-col gap-1" data-why="weeks"><span className="text-xs font-semibold text-fg-muted">{t("company.why.weeks")}</span><TrendLine label={t("company.why.weeks")} points={kr.trend.points} height={120} /></div>}
      <span><Button onClick={onOpen}>{t("company.openKr")}</Button></span>
    </div>
  );
}
