// Templates (F17, F23): Altely's library for the org, and Northwind's own templates at every level. "Grow a new region" has a
// required [region] fill-in field. One draft (Ida L.'s) shows the Draft state; one use by Tor L. fills Recent in the New menu.
import { db } from "../client";
import { templates, templateItems, templateUses } from "../schema";
import { altelyRows } from "../../lib/domain/templates";

type Item = { key: string; parent?: string; level: "objective" | "kr" | "initiative" | "task"; title: string; description?: string; format?: "count" | "currency" | "percent" | "minutes" | "milestone"; target?: number };
type Tpl = { name: string; level: Item["level"]; fn: string; status: "draft" | "published"; owner: string; fields?: { name: string; label: string; required?: boolean; default?: string }[]; items: Item[] };

export const NORTHWIND_TEMPLATES: Tpl[] = [
  { name: "Grow a new region", level: "objective", fn: "sales", status: "published", owner: "MO", fields: [{ name: "region", label: "Region", required: true }], items: [
    { key: "o", level: "objective", title: "Grow in [region]", description: "Win our first customers and partners in [region]." },
    { key: "k1", parent: "o", level: "kr", title: "Revenue in [region]", format: "currency", target: 1_000_000 },
    { key: "i1", parent: "k1", level: "initiative", title: "Open a local sales office" },
    { key: "t1", parent: "i1", level: "task", title: "Shortlist office locations in [region]" },
    { key: "t2", parent: "i1", level: "task", title: "Hire a country manager" },
    { key: "t3", parent: "i1", level: "task", title: "Register the local entity" },
    { key: "k2", parent: "o", level: "kr", title: "New logos in [region]", format: "count", target: 12 },
    { key: "k3", parent: "o", level: "kr", title: "Partner-sourced pipeline", format: "currency", target: 3_000_000 },
    { key: "i2", parent: "k3", level: "initiative", title: "Regional partner programme" },
    { key: "t4", parent: "i2", level: "task", title: "List 20 partners in [region]" },
    { key: "t5", parent: "i2", level: "task", title: "Partner kick-off deck" },
    { key: "t6", parent: "i2", level: "task", title: "Sign the first two partners" },
  ] },
  { name: "Net revenue retention", level: "kr", fn: "success", status: "published", owner: "MO", items: [
    { key: "k", level: "kr", title: "Net revenue retention", format: "percent", target: 110 },
    { key: "i", parent: "k", level: "initiative", title: "Quarterly business reviews with top accounts" },
  ] },
  { name: "Open a local office", level: "initiative", fn: "operations", status: "published", owner: "PW", items: [
    { key: "i", level: "initiative", title: "Open a local office", description: "From shortlist to the first day in the office." },
    { key: "t1", parent: "i", level: "task", title: "Shortlist three locations" },
    { key: "t2", parent: "i", level: "task", title: "Sign the lease" },
    { key: "t3", parent: "i", level: "task", title: "Set up IT and access" },
  ] },
  { name: "Quarterly access review", level: "task", fn: "security", status: "published", owner: "SO", items: [
    { key: "t", level: "task", title: "Quarterly access review", description: "Check who has access to production and remove what is no longer needed." },
  ] },
  { name: "Manager onboarding programme", level: "initiative", fn: "people", status: "draft", owner: "IL", items: [
    { key: "i", level: "initiative", title: "Manager onboarding programme" },
    { key: "t1", parent: "i", level: "task", title: "Write the first-90-days guide" },
    { key: "t2", parent: "i", level: "task", title: "Pair each new manager with a mentor" },
  ] },
];

export async function seedTemplates(orgId: string, person: Record<string, string>, usedOn?: { objectiveId: string }) {
  const a = altelyRows(orgId);
  await db.insert(templates).values(a.templates);
  await db.insert(templateItems).values(a.items);
  let region = "";
  for (const x of NORTHWIND_TEMPLATES) {
    const [row] = await db.insert(templates).values({ orgId, level: x.level, name: x.name, fn: x.fn, status: x.status, source: "company", ownerId: person[x.owner]!, fields: x.fields ?? [], createdBy: person[x.owner]! }).returning();
    if (x.name === "Grow a new region") region = row!.id;
    const ids: Record<string, string> = Object.fromEntries(x.items.map((i) => [i.key, crypto.randomUUID()]));
    const sortOf = (i: Item) => x.items.filter((y) => y.parent === i.parent).indexOf(i);
    await db.insert(templateItems).values(x.items.map((i) => ({ id: ids[i.key]!, orgId, templateId: row!.id, parentId: i.parent ? ids[i.parent]! : null, level: i.level, sort: sortOf(i), title: i.title, description: i.description ?? "",
      format: i.level === "kr" ? i.format ?? "count" : null, direction: i.level === "kr" ? ("increase" as const) : null, target: i.target ?? null })));
  }
  if (usedOn && region) await db.insert(templateUses).values({ orgId, templateId: region, personId: person["TL"]!, objectType: "objective", objectId: usedOn.objectiveId, values: { region: "DACH" }, createdBy: person["TL"]! });
}
