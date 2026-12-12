"use client";
import { SaveAsTemplateButton } from "../create/SaveAsTemplate";
import { Sparkline } from "../overview/Charts";
import { KrSource } from "../forms/Connections";
import { KrWork } from "./Work";
import { KrShares } from "./Shares";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { href } from "../nav";
import { cn } from "../cn";
import { Icon } from "../Icon";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { EmptyState } from "../EmptyState";
import { ListBox } from "../templates/ListBox";
import { DetailDrawer } from "../templates/DetailDrawer";
import { HistoryTimeline } from "./History";
import { useItem, useItemProps } from "../drawer/useItem";
import { ConfidenceRing, TrendLine, ConfidenceBars } from "../overview/Charts";
import type { CheckinStatus } from "@/lib/domain/enums";
import { statusTone, confidenceBand, type Tone } from "@/lib/domain/okr";
import type { KrRow, FeedRow, MemberLine, UnitLine, Tile, P } from "./types";
import { CheckInForm } from "./CheckInForm";
import { Discussion, Reactions, KudosButton } from "./Discussion";
import type { CheckInRow } from "./types";
import { FollowUpSection } from "./FollowUps";
import { KrEditActions } from "./OkrEdit";
import { Button } from "../Button";
import { ChangeTargetButton, ChangeList } from "./Changes";
import { SuggestButton, SuggestionList } from "./Suggestions";

const STATUS_OF: Record<Tone, CheckinStatus | null> = { on: "on_track", risk: "at_risk", off: "off_track", ns: null };
const pillStatus = (s: CheckinStatus | null) => s ?? "not_started";
const barStatus = (s: CheckinStatus | null) => s ?? "not_started";
const signed = (v: number | null) => (v === null ? "—" : `${v > 0 ? "" : v < 0 ? "−" : ""}${Math.abs(v)}`);

/**
 * Status chip for a key result's latest check-in ("No check-in" when it has none). An owner override adds a marker and its reason.
 * F7: with `progress` at 100 % or more the target is met and the chip reads Done.
 */
export function KrStatus({ status, override, progress }: { status: CheckinStatus | null; override?: string | null; progress?: number }) {
  const t = useT();
  if (progress !== undefined && progress >= 100 && status && !override) return <span data-done><StatusPill status="completed" label={t("okr.status.done")} dot /></span>;
  const label = t(`okr.status.${status ?? "none"}`);
  if (!override) return <StatusPill status={pillStatus(status)} label={label} dot />;
  return <span title={t("checkin.overriddenWhy", { reason: override })} data-override><StatusPill status={pillStatus(status)} label={`${label} · ${t("checkin.overridden")}`} dot /></span>;
}

/** A small square in the status colour, with the status as its accessible name. */
export function StatusMark({ status }: { status: CheckinStatus | null }) {
  const t = useT();
  return <i role="img" aria-label={t(`okr.status.${status ?? "none"}`)} className="inline-block h-3 w-3 shrink-0 rounded-control" style={{ background: `var(--st-${statusTone(status)}-dot)` }} />;
}

/** Owner first, then contributors, overlapping. */
export function Avatars({ people, size = 24 }: { people: P[]; size?: number }) {
  if (people.length === 0) return <span aria-hidden>—</span>;
  return (
    <span className="flex items-center" aria-label={people.map((p) => p.name).join(", ")} role="img">
      {people.map((p, i) => <span key={p.id} className={cn("rounded-full ring-2 ring-surface", i > 0 && "-ml-1")} title={p.name}><PersonAvatar initials={p.initials} color={p.color} size={size} /></span>)}
    </span>
  );
}

/**
 * One answer on the overview row: a tone edge, the question (kicker), a short answer, a sentence of detail and a link.
 * It goes to a page (href) or opens a key result (openKr).
 */
