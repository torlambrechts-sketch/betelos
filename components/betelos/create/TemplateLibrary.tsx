"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { newTemplate, saveTemplate, setTemplateStatus } from "@/lib/db/templateActions";
import type { NewMenuData, TemplateCard } from "@/lib/db/templates";
import { itemTree, usedFields, type TplField, type TplItemRow } from "@/lib/domain/templates";
import { TEMPLATE_FUNCTIONS } from "@/lib/domain/templates";
import { TEMPLATE_LEVELS, type TemplateLevel } from "@/lib/domain/enums";
import type { Level } from "@/lib/domain/tasks";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { ListBox } from "../templates/ListBox";
import { ShowLevels } from "../PageToolbar";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { Icon } from "../Icon";
import { Modal } from "../Modal";
import { Field, Select, TextArea, TextInput } from "../Field";
import { StatusPill } from "../StatusPill";
import { CardKicker, CardText, CardTitle, CardFooter } from "../CardGrid";
import type { OkrOptions } from "../home/types";
import { FromTemplate, useHolds, type UseTemplate } from "./FromTemplate";
import { Guided } from "./Guided";

const SHOW: Record<Level, TemplateLevel> = { objectives: "objective", krs: "kr", initiatives: "initiative", tasks: "task" };
const PILL = { draft: "not_started", published: "on_track", retired: "completed" } as const;

