import { describe, it, expect } from "vitest";
import { TEMPLATES, findTemplates, templateKrs } from "./templates";
import { targetError } from "./okrEdit";

describe("OKR library", () => {
  it("has 3–4 valid key results per template", () => {
    for (const t of TEMPLATES) {
      expect(t.krs.length).toBeGreaterThanOrEqual(3);
      expect(t.krs.length).toBeLessThanOrEqual(4);
      for (const k of templateKrs(t)) expect(targetError(k.direction, k.startValue, k.target)).toBeNull();
    }
  });
  it("filters by function, priority type and text", () => {
    expect(findTemplates({ fn: "sales" }).map((t) => t.id)).toEqual(["sales-pipeline", "sales-new-market"]);
    expect(findTemplates({ priority: "certification" })[0]!.id).toBe("ops-iso");
    expect(findTemplates({ text: "uptime" })[0]!.id).toBe("eng-reliability");
  });
});

import { fillText, usedFields, unusedFields, missingFields, planFrom, countPlan, parentOk, contextDefault, itemsFromSource, createBlock, recentTemplates, templateVisible, canEditTemplate, altelyRows, type TplItemRow } from "./templates";
import type { Actor } from "./permissions";

const items: TplItemRow[] = [
  { id: "o", parentId: null, level: "objective", sort: 0, title: "Grow in [region]", description: "Win [Region] customers" },
  { id: "k1", parentId: "o", level: "kr", sort: 0, title: "Revenue in [region]", format: "currency", direction: "increase", target: 4_200_000 },
  { id: "i1", parentId: "k1", level: "initiative", sort: 0, title: "Open a local sales office" },
  { id: "t1", parentId: "i1", level: "task", sort: 0, title: "Find an office in [region]" },
  { id: "k2", parentId: "o", level: "kr", sort: 1, title: "New logos" },
];
const fields = [{ name: "region", label: "Region", required: true }, { name: "product", label: "Product" }];

