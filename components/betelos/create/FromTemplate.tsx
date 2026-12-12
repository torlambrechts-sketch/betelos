"use client";
import { useMemo, useState } from "react";
import type { NewMenuData, TemplateCard } from "@/lib/db/templates";
import { countPlan, draftFromPlan, holdsParts, missingFields, planFrom, type DraftNode, type LevelCounts, type PlanNode } from "@/lib/domain/templates";
import { TEMPLATE_LEVELS, type TemplateLevel } from "@/lib/domain/enums";
import { useT } from "../Strings";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, TextInput } from "../Field";
import { FilterBar } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { CardGrid, CardKicker, CardText, CardTitle } from "../CardGrid";
import { TreeChecklist, type ChecklistNode } from "../TreeChecklist";

export type UseTemplate = { level: TemplateLevel; draft: DraftNode; template: { id: string; name: string; values: Record<string, string> } };

/** "1 objective, 3 key results, 2 initiatives and 6 tasks" for a template or a plan. */
export function useHolds() {
  const t = useT();
  return (c: LevelCounts) => holdsParts(c).map((x) => t(`new.count.${x.level}${x.n === 1 ? "1" : "N"}`, { n: x.n })).join(", ");
}

/**
 * The From template modal (F23, AC107–AC109): the 1120 px modal with the level switch, Search, Function, Source and the count on
 * one line; template cards on the left and the preview on the right with fill-in fields and What will be created. Use template
 * hands the ticked items to the Guided window at Review; nothing is saved here.
 */
