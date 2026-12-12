"use client";
import { useMemo, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { setNewContext } from "../create/selection";
import { useItem } from "../drawer/useItem";
import { ColumnBrowser, type BrowserColumn, type BrowserItem } from "../ColumnBrowser";
import { Select, TextInput } from "../Field";
import { Button } from "../Button";
import { createObjective, createKr, setObjectiveDue } from "@/lib/db/okrEditActions";
import { createInitiative } from "@/lib/db/initiativeActions";
import { addTask } from "@/lib/db/taskActions";
import { columnChain, pathOf, START_WITH, type ColumnKind, type StartWith } from "@/lib/domain/companyViews";
import type { Level } from "@/lib/domain/tasks";
import type { KrRow, ObjectiveRow, OkrOptions } from "../home/types";
import type { OutlineWork, InitiativeRow } from "@/lib/db/initiatives";
import type { TaskRow } from "@/lib/db/tasks";

type TeamObjective = { id: string; title: string; unitId: string; unitName: string; supportsKrId: string | null };
type Node = { kind: ColumnKind; id: string };

/**
 * Strategy › Company OKRs · Columns (F22, AC99, AC100): the first column is the chosen start ("Start the view with" in its header),
 * each next column lists what is under the selected card along the chain; levels unticked in Show are skipped. The start and the path
 * are in the link (?start=&path=). + or N adds in place (Owner, Due, Supports): Enter saves with Undo, Escape cancels.
 * Under the columns: how the selected item connects (supports, help requests, contributing teams, shared key results).
 */
export function CompanyColumns({ objectives = [], krs, work, pillars, teams, options, levels = ["objectives", "krs"] }: {
  /** Set by the list (OutlineTree) that hosts the view. */ objectives?: ObjectiveRow[]; krs: KrRow[]; work: OutlineWork; pillars: { id: string; title: string; objectives: ObjectiveRow[] }[];
  teams: TeamObjective[]; options: OkrOptions; /** Set by the hosting list. */ levels?: Level[];
}) {
  const t = useT();
  const { open } = useItem();
  const [start, setStartState] = useState<StartWith>(() => {
    const s = typeof window === "undefined" ? null : new URL(window.location.href).searchParams.get("start");
    return (START_WITH as readonly string[]).includes(s ?? "") ? (s as StartWith) : "objective";
  });
  const [path, setPathState] = useState<string[]>(() => pathOf(typeof window === "undefined" ? null : new URL(window.location.href).searchParams.get("path")));
  const [adding, setAdding] = useState<number | null>(null);
  const chain = columnChain(start, levels);
  // AC94/AC99: the start and the path are in the link.
  const sync = (s: StartWith, p: string[]) => {
    const u = new URL(window.location.href);
    if (s === "objective") u.searchParams.delete("start"); else u.searchParams.set("start", s);
    if (p.length) u.searchParams.set("path", p.join(".")); else u.searchParams.delete("path");
    window.history.replaceState(window.history.state, "", u.href);
  };
  const setStart = (s: StartWith) => { setStartState(s); setPathState([]); setAdding(null); sync(s, []); };
  const setPath = (p: string[]) => { setPathState(p); setAdding(null); sync(start, p); };

  const byKr = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const companyKrs = useMemo(() => objectives.flatMap((o) => o.krIds.map((id) => byKr.get(id)).filter((k): k is KrRow => !!k)), [objectives, byKr]);
  const teamObj = (id: string) => teams.find((x) => x.id === id);
  // What sits under a node, for each kind (levels in between may be skipped).
  const objectivesUnder = (n: Node | null): { id: string; title: string; sub?: string; count?: number }[] => {
    if (!n) return objectives.map((o) => ({ id: o.id, title: o.title, sub: o.owner?.name, count: o.krIds.length }));
    if (n.kind === "pillar") return (pillars.find((p) => p.id === n.id)?.objectives ?? []).map((o) => ({ id: o.id, title: o.title, sub: o.owner?.name, count: o.krIds.length }));
    if (n.kind === "team") return teams.filter((x) => x.unitId === n.id).map((x) => ({ id: x.id, title: x.title, sub: x.supportsKrId ? t("columns.supports", { title: byKr.get(x.supportsKrId)?.title ?? "" }) : undefined }));
    return [];
  };
  const krsUnder = (n: Node | null): KrRow[] => {
    if (!n) return companyKrs;
    if (n.kind === "kr") return companyKrs.filter((k) => k.id === n.id);
    if (n.kind === "objective") { const o = objectives.find((x) => x.id === n.id); if (o) return o.krIds.map((id) => byKr.get(id)).filter((k): k is KrRow => !!k); const tobj = teamObj(n.id); return tobj?.supportsKrId && byKr.get(tobj.supportsKrId) ? [byKr.get(tobj.supportsKrId)!] : []; }
    if (n.kind === "pillar" || n.kind === "team") return [...new Set(objectivesUnder(n).flatMap((o) => krsUnder({ kind: "objective", id: o.id })))];
    if (n.kind === "owner") return companyKrs.filter((k) => (k.owner?.id ?? "-") === n.id);
    return [];
  };
  const initsUnder = (n: Node | null): InitiativeRow[] => {
    if (n?.kind === "initiative") return work.initiatives.filter((i) => i.id === n.id);
    if (!n) return work.initiatives;
    const ids = new Set(krsUnder(n).map((k) => k.id));
    return work.initiatives.filter((i) => i.krs.some((k) => ids.has(k.id)));
  };
  const tasksUnder = (n: Node | null): TaskRow[] => {
    if (n?.kind === "task") return [];
    if (n?.kind === "initiative") return work.initiatives.find((i) => i.id === n.id)?.tasks ?? [];
    const ids = new Set(krsUnder(n).map((k) => k.id));
    const own = work.krTasks.filter((x) => x.keyResultId && ids.has(x.keyResultId));
    // Initiatives skipped in Show: their tasks list here too.
    return levels.includes("initiatives") ? own : [...own, ...initsUnder(n).flatMap((i) => i.tasks)];
  };
  const owners = [...new Map(companyKrs.map((k) => [k.owner?.id ?? "-", { id: k.owner?.id ?? "-", name: k.owner?.name ?? t("columns.noOwner") }])).values()];
  const units = [...new Map(teams.map((x) => [x.unitId, { id: x.unitId, name: x.unitName }])).values()];

  const itemsFor = (kind: ColumnKind, parent: Node | null): BrowserItem[] => {
    if (kind === "pillar") return pillars.map((p) => ({ key: p.id, label: p.title, count: p.objectives.length }));
    if (kind === "team") return units.map((u) => ({ key: u.id, label: u.name, count: teams.filter((x) => x.unitId === u.id).length }));
    if (kind === "owner") return owners.map((o) => ({ key: o.id, label: o.name, count: companyKrs.filter((k) => (k.owner?.id ?? "-") === o.id).length }));
    if (kind === "objective") return objectivesUnder(parent).map((o) => ({ key: o.id, label: o.title, sub: o.sub, count: o.count }));
    if (kind === "kr") return krsUnder(parent).map((k) => ({ key: k.id, label: k.title, sub: [k.valueShort ?? k.valueText, `${k.progress}%`, k.confidence != null ? t("columns.confidence", { n: k.confidence }) : null].filter(Boolean).join(" · ") }));
    if (kind === "initiative") {
      const inits = initsUnder(parent).map((i) => ({ key: i.id, label: i.title, sub: [i.milestoneDate, t(i.tasksOpen + i.tasksDone === 1 ? "holds.tasks1" : "holds.tasksN", { n: i.tasksOpen + i.tasksDone }), i.tasksBlocked ? t("columns.blocked", { n: i.tasksBlocked }) : null].filter(Boolean).join(" · ") }));
      // "On the key result": a key result's own tasks sit with its initiatives.
      const own = parent?.kind === "kr" ? work.krTasks.filter((x) => x.keyResultId === parent.id).map((x) => ({ key: `task:${x.id}`, label: x.title, sub: [t("columns.onKr"), x.dueLabel].filter(Boolean).join(" · ") })) : [];
      return [...inits, ...own];
    }
    return tasksUnder(parent).map((x) => ({ key: x.id, label: x.title, sub: [t(`task.status.${x.status}`), x.dueLabel].filter(Boolean).join(" · ") }));
  };

  const nodes: (Node | null)[] = [null, ...chain.map((k, i) => (path[i] ? { kind: k, id: path[i]! } : null))];
  const cols: BrowserColumn[] = [];
  for (let i = 0; i < chain.length; i++) {
    const kind = chain[i]!;
    const parent = i === 0 ? null : nodes[i]!;
    if (i > 0 && !parent) break;
    const items = itemsFor(kind, parent);
    const addable = addKind(kind, parent);
    cols.push({
      title: t(`columns.kind.${kind}`), items, selected: path[i] ?? null, empty: t("columns.none"),
      onSelect: (k) => {
        if (k.startsWith("task:")) { const x = work.krTasks.find((y) => `task:${y.id}` === k); if (x) open(`kr:${x.keyResultId}`); return; }
        if (kind === "task") { const x = [...work.krTasks, ...work.initiatives.flatMap((y) => y.tasks)].find((y) => y.id === k); if (x) open(x.initiativeId ? `init:${x.initiativeId}` : `kr:${x.keyResultId}`); return; }
        setPath([...path.slice(0, i), k]);
        // F23 (AC103): New starts under the selected objective, key result or initiative.
        if (kind === "objective" || kind === "kr" || kind === "initiative") setNewContext(`${kind === "objective" ? "obj" : kind === "initiative" ? "init" : "kr"}:${k}`);
      },
      header: i === 0 ? <label className="flex w-full flex-col gap-1">{t("columns.startView")}
        <Select width="full" aria-label={t("columns.startView")} value={start} onChange={(v) => setStart(v as StartWith)}
          options={START_WITH.map((s) => ({ value: s, label: columnChain(s, levels).map((k) => t(`columns.kind1.${k}`)).join(" → ") }))} /></label> : undefined,
      add: addable ? { label: t(`columns.add.${kind}`), onAdd: () => setAdding(i) } : undefined,
      inline: adding === i && addable ? <QuickAdd kind={kind} parent={parent} options={options} pillars={pillars} krsUnder={krsUnder} onDone={() => setAdding(null)} /> : undefined,
    });
  }
  // Under the columns: how the last selected item connects.
  const last = [...nodes].reverse().find((n): n is Node => !!n) ?? null;
  return (
    <div className="flex flex-col" data-company-columns={start}>
      <p className="m-0 flex flex-wrap gap-4 border-t border-line-subtle px-6 py-2 text-xs text-fg-muted" data-shortcuts>{["click", "n", "enter", "link", "arrows"].map((k) => <span key={k}>{t(`columns.key.${k}`)}</span>)}</p>
      <ColumnBrowser label={t("view.columns")} columns={cols} />
      {last && <Links node={last} objectives={objectives} byKr={byKr} work={work} teams={teams} pillars={pillars} krsUnder={krsUnder} />}
    </div>
  );

  function addKind(kind: ColumnKind, parent: Node | null): boolean {
    if (kind === "objective") return !!options.rootUnitId && (!parent || parent.kind === "pillar") && options.units.some((u) => u.value === options.rootUnitId);
    if (kind === "kr") return parent?.kind === "objective" && !!objectives.find((o) => o.id === parent.id)?.canEdit;
    if (kind === "initiative") return parent?.kind === "kr";
    if (kind === "task") return parent?.kind === "initiative" || parent?.kind === "kr";
    return false;
  }
}

/** Add in place (AC100): title, Owner, Due and Supports; Enter saves under the selected parent with Undo, Escape cancels. The server checks F13 rights. */
function QuickAdd({ kind, parent, options, pillars, krsUnder, onDone }: { kind: ColumnKind; parent: Node | null; options: OkrOptions; pillars: { id: string; title: string }[]; krsUnder: (n: Node | null) => KrRow[]; onDone: () => void }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("");
  const [due, setDue] = useState("");
  const [supports, setSupports] = useState(parent?.kind === "pillar" ? parent.id : parent?.kind === "kr" ? parent.id : "");
  const [error, setError] = useState<string | null>(null);
  // Supports: a strategic priority for an objective, a key result for an initiative.
  const supportOptions = kind === "objective" ? pillars.map((p) => ({ value: p.id, label: p.title })) : kind === "initiative" ? krsUnder(null).map((k) => ({ value: k.id, label: k.title })) : [];
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError(t("columns.err.title")); return; }
    const ownerId = owner || null, dueOn = due || null;
    const r = await run(async () => {
      if (kind === "objective") {
        const res = await createObjective(slug, { unitId: options.rootUnitId!, title, ownerId, supportsKrId: null, pillarId: supports || null, periodId: options.periodId ?? undefined });
        if (res.ok && res.id && dueOn) await setObjectiveDue(slug, res.id, dueOn);
        return res;
      }
      if (kind === "kr") return createKr(slug, parent!.id, { title, ownerId, format: "count", startValue: 0, target: 100, dueOn });
      if (kind === "initiative") { const krId = supports || parent!.id; const unitId = krsUnder({ kind: "kr", id: krId })[0]?.unitId ?? options.rootUnitId!; return createInitiative(slug, unitId, { title, ownerId, milestoneDate: dueOn }, krId); }
      return addTask(slug, parent!.kind === "initiative" ? { initiativeId: parent!.id } : { keyResultId: parent!.id }, { title, ownerId, dueOn });
    });
    if (r.ok) onDone(); else setError(r.message);
  };
  return (
    <form onSubmit={save} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onDone(); } }}
      className="flex flex-col gap-2 rounded-control border border-accent bg-surface p-3 shadow-box" data-quick-add={kind}>
      <TextInput autoFocus aria-label={t(`columns.add.${kind}`)} placeholder={t(`columns.add.${kind}`)} value={title} onChange={(e) => { setTitle(e.target.value); setError(null); }} />
      <div className="flex flex-wrap gap-2">
        <Select width="sm" aria-label={t("columns.owner")} placeholder={t("columns.owner")} value={owner} onChange={setOwner} options={people.map((p) => ({ value: p.id, label: p.name }))} />
        <TextInput type="date" aria-label={t("columns.due")} value={due} onChange={(e) => setDue(e.target.value)} />
        {supportOptions.length > 0 && <Select width="sm" aria-label={t("columns.supportsLabel")} placeholder={t("columns.supportsLabel")} value={supports} onChange={setSupports} options={supportOptions} />}
      </div>
      {error && <p role="alert" className="m-0 text-xs text-danger-fg">{error}</p>}
      <span className="flex items-center gap-2 text-xs text-fg-muted">{t("columns.saveHint")}<span className="ml-auto flex gap-2"><Button type="button" variant="ghost" onClick={onDone}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("common.save")}</Button></span></span>
    </form>
  );
}

