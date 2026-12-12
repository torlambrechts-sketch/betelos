import "server-only";
// Templates (F17, F23): the library the New menu, the From template modal and Settings › OKRs › Templates read, with times used,
// average final score and Recent; and the create rights per item that grey levels in the New menu (F13, AC104).
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { templates, templateItems, templateUses, objectives, keyResults, initiatives, initiativeTeams, people, units } from "@/db/schema";
import type { Ctx } from "./context";
import { templateUsage } from "@/lib/domain/grading";
import { worksOnInitiative } from "@/lib/domain/initiatives";
import { countItems, createBlock, recentTemplates, templateVisible, canEditTemplate, canPublishTemplate, usedFields, unusedFields, type LevelCounts, type TplField, type TplItemRow } from "@/lib/domain/templates";
import type { TemplateLevel } from "@/lib/domain/enums";

export type TemplateCard = {
  id: string; level: TemplateLevel; name: string; fn: string; priority: string; description: string; fields: TplField[]; askFields: TplField[]; unusedFields: string[];
  status: "draft" | "published" | "retired"; source: "company" | "altely" | "person"; owner: string | null; ownerId: string | null;
  uses: number; score: number | null; items: TplItemRow[]; counts: LevelCounts; canEdit: boolean; canPublish: boolean;
};

/** The templates the person may see (F17): published ones, and their own drafts (admins see every draft). `all` adds retired ones for editors. */
export async function templateLibrary(ctx: Ctx, opts: { all?: boolean } = {}): Promise<TemplateCard[]> {
  const [rows, items, uses, ps] = await Promise.all([
    db.select().from(templates).where(eq(templates.orgId, ctx.org.id)),
    db.select().from(templateItems).where(eq(templateItems.orgId, ctx.org.id)),
    db.select({ templateId: templateUses.templateId }).from(templateUses).where(eq(templateUses.orgId, ctx.org.id)),
    db.select({ id: people.id, name: people.name }).from(people).where(eq(people.orgId, ctx.org.id)),
  ]);
  const objs = await db.select({ id: objectives.id, templateId: objectives.templateId, decision: objectives.decision }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), isNotNull(objectives.templateId), isNull(objectives.deletedAt)));
  const krs = objs.length ? await db.select({ objectiveId: keyResults.objectiveId, score: keyResults.score }).from(keyResults).where(and(isNull(keyResults.deletedAt), inArray(keyResults.objectiveId, objs.map((o) => o.id)))) : [];
  const scores = templateUsage(objs, krs);
  const n = new Map<string, number>(); for (const u of uses) n.set(u.templateId, (n.get(u.templateId) ?? 0) + 1);
  const name = (id: string | null) => (id ? ps.find((p) => p.id === id)?.name ?? null : null);
  return rows
    .filter((r) => templateVisible(ctx.actor, r) || (opts.all && r.status === "retired" && canEditTemplate(ctx.actor, r)))
    .map((r) => {
      const its: TplItemRow[] = items.filter((i) => i.templateId === r.id).map((i) => ({ id: i.id, parentId: i.parentId, level: i.level, sort: i.sort, title: i.title, description: i.description, format: i.format, direction: i.direction, unit: i.unit, target: i.target }));
      return { id: r.id, level: r.level, name: r.name, fn: r.fn, priority: r.priority, description: r.description, fields: r.fields, askFields: usedFields(r.fields, its), unusedFields: unusedFields(r.fields, its).map((f) => f.name),
        status: r.status, source: r.source, owner: r.source === "altely" ? null : name(r.ownerId), ownerId: r.ownerId, uses: n.get(r.id) ?? 0, score: scores[r.id]?.score ?? null,
        items: its, counts: countItems(its), canEdit: canEditTemplate(ctx.actor, r), canPublish: canPublishTemplate(ctx.actor) && r.source !== "altely" };
    })
    .sort((a, b) => (a.source === b.source ? b.uses - a.uses || a.name.localeCompare(b.name) : a.source === "company" ? -1 : 1));
}

