// Templates (F17, F23). ALTELY_LIBRARY below is product data: Altely's objective templates, copied into every organisation as
// published templates (source "altely") when it is created, and by migration 0051 for existing ones. Everything else here is the
// pure logic of templates at four levels: fill-in fields, what a template creates, parent rules, the New menu's context default,
// Save as template, and who may create what (F13).
import type { KrFormat, KrDirection, TemplateLevel } from "./enums";
import type { Actor } from "./permissions";
import { canCreateObjective, canEditObjective, canEditKr } from "./okrEdit";
import { canAddTask } from "./tasks";

/** "ours" = templates the organisation saved from its own objectives (F17). */
export const TEMPLATE_FUNCTIONS = ["sales", "product", "engineering", "success", "people", "finance", "operations", "ours"] as const;
export const TEMPLATE_PRIORITIES = ["revenue", "market", "retention", "certification"] as const;
export type TemplateKr = { title: string; format: KrFormat; target: number; start?: number; direction?: KrDirection };
export type OkrTemplate = { id: string; title: string; fn: (typeof TEMPLATE_FUNCTIONS)[number]; priority: (typeof TEMPLATE_PRIORITIES)[number] | null; krs: TemplateKr[]; initiatives: string[];
  /** Org templates: published to everyone, or a draft only its owner and admins see. */ published?: boolean; canPublish?: boolean };

export const TEMPLATES: OkrTemplate[] = [
  { id: "sales-pipeline", title: "Build a predictable sales pipeline", fn: "sales", priority: "revenue", krs: [
    { title: "Qualified pipeline created", format: "currency", target: 2_000_000 }, { title: "Win rate on qualified deals", format: "percent", target: 30 },
    { title: "Deals with a mutual close plan", format: "percent", target: 80 }], initiatives: ["Weekly pipeline review", "Close plan template in the CRM"] },
  { id: "sales-new-market", title: "Win our first customers in a new market", fn: "sales", priority: "market", krs: [
    { title: "Signed customers in the market", format: "count", target: 5 }, { title: "Partners signed", format: "count", target: 3 },
    { title: "Qualified pipeline in the market", format: "currency", target: 1_000_000 }], initiatives: ["Local partner programme", "Localised pitch deck and pricing"] },
  { id: "product-activation", title: "Make new customers successful in their first week", fn: "product", priority: "retention", krs: [
    { title: "New accounts activated within 7 days", format: "percent", target: 70 }, { title: "Median time to first value", format: "minutes", target: 30, start: 120, direction: "decrease" },
    { title: "Onboarding steps completed without support", format: "percent", target: 85 }], initiatives: ["Guided setup checklist", "In-app tips for the first three tasks"] },
  { id: "product-discovery", title: "Ship what customers value most", fn: "product", priority: null, krs: [
    { title: "Customer interviews held", format: "count", target: 30 }, { title: "Shipped features used weekly by 20% of accounts", format: "count", target: 3 },
    { title: "Features retired that nobody used", format: "count", target: 2 }], initiatives: ["Monthly customer council", "Usage tracking per feature"] },
  { id: "eng-reliability", title: "A platform customers can rely on", fn: "engineering", priority: "retention", krs: [
    { title: "Monthly uptime", format: "percent", target: 99.9, start: 99.5 }, { title: "Median time to restore service", format: "minutes", target: 30, start: 90, direction: "decrease" },
    { title: "Incidents with a post-mortem within 5 days", format: "percent", target: 100 }], initiatives: ["On-call runbooks", "Error budget policy"] },
  { id: "eng-speed", title: "Ship small changes safely every day", fn: "engineering", priority: null, krs: [
    { title: "Deploys per week", format: "count", target: 25 }, { title: "Change failure rate", format: "percent", target: 10, start: 25, direction: "decrease" },
    { title: "Median lead time from merge to production", format: "minutes", target: 60, start: 480, direction: "decrease" }], initiatives: ["Trunk-based development", "Automated release pipeline"] },
  { id: "cs-retention", title: "Keep and grow our customers", fn: "success", priority: "retention", krs: [
    { title: "Gross revenue retention", format: "percent", target: 95, start: 90 }, { title: "Net revenue retention", format: "percent", target: 110, start: 100 },
    { title: "Accounts with a success plan", format: "percent", target: 90 }, { title: "Customer satisfaction score", format: "percent", target: 90 }], initiatives: ["Quarterly business reviews", "Health score alerts"] },
  { id: "people-hiring", title: "Hire and keep the people we need", fn: "people", priority: null, krs: [
    { title: "Hiring plan filled", format: "percent", target: 100 }, { title: "Regretted attrition", format: "percent", target: 5, start: 10, direction: "decrease" },
    { title: "New hires productive within 60 days", format: "percent", target: 80 }], initiatives: ["Structured interviews", "30-60-90 onboarding plan"] },
  { id: "finance-margin", title: "Grow with healthy margins", fn: "finance", priority: "revenue", krs: [
    { title: "Gross margin", format: "percent", target: 60, start: 55 }, { title: "Days sales outstanding", format: "count", target: 40, start: 55, direction: "decrease" },
    { title: "Forecast accuracy", format: "percent", target: 95 }], initiatives: ["Monthly margin review per product", "Automated dunning"] },
  { id: "ops-iso", title: "Certify against ISO 27001", fn: "operations", priority: "certification", krs: [
    { title: "Controls implemented", format: "percent", target: 100 }, { title: "Open major findings", format: "count", target: 0, start: 12, direction: "decrease" },
    { title: "Staff trained on security policies", format: "percent", target: 100 }], initiatives: ["Gap assessment", "Internal audit", "Certification audit booked"] },
];