export function AnswerTile({ tile }: { tile: Tile }) {
  const { slug } = useApp();
  const props = useItemProps()(tile.openKr ? `kr:${tile.openKr}` : null);
  const body = (
    <>
      <span className="text-xs font-bold uppercase tracking-caps text-fg-muted">{tile.question}</span>
      <span className="text-lg font-bold leading-tight text-fg">{tile.answer}</span>
      {tile.spark && <TileSpark values={tile.spark} />}
      <span className="flex-1 text-sm text-fg-2">{tile.detail}</span>
      {tile.action && <span className="flex items-center gap-1 text-sm font-semibold text-accent">{tile.action}<Icon name="arrow-right" size={14} /></span>}
    </>
  );
  const cls = "flex min-h-40 flex-col gap-2 rounded-box border border-line border-t-4 bg-surface p-4 text-left shadow-box outline-none hover:shadow-pop";
  const edge = { borderTopColor: `var(--st-${tile.tone}-dot)` };
  if (tile.href) return <Link prefetch={false} data-tile={tile.id} href={href(slug, tile.href.split("#")[0] ?? "", null) + (tile.href.includes("#") ? `#${tile.href.split("#")[1]}` : "")} className={cls} style={edge}>{body}</Link>;
  if (tile.openKr) return <div data-tile={tile.id} role="button" {...props} className={cls} style={{ ...props.style, ...edge }}>{body}</div>;
  return <div data-tile={tile.id} className={cls} style={edge}>{body}</div>;
}

/** AC83: the 8-week confidence sparkline with the latest value (the line is decorative; the value is read out). */
function TileSpark({ values }: { values: (number | null)[] }) {
  const t = useT();
  const last = [...values].reverse().find((v) => v != null) ?? null;
  return <span className="flex items-center gap-2" data-tile-spark>
    <Sparkline values={values} width={120} height={28} />
    <span className="text-sm font-bold text-fg" data-spark-latest>{last === null ? "—" : last > 0 ? `+${last}` : last}</span>
    <span className="text-xs text-fg-muted">{t("home.a.sparkLabel")}</span>
  </span>;
}

/** A key result on one line: status, title, value over its progress bar, owner and contributors, and this week's check-in. */
export function KrLine({ kr }: { kr: KrRow }) {
  const t = useT();
  const props = useItemProps()(`kr:${kr.id}`);
  return (
    <div {...props} role="button" className="grid grid-cols-12 items-center gap-3 border-b border-line-subtle px-2 py-3 outline-none last:border-0 hover:bg-page">
      <span className="col-span-6 flex min-w-0 items-center gap-3"><StatusMark status={kr.status} /><span className="truncate text-sm font-semibold text-fg">{kr.title}</span></span>
      <span className="col-span-3 flex flex-col gap-1">
        <span className="text-xs font-bold" style={{ color: `var(--st-${kr.tone}-tx)` }}>{kr.valueText}</span>
        <ProgressBar value={kr.progress} status={barStatus(kr.status)} width={128} label={t("okr.progressOf", { n: kr.progress })} />
      </span>
      <span className="col-span-1"><Avatars people={[...(kr.owner ? [kr.owner] : []), ...kr.contributors]} size={24} /></span>
      <span className="col-span-2 flex items-center justify-end gap-1 text-xs" style={{ color: kr.checkedInThisWeek ? "var(--st-on-tx)" : "var(--fg-muted)" }}>
        <Icon name={kr.checkedInThisWeek ? "check" : "clock"} size={14} />{kr.checkedInThisWeek ? t("home.checkedIn") : t("home.notCheckedIn")}
      </span>
    </div>
  );
}

/** A check-in in a feed: "Emma B. checked in Partner pipeline · Fri", the value with its status, and the note. Opens the key result. */
export function FeedItem({ item }: { item: FeedRow }) {
  const t = useT();
  const { slug } = useApp();
  const props = useItemProps()(`kr:${item.krId}`);
  // AC66: an initiative update links to the initiative's side window.
  if (item.update) return (
    <Link prefetch={false} href={href(slug, `strategy?tab=initiatives&open=init:${item.update.initiativeId}`, null)} className="flex gap-3 border-b border-line-subtle py-3 text-inherit no-underline outline-none last:border-0 hover:bg-page" data-feed={item.id} data-feed-update>
      {item.author && <PersonAvatar initials={item.author.initials} color={item.author.color} size={32} />}
      <div className="min-w-0 flex-1 text-sm">
        <div className="text-fg-2"><b className="text-fg">{item.author?.name}</b> {t("feed.updatePosted")} <b className="text-fg">{item.krTitle}</b> · {item.atLabel}</div>
        <p className="m-0 mt-1 text-fg-2">{item.note}</p>
        {item.update.helpNeeded && <p className="m-0 mt-1 font-semibold text-fg">{t("initUpdate.helpNeeded", { text: item.update.helpNeeded })}</p>}
      </div>
    </Link>
  );
  return (
    <div {...props} role="button" className="flex gap-3 border-b border-line-subtle py-3 outline-none last:border-0 hover:bg-page" data-feed={item.id}>
      {item.author && <PersonAvatar initials={item.author.initials} color={item.author.color} size={32} />}
      <div className="min-w-0 flex-1 text-sm">
        <div className="text-fg-2"><b className="text-fg">{item.author?.name}</b> {t(item.kudos ? "discuss.kudosFeed" : item.statusFrom ? "feed.statusChanged" : "home.checkedInFeed")} <b className="text-fg">{item.krTitle}</b> · {item.atLabel}</div>
        {!item.kudos && <div className="mt-1 flex items-center gap-2 font-bold text-fg"><StatusMark status={item.status} />{item.valueText}{item.statusFrom && <span className="text-xs font-normal text-fg-muted" data-status-change>{t("feed.statusFromTo", { from: t(`okr.status.${item.statusFrom}`), to: t(`okr.status.${item.status}`) })}</span>}</div>}
        {item.note && <p className="m-0 mt-1 text-fg-2">{item.note}</p>}
      </div>
    </div>
  );
}

