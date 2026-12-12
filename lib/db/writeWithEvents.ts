import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { taskCollaborators, helpRequests, events, units, people, members, checkIns, objectives, keyResults, krContributors, periods, notifications, comments, changeRequests, retros, suggestions, healthMetrics, healthCheckIns, sessionIdeas, sessionVotes, confidenceVotes, webhooks, apiKeys, sessionTimers, connections, krSources, initiatives, krInitiatives, krShares, shareCheckIns, follows, savedReports, templates, templateItems, templateUses, strategies, publishedReviews, sessionRecords, accessRequests, annotations, shareLinks, periodSnapshots, tasks, initiativeUpdates, initiativeTeams } from "@/db/schema";
import { diffFields, settingsChanges } from "@/lib/domain/diff";
import type { Ctx } from "./context";

/** Tables that writes (and undo) may touch, by name. */
export const TABLES = { taskCollaborators, helpRequests, units, people, members, checkIns, objectives, keyResults, krContributors, periods, notifications, comments, changeRequests, retros, suggestions, healthMetrics, healthCheckIns, sessionIdeas, sessionVotes, confidenceVotes, webhooks, apiKeys, sessionTimers, connections, krSources, initiatives, krInitiatives, krShares, shareCheckIns, follows, savedReports, templates, templateItems, templateUses, strategies, publishedReviews, sessionRecords, accessRequests, annotations, shareLinks, periodSnapshots, tasks, initiativeUpdates, initiativeTeams } as const;
export type TableName = keyof typeof TABLES;
const ENTITY: Record<TableName, string> = { taskCollaborators: "task_collaborator", helpRequests: "help_request", units: "unit", people: "person", members: "member", checkIns: "check_in", objectives: "objective", keyResults: "key_result", krContributors: "kr_contributor", periods: "period", notifications: "notification", comments: "comment", changeRequests: "change_request", retros: "retro", suggestions: "suggestion", healthMetrics: "health_metric", healthCheckIns: "health_check_in", sessionIdeas: "session_idea", sessionVotes: "session_vote", confidenceVotes: "confidence_vote", webhooks: "webhook", apiKeys: "api_key", sessionTimers: "session_timer", connections: "connection", krSources: "kr_source", initiatives: "initiative", krInitiatives: "kr_initiative", krShares: "kr_share", shareCheckIns: "share_check_in", follows: "follow", savedReports: "saved_report", templates: "template", templateItems: "template_item", templateUses: "template_use" , strategies: "strategy" , publishedReviews: "published_review", sessionRecords: "session_record", accessRequests: "access_request", annotations: "annotation", shareLinks: "share_link", periodSnapshots: "period_snapshot", tasks: "task", initiativeUpdates: "initiative_update", initiativeTeams: "initiative_team" };

export type Meta = { section?: string; unitId?: string | null; /** Log the update as this kind (e.g. a move to trash is "removed"). */ kind?: "edited" | "added" | "removed" };
const label = (r: Record<string, unknown>) => ((r.name ?? r.title ?? r.key ?? null) as string | null);

/** How to reverse a write. */
export type UndoOp =
  | { op: "insert"; table: TableName; rows: Record<string, unknown>[] }
  | { op: "update"; table: TableName; id: string; values: Record<string, unknown> }
  | { op: "delete"; table: TableName; id: string };

type Row = Record<string, unknown> & { id: string };
// Drizzle's per-table types differ; this module treats them uniformly.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const T = (name: TableName) => TABLES[name] as any;
const revive = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /At$/.test(k) && v != null ? new Date(v as string) : v]));

async function log(ctx: Ctx, rows: (typeof events.$inferInsert)[]) {
  if (rows.length) await db.insert(events).values(rows.map((r) => ({ ...r, source: ctx.source ?? "web" })));
}

async function getRow(ctx: Ctx, table: TableName, id: string): Promise<Row | undefined> {
  const t = T(table);
  const [r] = await db.select().from(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, id)));
  return r as Row | undefined;
}

/** AC46: log each changed cycle setting of the organisation (entity "org_settings", field = the dotted setting key). */
export async function logSettings(ctx: Ctx, before: Record<string, unknown>, after: Record<string, unknown>, section = "settings") {
  await log(ctx, settingsChanges(before, after).map((c) => ({ orgId: ctx.org.id, entityType: "org_settings", entityId: ctx.org.id, unitId: null, actorId: ctx.me.id, kind: "edited" as const, section, field: c.field, before: c.before, after: c.after, note: null })));
}