/** Templates matching a function and/or priority type and a search text. */
export function findTemplates(q: { fn?: string; priority?: string; text?: string }, list = TEMPLATES) {
  const text = (q.text ?? "").trim().toLowerCase();
  return list.filter((x) => (!q.fn || x.fn === q.fn) && (!q.priority || x.priority === q.priority)
    && (!text || [x.title, ...x.krs.map((k) => k.title)].some((s) => s.toLowerCase().includes(text))));
}

/** The key results to create from a template, in order. */
export const templateKrs = (tpl: Pick<OkrTemplate, "krs">) => tpl.krs.map((k, i) => ({ title: k.title, format: k.format, startValue: k.start ?? 0, target: k.target, direction: k.direction ?? "increase", sort: i }));

/** The library as it is copied into an organisation: template rows and their item trees (ids are stable per org). */
export function altelyRows(orgId: string) {
  const tpls: { id: string; orgId: string; level: "objective"; name: string; fn: string; priority: string; status: "published"; source: "altely" }[] = [];
  const items: (TplItemRow & { orgId: string; templateId: string })[] = [];
  for (const x of TEMPLATES) {
    const id = `${orgId}:altely:${x.id}`;
    tpls.push({ id, orgId, level: "objective", name: x.title, fn: x.fn, priority: x.priority ?? "", status: "published", source: "altely" });
    items.push({ id: `${id}:o`, orgId, templateId: id, parentId: null, level: "objective", sort: 0, title: x.title });
    x.krs.forEach((k, i) => items.push({ id: `${id}:k${i}`, orgId, templateId: id, parentId: `${id}:o`, level: "kr", sort: i, title: k.title, format: k.format, direction: k.direction ?? "increase", target: k.target }));
    x.initiatives.forEach((n, j) => items.push({ id: `${id}:i${j}`, orgId, templateId: id, parentId: `${id}:k${j % x.krs.length}`, level: "initiative", sort: j, title: n }));
  }
  return { templates: tpls, items };
}

// ——— F23: templates at four levels ———

export type TplField = { name: string; label: string; default?: string; required?: boolean };
export type TplItemRow = { id: string; orgId?: string; templateId?: string; parentId: string | null; level: TemplateLevel; sort: number; title: string; description?: string;
  format?: KrFormat | null; direction?: KrDirection | null; unit?: string; target?: number | null };
/** One node of what will be created (or of a Guided draft): the item and what sits under it. */
export type PlanNode = { key: string; level: TemplateLevel; title: string; description: string; format?: KrFormat | null; direction?: KrDirection | null; unit?: string; target?: number | null; children: PlanNode[] };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Fill [name] (any case) with the value, or the field's default; placeholders without a value stay as written. */
export function fillText(text: string, fields: TplField[], values: Record<string, string>): string {
  let out = text;
  for (const f of fields) {
    const v = (values[f.name] ?? "").trim() || (f.default ?? "").trim();
    if (v) out = out.replace(new RegExp(`\\[${esc(f.name)}\\]`, "gi"), v);
  }
  return out;
}

