"use client";
import * as Popover from "@radix-ui/react-popover";
import { useEffect, useMemo, useState } from "react";
import { CompanyColumns } from "./CompanyColumns";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { Timeline } from "../Timeline";
import { ColumnBrowser } from "../ColumnBrowser";
import { Field, Select, TextInput } from "../Field";
import { Modal } from "../Modal";
import { ObjectiveForm, KrForm } from "../home/OkrEdit";
import { Button } from "../Button";
import { BoxTools } from "../ContentBox";
import { CardGrid, CardKicker, CardTitle } from "../CardGrid";
import { StatusPill } from "../StatusPill";
import { OUTLINE_GROUPS, groupObjectives, cardOrder, type OutlineGroup } from "@/lib/domain/outline";
import { setPref } from "@/lib/db/actions";
import { objectivesVersion } from "@/lib/db/presenceActions";
import { useRouter } from "next/navigation";
import { DisplayMenu, DisplaySection } from "../PageToolbar";
import { setObjectiveDue, bulkUpdateKrs, linkSupports } from "@/lib/db/okrEditActions";
import { krWork } from "@/lib/db/initiativeActions";
import { href } from "../nav";
import { CADENCES } from "@/lib/domain/enums";
import { objectiveTone, monthTicks } from "@/lib/domain/timeline";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { ProgressBar } from "../ProgressBar";
import { Chip, Supports } from "../home/TeamTree";
import { Avatars, StatusMark, KrStatus } from "../home/Okr";
import { FollowUpCount } from "../home/FollowUps";
import type { KrRow, ObjectiveRow, OkrOptions } from "../home/types";
import { filterOptions } from "@/lib/domain/okrFilters";
import { PAGE_LEVELS, type Level } from "@/lib/domain/tasks";
import { DISPLAY_DEFAULT, DISPLAY_FIELDS, DISPLAY_GROUPS, DISPLAY_OPEN, DISPLAY_SORTS, closedDepth, holds, type Display } from "@/lib/domain/companyViews";
import type { InitiativeRow, OutlineWork } from "@/lib/db/initiatives";
import type { TaskRow } from "@/lib/db/tasks";
import { ShowLevels } from "../PageToolbar";
import { INIT_PILL, taskSummary, InitiativeDrawer } from "./Initiatives";
import { TASK_PILL } from "../TaskList";
import { PersonAvatar } from "../PersonAvatar";

type Row =
  | { key: string; parent: null; kind: "group"; label: string; n: number }
  | { key: string; parent: string | null; kind: "obj"; obj: ObjectiveRow }
  | { key: string; parent: string | null; kind: "kr"; kr: KrRow; under?: string }
  | { key: string; parent: string | null; kind: "init"; init: InitiativeRow; under?: string }
  | { key: string; parent: string | null; kind: "task"; task: TaskRow; under?: string };

const STATUSES = ["on_track", "at_risk", "off_track", "none"] as const;
const PILL = { on: "on_track", risk: "at_risk", off: "off_track", done: "completed", ns: "not_started" } as const;
const bar = (s: KrRow["status"]) => s ?? "not_started";

type Pillars = Record<string, { key: string; label: string; order: number }>;
export type OutlineField = Field;
type Field = "progress" | "status" | "confidence" | "people" | "last" | "follow" | "help" | "team" | "tags";
const FIELDS: Field[] = ["progress", "status", "confidence", "people", "last", "follow"];
type SortBy = "status" | "progress" | "due" | "owner";

/**
 * The OKR list (Execution › Table, Cards, Timeline, Columns; Strategy › Company OKRs): objectives with their key results as one tree in one box.
 * The page toolbar above the box holds search, filter, the page's view switch (`switcher`) and Display (group by, sort, fields).
 * Groups (strategic priority, team, owner, status) are collapsible sections in the box (AC40). Selecting key results shows the
 * selection bar with Bulk edit over the toolbar; Esc clears it (AC42). Export lives in the page header's ⋯ menu.
 */
