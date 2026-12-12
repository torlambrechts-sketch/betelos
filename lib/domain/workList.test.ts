import { describe, it, expect } from "vitest";
import { teamHelp, forMe, byTeam, helpOrder, taskOrder } from "./workList";

const h = (o: Partial<{ id: string; status: string; overdue: boolean; since: string; from: { id: string } | null; toUnitId: string | null; toPersonId: string | null; unit: string }>) =>
  ({ id: o.id ?? "h", status: o.status ?? "open", overdue: o.overdue ?? false, since: o.since ?? "2026-12-01", from: o.from ?? { id: "x" }, toUnitId: o.toUnitId ?? null, toPersonId: o.toPersonId ?? null, about: { unitId: o.unit ?? "sales" } });
const t = (o: Partial<{ id: string; status: string; overdue: boolean; dueOn: string | null; ownerId: string | null; unit: string }>) =>
  ({ id: o.id ?? "t", status: o.status ?? "todo", overdue: o.overdue ?? false, dueOn: o.dueOn ?? null, ownerId: o.ownerId ?? null, about: { unitId: o.unit ?? "sales" } });

describe("work lists (F19, F20)", () => {
  it("AC79: Help wanted splits requests to the team and from it; open first, overdue marked first", () => {
    const xs = [h({ id: "a", toUnitId: "legal", status: "accepted" }), h({ id: "b", toUnitId: "legal", since: "2026-11-01" }), h({ id: "c", toUnitId: "legal", overdue: true, since: "2026-11-20" }),
      h({ id: "d", toUnitId: "legal", status: "done" }), h({ id: "e", toUnitId: "ops", unit: "legal", status: "done" }), h({ id: "f", toPersonId: "ann" })];
    const r = teamHelp(xs, ["legal"], ["ann"]);
    expect(r.to.map((x) => x.id)).toEqual(["c", "b", "f", "a"]);
    expect(r.from.map((x) => x.id)).toEqual(["e"]);
  });
  it("For me: my tasks, requests to me or my teams, requests I sent", () => {
    const r = forMe([t({ id: "1", ownerId: "me" }), t({ id: "2", ownerId: "x" })],
      [h({ id: "to", toPersonId: "me" }), h({ id: "team", toUnitId: "sales" }), h({ id: "sent", from: { id: "me" }, toUnitId: "sales" }), h({ id: "other", toUnitId: "ops" })], "me", ["sales"]);
    expect(r.tasks.map((x) => x.id)).toEqual(["1"]);
    expect(r.toMe.map((x) => x.id)).toEqual(["to", "team"]);
    expect(r.sent.map((x) => x.id)).toEqual(["sent"]);
  });
  it("All: grouped by team in the given order", () => {
    const g = byTeam([t({ unit: "ops" }), t({ unit: "sales" })], [h({ unit: "fin" })], ["sales", "ops", "fin"]);
    expect(g.map((x) => x.unitId)).toEqual(["sales", "ops", "fin"]);
  });
  it("orders tasks overdue first, done last, then by due day", () => {
    const xs = [t({ id: "late", dueOn: "2026-12-01", overdue: true }), t({ id: "none" }), t({ id: "soon", dueOn: "2026-12-10" }), t({ id: "done", status: "done", dueOn: "2026-12-02" })];
    expect([...xs].sort(taskOrder).map((x) => x.id)).toEqual(["late", "soon", "none", "done"]);
    expect([h({ id: "d", status: "done" }), h({ id: "o" })].sort(helpOrder).map((x) => x.id)).toEqual(["o", "d"]);
  });
});