/** The fields the template's text actually uses (F23: a field never used is warned about in the editor and not asked in the picker). */
export function usedFields(fields: TplField[], items: Pick<TplItemRow, "title" | "description">[]): TplField[] {
  const text = items.map((i) => `${i.title} ${i.description ?? ""}`).join(" ").toLowerCase();
  return fields.filter((f) => text.includes(`[${f.name.toLowerCase()}]`));
}
export const unusedFields = (fields: TplField[], items: Pick<TplItemRow, "title" | "description">[]) => { const u = new Set(usedFields(fields, items).map((f) => f.name)); return fields.filter((f) => !u.has(f.name)); };

/** Required fields (that the text uses) still empty: Use template stays disabled while there are any (AC107). */
export const missingFields = (fields: TplField[], items: Pick<TplItemRow, "title" | "description">[], values: Record<string, string>) =>
  usedFields(fields, items).filter((f) => f.required && !(values[f.name] ?? "").trim() && !(f.default ?? "").trim()).map((f) => f.name);

/** The item rows as a tree, in order. */
export function itemTree(items: TplItemRow[], parentId: string | null = null): (TplItemRow & { children: ReturnType<typeof itemTree> })[] {
  return items.filter((i) => i.parentId === parentId).sort((a, b) => a.sort - b.sort).map((i) => ({ ...i, children: itemTree(items, i.id) }));
}

/** What will be created (AC107, AC108): the ticked items with every field filled in. Unticking an item leaves out what is under it. */
export function planFrom(items: TplItemRow[], fields: TplField[], values: Record<string, string>, ticked?: Set<string>): PlanNode[] {
  const walk = (nodes: ReturnType<typeof itemTree>): PlanNode[] => nodes.filter((n) => !ticked || ticked.has(n.id)).map((n) => ({
    key: n.id, level: n.level, title: fillText(n.title, fields, values), description: fillText(n.description ?? "", fields, values),
    format: n.format ?? null, direction: n.direction ?? null, unit: n.unit ?? "", target: n.target ?? null, children: walk(n.children),
  }));
  return walk(itemTree(items));
}

export type LevelCounts = Record<TemplateLevel, number>;
/** How many of each level a plan (or a template) holds. */
export function countPlan(nodes: { level: TemplateLevel; children: unknown[] }[]): LevelCounts {
  const c: LevelCounts = { objective: 0, kr: 0, initiative: 0, task: 0 };
  const walk = (ns: { level: TemplateLevel; children: unknown[] }[]) => { for (const n of ns) { c[n.level]++; walk(n.children as typeof ns); } };
  walk(nodes);
  return c;
}
export const countItems = (items: Pick<TplItemRow, "level">[]): LevelCounts => items.reduce((c, i) => ({ ...c, [i.level]: c[i.level] + 1 }), { objective: 0, kr: 0, initiative: 0, task: 0 } as LevelCounts);

/** F23 parent rules: what a new item of each level hangs under. Objective: a unit (no item parent). Key result: an objective.
 *  Initiative: a key result or none. Task: an initiative or a key result. */
export const PARENTS: Record<TemplateLevel, (TemplateLevel | null)[]> = { objective: [null], kr: ["objective"], initiative: ["kr", null], task: ["initiative", "kr"] };
export const parentOk = (level: TemplateLevel, parent: TemplateLevel | null) => PARENTS[level].includes(parent);
/** Under a tree node, the levels that may sit there (a template's tree follows the same rules). */
export const CHILDREN: Record<TemplateLevel, TemplateLevel[]> = { objective: ["kr"], kr: ["initiative", "task"], initiative: ["task"], task: [] };

/** AC103: with a row or card selected the menu starts on the level below it with that item as parent (a key result gives Task,
 *  an objective gives Key result, an initiative gives Task); a task gives Task under the task's own parent; nothing selected gives Objective. */
export function contextDefault(sel: { kind: TemplateLevel; id: string; parent?: { kind: TemplateLevel; id: string } | null } | null): { level: TemplateLevel; parent: { kind: TemplateLevel; id: string } | null } {
  if (!sel) return { level: "objective", parent: null };
  if (sel.kind === "objective") return { level: "kr", parent: { kind: "objective", id: sel.id } };
  if (sel.kind === "kr" || sel.kind === "initiative") return { level: "task", parent: { kind: sel.kind, id: sel.id } };
  return { level: "task", parent: sel.parent ?? null };
}