export function OutlineTree({ objectives, krs, boxKey = "execution.outline", title, linkable = false, view = "table", switcher, pillars = {}, group: startGroup = "none", groups = OUTLINE_GROUPS, options, levels: shownLevels, work, display: startDisplay, columnsView, showPage, krNote = {}, fields }: {
  objectives: ObjectiveRow[]; krs: KrRow[]; boxKey?: string; title?: string; linkable?: boolean;
  view?: "table" | "cards" | "timeline" | "columns"; switcher?: React.ReactNode; pillars?: Pillars; group?: OutlineGroup; groups?: readonly OutlineGroup[];
  /** Form choices: with them, the Columns view adds objectives and key results ("+" rows) and links with ⌥ L. */ options?: OkrOptions;
  /** The Show switch (AC59): with it, the Table view shows these levels; `work` holds the initiatives and tasks when they are shown. */
  levels?: Level[]; work?: OutlineWork;
  /** F22 (AC97): the page's Display (group, sort, fields, open levels), saved per person as `display:<boxKey>` and kept in the link. */
  display?: Display;
  /** F22 (AC99): the page's own Columns view; it gets the objectives shown and the Show levels. */
  columnsView?: Omit<React.ComponentProps<typeof CompanyColumns>, "objectives" | "levels">;
  /** Which page default the Show switch resets to (lib/domain/tasks PAGE_LEVELS), and notes after key result titles (shared with other teams, AC72). */
  showPage?: string; krNote?: Record<string, string>;
  /** F21 (AC84): fixed columns in this order (Home: owner, status, progress, last check-in); no Fields choice. */
  fields?: Field[];
}) {
  const t = useT();
  const { slug, people = [], prefs } = useApp();
  const { run } = useWrite();
  const byId = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const [disp, setDisp] = useState<Display | undefined>(startDisplay);
  const [group, setGroupState] = useState<OutlineGroup>(startDisplay?.group ?? startGroup);
  const fieldList: Field[] = disp ? [...DISPLAY_FIELDS] : FIELDS;
  const [hiddenOwn, setHidden] = useState<Set<Field>>(() => new Set(((prefs[`fields:${boxKey}`] as string | undefined) ?? "").split(",").filter((x): x is Field => (FIELDS as string[]).includes(x))));
  const hidden = disp ? new Set<Field>(DISPLAY_FIELDS.filter((f) => !disp.fields.includes(f))) : hiddenOwn;
  // AC97: Display changes the list in place, is saved for the person on this page and kept in the link; Reset returns to the page default.
  const changeDisplay = (next: Display) => {
    setDisp(next); setGroupState(next.group); void setPref(slug, `display:${boxKey}`, next);
    if (!linkable) return;
    const u = new URL(window.location.href);
    const put = (k: string, v: string, def: string) => { if (v === def) u.searchParams.delete(k); else u.searchParams.set(k, v); };
    put("group", next.group, DISPLAY_DEFAULT.group); put("sort", next.sort, DISPLAY_DEFAULT.sort); put("fields", next.fields.join(","), DISPLAY_DEFAULT.fields.join(",")); put("expand", next.open, DISPLAY_DEFAULT.open);
    window.history.replaceState(window.history.state, "", u.href);
  };
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [owner, setOwner] = useState("");
  const [due, setDue] = useState("");
  const [cadence, setCadence] = useState("");
  const [sortOwn, setSortBy] = useState<SortBy>("status");
  const sortBy: SortBy | "title" = disp?.sort ?? sortOwn;
  const setGroup = (g: OutlineGroup) => {
    setGroupState(g); void setPref(slug, `group:${boxKey}`, g);
    if (linkable) { const u = new URL(window.location.href); if (g === startGroup) u.searchParams.delete("group"); else u.searchParams.set("group", g); window.history.replaceState(window.history.state, "", u.href); }
  };
  const toggleField = (f: Field) => setHidden((h) => { const n = new Set(h); if (n.has(f)) n.delete(f); else n.add(f); void setPref(slug, `fields:${boxKey}`, [...n].join(",")); return n; });
  // Esc clears the selection (AC42).
  useEffect(() => {
    if (!picked.size) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPicked(new Set()); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picked.size]);
  const [picks, setPicksState] = useState<Level[] | undefined>(shownLevels);
  // F22 (AC94): with the page's Display, the Show levels are in the link too (?show=).
  const setPicks = (next: Level[]) => {
    setPicksState(next);
    if (!disp || !linkable) return;
    const u = new URL(window.location.href); u.searchParams.set("show", next.join(",")); window.history.replaceState(window.history.state, "", u.href);
  };
  const levels = useMemo<Level[]>(() => ((view === "table" || view === "cards" || (view === "columns" && columnsView)) && picks ? picks : ["objectives", "krs"]), [view, picks, columnsView]);
  // AC97: sort objectives within each group (status first by default).
  const ordered = useMemo(() => {
    if (!disp) return objectives;
    const tone = (o: ObjectiveRow) => objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null));
    return [...objectives].sort(disp.sort === "title" ? (a, b) => a.title.localeCompare(b.title) : cardOrder(disp.sort, tone));
  }, [objectives, disp, byId]);
  const rows = useMemo<Row[]>(() => {
    const show = new Set(levels);
    const showObj = show.has("objectives"), showKr = show.has("krs"), showInit = show.has("initiatives"), showTask = show.has("tasks");
    const g0 = showObj ? group : "none";
    const out: Row[] = [];
    const seen = new Set<string>();
    const add = (r: Row) => { if (!seen.has(r.key)) { seen.add(r.key); out.push(r); } };
    const inits = work?.initiatives ?? [], krTasks = work?.krTasks ?? [];
    for (const g of groupObjectives(ordered, g0, (id) => byId.get(id)?.status ?? null, t("columns.noOwner"), (id) => pillars[id] ?? null, t("outline.noPillar"))) {
      if (g0 !== "none") add({ key: `group:${g.key}`, parent: null, kind: "group", label: g.label.startsWith("okr.tone.") ? t(g.label) : g.label, n: g.objectives.length });
      for (const o of g.objectives) {
        if (showObj) add({ key: o.id, parent: g0 === "none" ? null : `group:${g.key}`, kind: "obj", obj: o });
        for (const krId of o.krIds) {
          const kr = byId.get(krId);
          if (!kr) continue;
          // Levels next to each other nest; a lower level without its parent lists flat, naming what it belongs to (AC59).
          if (showKr) add({ key: kr.id, parent: showObj ? o.id : null, kind: "kr", kr, under: showObj ? undefined : o.title });
          for (const i of inits.filter((x) => x.krs.some((k) => k.id === kr.id))) {
            const ik = showKr ? `init:${kr.id}:${i.id}` : `init:${i.id}`;
            if (showInit) add({ key: ik, parent: showKr ? kr.id : null, kind: "init", init: i, under: showKr ? undefined : kr.title });
            if (showTask) for (const x of i.tasks) add(showInit ? { key: `task:${ik}:${x.id}`, parent: ik, kind: "task", task: x } : { key: `task:${x.id}`, parent: null, kind: "task", task: x, under: i.title });
          }
          // A key result's own tasks sit directly under it.
          if (showTask) for (const x of krTasks.filter((y) => y.keyResultId === kr.id)) add(showKr ? { key: `task:${kr.id}:${x.id}`, parent: kr.id, kind: "task", task: x, under: t("show.krTask") } : { key: `task:${x.id}`, parent: null, kind: "task", task: x, under: kr.title });
        }
      }
    }
    return out;
  }, [ordered, byId, group, t, pillars, levels, work]);
  // AC96: what each row holds below it (only the levels shown), e.g. "2 initiatives · 7 tasks".
  const held = useMemo(() => {
    const parentOf = new Map(rows.map((r) => [r.key, r.parent]));
    const out = new Map<string, Partial<Record<Level, number>>>();
    const lv = { kr: "krs", init: "initiatives", task: "tasks" } as const;
    for (const r of rows) {
      if (r.kind !== "kr" && r.kind !== "init" && r.kind !== "task") continue;
      for (let p = r.parent; p; p = parentOf.get(p) ?? null) { const c = out.get(p) ?? {}; c[lv[r.kind]] = (c[lv[r.kind]] ?? 0) + 1; out.set(p, c); }
    }
    return out;
  }, [rows]);
  const holdsOf = (k: string) => (disp && held.get(k) ? holds(held.get(k)!, t) : "");
  // Open levels (AC97): which rows start closed.
  const closed = useMemo(() => {
    if (!disp) return undefined;
    const lvl = closedDepth(disp.open, levels);
    const kind = lvl === "objectives" ? "obj" : lvl === "krs" ? "kr" : null;
    return kind ? rows.filter((r) => r.kind === kind && held.has(r.key)).map((r) => r.key) : [];
  }, [disp, levels, rows, held]);
  const pick = (id: string, on: boolean) => setPicked((p) => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
  const clear = () => { setPicked(new Set()); setOwner(""); setDue(""); setCadence(""); };
  const apply = () => { void run(() => bulkUpdateKrs(slug, [...picked], { ownerId: owner || undefined, dueOn: due || undefined, cadence: cadence || undefined })).then(clear); };
  const sortCards = (objs: ObjectiveRow[]) => sortBy === "title" ? [...objs].sort((a, b) => a.title.localeCompare(b.title)) : [...objs].sort(cardOrder(sortBy, (o) => objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))));
  const krCount = rows.filter((r) => r.kind === "kr").length;
  // AC96: the count names the lowest level shown ("10 key results", "31 tasks").
  const lowestCount = () => {
    const low = levels.at(-1)!; const kind = { objectives: "obj", krs: "kr", initiatives: "init", tasks: "task" }[low];
    const n = new Set(rows.filter((r) => r.kind === kind).map((r) => (r.kind === "obj" ? r.obj.id : r.kind === "kr" ? r.kr.id : r.kind === "init" ? r.init.id : r.kind === "task" ? r.task.id : r.key))).size;
    return t(n === 1 ? `count.${low}1` : `count.${low}N`, { n });
  };

  const OPEN_HELP = new Set(["open", "accepted"]);
  const helpCount = (r: Row) => r.kind === "kr" ? (r.kr.followUps ?? []).filter((f) => f.kind === "ask" && OPEN_HELP.has(f.status)).length
    : r.kind === "init" ? r.init.help.filter((h) => OPEN_HELP.has(h.status)).length : r.kind === "task" ? r.task.help.filter((h) => OPEN_HELP.has(h.status)).length : 0;
  const allColumns: Column<Row>[] = [
    { key: "name", header: t("outline.col.name"), cell: (r) => r.kind === "group"
      ? <span className="flex items-center gap-2 py-1" data-outline-group={r.label}><b className="text-fg">{r.label}</b><span className="text-xs text-fg-muted">{t(r.n === 1 ? "home.tree.obj1" : "home.tree.objN", { n: r.n })}</span></span>
      : r.kind === "obj"
      ? <span className="flex flex-col gap-1 py-1">
          <span className="flex items-center gap-2"><Chip kind="obj" label={t("home.objective")} /><b className="text-fg">{r.obj.title}</b></span>
          <span className="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">{r.obj.supportedBy !== undefined
            ? <span data-supported-by={r.obj.supportedBy}>{t(r.obj.supportedBy === 0 ? "company.supportedBy0" : r.obj.supportedBy === 1 ? "company.supportedBy1" : "company.supportedBy", { n: r.obj.supportedBy })}</span>
            : <><span>{r.obj.unitName}</span>{r.obj.supports && <><span aria-hidden>·</span><Supports obj={r.obj} /></>}</>}
            {holdsOf(r.key) && <><span aria-hidden>·</span><span data-holds>{holdsOf(r.key)}</span></>}</span>
        </span>
      : r.kind === "init"
      ? <span className="flex flex-col gap-1 py-1" data-outline-init={r.init.title}>
          <span className="flex items-center gap-2"><Chip kind="init" label={t("show.chip.init")} /><span className="text-fg">{r.init.title}</span></span>
          {(r.under || holdsOf(r.key)) && <span className="text-xs text-fg-muted" data-holds={holdsOf(r.key) || undefined}>{[r.under, holdsOf(r.key)].filter(Boolean).join(" · ")}</span>}
        </span>
      : r.kind === "task"
      ? <span className="flex items-center gap-2" data-outline-task={r.task.title}><Chip kind="task" label={t("show.chip.task")} /><span className="text-fg">{r.task.title}</span>{r.under && <span className="text-xs text-fg-muted">· {r.under}</span>}</span>
      : <span className="flex items-center gap-2">
          {r.kr.canEdit && <input type="checkbox" aria-label={t("bulk.pick", { title: r.kr.title })} checked={picked.has(r.kr.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => pick(r.kr.id, e.target.checked)} className="h-4 w-4 accent-(--color-accent)" />}
          {disp ? <Chip kind="kr" label={t("show.chip.kr")} /> : <StatusMark status={r.kr.status} />}<span className="flex flex-col"><span className="text-fg">{r.kr.title}</span>
          {krNote[r.kr.id] && <span className="text-xs text-fg-muted" data-shared>{krNote[r.kr.id]}</span>}
          {(r.under || holdsOf(r.key)) && <span className="text-xs text-fg-muted" data-holds={holdsOf(r.key) || undefined}>{[r.under, holdsOf(r.key)].filter(Boolean).join(" · ")}</span>}</span></span> },
    { key: "progress", header: t("outline.col.progress"), cell: (r) => r.kind === "group" || r.kind === "task" ? null : r.kind === "init"
      ? <span className="whitespace-nowrap text-sm text-fg-2" data-init-counts>{taskSummary(t, r.init)}</span>
      : r.kind === "obj"
      ? (r.obj.progress !== undefined ? <span className="flex items-center gap-2 whitespace-nowrap text-xs text-fg-muted"><ProgressBar value={r.obj.progress} status="not_started" width={96} label={t("okr.progressOf", { n: r.obj.progress })} />{r.obj.progress}%</span> : null)
      : <span className="flex flex-col gap-1 whitespace-nowrap">
          <span className="text-xs font-bold" style={{ color: `var(--st-${r.kr.tone}-tx)` }}>{r.kr.valueShort ?? r.kr.valueText}</span>
          <ProgressBar value={r.kr.progress} status={bar(r.kr.status)} width={120} label={t("okr.progressOf", { n: r.kr.progress })} />
        </span> },
    // P2: status (with the override marker) and confidence for each key result.
    { key: "status", header: t("outline.col.status"), cell: (r) => r.kind === "kr" ? <KrStatus status={r.kr.status} override={r.kr.override} progress={r.kr.progress} />
      : r.kind === "init" ? <StatusPill status={INIT_PILL[r.init.status]} label={t(`init.status.${r.init.status}`)} />
      : r.kind === "task" ? <StatusPill status={TASK_PILL[r.task.status]} label={t(`task.status.${r.task.status}`)} /> : null },
    { key: "confidence", header: t("outline.col.confidence"), align: "right", cell: (r) => r.kind === "kr" ? <span className="text-sm text-fg-2" data-confidence>{r.kr.confidence ?? "—"}</span> : null },
    { key: "people", header: t("outline.col.people"), cell: (r) => {
      if (r.kind === "group") return null;
      if (r.kind === "init" || r.kind === "task") { const o = r.kind === "init" ? r.init.owner : r.task.owner; return o ? <PersonAvatar initials={o.initials} color={o.color} size={24} /> : null; }
      const ps = r.kind === "kr" ? [...(r.kr.owner ? [r.kr.owner] : []), ...r.kr.contributors] : r.obj.owner ? [r.obj.owner] : [];
      return ps.length ? <Avatars people={ps} size={24} /> : null;
    } },
    { key: "last", header: t("outline.col.last"), cell: (r) => {
      if (r.kind === "task") return r.task.dueLabel ? <span className={`text-sm ${r.task.overdue ? "text-danger-fg" : "text-fg-2"}`}>{r.task.dueLabel}</span> : null;
      if (r.kind === "init") return r.init.milestone ? <span className="text-sm text-fg-2">{[r.init.milestone, r.init.milestoneDate].filter(Boolean).join(" · ")}</span> : null;
      if (r.kind !== "kr") return null;
      const c = r.kr.history[0];
      if (!c) return <span className="text-fg-muted">—</span>;
      return <span className="block max-w-48 truncate text-sm text-fg-2" title={c.note || undefined}><b className="font-semibold text-fg">{c.atLabel.split(" ")[0]}</b>{c.note ? ` · ${c.note}` : ` · ${c.valueText}`}</span>;
    } },
    { key: "follow", header: t("follow.column"), cell: (r) => r.kind === "kr" ? <FollowUpCount kr={r.kr} /> : null },
    // F22 (AC96): open help requests on the row's item.
    { key: "help", header: t("company.col.help"), cell: (r) => { const n = helpCount(r); return n ? <span className="text-sm font-semibold text-danger-fg" data-help-count={n}>{t(n === 1 ? "company.help1" : "company.helpN", { n })}</span> : null; } },
    { key: "team", header: t("company.col.team"), cell: (r) => <span className="text-sm text-fg-2">{r.kind === "obj" ? r.obj.unitName : r.kind === "kr" ? r.kr.unitName : r.kind === "init" ? r.init.unitName : ""}</span> },
    { key: "tags", header: t("company.col.tags"), cell: (r) => r.kind === "obj" && r.obj.tags?.length ? <span className="text-xs text-fg-muted">{r.obj.tags.join(", ")}</span> : null },
  ];
  const columns = fields
    ? [allColumns[0]!, ...fields.map((f) => allColumns.find((c) => c.key === f)!).map((c) => (c.key === "people" ? { ...c, header: t("outline.col.owner") } : c))]
    : allColumns.filter((c) => c.key === "name" || (fieldList.includes(c.key as Field) && !hidden.has(c.key as Field)));
  // A task row opens its parent's side window (initiative or key result).
  const openOf = (r: Row) => r.kind === "group" ? null : r.kind === "obj" ? `obj:${r.obj.id}` : r.kind === "kr" ? `kr:${r.kr.id}` : r.kind === "init" ? `init:${r.init.id}`
    : r.task.initiativeId ? `init:${r.task.initiativeId}` : `kr:${r.task.keyResultId}`;

  // Owners of the objectives and key results in the list, for the Owner filter (P2).
  // AC26/AC41: the same Status, Owner and Team filters as every other Execution view.
  const { owners, teams } = filterOptions([...objectives, ...krs]);
  const filters: ListFilter<Row>[] = [{
    key: "status", label: t("outline.status"), options: STATUSES.map((s) => ({ value: s, label: t(`okr.status.${s}`) })),
    test: (r, v) => r.kind === "kr" && (r.kr.status ?? "none") === v,
  }, {
    key: "owner", label: t("outline.owner"), options: owners,
    test: (r, v) => (r.kind === "kr" ? r.kr.owner?.id === v : r.kind === "obj" ? r.obj.owner?.id === v : r.kind === "init" ? r.init.owner?.id === v : r.kind === "task" ? r.task.owner?.id === v : false),
  }, {
    key: "team", label: t("kanban.team"), options: teams,
    test: (r, v) => (r.kind === "kr" ? r.kr.unitId === v : r.kind === "obj" ? r.obj.unitId === v : r.kind === "init" ? r.init.unitId === v : false),
  }];
  const objs = (shown: Row[]) => shown.flatMap((r) => (r.kind === "obj" ? [r.obj] : []));

  const display = disp ? (
    <DisplayMenu>
      {(view === "table" || view === "cards") && <DisplaySection label={t("display.group")}>
        <Select width="md" aria-label={t("outline.group")} value={disp.group} onChange={(v) => changeDisplay({ ...disp, group: v as Display["group"] })} options={DISPLAY_GROUPS.map((g) => ({ value: g, label: t(`outline.group.${g}`) }))} />
      </DisplaySection>}
      {(view === "table" || view === "cards") && <DisplaySection label={t("display.sort")}>
        <Select width="md" aria-label={t("cards.sort")} value={disp.sort} onChange={(v) => changeDisplay({ ...disp, sort: v as Display["sort"] })} options={DISPLAY_SORTS.map((k) => ({ value: k, label: t(`cards.sort.${k}`) }))} />
      </DisplaySection>}
      {view === "table" && <DisplaySection label={t("display.fields")}>
        {DISPLAY_FIELDS.map((f) => <label key={f} className="flex items-center gap-2 text-sm text-fg"><input type="checkbox" checked={disp.fields.includes(f)} onChange={() => changeDisplay({ ...disp, fields: DISPLAY_FIELDS.filter((x) => (x === f ? !disp.fields.includes(x) : disp.fields.includes(x))) })} className="h-4 w-4 accent-(--color-accent)" />{t(`company.field.${f}`)}</label>)}
      </DisplaySection>}
      {view === "table" && <DisplaySection label={t("display.open")}>
        <Select width="md" aria-label={t("display.open")} value={disp.open} onChange={(v) => changeDisplay({ ...disp, open: v as Display["open"] })} options={DISPLAY_OPEN.map((k) => ({ value: k, label: t(`display.open.${k}`) }))} />
      </DisplaySection>}
      {(view === "columns") && <span className="text-sm text-fg-muted">{t("display.none")}</span>}
      <span className="flex items-center gap-2 border-t border-line-subtle pt-3 text-xs text-fg-muted">{t("display.saved")}
        <button type="button" className="ml-auto rounded-control px-2 font-semibold text-accent hover:bg-soft" data-display-reset onClick={() => changeDisplay(DISPLAY_DEFAULT)}>{t("show.reset")}</button></span>
    </DisplayMenu>
  ) : (
    <DisplayMenu>
      {(view === "table" || view === "cards") && groups.length > 1 && <DisplaySection label={t("display.group")}>
        <Select width="md" aria-label={t("outline.group")} value={group} onChange={(v) => setGroup(v as OutlineGroup)} options={groups.map((g) => ({ value: g, label: t(`outline.group.${g}`) }))} />
      </DisplaySection>}
      {view === "cards" && <DisplaySection label={t("display.sort")}>
        <Select width="md" aria-label={t("cards.sort")} value={sortBy} onChange={(v) => setSortBy(v as SortBy)} options={(["status", "progress", "due", "owner"] as const).map((k) => ({ value: k, label: t(`cards.sort.${k}`) }))} />
      </DisplaySection>}
      {view === "table" && !fields && <DisplaySection label={t("display.fields")}>
        {FIELDS.map((f) => <label key={f} className="flex items-center gap-2 text-sm text-fg"><input type="checkbox" checked={!hidden.has(f)} onChange={() => toggleField(f)} className="h-4 w-4 accent-(--color-accent)" />{t(f === "follow" ? "follow.column" : `outline.col.${f}`)}</label>)}
      </DisplaySection>}
      {(view === "timeline" || view === "columns") && <span className="text-sm text-fg-muted">{t("display.none")}</span>}
    </DisplayMenu>
  );
  const selection = picked.size > 0 && view === "table" ? <>
    <b className="whitespace-nowrap text-sm text-fg" data-selection-count>{t("bulk.picked", { n: picked.size })}</b>
    <Popover.Root>
      <Popover.Trigger asChild><Button variant="primary">{t("bulk.edit")}</Button></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" aria-label={t("bulk.edit")} className="z-50 flex w-(--size-popover) flex-col gap-3 rounded-control border border-line bg-surface p-4 text-sm text-fg-2 shadow-pop" data-bulk-bar>
          <Select width="md" aria-label={t("bulk.owner")} value={owner} onChange={setOwner} placeholder={t("bulk.owner")} options={people.map((p) => ({ value: p.id, label: p.name }))} />
          <label className="flex flex-col gap-1">{t("bulk.due")}<TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <Select width="md" aria-label={t("bulk.cadence")} value={cadence} onChange={setCadence} placeholder={t("bulk.cadence")} options={CADENCES.map((c) => ({ value: c, label: t(`okrEdit.cadence.${c}`) }))} />
          <Button variant="primary" disabled={!owner && !due && !cadence} onClick={apply}>{t("bulk.applyAll")}</Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    <Button variant="ghost" onClick={clear}>{t("bulk.clear")}</Button>
  </> : undefined;

  return (
    <ListBox<Row> boxKey={boxKey} title={title ?? t("outline.title")}
      sub={disp ? lowestCount() : [t(objectives.length === 1 ? "home.tree.obj1" : "home.tree.objN", { n: objectives.length }), t(krCount === 1 ? "home.tree.kr1" : "home.tree.krN", { n: krCount })].join(" · ")}
      rows={rows} rowKey={(r) => r.key} columns={columns}
      search={{ placeholder: t("outline.search"), text: (r) => (r.kind === "group" ? r.label : r.kind === "obj" ? `${r.obj.title} ${r.obj.unitName}` : r.kind === "init" ? r.init.title : r.kind === "task" ? r.task.title : r.kr.title) }}
      filters={filters} openKey={openOf} linkable={linkable}
      view={view} only toolbar={<>{shownLevels && (view === "table" || view === "cards" || (view === "columns" && columnsView)) && <ShowLevels page={boxKey} levels={levels} defaults={PAGE_LEVELS[showPage ?? boxKey] ?? PAGE_LEVELS.execution!} onChange={setPicks} />}{switcher}{display}</>} selection={selection}
      views={[
        // AC40: with a group, one section of cards per group (in the same box); otherwise one grid.
        { value: "cards", label: t("view.cards"), render: (shown) => {
          const grid = (os: ObjectiveRow[], label: string) => <CardGrid label={label} cards={sortCards(os)} cardKey={(o) => o.id} itemKey={(o) => `obj:${o.id}`}
          renderCard={(o) => <span className="flex flex-col gap-2" data-objective-card={o.title}>
            <CardKicker right={<StatusPill status={PILL[objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))]} label={t(`okr.tone.${objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))}`)} dot />}>{o.unitName}</CardKicker>
            <CardTitle>{o.title}</CardTitle>
            {o.progress !== undefined && <ProgressBar value={o.progress} status="not_started" width={160} label={t("okr.progressOf", { n: o.progress })} />}
            <span className="text-xs text-fg-muted">{[o.owner?.name, t(o.krIds.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: o.krIds.length }), o.dueOn].filter(Boolean).join(" · ")}</span>
          </span>} />;
          // Views follow the lowest level shown (platform › Show switch): cards of that level, grouped under what they belong to.
          const low = levels.at(-1)!;
          // With objectives and key results (the default), cards stay objective cards with their key results.
          // F22 (AC98): on Company OKRs the cards are always the lowest level shown.
          if (low !== "objectives" && (disp || !(low === "krs" && levels.includes("objectives")))) return <LevelCards rows={shown} kind={low === "krs" ? "kr" : low === "initiatives" ? "init" : "task"} openOf={openOf} path={!!disp} />;
          if (!shown.some((r) => r.kind === "group")) return grid(objs(shown), t("view.cards"));
          const sections: { key: string; label: string; os: ObjectiveRow[] }[] = [];
          for (const r of shown) { if (r.kind === "group") sections.push({ key: r.key, label: r.label, os: [] }); else if (r.kind === "obj") sections.at(-1)?.os.push(r.obj); }
          return <div className="flex flex-col gap-6">{sections.filter((x) => x.os.length).map((x) => (
            <section key={x.key} className="flex flex-col gap-3" data-card-group={x.label}><h3 className="m-0 text-sm font-semibold text-fg">{x.label}</h3>{grid(x.os, x.label)}</section>
          ))}</div>;
        } },
        { value: "timeline", label: t("view.timeline"), render: (shown) => <OkrTimeline objectives={objs(shown)} byId={byId} /> },
        { value: "columns", label: t("view.columns"), render: (shown) => columnsView ? <CompanyColumns {...columnsView} objectives={objs(shown).length ? objs(shown) : ordered} levels={levels} /> : <OkrColumns objectives={objs(shown)} byId={byId} options={options} /> },
      ]}
      tree={{ parent: (r) => r.parent, closed }}>
      {work && <InitiativeDrawer rows={work.initiatives} threads={work.threads} />}
    </ListBox>
  );
}

