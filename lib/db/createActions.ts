"use server";
// F23 Create: one write for Guided and From template. It creates the root item under its parent and everything under it, records
// the template use, and returns one Undo that removes all of it (AC105, AC108, AC111). Rights follow F13 for the level and the
// parent (AC104): the server refuses a create the menu greyed out.
import { and, eq, isNull, max } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { objectives, keyResults, initiatives, initiativeTeams, tasks, units, templates } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents, type UndoOp } from "./writeWithEvents";
import { objectiveOpen, periodForNew, getPeriods } from "./periods";
import { newState } from "@/lib/domain/approval";
import { targetError } from "@/lib/domain/okrEdit";
import { worksOnInitiative } from "@/lib/domain/initiatives";
import { CHILDREN, countPlan, createBlock, holdsParts, parentOk, templateVisible, type CreateParent } from "@/lib/domain/templates";
import { KR_DIRECTIONS, KR_FORMATS, TEMPLATE_LEVELS, type TemplateLevel } from "@/lib/domain/enums";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(160);
const num = z.number().finite().nullable().optional();

export type CreateNode = { level: TemplateLevel; title: string; description?: string; format?: (typeof KR_FORMATS)[number] | null; direction?: (typeof KR_DIRECTIONS)[number] | null; startValue?: number | null; target?: number | null; children?: CreateNode[] };
const Node: z.ZodType<CreateNode> = z.lazy(() => z.object({
  level: z.enum(TEMPLATE_LEVELS), title: z.string().trim().min(1).max(160), description: z.string().trim().max(2000).optional(),
  format: z.enum(KR_FORMATS).nullable().optional(), direction: z.enum(KR_DIRECTIONS).nullable().optional(), startValue: num, target: num,
  children: z.array(Node).max(40).optional(),
}));
const Input = z.object({
  root: Node,
  /** Objective: the unit it belongs to (default the company). Key result: an objective. Initiative: a key result or none. Task: an initiative or a key result. */
  parent: z.object({ kind: z.enum(["unit", "objective", "kr", "initiative"]), id: Id }).nullable(),
  /** Guided › Supports: the key result the objective supports. */
  supportsKrId: Id.nullable().optional(),
  /** Save draft (objectives become Draft) or Create. */
  draft: z.boolean(),
  templateId: Id.nullable().optional(),
  values: z.record(z.string(), z.string().max(120)).optional(),
  periodId: Id.nullable().optional(),
});
export type CreateInput = z.input<typeof Input>;

const size = (n: CreateNode): number => 1 + (n.children ?? []).reduce((s, c) => s + size(c), 0);
/** Children follow the same parent rules as the levels (a key result under an objective, tasks under an initiative or a key result). */
const shapeOk = (n: CreateNode): boolean => (n.children ?? []).every((c) => CHILDREN[n.level].includes(c.level) && shapeOk(c));