describe("templates at four levels (F23)", () => {
  it("fills every [field], any case, with the value or the default (AC107)", () => {
    expect(fillText("Grow in [region] · [Region]", fields, { region: "DACH" })).toBe("Grow in DACH · DACH");
    expect(fillText("Grow in [region]", [{ name: "region", label: "Region", default: "Nordics" }], {})).toBe("Grow in Nordics");
    expect(fillText("Grow in [region]", fields, {})).toBe("Grow in [region]");
  });
  it("asks only the fields the text uses and keeps Use template disabled while a required one is empty", () => {
    expect(usedFields(fields, items).map((f) => f.name)).toEqual(["region"]);
    expect(unusedFields(fields, items).map((f) => f.name)).toEqual(["product"]);
    expect(missingFields(fields, items, {})).toEqual(["region"]);
    expect(missingFields(fields, items, { region: " DACH " })).toEqual([]);
  });
  it("plans the ticked items, filled in; unticking an item leaves out what is under it (AC108)", () => {
    const all = planFrom(items, fields, { region: "DACH" });
    expect(all[0]!.title).toBe("Grow in DACH");
    expect(all[0]!.children.map((c) => c.title)).toEqual(["Revenue in DACH", "New logos"]);
    expect(countPlan(all)).toEqual({ objective: 1, kr: 2, initiative: 1, task: 1 });
    const some = planFrom(items, fields, { region: "DACH" }, new Set(["o", "k1", "t1", "k2"]));
    expect(countPlan(some)).toEqual({ objective: 1, kr: 2, initiative: 0, task: 0 });
  });
  it("follows the parent rules per level", () => {
    expect(parentOk("kr", "objective")).toBe(true);
    expect(parentOk("kr", null)).toBe(false);
    expect(parentOk("initiative", null)).toBe(true);
    expect(parentOk("task", "kr")).toBe(true);
    expect(parentOk("task", "objective")).toBe(false);
  });
  it("starts the New menu on the level below the selection (AC103)", () => {
    expect(contextDefault(null)).toEqual({ level: "objective", parent: null });
    expect(contextDefault({ kind: "objective", id: "o" })).toEqual({ level: "kr", parent: { kind: "objective", id: "o" } });
    expect(contextDefault({ kind: "kr", id: "k" })).toEqual({ level: "task", parent: { kind: "kr", id: "k" } });
    expect(contextDefault({ kind: "task", id: "t", parent: { kind: "initiative", id: "i" } })).toEqual({ level: "task", parent: { kind: "initiative", id: "i" } });
  });
  it("Save as template copies titles, metrics and suggested targets, never owners, baselines, values or dates (AC110)", () => {
    let n = 0;
    const src = { level: "objective" as const, title: "Grow in DACH", ownerId: "p1", dueOn: "2027-03-31", children: [
      { level: "kr" as const, title: "Revenue", format: "currency" as const, target: 3, startValue: 1, value: 2, ownerId: "p2", children: [{ level: "task" as const, title: "Call", dueOn: "2027-01-01" }] }] };
    const out = itemsFromSource(src, () => `n${++n}`);
    expect(out.map((i) => [i.level, i.title, i.parentId])).toEqual([["objective", "Grow in DACH", null], ["kr", "Revenue", "n1"], ["task", "Call", "n2"]]);
    expect(out[1]).toMatchObject({ format: "currency", target: 3 });
    for (const i of out) for (const k of ["ownerId", "dueOn", "startValue", "value"]) expect(i).not.toHaveProperty(k);
  });
  it("greys a level the person may not create, with the reason (AC104)", () => {
    const member: Actor = { personId: "p", isAdmin: false, leadOf: [], memberOf: ["u1"] };
    const lead: Actor = { personId: "l", isAdmin: false, leadOf: ["u1"], memberOf: ["u1"] };
    const viewer: Actor = { personId: "v", isAdmin: false, leadOf: [], viewer: true };
    const obj = { unitId: "u1", ownerId: null };
    expect(createBlock(member, "objective", { kind: "unit", unitId: "u1" })).toBe("new.why.objective");
    expect(createBlock(lead, "objective", { kind: "unit", unitId: "u1" })).toBeNull();
    expect(createBlock(member, "kr", { kind: "objective", objective: obj })).toBe("new.why.kr");
    expect(createBlock(lead, "kr", { kind: "objective", objective: obj })).toBeNull();
    expect(createBlock(lead, "kr", { kind: "none" })).toBe("new.why.needObjective");
    expect(createBlock(member, "task", { kind: "kr", objective: obj, kr: { ownerId: null, unitId: "u1" }, works: true })).toBeNull();
    expect(createBlock(member, "task", { kind: "none" })).toBe("new.why.needParent");
    expect(createBlock(viewer, "task", { kind: "initiative", works: true })).toBe("new.why.readOnly");
  });
  it("lists the three templates the person used last, each once, live ones only", () => {
    const d = (n: number) => new Date(2026, 11, n);
    const uses = [{ templateId: "a", personId: "p", createdAt: d(1) }, { templateId: "b", personId: "p", createdAt: d(3) }, { templateId: "a", personId: "p", createdAt: d(4) },
      { templateId: "c", personId: "x", createdAt: d(5) }, { templateId: "r", personId: "p", createdAt: d(6) }, { templateId: "e", personId: "p", createdAt: d(2) }];
    expect(recentTemplates(uses, "p", new Set(["a", "b", "e"]))).toEqual(["a", "b", "e"]);
  });
  it("shows drafts to their owner and admins, and keeps Altely's templates read-only", () => {
    const p: Actor = { personId: "p", isAdmin: false, leadOf: [] };
    expect(templateVisible(p, { status: "draft", ownerId: "q" })).toBe(false);
    expect(templateVisible(p, { status: "draft", ownerId: "p" })).toBe(true);
    expect(templateVisible(p, { status: "retired", ownerId: "p" })).toBe(false);
    expect(canEditTemplate({ ...p, isAdmin: true }, { source: "altely", ownerId: null })).toBe(false);
  });
  it("copies Altely's library as objective templates with key results and initiatives as items", () => {
    const r = altelyRows("org1");
    expect(r.templates.length).toBe(TEMPLATES.length);
    expect(r.items.filter((i) => i.level === "objective").length).toBe(TEMPLATES.length);
    expect(r.items.find((i) => i.level === "initiative")!.parentId).toMatch(/:k\d$/);
  });
});