/** New template (header action): pick the level, then the new draft opens in the editor. */
export function NewTemplateButton() {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const make = async (level: TemplateLevel) => {
    const r = await run(() => newTemplate(slug, level));
    if (r.ok && "id" in r && typeof r.id === "string") router.replace(`/${slug}/settings/okrs?tab=templates&edit=${r.id}`, { scroll: false });
  };
  return (
    <Menu.Root>
      <Menu.Trigger className="flex h-10 items-center gap-2 rounded-control bg-accent px-4 text-sm font-semibold text-on-accent outline-none hover:bg-accent-hover" data-new-template>
        <Icon name="plus" size={16} />{t("tpl.new")}<Icon name="chevron-down" size={16} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="z-50 min-w-48 rounded-control border border-line bg-surface p-1 shadow-pop">
          {TEMPLATE_LEVELS.map((l) => <Menu.Item key={l} onSelect={() => make(l)} className="block cursor-pointer rounded-control px-3 py-2 text-sm text-fg outline-none hover:bg-soft focus:bg-soft">{t("tpl.newOf", { level: t(`new.level.${l}`).toLowerCase() })}</Menu.Item>)}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * Settings › OKRs › Templates (F17, F23): every template the person may see, as cards or a table, with Show (all levels by default),
 * Use template (the From template modal on it, then Guided at Review) and Edit for owners and admins (?edit=<id>).
 */
export function TemplateLibrary({ data, options, levels: start }: { data: NewMenuData; options: OkrOptions; levels: Level[] }) {
  const t = useT();
  const holds = useHolds();
  const { slug } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const [levels, setLevels] = useState<Level[]>(start);
  const [using, setUsing] = useState<TemplateCard | null>(null);
  const [review, setReview] = useState<UseTemplate | null>(null);
  const editId = sp.get("edit");
  const editing = editId ? data.library.find((x) => x.id === editId) ?? null : null;
  const closeEdit = () => { const q = new URLSearchParams(sp); q.delete("edit"); router.replace(`/${slug}/settings/okrs?${q}`, { scroll: false }); };
  const shown = new Set(levels.map((l) => SHOW[l]));
  const rows = data.library.filter((x) => shown.has(x.level));
  const fnLabel = (fn: string) => t(`library.fn.${fn}`);
  const actions = (x: TemplateCard) => <>
    <Button size="sm" variant="primary" onClick={() => setUsing(x)} data-use={x.name}>{t("tpl.use")} →</Button>
    {x.canEdit && <Button size="sm" onClick={() => router.replace(`/${slug}/settings/okrs?tab=templates&edit=${x.id}`, { scroll: false })} data-edit={x.name}>{t("tpl.edit")}</Button>}
  </>;
  return <>
    <ListBox boxKey="settings.templates" title={t("tpl.box")} sub={t("tpl.sub")} rows={rows} rowKey={(x) => x.id} pageBar
      search={{ placeholder: t("tplPick.search"), text: (x) => `${x.name} ${x.description} ${fnLabel(x.fn)}` }}
      filters={[
        { key: "fn", label: t("tplPick.function"), options: [...new Set(data.library.map((x) => x.fn))].sort().map((f) => ({ value: f, label: fnLabel(f) })), test: (x, v) => x.fn === v },
        { key: "status", label: t("tpl.col.status"), options: (["draft", "published", "retired"] as const).map((s) => ({ value: s, label: t(`tpl.status.${s}`) })), test: (x, v) => x.status === v },
        { key: "source", label: t("tplPick.source"), options: (["company", "altely", "person"] as const).map((s) => ({ value: s, label: t(`tpl.source.${s}`) })), test: (x, v) => x.source === v },
      ]}
      action={<ShowLevels page="settings.templates" levels={levels} defaults={["objectives", "krs", "initiatives", "tasks"]} onChange={setLevels} />}
      view="cards"
      columns={[
        { key: "name", header: t("tpl.col.name"), cell: (x) => <b className="text-fg">{x.name}</b>, sort: (x) => x.name },
        { key: "level", header: t("tpl.col.level"), cell: (x) => t(`new.level.${x.level}`), sort: (x) => TEMPLATE_LEVELS.indexOf(x.level) },
        { key: "fn", header: t("tpl.col.function"), cell: (x) => fnLabel(x.fn), sort: (x) => fnLabel(x.fn) },
        { key: "status", header: t("tpl.col.status"), cell: (x) => <StatusPill status={PILL[x.status]} label={t(`tpl.status.${x.status}`)} /> },
        { key: "uses", header: t("tpl.col.uses"), cell: (x) => x.uses, sort: (x) => x.uses },
        { key: "holds", header: t("tpl.col.holds"), cell: (x) => holds(x.counts) },
        { key: "actions", header: "", cell: (x) => <span className="flex justify-end gap-2">{actions(x)}</span> },
      ]}
      cards={(x) => <div className="flex flex-1 flex-col gap-2" data-template-card={x.name}>
        <CardKicker right={<span className="flex items-center gap-2">{x.status !== "published" && <StatusPill status={PILL[x.status]} label={t(`tpl.status.${x.status}`)} />}<span className="text-xs text-fg-muted">{t("tplPick.uses", { n: x.uses })}</span></span>}>
          {t(`new.tag.${x.level}`)} · {fnLabel(x.fn)}</CardKicker>
        <CardTitle>{x.name}</CardTitle>
        <CardText>{holds(x.counts)}</CardText>
        <CardFooter>{actions(x)}</CardFooter>
      </div>} />
    {using && <FromTemplate level={using.level} data={data} where={t("new.where.pick")} page={t("tpl.box")} initialId={using.id} onClose={() => setUsing(null)} onUse={(u) => { setUsing(null); setReview(u); }} />}
    {review && <Guided level={review.level} parent={null} data={data} options={options} page={t("tpl.box")} initial={review.draft} atReview template={review.template} onClose={() => setReview(null)} />}
    {editing && <TemplateEditor key={editing.id} x={editing} onClose={closeEdit} />}
  </>;
}

/** Edit a template (owner, co-authors, admins): name, function, description, fill-in fields and the text of each item; admins publish or retire it. */
function TemplateEditor({ x, onClose }: { x: TemplateCard; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [name, setName] = useState(x.name);
  const [fn, setFn] = useState(x.fn);
  const [description, setDescription] = useState(x.description);
  const [fields, setFields] = useState<TplField[]>(x.fields);
  const [items, setItems] = useState<TplItemRow[]>(x.items);
  const [error, setError] = useState<string | null>(null);
  const ro = !x.canEdit;
  const used = new Set(usedFields(fields, items).map((f) => f.name));
  const unused = fields.filter((f) => !used.has(f.name)).map((f) => f.name);
  const tokens = [...new Set(items.flatMap((i) => [...`${i.title} ${i.description ?? ""}`.matchAll(/\[([a-z][a-z0-9_-]*)\]/gi)].map((m) => m[1]!.toLowerCase())))];
  const undefinedNames = tokens.filter((n) => !fields.some((f) => f.name === n));
  const save = async () => {
    const r = await run(() => saveTemplate(slug, x.id, { name, fn, description, fields, items: items.map((i) => ({ id: i.id, title: i.title, description: i.description ?? "" })) }));
    if (r.ok) onClose(); else setError(r.message);
  };
  const status = async (s: "draft" | "published" | "retired") => { const r = await run(() => setTemplateStatus(slug, x.id, s)); if (!r.ok) setError(r.message); };
  const fnOptions = [...new Set([...TEMPLATE_FUNCTIONS, "security", x.fn])].map((f) => ({ value: f, label: t(`library.fn.${f}`) }));
  const tree = itemTree(items);
  const row = (n: (typeof tree)[number], depth: number): React.ReactNode => <div key={n.id} className="flex flex-col gap-2">
    <span className={depth === 1 ? "ml-6" : depth === 2 ? "ml-12" : depth >= 3 ? "ml-16" : undefined}>
      <TextInput aria-label={t("tpl.itemTitle", { level: t(`new.level.${n.level}`).toLowerCase() })} disabled={ro} maxLength={160} value={n.title}
        onChange={(e) => setItems(items.map((i) => (i.id === n.id ? { ...i, title: e.target.value } : i)))} />
    </span>
    {n.children.map((c) => row(c, depth + 1))}
  </div>;
  return (
    <Modal side open onOpenChange={(o) => !o && onClose()} title={t("tpl.editTitle")} context={t("tpl.editCtx", { level: t(`new.level.${x.level}`) })}
      footerStart={<>{x.canPublish && (x.status === "published"
        ? <><Button onClick={() => status("draft")}>{t("tpl.unpublish")}</Button><Button onClick={() => status("retired")}>{t("tpl.retire")}</Button></>
        : <Button onClick={() => status("published")} data-publish>{t("tpl.publish")}</Button>)}
        {error && <span role="alert" className="self-center text-sm text-danger-fg">{error}</span>}</>}
      actions={<><Button onClick={onClose}>{t("common.cancel")}</Button>{!ro && <Button variant="primary" onClick={save} data-save-template-edit>{t("common.save")}</Button>}</>}>
      <div className="flex flex-col gap-4" data-template-editor={x.name}>
        {ro && <p className="m-0 text-sm text-fg-muted">{t("tpl.readOnly")}</p>}
        <span className="flex items-center gap-2 text-sm text-fg-2"><StatusPill status={PILL[x.status]} label={t(`tpl.status.${x.status}`)} />{t(`tpl.source.${x.source}`)}{x.owner ? ` · ${x.owner}` : ""}</span>
        <Field label={t("tpl.name")}><TextInput disabled={ro} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t("tplPick.function")}><Select disabled={ro} value={fn} onChange={setFn} options={fnOptions} /></Field>
        <Field label={t("tpl.description")}><TextArea disabled={ro} rows={2} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
        <section className="flex flex-col gap-2" data-template-fields-edit>
          <b className="text-sm text-fg">{t("tpl.fields")}</b>
          <span className="text-sm text-fg-muted">{t("tpl.fieldsHint")}</span>
          {fields.map((f, i) => <span key={i} className="grid grid-cols-3 items-end gap-2">
            <TextInput aria-label={t("tpl.fieldName")} placeholder={t("tpl.fieldName")} disabled={ro} maxLength={31} value={f.name} onChange={(e) => setFields(fields.map((y, j) => (j === i ? { ...y, name: e.target.value.toLowerCase() } : y)))} />
            <TextInput aria-label={t("tpl.fieldLabel")} placeholder={t("tpl.fieldLabel")} disabled={ro} maxLength={60} value={f.label} onChange={(e) => setFields(fields.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
            <span className="flex items-center gap-2"><TextInput aria-label={t("tpl.fieldDefault")} placeholder={t("tpl.fieldDefault")} disabled={ro} maxLength={120} value={f.default ?? ""} onChange={(e) => setFields(fields.map((y, j) => (j === i ? { ...y, default: e.target.value } : y)))} />
              {!ro && <IconButton icon="trash" label={t("tpl.removeField", { name: f.name })} onClick={() => setFields(fields.filter((_, j) => j !== i))} />}</span>
          </span>)}
          {!ro && <Button size="sm" variant="ghost" onClick={() => setFields([...fields, { name: `field${fields.length + 1}`, label: t("tpl.fieldLabel"), required: true }])}>{t("tpl.addField")}</Button>}
          {unused.length > 0 && <span className="text-sm text-danger-fg" data-unused-fields>{t("tpl.unused", { names: unused.join(", ") })}</span>}
          {undefinedNames.length > 0 && <span className="text-sm text-fg-muted">{t("tpl.ask", { names: undefinedNames.join(", ") })}</span>}
        </section>
        <section className="flex flex-col gap-2"><b className="text-sm text-fg">{t("tpl.items")}</b>{tree.map((n) => row(n, 0))}</section>
      </div>
    </Modal>
  );
}