/** Timeline view (AC28): objectives across the period; drag a bar's end to move the due date (History, Undo). */
function OkrTimeline({ objectives, byId }: { objectives: ObjectiveRow[]; byId: Map<string, KrRow> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  // AC28: someone else moving a bar shows here too: poll the objectives' stamp and refresh when it moves.
  useEffect(() => {
    let seen = "", alive = true;
    const tick = async () => { const v = await objectivesVersion(slug).catch(() => ""); if (!alive || !v) return; if (seen && v !== seen) router.refresh(); seen = v; };
    void tick();
    const id = setInterval(tick, 4000);
    return () => { alive = false; clearInterval(id); };
  }, [slug, router]);
  const first = objectives.find((o) => o.startOn && o.endOn);
  if (!first) return <p className="m-0 px-6 py-4 text-sm text-fg-muted">{t("timeline.empty")}</p>;
  const range = { start: first.startOn!, end: first.endOn! };
  return <Timeline label={t("view.timeline")} rows={objectives} rowKey={(o) => o.id} range={range} ticks={monthTicks(range.start, range.end)} todayLabel={t("timeline.today")}
    itemKey={(o) => `obj:${o.id}`}
    name={(o) => <span className="flex flex-col"><b className="truncate font-semibold text-fg">{o.title}</b><span className="truncate text-xs text-fg-muted">{[o.unitName, t("timeline.due", { date: o.dueOn ?? "" })].filter(Boolean).join(" · ")}</span></span>}
    bar={(o) => ({ due: o.dueOn ?? range.end, tone: objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null)), canMove: !!o.canEdit })}
    handleLabel={(o, due) => t("timeline.handle", { title: o.title, date: due })}
    onMove={(o, due) => { void run(() => setObjectiveDue(slug, o.id, due)); }} />;
}

