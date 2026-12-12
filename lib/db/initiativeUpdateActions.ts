"use server";
// Initiative updates (F19, AC66): post, edit and delete a short note on an initiative, with any help needed.
// Rights per F13 "Post an initiative update"; edit and delete by the author (design.md). Tracked, with Undo.
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { db } from "@/db/client";
import { initiatives, initiativeUpdates, units } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canSee } from "./visibility";
import { notify } from "./notify";
import { teamsOf } from "./initiativeTeams";
import { canPostInitiativeUpdate, canEditInitiativeUpdate } from "@/lib/domain/initiatives";
import { teamList } from "@/lib/domain/tasks";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);
const Body = z.object({ text: z.string().trim().min(1).max(2000), helpNeeded: z.string().trim().max(500).default("") });

async function initiativeOf(ctx: Ctx, id: string) {
  const [i] = await db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, ctx.org.id), eq(initiatives.id, id)));
  return i && (await canSee(ctx, "initiative", i.id)) ? i : null;
}

/** AC66: post an update; it shows on the initiative, in the team feed and in the weekly digest. F12: the owner and the owning team's lead hear about it. */
export async function postInitiativeUpdate(slug: string, initiativeId: string, input: z.input<typeof Body>): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = Body.safeParse(input);
  if (!v.success) return { ok: false, message: t("initUpdate.err.text") };
  const i = await initiativeOf(ctx, Id.parse(initiativeId));
  if (!i) return { ok: false, message: t("checkin.err.notFound") };
  const teams = await teamsOf(ctx, i);
  if (!canPostInitiativeUpdate(ctx.actor, i, teams.unitIds)) return { ok: false, message: t("task.err.who", { teams: teamList(teams.names, t("word.or")), what: t("task.what.update") }) };
  const r = await writeWithEvents.insert(ctx, "initiativeUpdates", { initiativeId: i.id, authorId: ctx.me.id, text: v.data.text, helpNeeded: v.data.helpNeeded }, { section: "initiatives", unitId: i.unitId });
  after(async () => {
    const [u] = await db.select({ leadId: units.leadId }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, i.unitId)));
    await notify(ctx.org.id, [i.ownerId, u?.leadId, ...teams.contacts], "status_change", { title: t("initUpdate.n.posted", { who: ctx.me.name, title: i.title }), body: v.data.text, link: `strategy?tab=initiatives&open=init:${i.id}` }, ctx.me.id);
  });
  return { ok: true, id: r.id, message: t("initUpdate.toast.posted", { title: i.title }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

async function own(ctx: Ctx, id: string) {
  const [u] = await db.select().from(initiativeUpdates).where(and(eq(initiativeUpdates.orgId, ctx.org.id), eq(initiativeUpdates.id, Id.parse(id))));
  if (!u || !(await initiativeOf(ctx, u.initiativeId))) return null;
  return u;
}

/** design.md: the author edits an update. */
export async function editInitiativeUpdate(slug: string, id: string, input: z.input<typeof Body>): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = Body.safeParse(input);
  if (!v.success) return { ok: false, message: t("initUpdate.err.text") };
  const u = await own(ctx, id);
  if (!u) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditInitiativeUpdate(ctx.actor, u)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.update(ctx, "initiativeUpdates", u.id, { text: v.data.text, helpNeeded: v.data.helpNeeded }, { section: "initiatives" });
  return { ok: true, message: t("initUpdate.toast.edited"), undo: signUndo({ kind: "ops", ops }) };
}

/** design.md: the author deletes an update (the page asks first). */
export async function deleteInitiativeUpdate(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const u = await own(ctx, id);
  if (!u) return { ok: false, message: t("checkin.err.notFound") };
  if (!canEditInitiativeUpdate(ctx.actor, u)) return { ok: false, message: t("okrEdit.err.notAllowed") };
  const ops = await writeWithEvents.remove(ctx, "initiativeUpdates", u.id, [], { section: "initiatives" });
  return { ok: true, message: t("initUpdate.toast.deleted"), undo: signUndo({ kind: "ops", ops }) };
}
