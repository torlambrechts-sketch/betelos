"use client";
import { SaveAsTemplateButton } from "../create/SaveAsTemplate";
import { FollowButton } from "../reports/Follow";
import { SuggestButton, SuggestionList } from "./Suggestions";
import { useCallback, useEffect, useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Field, Select, TextInput, TextArea } from "../Field";
import { Button } from "../Button";
import { Modal, ConfirmDelete } from "../Modal";
import { DetailDrawer } from "../templates/DetailDrawer";
import { EmptyState } from "../EmptyState";
import { useItem } from "../drawer/useItem";
import { Avatars, KrStatus, StatusMark } from "./Okr";
import { ProgressBar } from "../ProgressBar";
import { Chip } from "./TeamTree";
import { StatusPill } from "../StatusPill";
import { objectiveSummary } from "@/lib/domain/okr";
import { Discussion } from "./Discussion";
import { HistoryTimeline } from "./History";
import { QualityHints, QualityGrade, QualityBox } from "./Quality";
import { ObjectiveAccess, ShareModal } from "./Access";
import { ApprovalField, ApprovalActions } from "./Approval";
import { krHints, objectiveChecks } from "@/lib/domain/quality";
import { draftObjective } from "@/lib/db/draftActions";
import type { OkrDraftT } from "@/lib/domain/drafts";
import { saveDescription } from "@/lib/db/okrEditActions";
import { createObjective, updateObjective, deleteObjective, createKr, updateKr, deleteKr, carryOver, handOver } from "@/lib/db/okrEditActions";
import { KR_FORMATS, KR_DIRECTIONS, OBJECTIVE_KINDS, CADENCES, type KrFormat, type KrDirection, type ObjectiveKind, type Cadence } from "@/lib/domain/enums";
import { Icon } from "../Icon";
import { KrWork } from "./Work";
import { ViewSwitch } from "../ViewSwitch";
import { formatValue } from "@/lib/domain/okr";
import { krPreview } from "@/lib/domain/okrEdit";
import type { KrRow, ObjectiveRow, OkrOptions } from "./types";

function useCounts() {
  const t = useT();
  return (krs: KrRow[]) => {
    const cis = krs.reduce((n, k) => n + k.history.length, 0);
    return { krs: t(krs.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: krs.length }), checkIns: t(cis === 1 ? "okrEdit.ci1" : "okrEdit.ciN", { n: cis }) };
  };
}

