"use client";
// Help wanted (F20, AC79) and Follow-up (F19): help requests and tasks in one grouped list. A row opens what it is about (key result or initiative) with its thread.
import { useMemo, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { addTask } from "@/lib/db/taskActions";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { StatusPill, type PillTone } from "../StatusPill";
import { PersonAvatar } from "../PersonAvatar";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { HelpActions } from "../HelpRequests";
import { DisplayMenu, DisplaySection } from "../PageToolbar";
import { Field, Select, TextInput } from "../Field";
import type { HelpItem, TaskItem } from "@/lib/db/workList";

type Row = { key: string; parent: string | null; group?: { label: string; n: number }; help?: HelpItem; task?: TaskItem };
const HELP_PILL: Record<string, PillTone> = { open: "not_started", accepted: "on_track", done: "completed" };
const TASK_PILL: Record<string, PillTone> = { todo: "not_started", doing: "on_track", blocked: "off_track", done: "completed" };
const BOARD: Record<string, string> = { open: "todo", accepted: "doing", done: "done", todo: "todo", doing: "doing", blocked: "blocked" };

const grouped = (groups: { id: string; label: string; helps?: HelpItem[]; tasks?: TaskItem[] }[], keepEmpty = false): Row[] =>
  groups.flatMap((g) => {
    const items = [...(g.tasks ?? []).map((x) => ({ key: `t:${x.id}`, parent: `g:${g.id}`, task: x })), ...(g.helps ?? []).map((x) => ({ key: `h:${x.id}`, parent: `g:${g.id}`, help: x }))];
    return items.length || keepEmpty ? [{ key: `g:${g.id}`, parent: null, group: { label: g.label, n: items.length } }, ...items] : [];
  });

function useAbout() {
  const t = useT();
  return (a: { kind: string; title: string }) => `${t(`help.kind.${a.kind}`)} · ${a.title}`;
}

function HelpStatus({ h }: { h: HelpItem }) {
  const t = useT();
  return <span className="flex flex-col items-start gap-1">
    <StatusPill status={HELP_PILL[h.status] ?? "not_started"} label={t(`help.status.${h.status}`)} />
    {h.status === "accepted" && h.helper && <span className="text-xs text-fg-muted" data-help-helper>{t("help.takenBy", { name: h.helper })}</span>}
    {h.status === "open" && h.offeredBy && <span className="text-xs text-fg-muted" data-help-offer>{t("help.offeredBy", { name: h.offeredBy })}</span>}
  </span>;
}

/** Team page › Help wanted: To us (open first, overdue marked; Accept, Decline, Offer help) and From us (Remind, Withdraw, Mark done). */
export function HelpWanted({ to, from }: { to: HelpItem[]; from: HelpItem[] }) {
  const t = useT();
  const about = useAbout();
  const rows = useMemo(() => grouped([{ id: "to", label: t("helpWanted.to"), helps: to }, { id: "from", label: t("helpWanted.from"), helps: from }]), [t, to, from]);
  const people = useMemo(() => [...new Set([...to, ...from].flatMap((h) => [h.from?.name ?? "", h.helper ?? ""]).filter(Boolean))].sort(), [to, from]);
  const columns: Column<Row>[] = [
    { key: "request", header: t("helpWanted.col.request"), cell: (r) => r.group ? <span className="flex items-center gap-2 py-1 font-semibold text-fg" data-help-group>{r.group.label}<span className="text-xs font-normal text-fg-muted">{r.group.n}</span></span> : (
      <span className="flex flex-col gap-1 py-1" data-help-row={r.help!.text}><span className="font-semibold text-fg">{r.help!.text}</span><span className="text-xs text-fg-muted">{about(r.help!.about)}</span></span>) },
    { key: "fromTo", header: t("helpWanted.col.fromTo"), cell: (r) => r.help ? <span className="text-sm text-fg-2">{`${r.help.from?.name ?? r.help.fromUnit} → ${r.parent === "g:to" ? t("helpWanted.us") : r.help.to}`}</span> : null },
    { key: "since", header: t("helpWanted.col.since"), cell: (r) => r.help ? <span className="whitespace-nowrap text-sm" style={{ color: r.help.overdue ? "var(--st-off-tx)" : "var(--fg-2)" }} data-help-overdue={r.help.overdue || undefined}>{r.help.overdue ? t("help.overdueSince", { date: r.help.sinceLabel }) : r.help.sinceLabel}</span> : null },
    { key: "status", header: t("helpWanted.col.status"), cell: (r) => r.help ? <HelpStatus h={r.help} /> : null },
    { key: "actions", header: t("helpWanted.col.actions"), align: "right", cell: (r) => r.help ? <HelpActions h={r.help} align="end" /> : null },
  ];
  const filters: ListFilter<Row>[] = [
    { key: "side", label: t("helpWanted.filter.side"), options: [{ value: "from", label: t("helpWanted.from") }, { value: "to", label: t("helpWanted.to") }], test: (r, v) => !r.group && r.parent === `g:${v}` },
    { key: "status", label: t("helpWanted.filter.status"), options: ["open", "accepted", "done"].map((s) => ({ value: s, label: t(`help.status.${s}`) })), test: (r, v) => !!r.help && r.help.status === v },
    { key: "person", label: t("helpWanted.filter.person"), options: people.map((p) => ({ value: p, label: p })), test: (r, v) => !!r.help && (r.help.from?.name === v || r.help.helper === v) },
  ];
  if (!to.length && !from.length) return <ContentBox boxKey="teams.help" title={t("helpWanted.box")}><EmptyState title={t("helpWanted.empty")} sub={t("helpWanted.emptySub")} /></ContentBox>;
  return <ListBox<Row> boxKey="teams.help" title={t("helpWanted.box")} sub={t("helpWanted.sub", { to: to.length, from: from.length })} rows={rows} rowKey={(r) => r.key} columns={columns}
    search={{ placeholder: t("helpWanted.search"), text: (r) => (r.help ? `${r.help.text} ${r.help.about.title} ${r.help.from?.name ?? ""} ${r.help.to}` : "") }}
    filters={filters} pageBar tree={{ parent: (r) => r.parent }} openKey={(r) => r.help?.about.open ?? null} />;
}

/** Follow-up › For me and All: one box "Tasks and help requests". For me groups: My tasks · Help requests to me and my teams · Help requests I sent; All groups by team. */
export function FollowUpWork({ groups, mine, teams }: { groups: { id: string; label: string; tasks: TaskItem[]; helps: HelpItem[] }[]; mine: boolean; teams: string[] }) {
  const t = useT();
  const about = useAbout();
  const [groupBy, setGroupBy] = useState<"default" | "none">("default");
  const flat = useMemo(() => groups.flatMap((g) => [...g.tasks.map((x) => ({ g, task: x as TaskItem | undefined, help: undefined as HelpItem | undefined })), ...g.helps.map((x) => ({ g, task: undefined as TaskItem | undefined, help: x as HelpItem | undefined }))]), [groups]);
  const rows = useMemo(() => groupBy === "none"
    ? flat.map((x): Row => (x.task ? { key: `t:${x.task.id}:${x.g.id}`, parent: null, task: x.task } : { key: `h:${x.help!.id}:${x.g.id}`, parent: null, help: x.help }))
    : grouped(groups), [groupBy, flat, groups]);
  const items = flat.length, late = flat.filter((x) => (x.task ?? x.help)!.overdue && (x.task ?? x.help)!.status !== "done").length;
  const days = (iso: string | null) => { if (!iso) return 0; return Math.round((Date.now() - Date.parse(`${iso}T00:00:00Z`)) / 86400000); };
  const due = (x: TaskItem | HelpItem) => {
    const d = "dueOn" in x ? x.dueOn : x.since, label = "dueOn" in x ? x.dueLabel : x.sinceLabel;
    if (!x.overdue || x.status === "done") return label;
    const n = "dueOn" in x ? days(d) : 0;
    return n > 1 ? t("work.overdueDays", { n }) : n === 1 ? t("work.overdue1") : t("help.overdueSince", { date: label });
  };
  const columns: Column<Row>[] = [
    { key: "item", header: t("work.col.item"), cell: (r) => r.group ? <span className="flex items-center gap-2 py-1 font-semibold text-fg" data-work-group>{r.group.label}<span className="text-xs font-normal text-fg-muted">{r.group.n}</span></span> : (
      <span className="flex items-center gap-2 py-1" data-work-row={(r.task?.title ?? r.help!.text)}>
        <span className="shrink-0 rounded-control bg-selected px-1 text-xs font-bold uppercase tracking-caps text-accent">{t(r.task ? "work.kind.task" : "work.kind.help")}</span>
        <span className={(r.task ?? r.help)!.status === "done" ? "text-fg-muted line-through" : "font-semibold text-fg"}>{r.task?.title ?? r.help!.text}</span>
      </span>) },
    { key: "belongs", header: t("work.col.belongs"), cell: (r) => r.group ? null : <span className="text-sm text-fg-2">{about((r.task ?? r.help)!.about)}</span> },
    { key: "owner", header: t("work.col.owner"), cell: (r) => { const p = r.task ? r.task.owner : r.help?.from; return p ? <span className="flex items-center gap-2 whitespace-nowrap text-sm text-fg-2"><PersonAvatar initials={p.initials} color={p.color} size={24} />{p.name}</span> : null; } },
    { key: "due", header: t("work.col.due"), cell: (r) => { const x = r.task ?? r.help; return x ? <span className="whitespace-nowrap text-sm" style={{ color: x.overdue && x.status !== "done" ? "var(--st-off-tx)" : "var(--fg-2)" }}>{due(x)}</span> : null; } },
    { key: "status", header: t("work.col.status"), cell: (r) => r.task ? <StatusPill status={TASK_PILL[r.task.status] ?? "not_started"} label={t(`task.status.${r.task.status}`)} /> : r.help ? <HelpStatus h={r.help} /> : null },
    { key: "actions", header: t("work.col.actions"), align: "right", cell: (r) => r.help ? <HelpActions h={r.help} align="end" /> : null },
  ];
  const filters: ListFilter<Row>[] = [
    { key: "show", label: t("work.show"), options: [{ value: "tasks", label: t("work.show.all") }, { value: "help", label: t("help.kind.help") }], test: (r, v) => !r.group && (v === "tasks" || !!r.help) },
    { key: "status", label: t("work.filter.status"), options: ["todo", "doing", "blocked", "open", "accepted", "done"].map((s) => ({ value: s, label: t(s === "open" || s === "accepted" ? `help.status.${s}` : `task.status.${s}`) })), test: (r, v) => (r.task ?? r.help)?.status === v },
    ...(mine ? [] : [{ key: "team", label: t("work.filter.team"), options: teams.map((n) => ({ value: n, label: n })), test: (r: Row, v: string) => !!(r.task ?? r.help) && groups.find((g) => `g:${g.id}` === r.parent)?.label === v }]),
  ];
  const boxKey = `follow.${mine ? "mine" : "all"}`;
  if (!items) return <ContentBox boxKey={boxKey} title={t("work.box")}><EmptyState title={t("work.empty")} sub={t(mine ? "work.emptyMine" : "work.emptyAll")} /></ContentBox>;
  return <ListBox<Row> boxKey={boxKey} title={t("work.box")} sub={t("work.sub", { n: items, late })} rows={rows} rowKey={(r) => r.key} columns={columns}
    search={{ placeholder: t("work.search"), text: (r) => { const x = r.task ?? r.help; return x ? `${r.task?.title ?? r.help!.text} ${x.about.title}` : ""; } }}
    filters={filters} initialFilters={{ show: "tasks" }} pageBar tree={groupBy === "none" ? undefined : { parent: (r) => r.parent }} openKey={(r) => (r.task ?? r.help)?.about.open ?? null}
    board={{ columns: ["todo", "doing", "blocked", "done"].map((value) => ({ value, label: t(`task.status.${value}`) })), column: (r) => (r.group ? "" : BOARD[(r.task ?? r.help)!.status] ?? ""),
      card: (r) => <span className="flex flex-col gap-1 text-sm"><b className="text-fg">{r.task?.title ?? r.help?.text}</b><span className="text-xs text-fg-muted">{r.task || r.help ? about((r.task ?? r.help)!.about) : ""}</span></span> }}
    action={<DisplayMenu><DisplaySection label={t("display.group")}><Select width="md" value={groupBy} onChange={(v) => setGroupBy(v as "default" | "none")}
      options={[{ value: "default", label: t(mine ? "work.group.mine" : "work.group.team") }, { value: "none", label: t("work.group.none") }]} /></DisplaySection></DisplayMenu>} />;
}

/** Follow-up header: New task (primary) on a key result or initiative; I own it (F19 quick add). */
export function NewTaskButton({ parents }: { parents: { value: string; label: string }[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ parent: "", title: "", dueOn: "" });
  if (!parents.length) return null;
  return <>
    <Button variant="primary" onClick={() => setOpen(true)}>{t("work.newTask")}</Button>
    {open && <Modal open onOpenChange={setOpen} title={t("work.newTask")}>
      <form className="flex flex-col gap-4" data-new-task onSubmit={async (e) => {
        e.preventDefault();
        const [kind, id] = v.parent.split(":");
        const r = await run(() => addTask(slug, { initiativeId: kind === "init" ? id! : null, keyResultId: kind === "kr" ? id! : null }, { title: v.title, dueOn: v.dueOn || null }));
        if (r.ok) { setOpen(false); setV({ parent: "", title: "", dueOn: "" }); }
      }}>
        <Field label={t("work.newTask.title")}><TextInput required maxLength={200} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
        <Field label={t("work.col.belongs")}><Select value={v.parent} onChange={(x) => setV({ ...v, parent: x })} placeholder={t("work.newTask.pick")} options={parents} /></Field>
        <Field label={t("work.col.due")}><TextInput type="date" value={v.dueOn} onChange={(e) => setV({ ...v, dueOn: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setOpen(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary" disabled={!v.parent || !v.title.trim()}>{t("work.newTask.add")}</Button></div>
      </form>
    </Modal>}
  </>;
}
