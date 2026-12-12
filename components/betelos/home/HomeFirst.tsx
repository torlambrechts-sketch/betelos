"use client";
// Home, action first (F21): the Needs you card, My work, What changed, Help wanted, Check-ins this week and Initiative updates.
import Link from "next/link";
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem, useItemProps } from "../drawer/useItem";
import { href } from "../nav";
import { Button } from "../Button";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill, type PillTone } from "../StatusPill";
import { HelpActions } from "../HelpRequests";
import { FeedItem } from "./Okr";
import { setTaskStatus } from "@/lib/db/taskActions";
import type { NeedsCell, MyTask, MyCheckIn, CheckInLine } from "@/lib/db/homeFirst";
import type { HelpItem } from "@/lib/db/workList";
import type { FeedRow, TimelineRow } from "./types";

const HELP_PILL: Record<string, PillTone> = { open: "not_started", accepted: "on_track", done: "completed" };

/** One action of a Needs you cell: open a side window, follow a link, answer a help request, or mark a task done (with Undo). */
function CellAction({ cell }: { cell: NeedsCell }) {
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const a = cell.action;
  if (!a) return null;
  if (a.type === "help") return <HelpActions h={a.help} />;
  if (a.type === "open") return <Button size="sm" variant="primary" onClick={() => open(a.open)} aria-label={`${a.label}: ${cell.title ?? ""}`}>{a.label}</Button>;
  if (a.type === "link") return <Link prefetch={false} href={href(slug, a.href.split("#")[0]!, null) + (a.href.includes("#") ? `#${a.href.split("#")[1]}` : "")} className="text-sm font-semibold text-accent hover:underline">{a.label}</Link>;
  return <span className="flex flex-wrap items-center gap-2">
    <Button size="sm" variant="primary" onClick={() => void run(() => setTaskStatus(slug, a.taskId, "done"))} aria-label={`${a.label}: ${cell.title ?? ""}`}>{a.label}</Button>
    <Link prefetch={false} href={href(slug, a.more.href.split("#")[0]!, null) + "#home-work"} className="text-sm font-semibold text-accent hover:underline">{a.more.label}</Link>
  </span>;
}

/**
 * The Needs you card (AC81, AC82): one cell per kind with its count, the oldest item, who and when, and its own action.
 * When every count is 0 it reads "Nothing waits on you this week."
 */
