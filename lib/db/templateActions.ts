"use server";
// Templates (F17, F23): Save as template from any objective, key result, initiative or task (AC110); publish, retire, edit and
// start a template in Settings › OKRs › Templates. Every write goes through writeWithEvents with Undo.
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { objectives, keyResults, initiatives, krInitiatives, tasks, templates, templateItems } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { canSee } from "./visibility";
import { canEditTemplate, canPublishTemplate, itemsFromSource, type SourceNode } from "@/lib/domain/templates";
import { TEMPLATE_LEVELS, TEMPLATE_STATUSES, type TemplateLevel } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(160);

/** The item and everything under it, as Save as template reads it (titles, descriptions, metrics, targets as suggestions). */
async function sourceOf(ctx: Ctx, level: TemplateLevel, id: string): Promise<SourceNode | null> {
  const org = ctx.org.id;
  const taskNodes = async (col: "initiativeId" | "keyResultId", parent: string): Promise<SourceNode[]> =>
    (await db.select({ title: tasks.title }).from(tasks).where(and(eq(tasks.orgId, org), eq(tasks[col], parent))).orderBy(asc(tasks.sort))).map((t) => ({ level: "task" as const, title: t.title }));
  const initNode = async (i: { id: string; title: string; brief: string }): Promise<SourceNode> => ({ level: "initiative", title: i.title, description: i.brief, children: await taskNodes("initiativeId", i.id) });
  const krNode = async (k: typeof keyResults.$inferSelect): Promise<SourceNode> => {
    const links = await db.select({ id: initiatives.id, title: initiatives.title, brief: initiatives.brief }).from(krInitiatives).innerJoin(initiatives, eq(initiatives.id, krInitiatives.initiativeId))
      .where(and(eq(krInitiatives.orgId, org), eq(krInitiatives.keyResultId, k.id), isNull(initiatives.deletedAt)));
    return { level: "kr", title: k.title, format: k.format, direction: k.direction, target: k.target, children: [...(await Promise.all(links.map(initNode))), ...(await taskNodes("keyResultId", k.id))] };
  };
  if (level === "objective") {
    const [o] = await db.select().from(objectives).where(and(eq(objectives.orgId, org), eq(objectives.id, id), isNull(objectives.deletedAt)));
    if (!o) return null;
    const ks = await db.select().from(keyResults).where(and(eq(keyResults.orgId, org), eq(keyResults.objectiveId, o.id), isNull(keyResults.deletedAt))).orderBy(asc(keyResults.sort));
    return { level: "objective", title: o.title, description: o.description, children: await Promise.all(ks.map(krNode)) };
  }
  if (level === "kr") {
    const [k] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, org), eq(keyResults.id, id), isNull(keyResults.deletedAt)));
    return k ? krNode(k) : null;
  }
  if (level === "initiative") {
    const [i] = await db.select({ id: initiatives.id, title: initiatives.title, brief: initiatives.brief }).from(initiatives).where(and(eq(initiatives.orgId, org), eq(initiatives.id, id), isNull(initiatives.deletedAt)));
    return i ? initNode(i) : null;
  }
  const [t] = await db.select({ title: tasks.title }).from(tasks).where(and(eq(tasks.orgId, org), eq(tasks.id, id)));
  return t ? { level: "task", title: t.title } : null;
}

/** May the person see the item (view rights are enough for Save as template, F23)? Tasks follow their parent. */
async function mayView(ctx: Ctx, level: TemplateLevel, id: string) {
  if (level === "objective") return canSee(ctx, "objective", id);
  if (level === "kr") return canSee(ctx, "kr", id);
  if (level === "initiative") return canSee(ctx, "initiative", id);
  const [t] = await db.select({ initiativeId: tasks.initiativeId, keyResultId: tasks.keyResultId }).from(tasks).where(and(eq(tasks.orgId, ctx.org.id), eq(tasks.id, id)));
  return !!t && (t.initiativeId ? canSee(ctx, "initiative", t.initiativeId) : canSee(ctx, "kr", t.keyResultId!));
}

/** Insert a template and its items; the undo deletes the template (its items go with it). */
async function insertTemplate(ctx: Ctx, values: { level: TemplateLevel; name: string; fn?: string; description?: string; createdFromType?: string | null; createdFromId?: string | null }, items: ReturnType<typeof itemsFromSource>) {
  const r = await writeWithEvents.insert(ctx, "templates", { ...values, status: "draft", source: "company", ownerId: ctx.me.id }, { section: "templates" });
  if (items.length) await db.insert(templateItems).values(items.map((i) => ({ ...i, orgId: ctx.org.id, templateId: r.id, createdBy: ctx.me.id })));
  return r;
}

