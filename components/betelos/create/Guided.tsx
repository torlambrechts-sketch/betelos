"use client";
import { useState } from "react";
import { createPlan } from "@/lib/db/createActions";
import { draftObjective } from "@/lib/db/draftActions";
import type { NewMenuData } from "@/lib/db/templates";
import { CHILDREN, guidedChecks, itemKey, type DraftNode } from "@/lib/domain/templates";
import { KR_FORMATS, KR_DIRECTIONS, type TemplateLevel, type KrFormat, type KrDirection } from "@/lib/domain/enums";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { Field, Select, TextArea, TextInput } from "../Field";
import { Stepper } from "../Stepper";
import { TreeChecklist, type ChecklistNode } from "../TreeChecklist";
import type { OkrOptions } from "../home/types";

const STEPS: Record<TemplateLevel, string[]> = {
  objective: ["supports", "outcome", "krs", "work", "review"],
  kr: ["measure", "target", "work", "review"],
  initiative: ["moves", "teams", "tasks", "review"],
  task: ["details", "review"],
};
type Parent = { kind: TemplateLevel; id: string } | null;
let seq = 0;
const newKey = () => `n${++seq}`;
export const blankNode = (level: TemplateLevel, title = ""): DraftNode => ({ key: newKey(), level, title, description: "", format: level === "kr" ? "count" : null, direction: level === "kr" ? "increase" : null, startValue: null, target: null, children: [] });
const mapTree = (n: DraftNode, f: (n: DraftNode) => DraftNode | null): DraftNode | null => { const m = f(n); return m && { ...m, children: m.children.map((c) => mapTree(c, f)).filter((c): c is DraftNode => !!c) }; };
const num = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * The Guided window (F23, AC105, AC106): a side window that writes an item and everything under it in steps, with live checks
 * and Ask Altely suggestions. Nothing is saved until Save draft or Create; both save the whole tree in one write with one Undo.
 */