/** Columns view (AC29): choose Team or Owner, then an objective, then its key results. */
function OkrColumns({ objectives, byId, options }: { objectives: ObjectiveRow[]; byId: Map<string, KrRow>; options?: OkrOptions }) {
  const t = useT();
  const { open } = useItem();
  const [adding, setAdding] = useState<"obj" | "kr" | null>(null);
  const [linking, setLinking] = useState<ObjectiveRow | null>(null);
  const [by, setBy] = useState<"team" | "owner">("team");
  const [group, setGroup] = useState<string | null>(null);
  const [obj, setObj] = useState<string | null>(null);
  // F2: the fourth column lists the chosen key result's initiatives (its Work).
  const [kr, setKr] = useState<string | null>(null);
  const [work, setWork] = useState<{ kr: string; rows: { id: string; title: string; status: string; unitName: string }[] } | null>(null);
  const { slug } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!kr) return;
    let alive = true;
    void krWork(slug, kr, byId.get(kr)?.progress ?? 0).then((w) => { if (alive) setWork({ kr, rows: w.rows }); }).catch(() => {});
    return () => { alive = false; };
  }, [slug, kr, byId]);
  const keyOf = (o: ObjectiveRow) => (by === "team" ? o.unitId ?? "" : o.owner?.id ?? "-");
  const labelOf = (o: ObjectiveRow) => (by === "team" ? o.unitName ?? "" : o.owner?.name ?? t("columns.noOwner"));
  const groups = [...new Map(objectives.map((o) => [keyOf(o), { key: keyOf(o), label: labelOf(o), count: objectives.filter((x) => keyOf(x) === keyOf(o)).length }])).values()].sort((a, b) => a.label.localeCompare(b.label));
  const inGroup = objectives.filter((o) => keyOf(o) === group);
  const sel = inGroup.find((o) => o.id === obj);
  return (
    <div className="flex flex-col">
      <BoxTools>
        <span className="text-sm text-fg-2">{t("columns.startWith")}</span>
        <Select width="sm" aria-label={t("columns.startWith")} value={by} onChange={(v) => { setBy(v as "team" | "owner"); setGroup(null); setObj(null); setKr(null); }} options={[{ value: "team", label: t("columns.team") }, { value: "owner", label: t("columns.owner") }]} />
      </BoxTools>
      <ColumnBrowser label={t("view.columns")} columns={[
        { title: t(by === "team" ? "columns.team" : "columns.owner"), items: groups, selected: group, onSelect: (k) => { setGroup(k); setObj(null); setKr(null); }, empty: t("columns.none") },
        { title: t("columns.objectives"), items: inGroup.map((o) => ({ key: o.id, label: o.title, sub: o.owner?.name, count: o.krIds.length })), selected: obj, onSelect: (k) => { setObj(k); setKr(null); }, empty: t("columns.pickGroup"),
          // "+" adds an objective to the team chosen on the left; ⌥ L links an objective to another team's key result (F5).
          add: by === "team" && group && options?.units.some((u) => u.value === group) ? { label: t("columns.addObjective"), onAdd: () => setAdding("obj") } : undefined,
          onLink: options ? (k) => { const o = inGroup.find((x) => x.id === k); if (o?.canEdit) setLinking(o); } : undefined },
        { title: t("columns.krs"), items: (sel?.krIds ?? []).flatMap((id) => { const k = byId.get(id); return k ? [{ key: k.id, label: k.title, sub: k.valueShort ?? k.valueText }] : []; }), selected: kr, onSelect: setKr, empty: t("columns.pickObjective"), add: sel?.canEdit ? { label: t("columns.addKr"), onAdd: () => setAdding("kr") } : undefined },
        { title: t("columns.initiatives"), items: kr && work?.kr === kr ? work.rows.map((r) => ({ key: r.id, label: r.title, sub: [t(`init.status.${r.status}`), r.unitName].join(" · ") })) : [], selected: null,
          onSelect: (k) => router.push(href(slug, `strategy?tab=initiatives&open=init:${k}`, null)), empty: kr ? (work?.kr === kr ? t("columns.noWork") : t("common.loading")) : t("columns.pickKr"),
          action: kr ? { label: t("columns.openKr"), onClick: () => open(`kr:${kr}`) } : undefined },
      ]} />
      <p className="m-0 px-6 py-2 text-xs text-fg-muted">{t("columns.linkHint")}</p>
      {options && adding === "obj" && group && <ObjectiveForm open onOpenChange={(o) => !o && setAdding(null)} options={options} defaultUnitId={group} />}
      {adding === "kr" && sel && <KrForm open onOpenChange={(o) => !o && setAdding(null)} objectiveId={sel.id} />}
      {linking && options && <LinkForm obj={linking} options={options} onClose={() => setLinking(null)} />}
    </div>
  );
}