/** Under the columns: what the selected item supports, help requests on it, contributing teams and shared key results. */
function Links({ node, objectives, byKr, work, teams, pillars, krsUnder }: { node: Node; objectives: ObjectiveRow[]; byKr: Map<string, KrRow>; work: OutlineWork; teams: TeamObjective[]; pillars: { id: string; title: string; objectives: ObjectiveRow[] }[]; krsUnder: (n: Node | null) => KrRow[] }) {
  const t = useT();
  const { open } = useItem();
  const ks = krsUnder(node);
  const obj = objectives.find((o) => o.id === node.id);
  const init = node.kind === "initiative" ? work.initiatives.find((i) => i.id === node.id) : undefined;
  const pillar = obj ? pillars.find((p) => p.objectives.some((o) => o.id === obj.id)) : undefined;
  const OPEN = new Set(["open", "accepted"]);
  const links: { key: string; kind: string; title: string; sub: string; open?: string }[] = [
    ...(pillar ? [{ key: `p:${pillar.id}`, kind: t("columns.link.priority"), title: pillar.title, sub: t("columns.link.prioritySub") }] : []),
    ...(init ? init.krs.map((k) => ({ key: `ik:${k.id}`, kind: t("columns.link.supportsKr"), title: k.title, sub: init.unitName, open: `kr:${k.id}` })) : []),
    ...(init ? init.help : work.initiatives.filter((i) => i.krs.some((k) => ks.some((x) => x.id === k.id))).flatMap((i) => i.help)).filter((h) => OPEN.has(h.status)).map((h) => ({ key: `h:${h.id}`, kind: t("columns.link.help", { to: h.to }), title: h.text, sub: h.dueLabel })),
    ...ks.flatMap((k) => (k.followUps ?? []).filter((f) => f.kind === "ask" && OPEN.has(f.status)).map((f) => ({ key: `f:${f.id}`, kind: t("columns.link.help", { to: f.toUnit ?? f.owner?.name ?? "" }), title: f.text, sub: k.title, open: `kr:${k.id}` }))),
    ...teams.filter((x) => x.supportsKrId && ks.some((k) => k.id === x.supportsKrId)).map((x) => ({ key: `t:${x.id}`, kind: t("columns.link.team", { team: x.unitName }), title: x.title, sub: t("columns.supports", { title: byKr.get(x.supportsKrId!)?.title ?? "" }), open: `obj:${x.id}` })),
  ];
  const name = node.kind === "objective" ? obj?.title ?? teams.find((x) => x.id === node.id)?.title : node.kind === "kr" ? byKr.get(node.id)?.title : init?.title ?? (node.kind === "pillar" ? pillars.find((p) => p.id === node.id)?.title : undefined);
  return (
    <section aria-label={t("columns.links")} className="flex flex-col gap-3 border-t border-line px-6 py-4" data-column-links>
      <div className="flex items-center gap-2"><b className="text-sm text-fg">{t("columns.connects", { title: name ?? "" })}</b>
        {(node.kind === "objective" && obj) && <span className="ml-auto"><Button variant="ghost" onClick={() => open(`obj:${obj.id}`)}>{t("columns.addLink")}</Button></span>}</div>
      {links.length ? <ul className="m-0 grid list-none grid-cols-4 gap-3 p-0">{links.map((l) => (
        <li key={l.key}><button type="button" disabled={!l.open} onClick={() => l.open && open(l.open)} className="flex w-full flex-col gap-1 rounded-control border border-line bg-surface p-3 text-left hover:bg-page disabled:cursor-default">
          <span className="text-xs font-bold uppercase tracking-caps text-fg-muted">{l.kind}</span><b className="text-sm text-fg">{l.title}</b><span className="text-xs text-fg-2">{l.sub}</span>
        </button></li>))}</ul> : <p className="m-0 text-sm text-fg-muted">{t("columns.noLinks")}</p>}
    </section>
  );
}