export function Guided({ level, parent: startParent, data, options, page, initial, atReview, template, onClose }: {
  level: TemplateLevel; parent: Parent; data: NewMenuData; options: OkrOptions; page: string; initial?: DraftNode; atReview?: boolean;
  /** Started from a template (AC108): recorded as a use when saved. */ template?: { id: string; name: string; values: Record<string, string> }; onClose: () => void;
}) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const steps = STEPS[level];
  const [step, setStep] = useState(atReview ? steps.length - 1 : 0);
  const [root, setRoot] = useState<DraftNode>(() => initial ?? blankNode(level));
  const [parent, setParent] = useState<Parent>(startParent);
  const [unitId, setUnitId] = useState(data.rights.root.unitId ?? options.units[0]?.value ?? "");
  const [supportsKrId, setSupports] = useState("");
  const [suggestions, setSuggestions] = useState<DraftNode[] | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const edit = (key: string, patch: Partial<DraftNode>) => setRoot((r) => mapTree(r, (n) => (n.key === key ? { ...n, ...patch } : n))!);
  const remove = (key: string) => setRoot((r) => mapTree(r, (n) => (n.key === key ? null : n))!);
  const addTo = (key: string, child: DraftNode) => setRoot((r) => mapTree(r, (n) => (n.key === key ? { ...n, children: [...n.children, child] } : n))!);

  // Where it may go when the menu had nothing selected: the items on the page the person may add this level under.
  const kinds: Record<TemplateLevel, TemplateLevel[]> = { objective: [], kr: ["objective"], initiative: ["kr"], task: ["initiative", "kr"] };
  const parentOptions = Object.values(data.items).filter((x) => kinds[level].includes(x.level) && data.rights.items[x.id]?.[level] === null)
    .map((x) => ({ value: itemKey(x.level, x.id), label: `${t(`new.tag.${x.level}`)} · ${x.title}` }));
  const parentKey = parent ? itemKey(parent.kind, parent.id) : "";
  const pickParent = (v: string) => { const x = data.items[v]; setParent(x ? { kind: x.level, id: x.id } : null); setError(null); };
  const parentPicker = (optional = false) => <Field label={t("guided.taskUnder")}><Select value={parentKey} onChange={pickParent} placeholder={optional ? t("guided.supportsNone") : t("new.where.pick")} options={parentOptions} data-guided-parent /></Field>;

  const checks = guidedChecks(root, level === "objective" ? true : !!parent);
  const suggest = async () => {
    setSuggesting(true); setError(null);
    const r = await draftObjective(slug, unitId, root.title);
    setSuggesting(false);
    if (!r.ok) { setError(r.message); return; }
    const have = new Set(root.children.map((c) => c.title.toLowerCase()));
    setSuggestions(r.draft.krs.filter((k) => !have.has(k.title.toLowerCase())).map((k) => ({ ...blankNode("kr", k.title), format: k.format, direction: k.direction ?? "increase", startValue: k.start ?? null, target: k.target, suggested: true })));
  };

  const save = async (draft: boolean) => {
    if (!root.title.trim()) { setError(t("okrEdit.err.title")); return; }
    if (level !== "objective" && level !== "initiative" && !parent) { setError(t(level === "kr" ? "new.why.needObjective" : "new.why.needParent")); return; }
    const toNode = (n: DraftNode): Parameters<typeof createPlan>[1]["root"] => ({ level: n.level, title: n.title.trim(), description: n.description, format: n.format ?? undefined, direction: n.direction ?? undefined,
      startValue: n.startValue ?? undefined, target: n.target ?? undefined, children: n.children.filter((c) => c.title.trim()).map(toNode) });
    const where = level === "objective" || (level === "initiative" && !parent) ? { kind: "unit" as const, id: unitId } : parent ? { kind: parent.kind as "objective" | "kr" | "initiative", id: parent.id } : null;
    setSaving(true);
    const r = await run(() => createPlan(slug, { root: toNode(root), parent: where, supportsKrId: level === "objective" ? supportsKrId || null : null, draft, templateId: template?.id ?? null, values: template?.values ?? {}, periodId: options.periodId ?? null }));
    setSaving(false);
    if (!r.ok) { setError(r.message); return; }
    onClose();
    const id = "id" in r && typeof r.id === "string" ? r.id : null;
    if (id && level !== "task") open(itemKey(level, id));
  };

  const name = steps[step]!;
  const last = step === steps.length - 1;
  const tree = (n: DraftNode): ChecklistNode => ({ key: n.key, level: n.level, title: n.title || t("guided.untitled"),
    meta: n.level === "kr" ? `${t(`okrEdit.format.${n.format ?? "count"}`)} · ${n.startValue ?? "—"} → ${n.target ?? "—"}` : undefined, children: n.children.filter((c) => c.title.trim()).map(tree) });
  const all = new Set<string>(); const walk = (n: DraftNode) => { all.add(n.key); n.children.forEach(walk); }; walk(root);

  return (
    <Modal side open onOpenChange={(o) => !o && onClose()} title={t(`guided.title.${level}`)} context={t("guided.ctx", { level: t(`new.level.${level}`), page })}
      headerEnd={<><IconButton boxed icon="chevron-left" label={t("guided.back")} disabled={step === 0} onClick={() => setStep(step - 1)} /><IconButton boxed icon="chevron-right" label={t("guided.next")} disabled={last} onClick={() => setStep(step + 1)} /></>}
      footerStart={<><Button onClick={() => setStep(step - 1)} disabled={step === 0}>{t("guided.back")}</Button>{error && <span role="alert" className="self-center text-sm text-danger-fg">{error}</span>}</>}
      actions={<><Button onClick={() => save(true)} disabled={saving} data-save-draft>{t("guided.saveDraft")}</Button>
        {last ? <Button variant="primary" onClick={() => save(false)} disabled={saving} data-guided-create>{t("guided.create")}</Button>
          : <Button variant="primary" onClick={() => setStep(step + 1)} data-guided-next>{`${t("guided.next")}: ${t(`guided.step.${steps[step + 1]}`)}`}</Button>}</>}>
      <div data-guided={level} data-step-now={name} className="flex flex-col gap-4">
        <Stepper steps={steps.map((s) => t(`guided.step.${s}`))} current={step} onStep={setStep} />
        {template && <p className="m-0 text-sm text-fg-muted" data-guided-template>{t("guided.fromTemplate", { name: template.name })}</p>}

        {name === "supports" && <>
          <Field label={t("guided.team")}><Select value={unitId} onChange={setUnitId} options={options.units} /></Field>
          <Field label={t("guided.supports")}><Select value={supportsKrId} onChange={setSupports} placeholder={t("guided.supportsNone")} options={options.krs} /></Field>
          <p className="m-0 text-sm text-fg-muted">{t("guided.supportsHint")}</p>
        </>}
        {(name === "outcome" || name === "details") && <>
          {name === "details" && parentPicker()}
          <Field label={t(name === "outcome" ? "guided.outcome" : "okrEdit.title")}><TextInput maxLength={120} value={root.title} onChange={(e) => edit(root.key, { title: e.target.value })} data-guided-title /></Field>
          {name === "outcome" && <p className="m-0 text-sm text-fg-muted">{t("guided.outcomeHint")}</p>}
          <Field label={t("guided.description")}><TextArea rows={3} maxLength={1000} value={root.description} onChange={(e) => edit(root.key, { description: e.target.value })} /></Field>
        </>}
        {name === "krs" && <>
          <h3 className="m-0 text-base font-bold text-fg">{root.title || t("guided.untitled")}</h3>
          {root.children.filter((c) => c.level === "kr").map((k) => <KrRowEdit key={k.key} n={k} onEdit={(p) => edit(k.key, p)} onRemove={() => remove(k.key)} />)}
          <Button onClick={() => addTo(root.key, blankNode("kr"))} data-add-kr>{t("guided.addKr")}</Button>
          <section className="flex flex-col gap-2 rounded-box bg-soft p-4" data-suggestions>
            <span className="flex items-center justify-between gap-2"><b className="text-sm text-fg">{t("guided.suggested")}</b>
              <Button size="sm" onClick={suggest} disabled={suggesting || root.title.trim().length < 3} data-suggest>{t(suggesting ? "guided.suggesting" : "guided.suggest")}</Button></span>
            {root.title.trim().length < 3 && <span className="text-sm text-fg-muted">{t("guided.suggestNone")}</span>}
            {suggestions?.map((s) => <span key={s.key} className="flex items-center gap-2 text-sm" data-suggestion={s.title}>
              <span className="flex-1 text-fg">{s.title} · {s.startValue ?? "—"} → {s.target}</span>
              <Button size="sm" onClick={() => { addTo(root.key, s); setSuggestions((x) => x?.filter((y) => y.key !== s.key) ?? null); }}>{t("guided.add")}</Button></span>)}
          </section>
        </>}
        {name === "measure" && <>
          {parentPicker()}
          <Field label={t("guided.krTitle")}><TextInput maxLength={120} value={root.title} onChange={(e) => edit(root.key, { title: e.target.value })} data-guided-title /></Field>
          <Field label={t("guided.format")}><Select value={root.format ?? "count"} onChange={(v) => edit(root.key, { format: v as KrFormat })} options={KR_FORMATS.map((f) => ({ value: f, label: t(`okrEdit.format.${f}`) }))} /></Field>
          <Field label={t("guided.direction")}><Select value={root.direction ?? "increase"} onChange={(v) => edit(root.key, { direction: v as KrDirection })} options={KR_DIRECTIONS.map((f) => ({ value: f, label: t(`okrEdit.direction.${f}`) }))} /></Field>
        </>}
        {name === "target" && <div className="grid grid-cols-2 gap-4">
          <Field label={t("guided.baseline")}><TextInput inputMode="decimal" value={root.startValue ?? ""} onChange={(e) => edit(root.key, { startValue: num(e.target.value) })} /></Field>
          <Field label={t("guided.target")}><TextInput inputMode="decimal" value={root.target ?? ""} onChange={(e) => edit(root.key, { target: num(e.target.value) })} data-guided-target /></Field>
        </div>}
        {name === "moves" && <>
          {parentPicker(true)}
          <Field label={t("okrEdit.title")}><TextInput maxLength={120} value={root.title} onChange={(e) => edit(root.key, { title: e.target.value })} data-guided-title /></Field>
          <Field label={t("guided.description")}><TextArea rows={3} maxLength={1000} value={root.description} onChange={(e) => edit(root.key, { description: e.target.value })} /></Field>
        </>}
        {name === "teams" && (parent ? <p className="m-0 text-sm text-fg-2">{t("guided.initMoves")}: {data.items[parentKey]?.title}</p>
          : <Field label={t("guided.initTeam")}><Select value={unitId} onChange={setUnitId} options={options.units} /></Field>)}
        {name === "work" && (level === "objective"
          ? (root.children.length ? root.children.map((k) => <section key={k.key} className="flex flex-col gap-2"><b className="text-sm text-fg">{t("new.tag.kr")} · {k.title || t("guided.untitled")}</b><ItemList node={k} onEdit={edit} onRemove={remove} onAdd={addTo} /></section>)
            : <p className="m-0 text-sm text-fg-muted">{t("guided.empty")}</p>)
          : <ItemList node={root} onEdit={edit} onRemove={remove} onAdd={addTo} />)}
        {name === "tasks" && <ItemList node={root} onEdit={edit} onRemove={remove} onAdd={addTo} />}
        {name === "review" && <section className="flex flex-col gap-2" data-guided-review>
          <b className="text-sm text-fg">{t("guided.review")}</b>
          <TreeChecklist nodes={[tree(root)]} ticked={all} label={t("guided.review")} />
          <p className="m-0 text-sm text-fg-muted">{t("guided.reviewDraft")}</p>
        </section>}

        <section className="flex flex-col gap-1 border-t border-line pt-4 text-sm" data-guided-checks aria-live="polite">
          <b className="text-fg">{t("guided.checks")}</b>
          {checks.map((c) => <span key={c.key} data-check={c.key} data-ok={c.ok || undefined} className={c.ok ? "text-fg-2" : c.warn ? "text-fg-muted" : "text-danger-fg"}>{c.ok ? "✓" : "!"} {t(`guided.check.${c.key}`)}</span>)}
        </section>
      </div>
    </Modal>
  );
}