/** ⌥ L in Columns: link an objective to a key result of another team's objective (its "supports" link). */
function LinkForm({ obj, options, onClose }: { obj: ObjectiveRow; options: OkrOptions; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [kr, setKr] = useState(obj.supportsKrId ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => { e.preventDefault(); const r = await run(() => linkSupports(slug, obj.id, kr)); if (r.ok) onClose(); else setError(r.message); };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("columns.linkTitle", { title: obj.title })}>
      <form onSubmit={save} className="flex flex-col gap-4" data-link-form>
        <Field label={t("columns.linkTo")}><Select value={kr} placeholder={t("columns.linkPick")} onChange={(v) => { setKr(v); setError(null); }} options={options.krs.filter((k) => !obj.krIds.includes(k.value))} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("columns.link")}</Button></div>
      </form>
    </Modal>
  );
}

/** Cards of one level below objectives (Show switch, AC59): one card per item, grouped under its parent (or what it belongs to when listed flat). */
function LevelCards({ rows, kind, openOf, path = false }: { rows: Row[]; kind: "kr" | "init" | "task"; openOf: (r: Row) => string | null; /** F22 (AC98): group under the whole parent path ("Objective › Key result"). */ path?: boolean }) {
  const t = useT();
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const name = (r: Row | undefined): string => !r ? "" : r.kind === "obj" ? r.obj.title : r.kind === "kr" ? r.kr.title : r.kind === "init" ? r.init.title : r.kind === "task" ? r.task.title : r.label;
  const seen = new Set<string>();
  const sections: { label: string; cards: Row[] }[] = [];
  for (const r of rows) {
    if (r.kind !== kind) continue;
    if (r.kind !== "kr" && r.kind !== "init" && r.kind !== "task") continue;
    const id = r.kind === "kr" ? r.kr.id : r.kind === "init" ? r.init.id : r.task.id;
    if (seen.has(id)) continue; seen.add(id);
    const chain = (k: string | null): string[] => { const p = k ? byKey.get(k) : undefined; return !p || p.kind === "group" ? [] : [...chain(p.parent), name(p)]; };
    const label = path && r.parent && byKey.has(r.parent) ? chain(r.parent).join(" › ")
      : (r.under && r.under !== t("show.krTask")) ? r.under : name(byKey.get(r.parent ?? "")) || (r.kind === "kr" ? r.kr.objective : "");
    const sec = sections.find((x) => x.label === label) ?? (sections.push({ label, cards: [] }), sections.at(-1)!);
    sec.cards.push(r);
  }
  if (!sections.length) return <p className="m-0 text-sm text-fg-muted">{t("show.empty")}</p>;
  return <div className="flex flex-col gap-6" data-level-cards={kind}>{sections.map((x) => (
    <section key={x.label} className="flex flex-col gap-3" data-card-group={x.label}><h3 className="m-0 text-sm font-semibold text-fg">{x.label}</h3>
      <CardGrid label={x.label} cards={x.cards} cardKey={(r) => r.key} itemKey={openOf} renderCard={(r) => <LevelCard r={r} />} /></section>
  ))}</div>;
}