/** The three templates this person used last (F23 Recent), published ones only. */
export async function recentTemplateIds(ctx: Ctx, lib: TemplateCard[]): Promise<string[]> {
  const uses = await db.select({ templateId: templateUses.templateId, personId: templateUses.personId, createdAt: templateUses.createdAt }).from(templateUses).where(and(eq(templateUses.orgId, ctx.org.id), eq(templateUses.personId, ctx.me.id)));
  return recentTemplates(uses, ctx.me.id, new Set(lib.filter((x) => x.status === "published").map((x) => x.id)));
}

/** What the New menu may create where (AC104): per objective, key result and initiative id the reason a child level is blocked (null =
 *  allowed), and for the company (root unit) the objective and initiative levels. The server checks again on every create. */
export type CreateRights = { root: { unitId: string | null; objective: string | null; initiative: string | null }; items: Record<string, Partial<Record<TemplateLevel, string | null>>> };
export async function createRights(ctx: Ctx, ids: { objectives: string[]; krs: string[]; initiatives: string[] }): Promise<CreateRights> {
  const [us, os, ks, is, contrib] = await Promise.all([
    db.select({ id: units.id, parentId: units.parentId }).from(units).where(eq(units.orgId, ctx.org.id)),
    ids.objectives.length ? db.select({ id: objectives.id, unitId: objectives.unitId, ownerId: objectives.ownerId, coOwnerIds: objectives.coOwnerIds, delegates: objectives.delegates }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), inArray(objectives.id, ids.objectives))) : [],
    ids.krs.length ? db.select({ id: keyResults.id, objectiveId: keyResults.objectiveId, unitId: keyResults.unitId, ownerId: keyResults.ownerId }).from(keyResults).where(and(eq(keyResults.orgId, ctx.org.id), inArray(keyResults.id, ids.krs))) : [],
    ids.initiatives.length ? db.select({ id: initiatives.id, unitId: initiatives.unitId, ownerId: initiatives.ownerId }).from(initiatives).where(and(eq(initiatives.orgId, ctx.org.id), inArray(initiatives.id, ids.initiatives))) : [],
    ids.initiatives.length ? db.select({ initiativeId: initiativeTeams.initiativeId, unitId: initiativeTeams.unitId }).from(initiativeTeams).where(and(eq(initiativeTeams.orgId, ctx.org.id), inArray(initiativeTeams.initiativeId, ids.initiatives))) : [],
  ]);
  const krObjs = ks.length ? await db.select({ id: objectives.id, unitId: objectives.unitId, ownerId: objectives.ownerId, coOwnerIds: objectives.coOwnerIds, delegates: objectives.delegates }).from(objectives).where(and(eq(objectives.orgId, ctx.org.id), inArray(objectives.id, [...new Set(ks.map((k) => k.objectiveId))]))) : [];
  const rootId = us.find((u) => !u.parentId)?.id ?? null;
  const a = ctx.actor;
  const items: CreateRights["items"] = {};
  for (const o of os) items[o.id] = { kr: createBlock(a, "kr", { kind: "objective", objective: o }) };
  for (const k of ks) {
    const o = krObjs.find((x) => x.id === k.objectiveId);
    if (!o) continue;
    items[k.id] = { initiative: createBlock(a, "initiative", { kind: "kr", objective: o, kr: k, works: true }), task: createBlock(a, "task", { kind: "kr", objective: o, kr: k, works: true }) };
  }
  for (const i of is) items[i.id] = { task: createBlock(a, "task", { kind: "initiative", works: worksOnInitiative(a, i, contrib.filter((c) => c.initiativeId === i.id).map((c) => c.unitId)) }) };
  return { root: { unitId: rootId, objective: rootId ? createBlock(a, "objective", { kind: "unit", unitId: rootId }) : "new.why.objective", initiative: rootId ? createBlock(a, "initiative", { kind: "unit", unitId: rootId }) : "new.why.initiative" }, items };
}
