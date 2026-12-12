import { describe, it, expect } from "vitest";
import { helpersOf, inScope, isTeam, isWorkScope, onTrack, roster, teamOrder, workRelation } from "./teams";

describe("team roster", () => {
  it("lead first, then members, then contributors who are not members, with counts and other units", () => {
    const krs = [{ ownerId: "PW", contributorIds: ["EB"] }, { ownerId: "EB", contributorIds: ["PW"] }, { ownerId: "KN", contributorIds: ["HS"] }];
    const m = new Map([["PW", ["de", "sales"]], ["HS", ["fin"]], ["EB", ["de"]], ["KN", ["de", "desk"]]]);
    const r = roster({ id: "de", leadId: "PW" }, ["PW", "EB", "KN"], krs, m);
    expect(r.map((x) => [x.personId, x.role, x.owns, x.with])).toEqual([["PW", "lead", 1, 1], ["EB", "member", 1, 1], ["KN", "member", 1, 0], ["HS", "contributor", 0, 1]]);
    expect(r.find((x) => x.personId === "HS")!.alsoIn).toEqual(["fin"]);
    expect(r[0]!.alsoIn).toEqual(["sales"]);
  });
  it("a lead who is not a member still leads; an empty unit has no one", () => {
    expect(roster({ id: "u", leadId: "X" }, [], [], new Map())[0]).toMatchObject({ personId: "X", role: "lead" });
    expect(roster({ id: "u", leadId: null }, [], [], new Map())).toEqual([]);
  });
});

describe("teams (F20)", () => {
  it("every unit under the top is a team", () => {
    expect(isTeam({ parentId: null })).toBe(false);
    expect(isTeam({ parentId: "u1" })).toBe(true);
  });
  it("lists my teams first, then by name (AC69)", () => {
    const rows = [{ id: "a", name: "Finance" }, { id: "b", name: "Sales" }, { id: "c", name: "Legal" }];
    expect(teamOrder(rows, ["b"]).map((r) => r.id)).toEqual(["b", "a", "c"]);
  });
  it("counts key results on track", () => {
    expect(onTrack([])).toBeNull();
    expect(onTrack(["on_track", "at_risk", null])).toEqual({ on: 1, all: 3 });
  });
  it("tells ours from contributing and filters by scope (AC73)", () => {
    const members = new Set(["p1"]);
    const own = { unitId: "t", tasks: [] };
    const theirs = { unitId: "x", tasks: [{ owner: { id: "p1" } }] };
    const other = { unitId: "x", tasks: [{ owner: { id: "p9" } }, { owner: null }] };
    expect(workRelation(own, "t", members)).toBe("ours");
    expect(workRelation(theirs, "t", members)).toBe("contributing");
    expect(workRelation(other, "t", members)).toBeNull();
    expect(workRelation({ ...other, teams: [{ unitId: "t" }] }, "t", members)).toBe("contributing");
    expect(inScope("ours", "all")).toBe(true);
    expect(inScope("contributing", "ours")).toBe(false);
    expect(inScope(null, "all")).toBe(false);
    expect(isWorkScope("ours")).toBe(true);
    expect(isWorkScope("mine")).toBe(false);
  });
  it("lists helpers from other teams once, with what they help on (AC76)", () => {
    const tasks = [{ title: "A", owner: { id: "p1" } }, { title: "B", owner: { id: "p2" } }, { title: "C", owner: { id: "p2" } }, { title: "D", owner: null }];
    expect(helpersOf(tasks, new Set(["p1"]))).toEqual([{ personId: "p2", titles: ["B", "C"] }]);
  });
});

describe("teamFollowPlan", () => {
  it("follows the missing objectives until all are followed, then unfollows them all", async () => {
    const { teamFollowPlan } = await import("./teams");
    expect(teamFollowPlan(["a", "b"], ["a"])).toEqual({ on: false, add: ["b"], remove: [] });
    expect(teamFollowPlan(["a", "b"], ["a", "b", "x"])).toEqual({ on: true, add: [], remove: ["a", "b"] });
    expect(teamFollowPlan([], [])).toEqual({ on: false, add: [], remove: [] });
  });
});

describe("team check-in agenda", () => {
  it("counts blocked tasks on the key result and on initiatives linked to it", async () => {
    const { checkInAgenda, tasksOnKr } = await import("./teams");
    const tasks = [
      { id: "1", status: "blocked", keyResultId: "k1", initiativeId: null },
      { id: "2", status: "blocked", keyResultId: null, initiativeId: "i1" },
      { id: "3", status: "doing", keyResultId: null, initiativeId: "i1" },
      { id: "4", status: "blocked", keyResultId: null, initiativeId: "i2" },
    ];
    const links = new Map([["i1", ["k1", "k2"]], ["i2", ["k3"]]]);
    expect(checkInAgenda([{ id: "k1" }, { id: "k2" }, { id: "k9" }], tasks, links).map((k) => k.blocked)).toEqual([2, 1, 0]);
    expect(tasksOnKr("k2", tasks, links).map((x) => x.id)).toEqual(["2", "3"]);
  });
});