/** One key result in Guided: title, format, baseline and target, and Remove. Suggested ones are marked until saved. */
function KrRowEdit({ n, onEdit, onRemove }: { n: DraftNode; onEdit: (p: Partial<DraftNode>) => void; onRemove: () => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2 rounded-box border border-line p-3" data-guided-kr={n.title || "new"}>
      <span className="flex items-center gap-2">
        <TextInput aria-label={t("guided.krTitle")} placeholder={t("guided.krMetric")} maxLength={120} value={n.title} onChange={(e) => onEdit({ title: e.target.value })} />
        {n.suggested && <span className="shrink-0 rounded-control bg-soft px-2 text-xs font-semibold text-fg-2">{t("guided.unsaved")}</span>}
        <IconButton icon="trash" label={t("guided.remove", { title: n.title || t("guided.untitled") })} onClick={onRemove} />
      </span>
      <span className="grid grid-cols-3 gap-2">
        <Select aria-label={t("guided.format")} value={n.format ?? "count"} onChange={(v) => onEdit({ format: v as KrFormat })} options={KR_FORMATS.map((f) => ({ value: f, label: t(`okrEdit.format.${f}`) }))} />
        <TextInput aria-label={t("guided.baseline")} placeholder={t("guided.baseline")} inputMode="decimal" value={n.startValue ?? ""} onChange={(e) => onEdit({ startValue: num(e.target.value) })} />
        <TextInput aria-label={t("guided.target")} placeholder={t("guided.target")} inputMode="decimal" value={n.target ?? ""} onChange={(e) => onEdit({ target: num(e.target.value) })} />
      </span>
    </div>
  );
}