export function NeedsYouCard({ cells, team = false, since }: { cells: NeedsCell[]; team?: boolean; since: string }) {
  const t = useT();
  const total = cells.reduce((n, c) => n + c.count, 0);
  const title = t(team ? "needs.titleTeam" : "needs.title");
  return (
    <section aria-label={title} className="rounded-box border border-line bg-surface shadow-box" data-needs-you>
      <header className="flex items-center gap-3 border-b border-line-subtle px-4 py-3">
        <h2 className="m-0 text-base font-bold text-fg">{title}</h2>
        <span className="rounded-full bg-soft px-2 text-xs font-bold text-fg-2" data-needs-total>{t(total === 1 ? "needs.things1" : "needs.thingsN", { n: total })}</span>
        <span className="ml-auto text-xs text-fg-muted">{since}</span>
      </header>
      {total === 0
        ? <p className="m-0 px-4 py-6 text-sm text-fg-2" data-needs-nothing>{t(team ? "needs.nothingTeam" : "needs.nothing")}</p>
        : <div className="grid" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0,1fr))` }}>
          {cells.map((c, i) => (
            <div key={c.kind} className={`flex min-w-0 flex-col gap-2 p-4 ${i ? "border-l border-line-subtle" : ""}`} data-needs-cell={c.kind} data-count={c.count}>
              <span className="flex items-baseline gap-2"><b className="text-xl leading-none text-fg" data-needs-count>{c.count}</b><span className="text-sm font-semibold text-fg-2">{c.label}</span></span>
              <span className={`truncate text-sm ${c.title ? "font-semibold text-fg" : "text-fg-muted"}`} title={c.title ?? undefined}>{c.title ?? c.meta}</span>
              {c.title && <span className="truncate text-xs text-fg-muted">{c.meta}</span>}
              <span className="mt-auto pt-1"><CellAction cell={c} /></span>
            </div>
          ))}
        </div>}
    </section>
  );
}

/** One of my tasks: tick to complete in place (with Undo), what it belongs to, and when it is due. */
function WorkRow({ x }: { x: MyTask }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [error, setError] = useState<string | null>(null);
  const props = useItemProps()(x.about.open);
  const tick = async (done: boolean) => { const r = await run(() => setTaskStatus(slug, x.id, done ? "done" : "todo")); setError(r.ok ? null : r.message); };
  return (
    <li {...props} className="flex flex-wrap items-center gap-3 border-b border-line-subtle px-2 py-2 outline-none last:border-0 hover:bg-page" data-my-task={x.title}>
      <input type="checkbox" className="h-4 w-4 shrink-0 accent-accent" aria-label={t("task.tick", { title: x.title })} disabled={!x.canStatus} checked={x.status === "done"}
        onChange={(e) => void tick(e.target.checked)} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-fg">{x.title}</span>
        <span className="truncate text-xs text-fg-muted">{[x.about.title, x.helping ? t("mywork.helping", { name: x.helping }) : ""].filter(Boolean).join(" · ")}</span>
      </span>
      {x.status === "blocked" && <StatusPill status="off_track" label={t("task.status.blocked")} />}
      <span className={`whitespace-nowrap text-sm ${x.overdue ? "text-danger-fg" : "text-fg-2"}`}>{x.dueLabel}</span>
      {error && <span role="alert" className="w-full text-xs text-danger-fg" data-task-error>{error}</span>}
    </li>
  );
}

/** Home › Me › My work (AC65): my check-ins due, then my tasks (owned or helping) grouped Overdue · Today · This week. */
export function MyWork({ checkIns, groups }: { checkIns: MyCheckIn[]; groups: { group: string; tasks: MyTask[] }[] }) {
  const t = useT();
  const { open } = useItem();
  const n = checkIns.length + groups.reduce((s, g) => s + g.tasks.length, 0);
  return (
    <div id="home-work">
      <ContentBox boxKey="home.work" title={t("mywork.title")} sub={t("mywork.sub", { n })}>
        {n === 0 ? <EmptyState title={t("mywork.empty")} /> : <div className="flex flex-col gap-4" data-my-work>
          {checkIns.length > 0 && <section aria-label={t("mywork.checkIns")}>
            <h3 className="m-0 mb-1 text-xs font-bold uppercase tracking-caps text-fg-muted">{t("mywork.checkIns")} · {checkIns.length}</h3>
            <ul className="m-0 list-none p-0">{checkIns.map((c) => (
              <li key={c.krId} className="flex items-center gap-3 border-b border-line-subtle px-2 py-2 last:border-0" data-my-checkin={c.title}>
                <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-sm font-semibold text-fg">{c.title}</span><span className="truncate text-xs text-fg-muted">{c.objective}</span></span>
                <Button size="sm" onClick={() => open(`kr:${c.krId}`)} aria-label={`${t("needs.checkIn")}: ${c.title}`}>{t("needs.checkIn")}</Button>
              </li>))}</ul>
          </section>}
          {groups.map((g) => (
            <section key={g.group} aria-label={t(`mywork.group.${g.group}`)} data-work-group={g.group}>
              <h3 className="m-0 mb-1 text-xs font-bold uppercase tracking-caps text-fg-muted">{t(`mywork.group.${g.group}`)} · {g.tasks.length}</h3>
              <ul className="m-0 list-none p-0">{g.tasks.map((x) => <WorkRow key={x.id} x={x} />)}</ul>
            </section>
          ))}
        </div>}
      </ContentBox>
    </div>
  );
}

/** What changed since your last visit (AC85): who, what (before → after) and when; at most 5 rows; See all opens Strategy › History. */
export function ChangesBox({ rows, since, seeAll, title, boxKey = "home.changes" }: { rows: TimelineRow[]; since: string; /** Home: See all opens Strategy › History filtered the same way; there, no link. */ seeAll?: string; title?: string; boxKey?: string }) {
  const t = useT();
  const { slug } = useApp();
  return (
    <ContentBox boxKey={boxKey} title={title ?? t("changes.title")} sub={since}
      actions={seeAll && <Link prefetch={false} href={href(slug, seeAll.split("?")[0]!, null) + `?${seeAll.split("?")[1] ?? ""}`} className="text-sm font-semibold text-accent hover:underline" data-changes-all>{t("changes.seeAll")}</Link>}>
      {rows.length === 0 ? <EmptyState title={t("changes.none")} /> : <ul className="m-0 flex list-none flex-col p-0" data-changes>
        {rows.map((r) => (
          <li key={r.id} className="flex gap-3 border-b border-line-subtle py-2 last:border-0" data-change={r.type}>
            {r.actor ? <PersonAvatar initials={r.actor.initials} color={r.actor.color} size={24} /> : <span className="h-6 w-6 shrink-0" />}
            <span className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              <span className="text-fg-2"><b className="font-semibold text-fg">{r.actor?.name ?? t("changes.someone")}</b> {r.title.toLowerCase()}{r.subject ? <> · <b className="font-semibold text-fg">{r.subject}</b></> : null}</span>
              {r.detail && <span className="truncate text-xs text-fg-2" data-change-detail>{r.detail}</span>}
              <span className="text-xs text-fg-muted">{r.atLabel}</span>
            </span>
          </li>
        ))}
      </ul>}
    </ContentBox>
  );
}

/** A help request in a compact list: what, who → whom, since, status and the actions the viewer may take. */
function HelpLine({ h, us = false }: { h: HelpItem; us?: boolean }) {
  const t = useT();
  const props = useItemProps()(h.about.open);
  return (
    <li {...props} className="flex flex-col gap-2 border-b border-line-subtle px-2 py-2 outline-none last:border-0 hover:bg-page" data-help-line={h.text}>
      <span className="flex items-start gap-2">
        <span className="flex min-w-0 flex-1 flex-col"><span className="text-sm font-semibold text-fg">{h.text}</span>
          <span className="text-xs text-fg-muted">{`${h.from?.name ?? h.fromUnit} → ${us ? t("helpWanted.us") : h.to || t("home.help.anyone")} · ${t("needs.since", { date: h.sinceLabel })}`}</span></span>
        <StatusPill status={HELP_PILL[h.status] ?? "not_started"} label={t(`help.status.${h.status}`)} />
      </span>
      <HelpActions h={h} />
    </li>
  );
}

function HelpGroup({ label, items, us = false, empty }: { label: string; items: HelpItem[]; us?: boolean; empty: string }) {
  return <section aria-label={label} data-help-group={label}>
    <h3 className="m-0 mb-1 text-xs font-bold uppercase tracking-caps text-fg-muted">{label} · {items.length}</h3>
    {items.length ? <ul className="m-0 list-none p-0">{items.map((h) => <HelpLine key={h.id} h={h} us={us} />)}</ul> : <p className="m-0 py-2 text-sm text-fg-muted">{empty}</p>}
  </section>;
}

/** Help wanted (AC86): Company the oldest 3 open requests; a team from us and to us; Me what I asked for and where I help. */
export function HomeHelp({ help }: { help: { kind: "company"; items: HelpItem[]; total: number } | { kind: "team"; to: HelpItem[]; from: HelpItem[] } | { kind: "me"; asked: HelpItem[]; give: HelpItem[] } }) {
  const t = useT();
  if (help.kind === "company") return <ContentBox boxKey="home.help" title={t("home.help.title")} sub={t("home.help.open", { n: help.total })}>
    {help.items.length ? <ul className="m-0 list-none p-0" data-home-help>{help.items.map((h) => <HelpLine key={h.id} h={h} />)}</ul> : <EmptyState title={t("home.help.none")} />}
  </ContentBox>;
  if (help.kind === "team") return <ContentBox boxKey="home.help" title={t("home.help.title")} sub={String(help.to.length + help.from.length)}>
    <div className="flex flex-col gap-4" data-home-help><HelpGroup label={t("home.help.from")} items={help.from} empty={t("home.help.noneFrom")} /><HelpGroup label={t("home.help.to")} items={help.to} us empty={t("home.help.noneTo")} /></div>
  </ContentBox>;
  return <ContentBox boxKey="home.help" title={t("home.help.mine")} sub={String(help.asked.length + help.give.length)}>
    <div className="flex flex-col gap-4" data-home-help><HelpGroup label={t("home.help.asked")} items={help.asked} empty={t("home.help.noneAsked")} /><HelpGroup label={t("home.help.give")} items={help.give} empty={t("home.help.noneGive")} /></div>
  </ContentBox>;
}

/** Team: check-ins this week, who has and who has not (lead can nudge). */
export function CheckInsWeek({ lines, nudge }: { lines: CheckInLine[]; nudge?: React.ReactNode }) {
  const t = useT();
  const done = lines.filter((l) => l.done).length;
  return <ContentBox boxKey="home.team.checkins" title={t("checkins.title")} sub={t("checkins.of", { done, all: lines.length })} actions={nudge}>
    {lines.length ? <ul className="m-0 list-none p-0" data-checkins-week>{lines.map((l) => (
      <li key={l.person.id} className="flex items-center gap-3 border-b border-line-subtle py-2 last:border-0" data-checkin-person={l.person.name} data-done={l.done || undefined}>
        <PersonAvatar initials={l.person.initials} color={l.person.color} size={24} />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{l.person.name}</span>
        <span className="text-xs" style={{ color: l.done ? "var(--st-on-tx)" : "var(--st-risk-tx)" }}>{l.label}</span>
      </li>))}</ul> : <EmptyState title={t("checkins.none")} />}
  </ContentBox>;
}

/** Team: initiative updates this week, including initiatives the team contributes to. */
export function UpdatesBox({ rows }: { rows: FeedRow[] }) {
  const t = useT();
  return <ContentBox boxKey="home.team.updates" title={t("home.updates.title")} sub={t("home.updates.sub", { n: rows.length })}>
    {rows.length ? <div className="flex flex-col" data-home-updates>{rows.map((f) => <FeedItem key={f.id} item={f} />)}</div> : <EmptyState title={t("home.updates.none")} />}
  </ContentBox>;
}
