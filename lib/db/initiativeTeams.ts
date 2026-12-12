// Contributing teams (F20): loaders for `initiative_teams`. Writes live in initiativeTeamActions.ts.
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { initiativeTeams, units } from "@/db/schema";
import type { Ctx } from "./context";

export type ContribRaw = typeof initiativeTeams.$inferSelect;

/** Every contributing team in the organisation, grouped by initiative. */
export async function contribByInitiative(ctx: Ctx): Promise<Map<string, ContribRaw[]>> {
  const [rows, us] = await Promise.all([db.select().from(initiativeTeams).where(eq(initiativeTeams.orgId, ctx.org.id)), db.select({ id: units.id, name: units.name }).from(units).where(eq(units.orgId, ctx.org.id))]);
  const name = (id: string) => us.find((u) => u.id === id)?.name ?? "";
  rows.sort((a, b) => name(a.unitId).localeCompare(name(b.unitId)));
  const by = new Map<string, ContribRaw[]>();
  for (const r of rows) by.set(r.initiativeId, [...(by.get(r.initiativeId) ?? []), r]);
  return by;
}

/** One initiative's contributing teams: their unit ids and the names of the owning and contributing teams (for AC93 refusals). */
export async function teamsOf(ctx: Ctx, i: { id: string; unitId: string }): Promise<{ unitIds: string[]; contacts: (string | null)[]; names: string[] }> {
  const rows = await db.select({ unitId: initiativeTeams.unitId, contactId: initiativeTeams.contactId }).from(initiativeTeams).where(and(eq(initiativeTeams.orgId, ctx.org.id), eq(initiativeTeams.initiativeId, i.id)));
  const us = await db.select({ id: units.id, name: units.name }).from(units).where(eq(units.orgId, ctx.org.id));
  const name = (id: string) => us.find((u) => u.id === id)?.name ?? "";
  rows.sort((a, b) => name(a.unitId).localeCompare(name(b.unitId)));
  return { unitIds: rows.map((r) => r.unitId), contacts: rows.map((r) => r.contactId), names: [name(i.unitId), ...rows.map((r) => name(r.unitId))] };
}