/** AC110: a Draft template of the item's level from the item and everything under it, owned by the person, without owners,
 *  baselines, values, check-ins, comments or dates. Returns its id so the page can open it in Settings › OKRs › Templates. */
export async function saveAsTemplate(slug: string, level: string, id: string): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const lv = z.enum(TEMPLATE_LEVELS).safeParse(level); const iv = Id.safeParse(id);
  if (!lv.success || !iv.success) return { ok: false, message: t("err.invalid") };
  if (ctx.actor.viewer || !(await mayView(ctx, lv.data, iv.data))) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const src = await sourceOf(ctx, lv.data, iv.data);
  if (!src) return { ok: false, message: t("checkin.err.notFound") };
  const r = await insertTemplate(ctx, { level: lv.data, name: src.title, description: src.description ?? "", createdFromType: lv.data, createdFromId: iv.data }, itemsFromSource(src, () => crypto.randomUUID()));
  return { ok: true, id: r.id, message: t("tpl.toast.saved", { title: src.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Settings › OKRs › Templates › New template: an empty draft at a level, with one item, opened in the editor. */
export async function newTemplate(slug: string, level: string): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const lv = z.enum(TEMPLATE_LEVELS).safeParse(level);
  if (!lv.success) return { ok: false, message: t("err.invalid") };
  if (ctx.actor.viewer || ctx.actor.commenter) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const name = t("tpl.untitled");
  const r = await insertTemplate(ctx, { level: lv.data, name }, itemsFromSource({ level: lv.data, title: name }, () => crypto.randomUUID()));
  return { ok: true, id: r.id, message: t("tpl.toast.created"), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

async function load(ctx: Ctx, id: string) {
  return (await db.select().from(templates).where(and(eq(templates.orgId, ctx.org.id), eq(templates.id, id))))[0];
}

/** Publish, retire or take back to draft (F17): admins. */
export async function setTemplateStatus(slug: string, id: string, status: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const s = z.enum(TEMPLATE_STATUSES).safeParse(status);
  if (!s.success) return { ok: false, message: t("err.invalid") };
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (!canPublishTemplate(ctx.actor) || x.source === "altely") return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "templates", id, { status: s.data }, { section: "templates" });
  return { ok: true, message: t(`tpl.toast.${s.data}`, { title: x.name }), undo: signUndo({ kind: "ops", ops }) };
}

const Field = z.object({ name: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_-]{0,30}$/), label: z.string().trim().min(1).max(60), default: z.string().trim().max(120).optional(), required: z.boolean().optional() });
const Edit = z.object({
  name: z.string().trim().min(1).max(120), fn: z.string().trim().max(40), description: z.string().trim().max(1000),
  fields: z.array(Field).max(8),
  items: z.array(z.object({ id: Id, title: z.string().trim().min(1).max(160), description: z.string().trim().max(1000) })).max(200),
});

/** Edit a template's name, function, description, fill-in fields and item texts (owner, co-authors, admins). Undo puts it back. */
export async function saveTemplate(slug: string, id: string, input: z.input<typeof Edit>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = Edit.safeParse(input);
  if (!v.success) return { ok: false, message: t("tpl.err.input") };
  const x = await load(ctx, id);
  if (!x) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditTemplate(ctx.actor, x)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  if (new Set(v.data.fields.map((f) => f.name)).size !== v.data.fields.length) return { ok: false, message: t("tpl.err.fieldTwice") };
  const ops: UndoOp[] = await writeWithEvents.update(ctx, "templates", id, { name: v.data.name, fn: v.data.fn, description: v.data.description, fields: v.data.fields }, { section: "templates" });
  const ids = v.data.items.map((i) => i.id);
  const cur = ids.length ? await db.select().from(templateItems).where(and(eq(templateItems.orgId, ctx.org.id), eq(templateItems.templateId, id), inArray(templateItems.id, ids))) : [];
  for (const i of v.data.items) {
    const c = cur.find((y) => y.id === i.id);
    if (c && (c.title !== i.title || c.description !== i.description)) ops.unshift(...(await writeWithEvents.update(ctx, "templateItems", i.id, { title: i.title, description: i.description }, { section: "templates" })));
  }
  return { ok: true, message: t("tpl.toast.edited", { title: v.data.name }), undo: signUndo({ kind: "ops", ops }) };
}