/** A team member: lead, what they own and contribute to, and whether this week's check-ins are done. */
export function MemberRow({ m }: { m: MemberLine }) {
  const t = useT();
  const sub = [m.lead ? t("home.team.leadBadge") : "", m.owns ? t("home.team.owns", { n: m.owns }) : "", m.contributes ? t("home.team.contributes", { n: m.contributes }) : ""].filter(Boolean).join(" · ");
  return (
    <div className="flex items-center gap-3 border-b border-line-subtle py-3 last:border-0" data-member={m.person.id}>
      <PersonAvatar initials={m.person.initials} color={m.person.color} size={32} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-fg">{m.person.name}</div>
        <div className="truncate text-xs text-fg-muted">{sub || m.title}</div>
      </div>
      {m.owns + m.contributes > 0 && (m.due ? <StatusPill status="at_risk" label={t("home.team.dueN", { n: m.due })} /> : <StatusPill status="on_track" label={t("home.team.done")} />)}
    </div>
  );
}

/** The team's header card: name, member avatars, people and lead, confidence ring and progress. */
export function TeamHeader({ unit, people }: { unit: { name: string; people: number; lead: P | null; confidence: number | null; tone: Tone; progress: number }; people: P[] }) {
  const t = useT();
  return (
    <section className="flex items-center gap-6 rounded-box border border-line bg-surface px-6 py-4 shadow-box" data-team-header>
      <h2 className="m-0 text-xl font-bold text-fg">{unit.name}</h2>
      <Avatars people={people.slice(0, 6)} size={32} />
      <span className="flex-1 text-sm text-fg-2">{[unit.people === 1 ? t("home.team.person") : t("home.team.people", { n: unit.people }), unit.lead ? t("home.team.lead", { name: unit.lead.name }) : ""].filter(Boolean).join(" · ")}</span>
      <ConfidenceRing value={unit.confidence} tone={unit.tone} size="md" label={t("home.confidence")} />
      <span className="flex flex-col"><b className="text-lg leading-tight text-fg">{unit.progress}%</b><span className="text-sm text-fg-muted">{t("okr.progressWord")}</span></span>
    </section>
  );
}

/** Units on one line each: lead, name, a few members, confidence (coloured) and progress. */
export function UnitLines({ units, link = false }: { units: UnitLine[]; /** F21 (AC87): each line opens the team's page. */ link?: boolean }) {
  const t = useT();
  const { slug } = useApp();
  if (!units.length) return <EmptyState title={t("home.noTeams")} />;
  return (
    <ul className="m-0 flex list-none flex-col p-0" aria-label={t("home.teams")}>
      {units.map((u) => (
        <li key={u.id} className="flex items-center gap-3 border-b border-line-subtle py-3 last:border-0" data-unit-line={u.id}>
          {u.lead ? <PersonAvatar initials={u.lead.initials} color={u.lead.color} size={28} /> : <span className="h-7 w-7" />}
          {link ? <Link prefetch={false} href={href(slug, `teams?tab=overview&unit=${u.id}`, null)} className="min-w-0 flex-1 truncate rounded-control text-sm font-semibold text-fg outline-none hover:text-accent hover:underline" data-team-link={u.name}>{u.name}</Link>
            : <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{u.name}</span>}
          {!link && <Avatars people={u.people} size={20} />}
          <span className="w-12 text-right text-sm font-bold" style={{ color: `var(--st-${u.tone}-tx)` }} title={t("okr.col.confidence")}>{signed(u.confidence)}</span>
          <ProgressBar value={u.progress} status={STATUS_OF[u.tone] ?? "completed"} width={link ? 64 : 96} label={t("okr.progressOf", { n: u.progress })} />
          {!link && <span className="w-12 text-right text-xs text-fg-2">{u.progress}%</span>}
        </li>
      ))}
    </ul>
  );
}

