import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/db/client";
import { units, people, members, roles, orgs } from "@/db/schema";
import type { Ctx } from "./context";

const lead = alias(people, "lead");

export const getUnits = cache(async (orgId: string) => {
  const rows = await db.select({
    id: units.id, name: units.name, type: units.type, parentId: units.parentId, sort: units.sort,
    country: units.country, headcount: units.headcount, capacityHours: units.capacityHours, leadId: units.leadId,
    leadName: lead.name, leadInitials: lead.initials, leadColor: lead.color, leadTitle: lead.title,
    memberCount: sql<number>`(select count(*) from ${members} m where m.unit_id = ${units.id})`,
  }).from(units).leftJoin(lead, eq(lead.id, units.leadId)).where(eq(units.orgId, orgId)).orderBy(asc(units.sort));
  return rows;
});
export type UnitRow = Awaited<ReturnType<typeof getUnits>>[number];

export const getPeople = cache(async (orgId: string) => {
  const rows = await db.select({
    id: people.id, name: people.name, initials: people.initials, title: people.title, email: people.email,
    color: people.color, status: people.status, lastActiveAt: people.lastActiveAt, roleId: people.roleId, roleName: roles.name, accessUntil: people.accessUntil,
    homeUnitId: sql<string | null>`(select m.unit_id from ${members} m where m.person_id = ${people.id} and m.is_primary = 1 limit 1)`,
  }).from(people).leftJoin(roles, eq(roles.id, people.roleId)).where(eq(people.orgId, orgId)).orderBy(asc(people.createdAt));
  return rows;
});
export type PersonRow = Awaited<ReturnType<typeof getPeople>>[number];

export const getRoles = cache(async (orgId: string) =>
  db.select({ id: roles.id, name: roles.name }).from(roles).where(eq(roles.orgId, orgId)).orderBy(asc(roles.sort)));

/** Members of a set of units (people in them, with unit role). */
export async function getMembers(orgId: string, unitIds: string[]) {
  if (!unitIds.length) return [];
  const rows = await db.select({ personId: members.personId, unitId: members.unitId, role: members.role })
    .from(members).where(and(eq(members.orgId, orgId), sql`${members.unitId} in ${unitIds}`));
  return rows;
}

/** The units a person is a member of (home unit first). */
export async function getMemberships(orgId: string, personId: string) {
  return db.select({ unitId: members.unitId, isPrimary: members.isPrimary }).from(members)
    .where(and(eq(members.orgId, orgId), eq(members.personId, personId))).orderBy(desc(members.isPrimary));
}

/** Named counters for navigation badges. */
export async function getBadges(ctx: Ctx): Promise<Record<string, number>> {
  const { overdueForMe } = await import("./followUpPage");
  const { unreadCount } = await import("./notify");
  const [u, p, late, unread] = await Promise.all([getUnits(ctx.org.id), getPeople(ctx.org.id), overdueForMe(ctx), unreadCount(ctx.org.id, ctx.me.id)]);
  return {
    units: u.length,
    departments: u.filter((x) => x.type === "department").length,
    teams: u.filter((x) => x.memberCount > 0 || x.type === "team" || x.type === "company").length,
    people: p.length,
    followOverdue: late,
    unread,
  };
}

export const listOrgs = () => db.select({ slug: orgs.slug, name: orgs.name, isDemo: orgs.isDemo }).from(orgs).orderBy(asc(orgs.name));

export async function getPrefs(ctx: Ctx): Promise<Record<string, unknown>> {
  const { userPrefs } = await import("@/db/schema");
  const rows = await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, ctx.org.id), eq(userPrefs.personId, ctx.me.id)));
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

