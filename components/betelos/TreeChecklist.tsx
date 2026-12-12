"use client";
import { cn } from "./cn";
import { useT } from "./Strings";

export type ChecklistNode = { key: string; level: "objective" | "kr" | "initiative" | "task"; title: string; meta?: string; children: ChecklistNode[] };

/** A tree with a tick per item (F23 What will be created): unticking an item leaves it and everything under it out. */
export function TreeChecklist({ nodes, ticked, onToggle, label }: { nodes: ChecklistNode[]; ticked: Set<string>; onToggle?: (key: string, on: boolean) => void; label: string }) {
  return <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={label} data-tree-checklist>{nodes.map((n) => <Node key={n.key} n={n} ticked={ticked} onToggle={onToggle} depth={0} off={false} />)}</ul>;
}

function Node({ n, ticked, onToggle, depth, off }: { n: ChecklistNode; ticked: Set<string>; onToggle?: (key: string, on: boolean) => void; depth: number; off: boolean }) {
  const t = useT();
  const on = ticked.has(n.key) && !off;
  return (
    <li className="flex flex-col gap-1" data-check-item={n.title}>
      <label className={cn("flex items-center gap-2 rounded-control px-2 py-1 text-sm", depth === 1 && "ml-6", depth === 2 && "ml-12", depth >= 3 && "ml-16", !on && "text-fg-muted")}>
        <input type="checkbox" className="h-4 w-4 shrink-0 accent-accent" checked={on} disabled={off || !onToggle} onChange={(e) => onToggle?.(n.key, e.target.checked)} />
        <span className="shrink-0 rounded-control bg-soft px-1 text-xs font-bold text-fg-2" title={t(`new.level.${n.level}`)}>{t(`new.tag.${n.level}`)}</span>
        <span className={cn("min-w-0 flex-1 truncate", on ? "text-fg" : "line-through")}>{n.title}</span>
        {n.meta && <span className="shrink-0 text-xs text-fg-muted">{n.meta}</span>}
      </label>
      {n.children.length > 0 && <ul className="m-0 flex list-none flex-col gap-1 p-0">{n.children.map((c) => <Node key={c.key} n={c} ticked={ticked} onToggle={onToggle} depth={depth + 1} off={!on} />)}</ul>}
    </li>
  );
}