describe("F23 Guided checks (AC105)", () => {
  const kr = (title: string, startValue: number | null, target: number | null) => ({ key: title, level: "kr" as const, title, description: "", startValue, target, children: [] });
  it("an objective passes with 2–5 key results that all have a number; a missing baseline is a warning", async () => {
    const { guidedChecks } = await import("./templates");
    const o = { key: "o", level: "objective" as const, title: "Grow in DACH", description: "", children: [kr("Revenue", 1, 4), kr("New logos", null, 12)] };
    const c = Object.fromEntries(guidedChecks(o, true).map((x) => [x.key, x]));
    expect(c.outcome!.ok && c.count!.ok && c.numbers!.ok).toBe(true);
    expect(c.baselines).toEqual({ key: "baselines", ok: false, warn: true });
    expect(guidedChecks({ ...o, title: "Launch the portal", children: [kr("A", null, null)] }, true).filter((x) => !x.ok).map((x) => x.key)).toEqual(["outcome", "count", "numbers", "baselines"]);
  });
  it("a key result needs a target that differs from its baseline and a parent", async () => {
    const { guidedChecks } = await import("./templates");
    expect(guidedChecks(kr("Win rate", 18, 18), false).filter((x) => !x.ok).map((x) => x.key)).toEqual(["target", "parent"]);
  });
  it("Use template blanks baselines and keeps targets", async () => {
    const { draftFromPlan } = await import("./templates");
    expect(draftFromPlan({ key: "k", level: "kr", title: "Revenue in DACH", description: "", target: 4, children: [] })).toMatchObject({ startValue: null, target: 4 });
  });
});

describe("F23 New menu levels (AC102–AC104)", () => {
  const items = {
    "obj:o": { level: "objective" as const, id: "o", title: "Grow in DACH", parent: null },
    "kr:k": { level: "kr" as const, id: "k", title: "German revenue", parent: { kind: "objective" as const, id: "o" } },
  };
  const rights = { root: { unitId: "u", objective: null, initiative: null }, items: { o: { kr: null }, k: { initiative: null, task: null } } };
  it("nothing selected starts on Objective under the company; Key result asks where it goes", async () => {
    const { levelChoices } = await import("./templates");
    const r = levelChoices(rights, items, null);
    expect(r.start).toBe("objective");
    expect(r.levels.find((l) => l.level === "kr")).toMatchObject({ where: { kind: "pick" }, block: null });
  });
  it("a selected key result starts on Task under it; an objective on Key result", async () => {
    const { levelChoices } = await import("./templates");
    const r = levelChoices(rights, items, "kr:k");
    expect(r.start).toBe("task");
    expect(r.levels.find((l) => l.level === "task")).toMatchObject({ parent: { kind: "kr", id: "k" }, where: { kind: "under", title: "German revenue" } });
    expect(levelChoices(rights, items, "obj:o").start).toBe("kr");
  });
  it("a level the person may not create is greyed with the reason, and the menu starts on one they may", async () => {
    const { levelChoices } = await import("./templates");
    const r = levelChoices({ root: { unitId: "u", objective: "new.why.objective", initiative: "new.why.initiative" }, items: { o: { kr: "new.why.kr" }, k: { initiative: "new.why.initiative", task: null } } }, items, null);
    expect(r.levels.map((l) => l.block)).toEqual(["new.why.objective", "new.why.kr", "new.why.initiative", null]);
    expect(r.start).toBe("task");
  });
});