/** Create or edit an objective: team (create only), title, owner, the key result it supports, and a pillar for company objectives. */
export function ObjectiveForm({ open, onOpenChange, options, obj, defaultUnitId, goal: startGoal, pillarId: startPillar }: { open: boolean; /** Link to this strategic priority (a company objective). */ pillarId?: string; /** Draft from this goal when the form opens (Ask Altely, F8). */ goal?: string; onOpenChange: (o: boolean) => void; options: OkrOptions; obj?: ObjectiveRow; defaultUnitId?: string }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const { open: openItem } = useItem();
  const firstUnit = (startPillar ? options.units.find((u) => u.value === options.rootUnitId)?.value : undefined) ?? options.units.find((u) => u.value === defaultUnitId)?.value ?? options.units[0]?.value ?? "";
  const [unitId, setUnitId] = useState(obj?.unitId ?? firstUnit);
  const [title, setTitle] = useState(obj?.title ?? "");
  const [ownerId, setOwnerId] = useState(obj?.ownerId ?? "");
  const [supportsKrId, setSupports] = useState(obj?.supportsKrId ?? "");
  const [pillarId, setPillar] = useState(obj?.pillarId ?? (startPillar && options.pillars.some((p) => p.value === startPillar) ? startPillar : ""));
  const [kind, setKind] = useState<ObjectiveKind>(obj?.kind ?? "committed");
  const [visibility, setVisibility] = useState<"public" | "unit" | "private">(obj?.visibility ?? "public");
  const [privateReason, setPrivateReason] = useState(obj?.privateReason ?? "");
  const [coOwners, setCoOwners] = useState<string[]>(obj?.coOwnerIds ?? []);
  const [also, setAlso] = useState<string[]>(obj?.alsoSupports?.map((x) => x.krId) ?? []);
  const [tags, setTags] = useState((obj?.tags ?? []).join(", "));
  const [error, setError] = useState<string | null>(null);
  // AC20: what the form started from, frozen when it opens (live refreshes must not move it); the server saves per field.
  const [base] = useState(() => obj ? { title: obj.title, ownerId: obj.ownerId ?? null, supportsKrId: obj.supportsKrId ?? null, pillarId: obj.pillarId ?? null, kind: obj.kind, visibility: obj.visibility, privateReason: obj.privateReason ?? "", coOwnerIds: obj.coOwnerIds ?? [], tags: obj.tags ?? [], alsoSupports: obj.alsoSupports?.map((x) => x.krId) ?? [] } : undefined);
  // Drafted from a goal (F8): marked as drafted until the person creates the objective.
  const [goal, setGoal] = useState(startGoal ?? "");
  const [draft, setDraft] = useState<(OkrDraftT & { source: "ai" | "rules" }) | null>(null);
  const [drafting, setDrafting] = useState(false);
  const makeDraft = async (g = goal) => {
    setDrafting(true); setError(null);
    const r = await draftObjective(slug, unitId, g);
    setDrafting(false);
    if (!r.ok) { setError(r.message); return; }
    setDraft({ ...r.draft, source: r.source }); setTitle(r.draft.objective);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (startGoal && startGoal.trim().length >= 3) void makeDraft(startGoal); }, []);
  const isCompany = unitId === options.rootUnitId;
  const formId = useId();
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError(t("okrEdit.err.title")); return; }
    const input = { unitId, title, ownerId: ownerId || null, supportsKrId: supportsKrId || null, pillarId: isCompany ? pillarId || null : null, kind, visibility, privateReason, coOwnerIds: coOwners.filter((x) => x !== ownerId), tags: tags.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 6), alsoSupports: also.filter((x) => x !== supportsKrId) };
    const r = obj ? await run(() => updateObjective(slug, obj.id, input, base)) : await run(() => createObjective(slug, { ...input, periodId: options.periodId ?? null }, draft?.krs));
    if (!r.ok) { setError(r.message); return; }
    onOpenChange(false);
    if (!obj && "id" in r && typeof r.id === "string") openItem(`obj:${r.id}`);
  };
  return (
    <Modal side open={open} onOpenChange={onOpenChange} title={t(obj ? "okrEdit.editObjective" : "okrEdit.newObjective")}
      context={obj ? t("form.objective.ctx", { title: obj.title }) : t("form.newObjective.ctx", { team: options.units.find((u) => u.value === unitId)?.label ?? "" })}
      footerStart={error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
      actions={<><Button type="button" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button><Button type="submit" form={formId} variant="primary">{t(obj ? "common.save" : "form.createObjective")}</Button></>}>
      <form id={formId} onSubmit={save} className="flex flex-col gap-4" data-objective-form>
        {!obj && <Field label={t("drafts.goal")}><div className="flex gap-2"><TextInput maxLength={300} aria-label={t("drafts.goal")} placeholder={t("drafts.goalHint")} value={goal} onChange={(e) => setGoal(e.target.value)} data-draft-goal />
          <Button type="button" onClick={() => makeDraft()} disabled={drafting || goal.trim().length < 3}>{t(drafting ? "drafts.drafting" : "drafts.draft")}</Button></div></Field>}
        {!obj && draft && <div className="flex flex-col gap-1 rounded-control bg-soft p-3 text-sm" data-drafted={draft.source}>
          <strong>{t(draft.source === "ai" ? "drafts.markAi" : "drafts.markRules")}</strong>
          <ul className="m-0 pl-4">{draft.krs.map((k, i) => <li key={i}>{k.title} ({t("drafts.target", { n: k.target })})</li>)}</ul>
          <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(null)}>{t("drafts.discard")}</Button></div>}
        {!obj && <Field label={t("okrEdit.team")}><Select value={unitId} onChange={setUnitId} options={options.units} /></Field>}
        <Field label={t("okrEdit.title")}><TextInput maxLength={120} value={title} onChange={(e) => { setTitle(e.target.value); setError(null); }} /></Field>
        <Field label={t("okr.owner")}><Select value={ownerId} onChange={setOwnerId} placeholder={t("common.none")} options={people.map((p) => ({ value: p.id, label: p.name }))} /></Field>
        {coOwners.length < 2 && <Field label={t("okrEdit.coOwnersPick")}><Select value="" onChange={(v) => v && setCoOwners((c) => [...c, v])} placeholder={t("okrEdit.pickPerson")} options={people.filter((p) => p.id !== ownerId && !coOwners.includes(p.id)).map((p) => ({ value: p.id, label: p.name }))} /></Field>}
        {coOwners.length > 0 && <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={t("okrEdit.coOwners")} data-co-owners>
          {coOwners.map((id) => <li key={id} className="flex items-center gap-1 rounded-full bg-soft py-1 pl-3 pr-1 text-sm text-fg">{people.find((p) => p.id === id)?.name ?? ""}
            <button type="button" className="grid h-6 w-6 place-items-center rounded-full text-fg-muted outline-none hover:bg-line" aria-label={t("okrEdit.removeContributor", { name: people.find((p) => p.id === id)?.name ?? "" })} onClick={() => setCoOwners((c) => c.filter((x) => x !== id))}>×</button></li>)}
        </ul>}
        <Field label={t("okrEdit.tags")}><TextInput maxLength={160} placeholder={t("okrEdit.tagsHint")} value={tags} onChange={(e) => setTags(e.target.value)} /></Field>
        <Field label={t("okrEdit.supports")}><Select value={supportsKrId} onChange={setSupports} placeholder={t("common.none")} options={options.krs.filter((k) => !obj || !obj.krIds.includes(k.value))} /></Field>
        {supportsKrId && also.length < 5 && <Field label={t("okrEdit.alsoSupports")}><Select value="" onChange={(v) => v && setAlso((a) => [...a, v])} placeholder={t("common.none")} options={options.krs.filter((k) => k.value !== supportsKrId && !also.includes(k.value) && (!obj || !obj.krIds.includes(k.value)))} /></Field>}
        {also.length > 0 && <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={t("okrEdit.alsoSupports")} data-also-supports-pick>
          {also.map((id) => <li key={id} className="flex items-center gap-1 rounded-full bg-soft py-1 pl-3 pr-1 text-sm text-fg">{options.krs.find((k) => k.value === id)?.label ?? ""}
            <Button size="sm" variant="ghost" aria-label={t("access.remove", { name: options.krs.find((k) => k.value === id)?.label ?? "" })} onClick={() => setAlso((a) => a.filter((x) => x !== id))}>×</Button></li>)}
        </ul>}
        <Field label={t("okrEdit.kind")}><Select value={kind} onChange={(v) => setKind(v as ObjectiveKind)} options={OBJECTIVE_KINDS.map((k) => ({ value: k, label: t(`okrEdit.kind.${k}`) }))} /></Field>
        <Field label={t("visibility.label")}><Select value={visibility} onChange={(v) => { setVisibility(v as "public" | "unit" | "private"); setError(null); }} options={[{ value: "public", label: t("visibility.public") }, { value: "unit", label: t("visibility.unit") }, { value: "private", label: t("visibility.private") }]} /></Field>
        {visibility === "private" && <Field label={t("visibility.reason")}><TextInput maxLength={300} value={privateReason} onChange={(e) => { setPrivateReason(e.target.value); setError(null); }} /></Field>}
        {isCompany && options.pillars.length > 0 && <Field label={t("strategy.pillar")}><Select value={pillarId} onChange={setPillar} placeholder={t("common.none")} options={options.pillars} /></Field>}
        <QualityBox {...objectiveChecks({ title, top: isCompany, supports: supportsKrId || null, krs: obj ? obj.krIds.length : (draft?.krs.length ?? 0) })} />
      </form>
    </Modal>
  );
}