/** A node of an existing item, as Save as template reads it. Only the fields below are copied (AC110): never owners, baselines,
 *  values, check-ins, comments or dates. Targets come along as suggestions. */
export type SourceNode = { level: TemplateLevel; title: string; description?: string; format?: KrFormat | null; direction?: KrDirection | null; unit?: string; target?: number | null; children?: SourceNode[] };
export function itemsFromSource(root: SourceNode, newId: () => string): Omit<TplItemRow, "templateId" | "orgId">[] {
  const out: Omit<TplItemRow, "templateId" | "orgId">[] = [];
  const walk = (n: SourceNode, parentId: string | null, sort: number) => {
    const id = newId();
    out.push({ id, parentId, level: n.level, sort, title: n.title, description: n.description ?? "", format: n.level === "kr" ? n.format ?? "count" : null,
      direction: n.level === "kr" ? n.direction ?? "increase" : null, unit: n.unit ?? "", target: n.level === "kr" ? n.target ?? null : null });
    (n.children ?? []).forEach((c, i) => { if (CHILDREN[n.level].includes(c.level)) walk(c, id, i); });
  };
  walk(root, null, 0);
  return out;
}

/** The parent a create hangs under, with what the rights check needs. */
export type CreateParent =
  | { kind: "unit"; unitId: string }
  | { kind: "objective"; objective: Parameters<typeof canEditObjective>[1] }
  | { kind: "kr"; objective: Parameters<typeof canEditObjective>[1]; kr: { ownerId: string | null; unitId: string }; works: boolean }
  | { kind: "initiative"; works: boolean }
  | { kind: "none" };

/** F13 for the level and the parent (AC104): null when allowed, else the reason (a strings key) shown on the greyed level. */
export function createBlock(a: Actor, level: TemplateLevel, p: CreateParent): string | null {
  if (a.viewer || a.commenter) return "new.why.readOnly";
  if (level === "objective") return p.kind === "unit" && canCreateObjective(a, p.unitId) ? null : "new.why.objective";
  if (level === "kr") return p.kind === "none" ? "new.why.needObjective" : p.kind === "objective" && canEditObjective(a, p.objective) ? null : "new.why.kr";
  if (level === "initiative") {
    if (p.kind === "kr") return canCreateObjective(a, p.kr.unitId) || canEditKr(a, p.objective, p.kr) ? null : "new.why.initiative";
    return p.kind === "unit" && canCreateObjective(a, p.unitId) ? null : p.kind === "none" ? (a.isAdmin || a.leadOf.length ? null : "new.why.initiative") : "new.why.initiative";
  }
  if (p.kind === "kr" || p.kind === "initiative") return canAddTask(a, p.works) ? null : "new.why.task";
  return "new.why.needParent";
}

/** "1 objective · 3 key results · 2 initiatives · 6 tasks" as label keys and counts, skipping zeros. */
export const holdsParts = (c: LevelCounts) => (["objective", "kr", "initiative", "task"] as const).filter((l) => c[l] > 0).map((l) => ({ level: l, n: c[l] }));

/** The three templates the person used last (F23 Recent), newest first, each once, live templates only. */
export function recentTemplates(uses: { templateId: string; personId: string | null; createdAt: Date }[], personId: string, live: Set<string>, n = 3): string[] {
  const out: string[] = [];
  for (const u of [...uses].filter((x) => x.personId === personId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) {
    if (live.has(u.templateId) && !out.includes(u.templateId)) out.push(u.templateId);
    if (out.length === n) break;
  }
  return out;
}

/** Who sees a template in the picker (F17): published ones; drafts to their owner, co-authors and admins. Retired ones leave the picker. */
export const templateVisible = (a: Actor, x: { status: string; ownerId: string | null; coAuthorIds?: string[] }) =>
  x.status === "published" || (x.status === "draft" && (a.isAdmin || x.ownerId === a.personId || (x.coAuthorIds ?? []).includes(a.personId)));
/** Edit a template: its owner, co-authors and admins; Altely's templates are not edited. Publish or retire: admins (F17). */
export const canEditTemplate = (a: Actor, x: { source: string; ownerId: string | null; coAuthorIds?: string[] }) => x.source !== "altely" && !a.viewer && !a.commenter && (a.isAdmin || x.ownerId === a.personId || (x.coAuthorIds ?? []).includes(a.personId));
export const canPublishTemplate = (a: Actor) => a.isAdmin;
