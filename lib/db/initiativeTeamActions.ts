"use server";
// Contributing teams (F20, AC74): the initiative owner or the owning team's lead adds a team with a contact and what it delivers, or removes it.
// Tracked through the event log with Undo; the contact hears about it (F12). Removing keeps the team's tasks and their owners.
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { after } from "next/server";
import { db } from "@/db/client";
import { initiatives, initiativeTeams, units, people } from "@/db/schema";
import { getCtx, type Ctx } from "./context";
import { signUndo } from "./undoToken";
import { writeWithEvents } from "./writeWithEvents";
import { canSee } from "./visibility";
import { notify } from "./notify";
import { canManageInitiativeTeams, contributingTeamError } from "@/lib/domain/initiatives";
import { fill } from "@/lib/domain/format";
import type { Result } from "./actions";
import { teamChoices, type TeamChoices } from "./initiatives";

const tr = (ctx: Ctx) => (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
const Id = z.string().min(1).max(64);
const Body = z.object({ unitId: Id, contactId: Id.nullable().default(null), delivers: z.string().trim().min(1).max(200) });

async function initiativeOf(ctx: Ctx, id: string) {
  const [i] = await db.select().from(initiatives).where(and(isNull(initiatives.deletedAt), eq(initiatives.orgId, ctx.org.id), eq(initiatives.id, id)));
  return i && (await canSee(ctx, "initiative", i.id)) ? i : null;
}

/** AC74: add a contributing team. The initiative then shows on that team's Work tab and its members may work on its tasks. */
export async function addContributingTeam(slug: string, initiativeId: string, input: z.input<typeof Body>): Promise<Result & { id?: string }> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const v = Body.safeParse(input);
  if (!v.success) return { ok: false, message: t("initTeam.err.delivers") };
  const i = await initiativeOf(ctx, Id.parse(initiativeId));
  if (!i) return { ok: false, message: t("checkin.err.notFound") };
  if (!canManageInitiativeTeams(ctx.actor, i)) return { ok: false, message: t("initTeam.err.notAllowed") };
  const [u] = await db.select().from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, v.data.unitId)));
  if (!u) return { ok: false, message: t("okrEdit.err.invalid") };
  if (v.data.contactId && !(await db.select({ id: people.id }).from(people).where(and(eq(people.orgId, ctx.org.id), eq(people.id, v.data.contactId))))[0]) return { ok: false, message: t("okrEdit.err.invalid") };
  const existing = await db.select({ unitId: initiativeTeams.unitId }).from(initiativeTeams).where(and(eq(initiativeTeams.orgId, ctx.org.id), eq(initiativeTeams.initiativeId, i.id)));
  const e = contributingTeamError(i, u.id, existing.map((x) => x.unitId));
  if (e) return { ok: false, message: t(e, { team: u.name }) };
  const r = await writeWithEvents.insert(ctx, "initiativeTeams", { initiativeId: i.id, unitId: u.id, contactId: v.data.contactId, delivers: v.data.delivers }, { section: "initiatives", unitId: i.unitId });
  after(async () => {
    await notify(ctx.org.id, [v.data.contactId ?? u.leadId], "task", { title: t("initTeam.n.added", { who: ctx.me.name, team: u.name, title: i.title }), body: v.data.delivers, link: `strategy?tab=initiatives&open=init:${i.id}` }, ctx.me.id);
  });
  return { ok: true, id: r.id, message: t("initTeam.toast.added", { team: u.name }), undo: signUndo({ kind: "ops", ops: r.undo }) };
}

/** Remove a contributing team (after a confirm). Its tasks and their owners stay (F20). Undo brings the team back. */
export async function removeContributingTeam(slug: string, id: string): Promise<Result> {
  const ctx = await getCtx(slug); const t = tr(ctx);
  const [row] = await db.select().from(initiativeTeams).where(and(eq(initiativeTeams.orgId, ctx.org.id), eq(initiativeTeams.id, Id.parse(id))));
  const i = row && (await initiativeOf(ctx, row.initiativeId));
  if (!row || !i) return { ok: false, message: t("checkin.err.notFound") };
  if (!canManageInitiativeTeams(ctx.actor, i)) return { ok: false, message: t("initTeam.err.notAllowed") };
  const [u] = await db.select({ name: units.name, leadId: units.leadId }).from(units).where(and(eq(units.orgId, ctx.org.id), eq(units.id, row.unitId)));
  const ops = await writeWithEvents.remove(ctx, "initiativeTeams", row.id, [], { section: "initiatives", unitId: i.unitId });
  after(async () => {
    await notify(ctx.org.id, [row.contactId ?? u?.leadId], "task", { title: t("initTeam.n.removed", { who: ctx.me.name, team: u?.name ?? "", title: i.title }), link: `strategy?tab=initiatives&open=init:${i.id}` }, ctx.me.id);
  });
  return { ok: true, message: t("initTeam.toast.removed", { team: u?.name ?? "" }), undo: signUndo({ kind: "ops", ops }) };
}

/** The Add contributing team form's choices, loaded when the form opens (only for those who may add teams). */
export async function contributingChoices(slug: string, initiativeId: string): Promise<TeamChoices | null> {
  const ctx = await getCtx(slug);
  const i = await initiativeOf(ctx, Id.parse(initiativeId));
  if (!i || !canManageInitiativeTeams(ctx.actor, i)) return null;
  const c = await teamChoices(ctx);
  return { ...c, teams: c.teams.filter((x) => x.value !== i.unitId) };
}