/** Create or edit a key result: title, owner, contributors, format, start and target. */
export function KrForm({ open, onOpenChange, objectiveId, kr, objective }: { open: boolean; onOpenChange: (o: boolean) => void; objectiveId: string; kr?: KrRow; /** For the context line and the preview's period. */ objective?: ObjectiveRow }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const e0 = kr?.edit;
  // AC20: the values the form started from, frozen when it opens; the server saves only the fields changed here.
  const [base] = useState(() => kr && e0 ? { title: kr.title, ownerId: e0.ownerId ?? null, contributorIds: e0.contributorIds, format: e0.format, startValue: e0.startValue, target: e0.target, direction: e0.direction, weight: e0.weight, dueOn: e0.dueOn ?? null, cadence: e0.cadence } : undefined);
  const [title, setTitle] = useState(kr?.title ?? "");
  const [ownerId, setOwnerId] = useState(e0?.ownerId ?? "");
  const [contributors, setContributors] = useState<string[]>(e0?.contributorIds ?? []);
  const [format, setFormat] = useState<KrFormat>(e0?.format ?? "count");
  const [start, setStart] = useState(String(e0?.startValue ?? 0));
  const [target, setTarget] = useState(e0 ? String(e0.target) : "");
  const [direction, setDirection] = useState<KrDirection>(e0?.direction ?? "increase");
  const [weight, setWeight] = useState(String(e0?.weight ?? 1));
  const [dueOn, setDueOn] = useState(e0?.dueOn ?? "");
  const [cadence, setCadence] = useState<Cadence>(e0?.cadence ?? "weekly");
  const milestone = format === "milestone";
  const locked = e0?.baselineLockedOn ?? null;
  const [error, setError] = useState<string | null>(null);
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? "";
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setError(t("okrEdit.err.title")); return; }
    if (target.trim() === "" || !Number.isFinite(Number(target)) || !Number.isFinite(Number(start))) { setError(t("okrEdit.err.target")); return; }
    if (direction === "increase" && Number(target) <= Number(start)) { setError(t("okrEdit.err.increase")); return; }
    if (direction === "decrease" && Number(target) >= Number(start)) { setError(t("okrEdit.err.decrease")); return; }
    if (direction === "between" && Number(target) <= Number(start)) { setError(t("okrEdit.err.range")); return; }
    const input = { title, ownerId: ownerId || null, contributorIds: contributors, format, startValue: Number(start), target: Number(target), direction, weight: Number(weight), dueOn: dueOn || null, cadence };
    const r = kr ? await run(() => updateKr(slug, kr.id, input, base)) : await run(() => createKr(slug, objectiveId, input));
    if (r.ok) onOpenChange(false); else setError(r.message);
  };
  const others = people.filter((p) => p.id !== ownerId && !contributors.includes(p.id));
  const formId = useId();
  const pv = krPreview({ start: Number(start), target: Number(target), direction, startOn: objective?.startOn, endOn: objective?.endOn, today: new Date().toISOString().slice(0, 10) });
  const showPreview = !milestone && start.trim() !== "" && target.trim() !== "" && Number.isFinite(Number(start)) && Number.isFinite(Number(target));
  const pickFormat = (v: string) => { setFormat(v as KrFormat); setError(null); if (v === "milestone") { setStart("0"); setTarget("1"); setDirection("increase"); } };
  return (
    <Modal side open={open} onOpenChange={onOpenChange} title={t(kr ? "okrEdit.editKr" : "okrEdit.newKr")}
      context={kr ? t("form.kr.ctx", { title: kr.title }) : t("form.newKr.ctx", { objective: objective?.title ?? "" })}
      footerStart={error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
      actions={<><Button type="button" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button><Button type="submit" form={formId} variant="primary">{t(kr ? "common.save" : "form.addKr")}</Button></>}>
      <form id={formId} onSubmit={save} className="flex flex-col gap-4" data-kr-form>
        <Field label={t("okrEdit.title")}><TextInput maxLength={120} value={title} onChange={(e) => { setTitle(e.target.value); setError(null); }} /></Field>
        <Field label={t("okr.owner")}><Select value={ownerId} onChange={(v) => { setOwnerId(v); setContributors((c) => c.filter((x) => x !== v)); }} placeholder={t("common.none")} options={people.map((p) => ({ value: p.id, label: p.name }))} /></Field>
        <div className="flex flex-col gap-2">
          <Field label={t("okrEdit.addContributor")}><Select value="" onChange={(v) => v && setContributors((c) => [...c, v])} placeholder={t("okrEdit.pickPerson")} options={others.map((p) => ({ value: p.id, label: p.name }))} /></Field>
          {contributors.length > 0 && <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={t("okr.with")}>
            {contributors.map((id) => <li key={id} className="flex items-center gap-1 rounded-full bg-soft py-1 pl-3 pr-1 text-sm text-fg">{name(id)}
              <button type="button" className="grid h-6 w-6 place-items-center rounded-full text-fg-muted outline-none hover:bg-line" aria-label={t("okrEdit.removeContributor", { name: name(id) })} onClick={() => setContributors((c) => c.filter((x) => x !== id))}>×</button></li>)}
          </ul>}
        </div>
        <div className="flex flex-col gap-1" data-kr-metric>
          <span className="text-sm font-semibold text-fg" aria-hidden>{t("form.kr.metric")}</span>
          <ViewSwitch radio label={t("form.kr.metric")} value={format} onChange={pickFormat} options={KR_FORMATS.map((f) => ({ value: f, label: t(`form.metric.${f}`) }))} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Field label={t("okrEdit.direction")}><Select value={direction} disabled={milestone} onChange={(v) => { setDirection(v as KrDirection); setError(null); }} options={KR_DIRECTIONS.map((d) => ({ value: d, label: t(`okrEdit.direction.${d}`) }))} /></Field>
          <Field label={t("okrEdit.weight")}><Select value={weight} onChange={setWeight} options={["1", "2", "3"].map((w) => ({ value: w, label: t(`okrEdit.weight.${w}`) }))} /></Field>
        </div>
        {!milestone && <div className="grid grid-cols-3 gap-3">
          <Field label={t(direction === "between" ? "okrEdit.low" : direction === "above" || direction === "below" ? "okrEdit.startNow" : "okrEdit.start")}><TextInput inputMode="decimal" value={start} disabled={!!locked} aria-describedby={locked ? "kr-locked" : undefined} onChange={(e) => { setStart(e.target.value); setError(null); }} /></Field>
          <Field label={t(direction === "between" ? "okrEdit.high" : direction === "above" || direction === "below" ? "okrEdit.threshold" : "okrEdit.target")}><TextInput inputMode="decimal" value={target} onChange={(e) => { setTarget(e.target.value); setError(null); }} /></Field>
          {locked && <p id="kr-locked" className="m-0 flex items-center gap-1 self-end pb-2 text-xs text-fg-muted" data-baseline-locked><Icon name="lock" size={14} />{t("okrEdit.lockedSince", { date: locked })}</p>}
        </div>}
        <div className="grid grid-cols-3 gap-3">
          <Field label={t("okrEdit.krDue")}><TextInput type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} /></Field>
          <Field label={t("okrEdit.cadence")}><Select value={cadence} onChange={(v) => setCadence(v as Cadence)} options={CADENCES.map((c) => ({ value: c, label: t(`okrEdit.cadence.${c}`) }))} /></Field>
        </div>
        {showPreview && <div role="status" aria-live="polite" className="flex flex-col gap-1 rounded-box bg-soft p-4 text-sm" data-kr-preview>
          <span className="kicker">{t("form.kr.preview")}</span>
          <span className="text-fg">{[t("form.kr.previewLine", { start: formatValue(Number(start), format), target: formatValue(Number(target), format) }), pv.expected != null && pv.week != null ? t("form.kr.previewExpected", { value: formatValue(pv.expected, format), n: pv.week }) : ""].filter(Boolean).join(" · ")}</span>
        </div>}
        <QualityHints hints={title.trim() ? krHints({ title, startValue: start, target, direction }).filter((h) => h !== "noTarget") : []} />
      </form>
    </Modal>
  );
}

