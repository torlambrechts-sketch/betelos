import "server-only";
// Initiative updates (F19, AC66) for the team feed and the weekly digest.
import { and, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import { initiatives, initiativeUpdates } from "@/db/schema";
import { weekOf } from "@/lib/domain/okr";
import type { Ctx } from "./context";
import type { FeedRow, P } from "@/components/betelos/home/types";

/** Updates posted on these units' initiatives (and on `alsoIds`, initiatives they contribute to, F21) in `week` (YYYY-MM-DD Monday), as feed rows with their time. */
export async function updateFeed(ctx: Ctx, unitIds: string[], week: string, p: (id: string | null) => P | null, alsoIds: string[] = []): Promise<{ at: number; row: FeedRow }[]> {
  if (!unitIds.length && !alsoIds.length) return [];
  const since = new Date(`${week}T00:00:00Z`);
  const rows = await db.select({ u: initiativeUpdates, title: initiatives.title }).from(initiativeUpdates).innerJoin(initiatives, eq(initiatives.id, initiativeUpdates.initiativeId))
    .where(and(eq(initiativeUpdates.orgId, ctx.org.id), isNull(initiatives.deletedAt), or(inArray(initiatives.unitId, unitIds.length ? unitIds : [""]), inArray(initiatives.id, alsoIds.length ? alsoIds : [""])), gte(initiativeUpdates.createdAt, since)));
  const wk = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  return rows.filter((r) => weekOf(r.u.createdAt) === week).map(({ u, title }) => ({
    at: u.createdAt.getTime(),
    row: { id: u.id, krId: "", krTitle: title, author: p(u.authorId), atLabel: wk(u.createdAt), valueText: "", status: "on_track", note: u.text, update: { initiativeId: u.initiativeId, helpNeeded: u.helpNeeded } },
  }));
}