const STATUS_FILTER = ["on_track", "at_risk", "off_track", "none"] as const;
/** Key results as a list with search and a status filter. Rows open the key result drawer (KrDrawer on the page). */
export function KrList({ boxKey, title, krs, status, lastCheckIn = false }: { boxKey: string; title: string; krs: KrRow[]; status?: string; lastCheckIn?: boolean }) {
  const t = useT();
  return (
    <div id={boxKey}>
      <ListBox<KrRow> key={status ?? ""} boxKey={boxKey} title={title} rows={krs} rowKey={(k) => k.id} kind="kr"
        search={{ placeholder: t("okr.search"), text: (k) => `${k.title} ${k.objective} ${k.unitName} ${k.owner?.name ?? ""}` }}
        filters={[{ key: "status", label: t("okr.filter.status"), options: STATUS_FILTER.map((s) => ({ value: s, label: t(`okr.status.${s}`) })), test: (k, v) => (k.status ?? "none") === v }]}
        initialFilters={status ? { status } : undefined}
        columns={[
          { key: "title", header: t("okr.col.kr"), sort: (k) => k.title, cell: (k) => <span className="block min-w-0"><span className="block font-semibold">{k.title}</span><span className="block text-xs text-fg-muted">{k.objective}</span></span> },
          { key: "unit", header: t("okr.col.unit"), sort: (k) => k.unitName, cell: (k) => <span className="text-fg-2">{k.unitName}</span> },
          { key: "owner", header: t("okr.col.owner"), sort: (k) => k.owner?.name ?? "", cell: (k) => k.owner ? <span className="flex items-center gap-2"><PersonAvatar initials={k.owner.initials} color={k.owner.color} size={24} />{k.owner.name}</span> : "—" },
          { key: "status", header: t("okr.col.status"), sort: (k) => k.status ?? "", cell: (k) => <KrStatus status={k.status} override={k.override} progress={k.progress} /> },
          ...(lastCheckIn ? [{ key: "last", header: t("okr.col.last"), sort: (k: KrRow) => k.history[0]?.at ?? "", cell: (k: KrRow) => <span className="text-fg-2">{k.lastCheckIn ?? "—"}</span> }] : []),
          { key: "progress", header: t("okr.col.progress"), align: "right", sort: (k) => k.progress, cell: (k) => <span className="flex items-center justify-end gap-3"><ProgressBar value={k.progress} status={barStatus(k.status)} width={96} label={t("okr.progressOf", { n: k.progress })} />{k.progress}%</span> },
        ]} />
    </div>
  );
}

/** The latest confidence of each person who checked in, newest first ("Mona 3, Per 4"). */
function confidenceByPerson(kr: KrRow): string {
  const seen = new Map<string, number>();
  for (const c of kr.history) if (c.author && c.confidence && !seen.has(c.author.id)) seen.set(c.author.id, c.confidence);
  return [...seen].map(([id, n]) => `${kr.history.find((c) => c.author?.id === id)!.author!.name.split(" ")[0]} ${n}`).join(", ");
}

/**
 * The key result side window (?open=kr:<id>, spec v17 w-side-kr): header with status, owners, confidence and last check-in;
 * tabs Overview · Check-ins · Work · History · Discussion; footer Edit target and Check in, rare actions behind ⋯.
 */