/** "New objective" for people who may create one (admins and team leads). */
export function NewObjectiveButton({ options, defaultUnitId }: { options: OkrOptions; defaultUnitId?: string }) {
  const t = useT();
  // Ask Altely sends "?draft=<goal>" to open the form with a drafted objective (F8).
  const query = useSearchParams();
  const goal = query.get("draft") ?? "";
  const pillar = query.get("pillar") ?? "";
  const [open, setOpen] = useState(false);
  const shown = open || !!goal;
  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (!o && goal) { const u = new URL(window.location.href); u.searchParams.delete("draft"); u.searchParams.delete("pillar"); window.history.replaceState(null, "", u); }
  };
  if (!options.units.length) return null;
  return <>
    <Button variant="primary" onClick={() => setOpen(true)}>{t("okrEdit.newObjective")}</Button>
    {shown && <ObjectiveForm key={goal} open onOpenChange={onOpenChange} options={options} defaultUnitId={defaultUnitId} goal={goal || undefined} pillarId={pillar || undefined} />}
  </>;
}

/** Edit and Delete for a key result (in its drawer). Delete asks first and says what goes with it. */
export function KrEditActions({ kr, part, label }: { kr: KrRow; /** Only the Edit or the Delete button. */ part?: "edit" | "delete"; label?: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { close } = useItem();
  const counts = useCounts();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  if (!kr.canEdit || !kr.edit) return null;
  return <>
    {part !== "edit" && <Button variant="ghost" onClick={() => setDel(true)}>{t("common.delete")}</Button>}
    {part !== "delete" && <Button onClick={() => setEdit(true)}>{label ?? t("okrEdit.edit")}</Button>}
    {edit && <KrForm open onOpenChange={setEdit} objectiveId={kr.edit.objectiveId} kr={kr} />}
    <ConfirmDelete open={del} onOpenChange={setDel} title={t("okrEdit.deleteKr", { title: kr.title })} body={t("okrEdit.deleteKrBody", { checkIns: counts([kr]).checkIns })}
      onConfirm={async () => { const r = await run(() => deleteKr(slug, kr.id)); if (r.ok) close(); }} />
  </>;
}

/** The objective drawer (`?open=obj:<id>`): team, owner, what it supports, pillar, its key results; Edit, Add key result and Delete for editors. */
export function ObjectiveDrawer({ objectives, krs, options }: { objectives: ObjectiveRow[]; krs: KrRow[]; options: OkrOptions }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const { selected, close, open } = useItem();
  const counts = useCounts();
  const onClose = useCallback(() => close(), [close]);
  const i = selected?.startsWith("obj:") ? objectives.findIndex((o) => o.id === selected.slice(4)) : -1;
  const obj = i >= 0 ? objectives[i] : undefined;
  const [modal, setModal] = useState<"edit" | "kr" | "delete" | "carry" | "handover" | "share" | null>(null);
  useEffect(() => setModal(null), [obj?.id]);
  const mine = obj ? obj.krIds.flatMap((id) => krs.filter((k) => k.id === id)) : [];
  const step = (j: number) => (objectives[j] ? () => open(`obj:${objectives[j]!.id}`) : undefined);
  const pillar = obj?.pillarId ? options.pillars.find((p) => p.value === obj.pillarId)?.label : undefined;
  const c = counts(mine);
  const sum = mine.length ? objectiveSummary(mine.map((k) => ({ ...k, weight: k.edit?.weight }))) : null;
  const tonePill = (tone: string) => (tone === "on" ? "on_track" : tone === "risk" ? "at_risk" : tone === "off" ? "off_track" : "not_started") as "on_track" | "at_risk" | "off_track" | "not_started";
  const toneLabel = (tone: string) => t(tone === "on" ? "okr.status.on_track" : tone === "risk" ? "okr.status.at_risk" : tone === "off" ? "okr.status.off_track" : "okr.status.none");
  // "supported by n team objectives": the objectives whose supports link points at one of this objective's key results.
  const supportedBy = obj ? obj.supportedBy ?? objectives.filter((o) => [o.supports, ...(o.alsoSupports ?? [])].some((x) => x && obj.krIds.includes(x.krId))).length : 0;
  const link = "rounded-control text-left text-accent outline-none hover:underline";
  return <>
    <DetailDrawer open={!!obj} onClose={onClose} item={obj ? {
      presence: `objective:${obj.id}`,
      kicker: `${t("okrEdit.objective")} · ${pillar ?? obj.supports?.title ?? obj.unitName ?? ""}`,
      title: obj.title,
      nav: { prev: step(i - 1), next: step(i + 1) },
      meta: <>
        <Chip kind="obj" label={t("home.objective")} />
        {sum && <span data-objective-status><StatusPill status={tonePill(sum.tone)} label={toneLabel(sum.tone)} dot /></span>}
        <span className="flex items-center gap-2">{t("okr.owner")}<Avatars people={obj.owner ? [obj.owner] : []} size={28} /></span>
        {obj.unitName && <span className="flex items-center gap-2">{t("obj.team")}<b className="text-fg">{obj.unitName}</b></span>}
      </>,
      tabs: [{ id: "overview", label: t("history.tab.overview"), content: (<>
        {sum && <section className="flex flex-col gap-3" data-objective-summary data-tone={sum.tone}>
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <b className="text-base text-fg">{t("obj.progress", { p: sum.progress })}</b>
            {sum.expected != null && <span className="text-fg-muted">{t("obj.expected", { e: sum.expected })}</span>}
          </span>
          <ProgressBar width="full" value={sum.progress} status={tonePill(sum.tone)} label={t("okr.progressOf", { n: sum.progress })} />
        </section>}
        {(pillar || obj.supports || obj.alsoSupports?.length || supportedBy > 0) && <section className="flex flex-col gap-2 rounded-box bg-page p-4" data-supports-chain>
          <h3 className="m-0 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("obj.supports")}</h3>
          <p className="m-0 flex flex-wrap items-center gap-1 text-sm text-fg-2">
            {pillar && <><span>{pillar}</span><span aria-hidden>›</span></>}
            {obj.supports && <><button type="button" className={link} onClick={() => open(`kr:${obj.supports!.krId}`)}>{obj.supports.title} · {obj.supports.unitName}</button><span aria-hidden>›</span></>}
            <b className="text-fg">{obj.title}</b>
            {supportedBy > 0 && <><span aria-hidden>›</span><span>{supportedBy === 1 ? t("obj.supportedBy1") : t("obj.supportedBy", { n: supportedBy })}</span></>}
          </p>
          {obj.alsoSupports?.length ? <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-fg-2" data-also-supports>{t("okrEdit.alsoSupports")}: {obj.alsoSupports.map((x) => <button key={x.krId} type="button" className={link} onClick={() => open(`kr:${x.krId}`)}>{x.title} · {x.unitName}</button>)}</p> : null}
        </section>}
        <section className="flex flex-col gap-1" data-objective-krs-summary>
          <h3 className="m-0 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("obj.krsN", { n: mine.length })}</h3>
          {mine.length ? <ul className="m-0 flex list-none flex-col p-0">
            {mine.map((k) => <li key={k.id} className="border-b border-line-subtle last:border-0">
              <button type="button" className="flex w-full items-center gap-3 rounded-control py-3 text-left outline-none hover:bg-page" onClick={() => open(`kr:${k.id}`)}>
                <StatusMark status={k.status} />
                <span className="min-w-0 flex-1 truncate text-sm text-fg">{k.title}</span>
                <ProgressBar value={k.progress} status={k.status ?? "not_started"} width={128} label={t("okr.progressOf", { n: k.progress })} />
                <span className="w-12 text-right text-sm text-fg-2">{k.progress}%</span>
                <KrStatus status={k.status} override={k.override} progress={k.progress} />
              </button>
            </li>)}
          </ul> : <EmptyState title={t("okrEdit.noKrs")} />}
        </section>
        <DescriptionBox key={obj.id} obj={obj} />
        <SuggestionList rows={obj.suggestions} />
        <section className="flex flex-col gap-2" data-objective-details>
          <h3 className="m-0 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{t("kr.details")}</h3>
          <dl className="m-0 grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
            {[
              ...(obj.coOwnerIds?.length ? [{ label: t("okrEdit.coOwners"), value: <span data-co-owners>{obj.coOwnerIds.map((id) => people.find((p) => p.id === id)?.name ?? "").filter(Boolean).join(", ")}</span> }] : []),
              ...(obj.tags?.length ? [{ label: t("okrEdit.tags"), value: <span className="flex flex-wrap gap-1" data-tags>{obj.tags.map((x) => <span key={x} className="rounded-full bg-soft px-2 py-1 text-xs text-fg-2">{x}</span>)}</span> }] : []),
              ...(obj.level ? [{ label: t("okrEdit.level"), value: <span data-level>{t(`unitType.${obj.level}`)}</span> }] : []),
              ...(obj.approval && obj.approval !== "published" ? [{ label: t("approval.label"), value: <ApprovalField obj={obj} /> }] : []),
              ...(obj.quality ? [{ label: t("quality.label"), value: <QualityGrade quality={obj.quality} /> }] : []),
              ...(obj.visibility === "unit" ? [{ label: t("visibility.label"), value: <span data-unit-only>{t("visibility.unitField")}</span> }] : []),
              ...(obj.visibility === "private" ? [{ label: t("visibility.label"), value: <span data-private>{t("visibility.field", { reason: obj.privateReason ?? "" })}</span> }] : []),
              ...(obj.canShare || obj.sharedWith?.length || obj.delegates?.length ? [{ label: t("access.label"), value: <ObjectiveAccess obj={obj} /> }] : []),
              ...(obj.addedLate ? [{ label: t("cycle.late.label"), value: <span data-added-late>{t("cycle.late.field")}</span> }] : []),
              { label: t("okrEdit.kind"), value: <span data-objective-kind>{t(`okrEdit.kind.${obj.kind ?? "committed"}`)}</span> },
              ...(obj.carriedTo ? [{ label: t("carry.field"), value: <span data-carried>{t("carry.carriedTo", { label: obj.carriedTo })}</span> }] : []),
              ...(obj.carryChain ? [{ label: t("carry.field"), value: <span data-carried data-carry-chain>{t("carried.chain", { n: obj.carryChain.length - 1, chain: obj.carryChain.join(" → ") })}</span> }]
                : obj.carriedFrom ? [{ label: t("carry.field"), value: <span data-carried>{t("carried.from", { label: obj.carriedFrom })}</span> }] : []),
            ].map((f) => <div key={f.label} className="contents"><dt className="text-fg-muted">{f.label}</dt><dd className="col-span-2 m-0 text-fg">{f.value}</dd></div>)}
          </dl>
        </section>
      </>) },
      // P7: Overview · Key results · Initiatives · Check-ins · History · Discussion.
      { id: "krs", label: t("objTab.krs"), content: (
        <section className="flex flex-col gap-2" data-objective-krs>
          <h3 className="m-0 text-base font-bold text-fg">{t("okrEdit.keyResults")}</h3>
          {mine.length ? <ul className="m-0 flex list-none flex-col p-0">
            {mine.map((k) => <li key={k.id} className="border-b border-line-subtle last:border-0">
              <button type="button" className="flex w-full items-center gap-3 rounded-control px-2 py-3 text-left outline-none hover:bg-page" onClick={() => open(`kr:${k.id}`)}>
                <span className="min-w-0 flex-1 text-sm text-fg">{k.title}</span>
                <span className="text-xs text-fg-muted">{k.valueShort ?? k.valueText}</span>
                <KrStatus status={k.status} override={k.override} progress={k.progress} />
              </button>
            </li>)}
          </ul> : <EmptyState title={t("okrEdit.noKrs")} />}
        </section>) },
      { id: "initiatives", label: t("objTab.initiatives"), content: mine.length
        ? <div className="flex flex-col gap-6" data-objective-work>{mine.map((k) => <div key={k.id} className="flex flex-col gap-2"><p className="m-0 text-sm font-semibold text-fg-2">{k.title}</p><KrWork kr={k} /></div>)}</div>
        : <EmptyState title={t("okrEdit.noKrs")} /> },
      { id: "checkins", label: t("objTab.checkins"), content: (() => {
        const rows = mine.flatMap((k) => k.history.map((c) => ({ k, c }))).sort((x, y) => y.c.at.localeCompare(x.c.at));
        return rows.length ? <ol className="m-0 flex list-none flex-col gap-3 p-0" data-objective-checkins>{rows.map(({ k, c }) => (
          <li key={c.id} className="flex flex-col gap-1 border-b border-line-subtle pb-3 last:border-0">
            <span className="text-xs font-semibold text-fg-muted">{k.title} · {c.weekLabel}</span>
            <span className="flex items-center gap-2 text-sm">{c.skipped ? <StatusPill status="not_started" label={t("checkin.skipped")} /> : <KrStatus status={c.status} override={c.overrideReason} />}<span className="text-fg-2">{c.valueText}</span></span>
            {c.note && <p className="m-0 text-sm text-fg-2">{c.note}</p>}
            <span className="text-xs text-fg-muted">{[c.author?.name, c.atLabel].filter(Boolean).join(" · ")}</span>
          </li>))}</ol> : <EmptyState title={t("okr.noHistory")} />;
      })() },
      { id: "history", label: t("history.tab.history"), content: <HistoryTimeline on="objective" id={obj.id} /> },
      { id: "discussion", label: t("objTab.discussion"), content: <Discussion key={`d-${obj.id}`} on="objective" entityId={obj.id} threads={obj.discussion ?? []} /> }],
      actions: <>
        <Button onClick={() => setModal("share")}>{t("obj.share")}</Button>
        <FollowButton objectiveId={obj.id} />
        <ApprovalActions obj={obj} />
        {obj.canEdit && <Button variant={obj.canSubmit || obj.canReview ? "outline" : "primary"} onClick={() => setModal("kr")}>{t("okrEdit.addKr")}</Button>}
      </>,
      more: <>
        {obj.canSuggest && <SuggestButton on="objective" id={obj.id} title={obj.title} />}
        {obj.canEdit && <Button onClick={() => setModal("edit")}>{t("okrEdit.edit")}</Button>}
        {obj.canEdit && <Button variant="ghost" onClick={() => setModal("handover")}>{t("handover.action")}</Button>}
        {obj.canEdit && obj.carryTo && <Button onClick={() => setModal("carry")}>{t("carry.action", { label: obj.carryTo })}</Button>}
        <SaveAsTemplateButton level="objective" id={obj.id} />
        {obj.canEdit && <Button variant="ghost" onClick={() => setModal("delete")}>{t("common.delete")}</Button>}
      </>,
    } : null} />
    {obj && modal === "edit" && <ObjectiveForm open onOpenChange={(o) => setModal(o ? "edit" : null)} options={options} obj={obj} />}
    {obj && modal === "share" && <ShareModal obj={obj} onClose={() => setModal(null)} />}
    {obj && modal === "handover" && <HandOverForm obj={obj} onDone={() => setModal(null)} />}
    {obj && modal === "kr" && <KrForm open onOpenChange={(o) => setModal(o ? "kr" : null)} objectiveId={obj.id} objective={obj} />}
    {obj && <ConfirmDelete open={modal === "delete"} onOpenChange={(o) => setModal(o ? "delete" : null)} title={t("okrEdit.deleteObjective", { title: obj.title })}
      body={t("okrEdit.deleteObjectiveBody", { krs: c.krs, checkIns: c.checkIns })}
      onConfirm={async () => { const r = await run(() => deleteObjective(slug, obj.id)); if (r.ok) close(); }} />}
    {obj?.carryTo && <ConfirmDelete open={modal === "carry"} onOpenChange={(o) => setModal(o ? "carry" : null)} title={t("carry.confirmTitle", { label: obj.carryTo })}
      body={t("carry.confirmBody", { title: obj.title, label: obj.carryTo, n: mine.filter((k) => k.progress < 100).length })} confirmLabel={t("carry.confirm")}
      onConfirm={() => run(() => carryOver(slug, obj.id))} />}
  </>;
}

/** The objective's description, edited on its own (AC20): the editor remembers the text it started from, and the server merges concurrent edits. */
function DescriptionBox({ obj }: { obj: ObjectiveRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [edit, setEdit] = useState<{ base: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const text = obj.description ?? "";
  if (!text && !obj.canEdit) return null;
  const save = async () => {
    const r = await run(() => saveDescription(slug, obj.id, edit!.text, edit!.base));
    if (r.ok) setEdit(null); else setError(r.message);
  };
  return (
    <section className="flex flex-col gap-2" data-description>
      <div className="flex items-center gap-3">
        <h3 className="m-0 flex-1 text-base font-bold text-fg">{t("desc.title")}</h3>
        {obj.canEdit && !edit && <Button variant="ghost" onClick={() => setEdit({ base: text, text })}>{t(text ? "desc.edit" : "desc.add")}</Button>}
      </div>
      {edit ? <>
        <Field label={t("desc.label")}><TextArea rows={4} maxLength={4000} value={edit.text} onChange={(e) => { setEdit({ ...edit, text: e.target.value }); setError(null); }} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <span className="flex justify-end gap-2"><Button onClick={() => setEdit(null)}>{t("common.cancel")}</Button><Button variant="primary" onClick={save}>{t("common.save")}</Button></span>
      </> : <p className="m-0 whitespace-pre-line text-sm text-fg-2" data-description-text>{text || t("desc.empty")}</p>}
    </section>
  );
}

/** P7: one line under the title — progress against expected, the tone, and the average confidence of the key results. */
export function ObjectiveSummary({ krs }: { krs: KrRow[] }) {
  const t = useT();
  if (!krs.length) return null;
  const s = objectiveSummary(krs.map((k) => ({ ...k, weight: k.edit?.weight })));
  const label = s.tone === "on" ? "okr.status.on_track" : s.tone === "risk" ? "okr.status.at_risk" : s.tone === "off" ? "okr.status.off_track" : "okr.status.none";
  return <p className="m-0 flex flex-wrap items-center gap-3 text-sm text-fg-2" data-objective-summary data-tone={s.tone}>
    <StatusPill status={s.tone === "on" ? "on_track" : s.tone === "risk" ? "at_risk" : s.tone === "off" ? "off_track" : "not_started"} label={t(label)} />
    <span>{s.expected != null ? t("objSummary.progressVs", { p: s.progress, e: s.expected }) : t("objSummary.progress", { p: s.progress })}</span>
    {s.confidence != null && <span>{t("objSummary.confidence", { n: s.confidence })}</span>}
  </p>;
}

/** F2: hand the objective over to a new owner, with a note on what they take over. */
export function HandOverForm({ obj, onDone, initialTo = "" }: { obj: ObjectiveRow; onDone: () => void; /** F2: Kanban by owner preselects the column dropped on. */ initialTo?: string }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const [to, setTo] = useState(initialTo); const [note, setNote] = useState(""); const [error, setError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); const r = await run(() => handOver(slug, obj.id, to, note)); if (r.ok) onDone(); else setError(r.message); };
  return (
    <Modal open onOpenChange={(o) => { if (!o) onDone(); }} title={t("handover.title", { title: obj.title })}>
      <form onSubmit={submit} className="flex flex-col gap-4" data-handover-form>
        <Field label={t("handover.to")}><Select value={to} placeholder={t("handover.pick")} onChange={(v) => { setTo(v); setError(null); }} options={people.filter((p) => p.id !== obj.ownerId).map((p) => ({ value: p.id, label: p.name }))} /></Field>
        <Field label={t("handover.note")}><TextArea maxLength={280} rows={3} value={note} placeholder={t("handover.notePlaceholder")} onChange={(e) => { setNote(e.target.value); setError(null); }} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onDone}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("handover.save")}</Button></div>
      </form>
    </Modal>
  );
}