export function FromTemplate({ level: startLevel, data, where, page, initialId, onUse, onClose }: {
  level: TemplateLevel; data: NewMenuData; where: string; page: string; initialId?: string; onUse: (u: UseTemplate) => void; onClose: () => void;
}) {
  const t = useT();
  const holds = useHolds();
  const first = initialId ? data.library.find((x) => x.id === initialId) : undefined;
  const [level, setLevel] = useState<TemplateLevel>(first?.level ?? startLevel);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [pickedId, setPicked] = useState<string | null>(first?.id ?? null);
  const defaults = (x?: TemplateCard) => Object.fromEntries((x?.askFields ?? []).map((f) => [f.name, f.default ?? ""]));
  const [values, setValues] = useState<Record<string, string>>(() => defaults(first));
  const [unticked, setUnticked] = useState<Set<string>>(new Set());

  const live = data.library.filter((x) => x.status !== "retired");
  const fns = [...new Set(live.map((x) => x.fn))].sort();
  const cards = live.filter((x) => x.level === level
    && (!q.trim() || `${x.name} ${x.description}`.toLowerCase().includes(q.trim().toLowerCase()))
    && (!filters.fn || x.fn === filters.fn)
    && (!filters.source || (filters.source === "mine" ? x.ownerId === data.meId : x.source === filters.source)));
  const picked = cards.find((x) => x.id === pickedId) ?? null;
  const pick = (x: TemplateCard) => { setPicked(x.id); setValues(defaults(x)); setUnticked(new Set()); };

  const ticked = useMemo(() => new Set((picked?.items ?? []).map((i) => i.id).filter((id) => !unticked.has(id))), [picked, unticked]);
  const plan: PlanNode[] = picked ? planFrom(picked.items, picked.fields, values, ticked) : [];
  const full: PlanNode[] = picked ? planFrom(picked.items, picked.fields, values) : [];
  const missing = picked ? missingFields(picked.askFields, picked.items, values) : [];
  const toTree = (n: PlanNode): ChecklistNode => ({ key: n.key, level: n.level, title: n.title,
    meta: n.level === "kr" ? `${t(`okrEdit.format.${n.format ?? "count"}`)} · ${t("guided.baseline").toLowerCase()} —` : n.level === "initiative" && n.children.length ? t(`new.count.task${n.children.length === 1 ? "1" : "N"}`, { n: n.children.length }) : undefined,
    children: n.children.map(toTree) });
  const root = plan[0];

  return (
    <Modal open size="large" onOpenChange={(o) => !o && onClose()} title={t("tplPick.title")} context={t("tplPick.ctx", { level: t(`new.level.${level}`), page })}
      footerStart={root ? t("tplPick.footer", { what: holds(countPlan(plan)), where }) : null}
      actions={<><Button onClick={onClose}>{t("common.cancel")}</Button>
        <Button variant="primary" disabled={!picked || !root || missing.length > 0} data-use-template
          onClick={() => picked && root && onUse({ level, draft: draftFromPlan(root), template: { id: picked.id, name: picked.name, values } })}>{t("tplPick.use")}</Button></>}>
      <div className="flex items-center gap-3" data-template-toolbar>
        <ViewSwitch label={t("new.level")} value={level} onChange={(v) => { setLevel(v as TemplateLevel); setPicked(null); }} options={TEMPLATE_LEVELS.map((l) => ({ value: l, label: t(`new.level.${l}`) }))} />
        <div className="min-w-0 flex-1">
          <FilterBar filterSetId="new.templates" placeholder={t("tplPick.search")} q={q} onQ={setQ} values={filters} onValues={setFilters} count={t("tplPick.count", { n: cards.length })}
            inline={[{ key: "fn", label: t("tplPick.function"), all: t("tplPick.fnAll"), options: fns.map((f) => ({ value: f, label: t(`library.fn.${f}`) })) },
              { key: "source", label: t("tplPick.source"), all: t("tplPick.source.all"), options: (["company", "altely", "mine"] as const).map((s) => ({ value: s, label: t(`tplPick.source.${s}`) })) }]} />
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-6">
        <div className="min-h-0 overflow-y-auto pr-2">
          {cards.length ? <CardGrid cols={2} label={t("tplPick.title")} cards={cards} cardKey={(x) => x.id} dataAttr={(x) => x.name} onPick={pick} picked={(x) => x.id === pickedId}
            renderCard={(x) => <>
              <CardKicker right={<span className="text-xs text-fg-muted">{t("tplPick.uses", { n: x.uses })}</span>}>{t(`library.fn.${x.fn}`)}</CardKicker>
              <CardTitle>{x.name}</CardTitle>
              <CardText>{holds(x.counts)}</CardText>
            </>} /> : <p className="m-0 text-sm text-fg-muted">{t("tplPick.none")}</p>}
        </div>
        <section className="flex min-h-0 flex-col gap-4 overflow-y-auto rounded-box border border-line p-4" aria-label={picked?.name ?? t("tplPick.pick")} data-template-preview>
          {!picked ? <p className="m-0 text-sm text-fg-muted">{t("tplPick.pick")}</p> : <>
            <span className="kicker">{[t(`library.fn.${picked.fn}`), t(`tpl.source.${picked.source}`), picked.owner].filter(Boolean).join(" · ")}</span>
            <b className="text-lg text-fg">{picked.name}</b>
            <span className="text-sm text-fg-2" data-template-usage>{t("tplPick.uses", { n: picked.uses })} · {picked.score != null ? t("tplPick.score", { n: picked.score.toFixed(2) }) : t("tplPick.noScore")}</span>
            {picked.askFields.length > 0 && <div className="flex flex-col gap-2" data-template-fields>
              <b className="text-sm text-fg">{t("tplPick.fields")}</b>
              {picked.askFields.map((f) => <Field key={f.name} label={`${f.label}${f.required ? ` (${t("tplPick.required").toLowerCase()})` : ""}`}>
                <TextInput maxLength={120} value={values[f.name] ?? ""} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} data-field={f.name} />
              </Field>)}
            </div>}
            <b className="text-sm text-fg">{t("tplPick.willCreate")}</b>
            <TreeChecklist label={t("tplPick.willCreate")} nodes={full.map(toTree)} ticked={ticked}
              onToggle={(key, on) => setUnticked((u) => { const n = new Set(u); if (on) n.delete(key); else n.add(key); return n; })} />
            <p className="m-0 text-sm text-fg-muted">{t("tplPick.blank")}</p>
          </>}
        </section>
      </div>
    </Modal>
  );
}