/** The work under an item (initiatives and tasks): a title per item, Remove, and Add for each level that may go under it. */
function ItemList({ node, onEdit, onRemove, onAdd }: { node: DraftNode; onEdit: (key: string, p: Partial<DraftNode>) => void; onRemove: (key: string) => void; onAdd: (key: string, n: DraftNode) => void }) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2" data-item-list={node.level}>
      {node.children.map((c) => <div key={c.key} className="flex flex-col gap-2">
        <span className="flex items-center gap-2">
          <span className="shrink-0 rounded-control bg-soft px-1 text-xs font-bold text-fg-2">{t(`new.tag.${c.level}`)}</span>
          <TextInput aria-label={t(`new.level.${c.level}`)} maxLength={120} value={c.title} onChange={(e) => onEdit(c.key, { title: e.target.value })} />
          <IconButton icon="trash" label={t("guided.remove", { title: c.title || t("guided.untitled") })} onClick={() => onRemove(c.key)} />
        </span>
        {CHILDREN[c.level].length > 0 && <div className="ml-6"><ItemList node={c} onEdit={onEdit} onRemove={onRemove} onAdd={onAdd} /></div>}
      </div>)}
      <span className="flex gap-2">{CHILDREN[node.level].filter((l) => l !== "kr").map((l) => <Button key={l} size="sm" variant="ghost" onClick={() => onAdd(node.key, blankNode(l))} data-add={l}>{t(l === "initiative" ? "guided.addInit" : "guided.addTask")}</Button>)}</span>
    </div>
  );
}