function LevelCard({ r }: { r: Row }) {
  const t = useT();
  if (r.kind === "kr") return <span className="flex flex-col gap-2" data-level-card={r.kr.title}>
    <CardKicker right={<KrStatus status={r.kr.status} override={r.kr.override} progress={r.kr.progress} />}>{r.kr.unitName}</CardKicker>
    <CardTitle>{r.kr.title}</CardTitle>
    <ProgressBar value={r.kr.progress} status={r.kr.status ?? "not_started"} width={160} label={t("okr.progressOf", { n: r.kr.progress })} />
    <span className="text-xs text-fg-muted">{[r.kr.owner?.name, r.kr.valueShort ?? r.kr.valueText].filter(Boolean).join(" · ")}</span>
  </span>;
  if (r.kind === "init") return <span className="flex flex-col gap-2" data-level-card={r.init.title}>
    <CardKicker right={<StatusPill status={INIT_PILL[r.init.status]} label={t(`init.status.${r.init.status}`)} />}>{t("show.chip.init")}</CardKicker>
    <CardTitle>{r.init.title}</CardTitle>
    <ProgressBar value={r.init.done} status="not_started" width={160} label={t("okr.progressOf", { n: r.init.done })} />
    <span className="text-xs text-fg-muted">{[r.init.owner?.name, r.init.unitName, r.init.milestoneDate, taskSummary(t, r.init)].filter(Boolean).join(" · ")}</span>
    {r.init.help.some((h) => h.status === "open" || h.status === "accepted") && <span className="text-xs font-semibold text-danger-fg">{t("company.helpN", { n: r.init.help.filter((h) => h.status === "open" || h.status === "accepted").length })}</span>}
  </span>;
  if (r.kind === "task") return <span className="flex flex-col gap-2" data-level-card={r.task.title}>
    <CardKicker right={<StatusPill status={TASK_PILL[r.task.status]} label={t(`task.status.${r.task.status}`)} />}>{t("show.chip.task")}</CardKicker>
    <CardTitle>{r.task.title}</CardTitle>
    <span className="text-xs text-fg-muted">{[r.task.owner?.name, r.task.dueLabel].filter(Boolean).join(" · ")}</span>
  </span>;
  return null;
}