/** AC47–AC48: an automatic step (a job, no signed-in person): actor empty, source "job". */
export async function logSystem(rows: Omit<typeof events.$inferInsert, "actorId" | "source">[]) {
  if (rows.length) await db.insert(events).values(rows.map((r) => ({ ...r, actorId: null, source: "job" as const })));
}

/** The single way to change tracked tables: write, diff before/after, append events rows, return the undo. */
export const writeWithEvents = {
  async update(ctx: Ctx, table: TableName, id: string, patch: Record<string, unknown>, meta: Meta = {}): Promise<UndoOp[]> {
    const before = await getRow(ctx, table, id);
    if (!before) throw new Error("Not found");
    const changes = diffFields(before, patch);
    if (!changes.length) return [];
    const t = T(table);
    await db.update(t).set({ ...patch, updatedAt: new Date() }).where(and(eq(t.orgId, ctx.org.id), eq(t.id, id)));
    await log(ctx, changes.map((c) => ({ orgId: ctx.org.id, entityType: ENTITY[table], entityId: id, unitId: meta.unitId ?? (before.unitId as string) ?? null, actorId: ctx.me.id, kind: meta.kind ?? ("edited" as const), section: meta.section ?? null, field: c.field, before: c.before, after: c.after, note: label(before) })));
    return [{ op: "update", table, id, values: Object.fromEntries(changes.map((c) => [c.field, c.before])) }];
  },

  async insert(ctx: Ctx, table: TableName, values: Record<string, unknown>, meta: Meta = {}): Promise<{ id: string; undo: UndoOp[] }> {
    const [row] = (await db.insert(T(table)).values({ ...values, orgId: ctx.org.id, createdBy: ctx.me.id }).returning()) as Row[];
    await log(ctx, [{ orgId: ctx.org.id, entityType: ENTITY[table], entityId: row!.id, unitId: meta.unitId ?? (row!.unitId as string) ?? null, actorId: ctx.me.id, kind: "added", section: meta.section ?? null, after: label(row!), note: label(row!) }]);
    return { id: row!.id, undo: [{ op: "delete", table, id: row!.id }] };
  },

  /** Delete a row; `cascade` lists dependent rows (deleted by the database) so undo can bring them back. */
  async remove(ctx: Ctx, table: TableName, id: string, cascade: { table: TableName; rows: Row[] }[] = [], meta: Meta = {}): Promise<UndoOp[]> {
    const before = await getRow(ctx, table, id);
    if (!before) return [];
    const t = T(table);
    await db.delete(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, id)));
    await log(ctx, [{ orgId: ctx.org.id, entityType: ENTITY[table], entityId: id, unitId: meta.unitId ?? (before.unitId as string) ?? null, actorId: ctx.me.id, kind: "removed", section: meta.section ?? null, before: label(before), note: label(before) }]);
    return [{ op: "insert", table, rows: [before] }, ...cascade.filter((c) => c.rows.length).map((c) => ({ op: "insert" as const, table: c.table, rows: c.rows }))];
  },

  /** Reverse a list of undo ops (in order). Every reversal is logged with source "undo" (design rule 6): rows put back as "added", rows taken away as "removed". */
  async undo(ctx: Ctx, ops: UndoOp[]) {
    const u: Ctx = { ...ctx, source: "undo" };
    for (const o of ops) {
      const t = T(o.table);
      if (o.op === "insert") {
        await db.insert(t).values(o.rows.map((r) => ({ ...revive(r), orgId: ctx.org.id })));
        await log(u, o.rows.map((r) => ({ orgId: ctx.org.id, entityType: ENTITY[o.table], entityId: r.id as string, unitId: (r.unitId as string) ?? null, actorId: ctx.me.id, kind: "added" as const, section: "undo", after: label(r), note: label(r) })));
      }
      if (o.op === "delete") {
        const before = await getRow(ctx, o.table, o.id);
        await db.delete(t).where(and(eq(t.orgId, ctx.org.id), eq(t.id, o.id)));
        if (before) await log(u, [{ orgId: ctx.org.id, entityType: ENTITY[o.table], entityId: o.id, unitId: (before.unitId as string) ?? null, actorId: ctx.me.id, kind: "removed", section: "undo", before: label(before), note: label(before) }]);
      }
      if (o.op === "update") await writeWithEvents.update(u, o.table, o.id, revive(o.values), { section: "undo" });
    }
  },
};