export async function createPlan(slug: string, input: CreateInput): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = Input.safeParse(input);
  if (!v.success) return { ok: false, message: t("new.err.input") };
  const { root, parent, draft } = v.data;
  if (size(root) > 120 || !shapeOk(root)) return { ok: false, message: t("new.err.input") };
  if (!parentOk(root.level, parent && parent.kind !== "unit" ? (parent.kind as TemplateLevel) : null)) return { ok: false, message: t("new.why.needParent") };
  const org = ctx.org.id;

  // The template, if any: it must be one the person may see and of the same level.
  let tpl: typeof templates.$inferSelect | undefined;
  if (v.data.templateId) {
    [tpl] = await db.select().from(templates).where(and(eq(templates.orgId, org), eq(templates.id, v.data.templateId)));
    if (!tpl || !templateVisible(ctx.actor, tpl) || tpl.level !== root.level) return { ok: false, message: t("checkin.err.notFound") };
  }

  // Load the parent and check F13 for the level and the parent (AC104).
  const rootUnit = (await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, org), isNull(units.parentId))))[0]?.id ?? null;
  let p: CreateParent = { kind: "none" };
  let objective: typeof objectives.$inferSelect | undefined;
  let kr: typeof keyResults.$inferSelect | undefined;
  let initiative: typeof initiatives.$inferSelect | undefined;
  if (!parent && (root.level === "objective" || root.level === "initiative") && rootUnit) p = { kind: "unit", unitId: rootUnit };
  if (parent?.kind === "unit") {
    if (!(await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, org), eq(units.id, parent.id))))[0]) return { ok: false, message: t("okrEdit.err.invalid") };
    p = { kind: "unit", unitId: parent.id };
  }
  if (parent?.kind === "objective") {
    [objective] = await db.select().from(objectives).where(and(eq(objectives.orgId, org), eq(objectives.id, parent.id), isNull(objectives.deletedAt)));
    if (!objective) return { ok: false, message: t("checkin.err.notFound") };
    p = { kind: "objective", objective };
  }
  if (parent?.kind === "kr") {
    [kr] = await db.select().from(keyResults).where(and(eq(keyResults.orgId, org), eq(keyResults.id, parent.id), isNull(keyResults.deletedAt)));
    if (kr) [objective] = await db.select().from(objectives).where(and(eq(objectives.orgId, org), eq(objectives.id, kr.objectiveId)));
    if (!kr || !objective) return { ok: false, message: t("checkin.err.notFound") };
    p = { kind: "kr", objective, kr, works: true };
  }
  if (parent?.kind === "initiative") {
    [initiative] = await db.select().from(initiatives).where(and(eq(initiatives.orgId, org), eq(initiatives.id, parent.id), isNull(initiatives.deletedAt)));
    if (!initiative) return { ok: false, message: t("checkin.err.notFound") };
    const teams = await db.select({ unitId: initiativeTeams.unitId }).from(initiativeTeams).where(and(eq(initiativeTeams.orgId, org), eq(initiativeTeams.initiativeId, initiative.id)));
    p = { kind: "initiative", works: worksOnInitiative(ctx.actor, initiative, teams.map((x) => x.unitId)) };
  }
  const why = createBlock(ctx.actor, root.level, p);
  if (why) return { ok: false, message: t(why) };
  if (objective && !(await objectiveOpen(ctx, objective.id))) return { ok: false, message: t("period.err.closed") };

  // Key results need a real target when created for good (a draft may keep a blank or zero target to fill in later).
  const krNodes: CreateNode[] = []; const walk = (n: CreateNode) => { if (n.level === "kr") krNodes.push(n); (n.children ?? []).forEach(walk); }; walk(root);
  if (!draft) for (const k of krNodes) {
    const bad = k.target == null ? "okrEdit.err.target" : targetError(k.direction ?? "increase", k.startValue ?? 0, k.target);
    if (bad) return { ok: false, message: `${k.title}: ${t(bad)}` };
  }

  // Objective root: the period it goes into and its state.
  let periodId: string | null = null; let approval: ReturnType<typeof newState> | undefined;
  if (root.level === "objective") {
    const pid = await periodForNew(ctx, v.data.periodId ?? null);
    if (pid === false) return { ok: false, message: t("period.err.closed") };
    periodId = pid;
    const state = pid ? (await getPeriods(org)).find((x) => x.id === pid)?.state : null;
    approval = draft ? "draft" : newState(state);
  }

  const ops: UndoOp[] = [];
  const templateId = tpl?.id ?? null;
  const add = async (table: Parameters<typeof writeWithEvents.insert>[1], values: Record<string, unknown>, unitId: string | null) => {
    const r = await writeWithEvents.insert(ctx, table, values, { section: "create", unitId });
    ops.unshift(...r.undo);
    return r.id;
  };
  const sortIn = async (col: "objective" | "kr" | "taskInit" | "taskKr", id: string) => {
    if (col === "objective") return ((await db.select({ n: max(keyResults.sort) }).from(keyResults).where(and(eq(keyResults.orgId, org), eq(keyResults.objectiveId, id))))[0]?.n ?? 0) + 1;
    const c = col === "taskInit" ? tasks.initiativeId : tasks.keyResultId;
    return ((await db.select({ n: max(tasks.sort) }).from(tasks).where(and(eq(tasks.orgId, org), eq(c, id))))[0]?.n ?? 0) + 1;
  };
  const make = async (n: CreateNode, under: { objective?: { id: string; unitId: string }; kr?: { id: string; unitId: string }; initiative?: { id: string; unitId: string }; unitId?: string | null }, i: number): Promise<string> => {
    const desc = n.description ?? "";
    if (n.level === "objective") {
      const unitId = under.unitId!;
      const [m] = await db.select({ n: max(objectives.sort) }).from(objectives).where(and(eq(objectives.orgId, org), eq(objectives.unitId, unitId)));
      const id = await add("objectives", { unitId, title: n.title, description: desc, ownerId: null, supportsKrId: v.data.supportsKrId ?? null, periodId, approval, sort: (m?.n ?? 0) + 1, templateId }, unitId);
      for (const [j, c] of (n.children ?? []).entries()) await make(c, { objective: { id, unitId } }, j);
      return id;
    }
    if (n.level === "kr") {
      const o = under.objective!;
      const sort = i + (await sortIn("objective", o.id));
      const id = await add("keyResults", { objectiveId: o.id, unitId: o.unitId, title: n.title, ownerId: null, format: n.format ?? "count", direction: n.direction ?? "increase", startValue: n.startValue ?? 0, target: n.target ?? 0, sort, templateId }, o.unitId);
      for (const [j, c] of (n.children ?? []).entries()) await make(c, { kr: { id, unitId: o.unitId } }, j);
      return id;
    }
    if (n.level === "initiative") {
      const unitId = under.kr?.unitId ?? under.unitId ?? rootUnit!;
      const id = await add("initiatives", { unitId, title: n.title, brief: desc, ownerId: null, templateId }, unitId);
      if (under.kr) await add("krInitiatives", { keyResultId: under.kr.id, initiativeId: id }, unitId);
      for (const [j, c] of (n.children ?? []).entries()) await make(c, { initiative: { id, unitId } }, j);
      return id;
    }
    const onInit = under.initiative;
    const parentId = (onInit ?? under.kr)!.id;
    const sort = i + (await sortIn(onInit ? "taskInit" : "taskKr", parentId));
    return add("tasks", { initiativeId: onInit?.id ?? null, keyResultId: onInit ? null : parentId, title: n.title, ownerId: null, dueOn: null, status: "todo", sort, templateId }, (onInit ?? under.kr)!.unitId);
  };

  const unitOf = p.kind === "unit" ? p.unitId : rootUnit;
  const rootId = await make(root, {
    unitId: unitOf,
    objective: objective && root.level === "kr" ? { id: objective.id, unitId: objective.unitId } : undefined,
    kr: kr ? { id: kr.id, unitId: kr.unitId } : undefined,
    initiative: initiative ? { id: initiative.id, unitId: initiative.unitId } : undefined,
  }, 0);
  if (tpl) ops.unshift(...(await writeWithEvents.insert(ctx, "templateUses", { templateId: tpl.id, personId: ctx.me.id, objectType: root.level, objectId: rootId, values: v.data.values ?? {} }, { section: "create" })).undo);

  const parts = holdsParts(countPlan([{ ...root, children: root.children ?? [] } as Parameters<typeof countPlan>[0][number]]));
  const what = parts.map((x) => t(`new.count.${x.level}${x.n === 1 ? "1" : "N"}`, { n: x.n })).join(", ");
  return { ok: true, id: rootId, message: t(draft ? "new.toast.draft" : "new.toast.created", { title: root.title, what }), undo: signUndo({ kind: "ops", ops }) };
}