export function KrDrawer({ krs }: { krs: KrRow[] }) {
  const t = useT();
  const { selected, close, open } = useItem();
  const onClose = useCallback(() => close(), [close]);
  const i = selected?.startsWith("kr:") ? krs.findIndex((k) => k.id === selected.slice(3)) : -1;
  const kr = i >= 0 ? krs[i] : undefined;
  const step = (j: number) => (krs[j] ? () => open(`kr:${krs[j]!.id}`) : undefined);
  const [form, setForm] = useState(false);
  const [goTo, setGoTo] = useState<{ id: string; n: number } | undefined>();
  // F11: a click on a chart point starts a comment on that week in the Discussion tab.
  const [draft, setDraft] = useState<{ text: string; n: number } | null>(null);
  useEffect(() => { setForm(false); setGoTo(undefined); }, [kr?.id]);
  if (!kr) return <DetailDrawer open={false} onClose={onClose} item={null} />;
  const latest = kr.history.find((c) => !c.skipped);
  const people = [...(kr.owner ? [kr.owner] : []), ...kr.contributors];
  const conf = [...kr.history].reverse().filter((c) => !c.skipped && c.confidence != null).slice(-10);
  const changeAsTarget = kr.canRequestChange && !kr.pendingChange;
  const checkIn = () => { setForm(true); setGoTo((g) => ({ id: "checkins", n: (g?.n ?? 0) + 1 })); };
  return (
    <DetailDrawer open onClose={onClose} item={{
      presence: `kr:${kr.id}`,
      kicker: `${t("okr.kicker")} · ${kr.objective}`,
      title: kr.title,
      nav: { prev: step(i - 1), next: step(i + 1) },
      tab: goTo,
      meta: <>
        <KrStatus status={kr.status} override={kr.override} progress={kr.progress} />
        {kr.confidenceDrop && <StatusPill status="off_track" label={t("checkin.drop")} />}
        {kr.pendingChange && <StatusPill status="at_risk" label={t("change.pending")} />}
        {kr.riskFlag && <span title={t("follow.riskWhy")} data-risk-flag><StatusPill status="at_risk" label={t("follow.risk")} /></span>}
        <span className="flex items-center gap-2">{t("okr.owner")}<Avatars people={people} size={28} /></span>
        <span className="flex items-center gap-2" data-kr-confidence>{t("kr.confidence")}<b className="text-fg">{kr.confidence ? t("kr.confidenceN", { n: kr.confidence }) : "—"}</b></span>
        <span className="ml-auto">{t("kr.lastCheckIn", { day: kr.lastCheckIn ?? "—" })}</span>
      </>,
      actions: <>
        {changeAsTarget ? <ChangeTargetButton kr={kr} label={t("kr.editTarget")} /> : kr.canEdit && <KrEditActions kr={kr} part="edit" label={t("kr.editTarget")} />}
        {kr.canCheckIn && <Button variant="primary" onClick={checkIn}>{kr.checkedInThisWeek ? t("checkin.update") : t("checkin.open")}</Button>}
      </>,
      more: <>
        {kr.canSuggest && <SuggestButton on="kr" id={kr.id} title={kr.title} target={kr.targetText} />}
        {changeAsTarget && kr.canEdit && <KrEditActions kr={kr} part="edit" />}
        <SaveAsTemplateButton level="kr" id={kr.id} />
        <KrEditActions kr={kr} part="delete" />
      </>,
      tabs: [
        { id: "overview", label: t("krTab.overview"), content: <>
          <section className="flex items-baseline gap-2" data-kr-summary>
            <b className="text-xl text-fg">{kr.valueNow ?? kr.valueText}</b>
            <span className="text-sm text-fg-muted">{t("kr.ofTarget", { target: kr.targetText ?? kr.trend?.targetText ?? "—", p: kr.progress })}</span>
          </section>
          {kr.trend && (
            <section data-trend>
              <TrendLine label={`${t("okr.trend")}: ${kr.title}`} points={kr.trend.points} markers={kr.trend.markers}
                onPoint={(p) => { setDraft((d) => ({ text: `${p.label} (${p.actualText}): `, n: (d?.n ?? 0) + 1 })); setGoTo((g) => ({ id: "discussion", n: (g?.n ?? 0) + 1 })); }} pointLabel={(p) => t("okr.trendComment", { week: p.label })} />
            </section>
          )}
          {conf.length > 0 && (
            <section className="flex flex-col gap-3" data-confidence-history>
              <h3 className="m-0 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("kr.confidence")}</h3>
              <span className="flex flex-wrap items-end gap-4">
                <ConfidenceBars label={`${t("okr.confidenceHistory")}: ${kr.title}`} points={conf.map((c) => ({ label: c.weekLabel, value: c.confidence ?? null }))} />
                <span className="text-sm text-fg-muted">{confidenceByPerson(kr) ? t("kr.confidenceLatest", { people: confidenceByPerson(kr) }) : t("kr.confidenceByWeek")}</span>
              </span>
            </section>
          )}
          <section className="flex flex-col gap-2 rounded-box bg-page p-4" data-latest-checkin>
            {latest ? <>
              <h3 className="m-0 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("kr.latest", { day: latest.atLabel, name: latest.author?.name ?? "—" })}</h3>
              <p className="m-0 text-base text-fg">{latest.note ? `“${latest.note}”` : latest.valueText}</p>
            </> : <p className="m-0 text-sm text-fg-muted">{t("kr.noCheckIn")}</p>}
          </section>
          <KrWork kr={kr} compact />
          <section className="flex flex-col gap-2" data-kr-details>
            <h3 className="m-0 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("kr.details")}</h3>
            <dl className="m-0 grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
              {[
                { label: t("okr.objective"), value: kr.objective },
                ...(kr.contributors.length ? [{ label: t("okr.with"), value: kr.contributors.map((c) => c.name).join(", ") }] : []),
                ...(kr.trend ? [{ label: t("okr.baseline"), value: <span data-baseline className="flex items-center gap-1">{kr.edit?.baselineLockedOn && <Icon name="lock" size={14} />}{kr.edit?.baselineLockedOn ? t("okr.baselineLocked", { value: kr.trend.startText, date: kr.edit.baselineLockedOn }) : kr.trend.startText}</span> }] : []),
                ...(kr.expectedText ? [{ label: t("okr.expected"), value: kr.expectedText }] : []),
                ...(kr.edit?.dueOn ? [{ label: t("okrEdit.krDue"), value: <span data-kr-due>{kr.edit.dueOn}</span> }] : []),
                ...(kr.edit && kr.edit.cadence !== "weekly" ? [{ label: t("okrEdit.cadence"), value: <span data-kr-cadence>{t(`okrEdit.cadence.${kr.edit.cadence}`)}</span> }] : []),
              ].map((f) => <div key={f.label} className="contents"><dt className="text-fg-muted">{f.label}</dt><dd className="col-span-2 m-0 text-fg">{f.value}</dd></div>)}
            </dl>
          </section>
        </> },
        { id: "checkins", label: t("krTab.checkins"), content: <>
          {form && <CheckInForm kr={kr} onDone={() => setForm(false)} />}
          <KrShares kr={kr} />
          <section className="flex flex-col gap-2">
            <h3 className="m-0 text-base font-bold text-fg">{t("okr.history")}</h3>
            {!kr.history.length ? <EmptyState title={t("okr.noHistory")} /> : (
              <ol className="m-0 flex list-none flex-col gap-3 p-0" data-history>
                {kr.history.map((c) => (
                  <li key={c.id} className="flex gap-3 border-b border-line-subtle pb-3 last:border-0">
                    <span className="w-12 shrink-0 text-xs font-semibold text-fg-muted">{c.weekLabel}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm">{c.skipped ? <StatusPill status="not_started" label={t("checkin.skipped")} /> : <KrStatus status={c.status} override={c.overrideReason} />}<span className="text-fg-2">{c.valueText}</span>{c.confidence ? <span className="text-xs text-fg-muted">{t("checkin.confidenceOf", { n: c.confidence, band: t(`checkin.band.${confidenceBand(c.confidence)}`) })}</span> : null}</div>
                      {c.note && <p className="m-0 mt-1 text-sm text-fg-2">{c.note}</p>}
                      <div className="mt-1 text-xs text-fg-muted" data-checkin-meta>{[c.author?.name, c.effectiveLabel ? t("checkin.backdated", { day: c.effectiveLabel, entered: c.atLabel }) : c.atLabel].filter(Boolean).join(" · ")}</div>
                      <CheckInTalk c={c} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
          {kr.canKudos && <div className="flex justify-end" data-kudos><KudosButton krId={kr.id} /></div>}
        </> },
        { id: "work", label: t("krTab.work"), content: <>
          <KrWork kr={kr} />
          <KrSource krId={kr.id} />
          <FollowUpSection key={kr.id} kr={kr} />
        </> },
        { id: "history", label: t("krTab.history"), content: <>
          <ChangeList kr={kr} />
          <HistoryTimeline on="kr" id={kr.id} />
        </> },
        { id: "discussion", label: t("krTab.discussion"), content: <>
          <SuggestionList rows={kr.suggestions} />
          <Discussion key={`d-${kr.id}`} on="kr" entityId={kr.id} threads={kr.discussion ?? []} draft={draft} />
        </> },
      ],
    }} />
  );
}

/** Under a check-in: reactions, and its own small discussion (folded until opened). */
function CheckInTalk({ c }: { c: CheckInRow }) {
  const t = useT();
  const n = c.discussion?.length ?? 0;
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 flex flex-col gap-2">
      <span className="flex items-center gap-2">
        <Reactions checkInId={c.id} reactions={c.reactions ?? []} />
        <Button variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{n ? t("discuss.commentsN", { n }) : t("discuss.comment")}</Button>
      </span>
      {open && <Discussion on="check_in" entityId={c.id} threads={c.discussion ?? []} title={false} />}
    </div>
  );
}
