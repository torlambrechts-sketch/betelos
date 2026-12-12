import { describe, it, expect } from "vitest";
import { workDone, workNotMoving, capacityOf, capacityTone, canManageInitiative, workload } from "./initiatives";
import { sendBlockers } from "./approval";

describe("initiatives", () => {
  it("weights work done and flags work done without outcome", () => {
    expect(workDone([])).toBeNull();
    expect(workDone([{ status: "done", tasksOpen: 0, tasksDone: 0 }, { status: "in_progress", tasksOpen: 3, tasksDone: 1, weight: 3 }])).toBe(44);
    expect(workNotMoving(60, 20)).toBe(true);
    expect(workNotMoving(60, 30)).toBe(false);
    expect(workNotMoving(null, 0)).toBe(false);
  });
  it("computes capacity and its tone", () => {
    expect(capacityOf({ capacityHours: 0, headcount: 5 }, 13)).toBe(520);
    expect(capacityOf({ capacityHours: 300, headcount: 5 }, 13)).toBe(300);
    expect([capacityTone(80, 100), capacityTone(95, 100), capacityTone(120, 100), capacityTone(10, 0)]).toEqual(["on", "risk", "off", "ns"]);
  });
  it("permissions and workload", () => {
    const a = { isAdmin: false, leadOf: ["u1"], personId: "p1" } as never;
    expect(canManageInitiative(a, { unitId: "u2", ownerId: "p1" })).toBe(true);
    expect(canManageInitiative(a, { unitId: "u2", ownerId: "p2" })).toBe(false);
    expect(workload([{ ownerId: "a", status: "in_progress", plannedHours: 40, spentHours: 10, krs: 2 }, { ownerId: "b", status: "done", plannedHours: 99, spentHours: 0, krs: 1 }, { ownerId: "a", status: "not_started", plannedHours: 10, spentHours: 0, krs: 1 }]))
      .toEqual([{ personId: "a", initiatives: 2, krs: 3, hoursLeft: 40 }]);
  });
  it("blocks review when a key result has no linked work and the objective no priority (AC3)", () => {
    const krs = [{ startValue: 0, target: 5, linked: false }];
    expect(sendBlockers({ top: true, supportsKrId: null, pillarId: null, krs })).toEqual(["noWork"]);
    expect(sendBlockers({ top: true, supportsKrId: null, pillarId: "p", krs })).toEqual([]);
    expect(sendBlockers({ top: true, supportsKrId: null, krs: [{ startValue: 0, target: 5, linked: true }] })).toEqual([]);
    // A team objective's supports link is not a priority: its key results still need linked work.
    expect(sendBlockers({ top: false, supportsKrId: "k", pillarId: null, krs })).toEqual(["noWork"]);
  });
});

import { publishPlan } from "./approval";
describe("publishPlan (AC1)", () => {
  const periods = [{ id: "q1", state: "current" }, { id: "q2", state: "next" }];
  it("publishing the whole cycle makes it active and moves the running one to Closing", () =>
    expect(publishPlan({ periodId: "q2", approvedIds: ["a", "b"], unpublishedLeft: 0, periods })).toEqual({ whole: true, activate: "q2", toClosing: "q1" }));
  it("with drafts left only the approved objectives are published", () =>
    expect(publishPlan({ periodId: "q2", approvedIds: ["a"], unpublishedLeft: 3, periods })).toEqual({ whole: false, activate: null, toClosing: null }));
  it("with no running period the published cycle becomes active", () =>
    expect(publishPlan({ periodId: "q2", approvedIds: ["a"], unpublishedLeft: 1, periods: [{ id: "q1", state: "closing" }, { id: "q2", state: "next" }] })).toEqual({ whole: false, activate: "q2", toClosing: null }));
});

import { canPostInitiativeUpdate, canEditInitiativeUpdate } from "./initiatives";
describe("initiative updates (F13, AC66)", () => {
  const i = { unitId: "sales", ownerId: "own" };
  const p = { personId: "me", isAdmin: false, leadOf: [] as string[] };
  it("F13: admin, CEO, owning or contributing lead or member, and the owner may post", () => {
    expect(canPostInitiativeUpdate({ ...p, isAdmin: true }, i)).toBe(true);
    expect(canPostInitiativeUpdate({ ...p, ceo: true }, i)).toBe(true);
    expect(canPostInitiativeUpdate({ ...p, leadOf: ["sales"] }, i)).toBe(true);
    expect(canPostInitiativeUpdate({ ...p, memberOf: ["sales"] }, i)).toBe(true);
    expect(canPostInitiativeUpdate({ ...p, memberOf: ["ops"] }, i, ["ops"])).toBe(true);
    expect(canPostInitiativeUpdate({ ...p, personId: "own" }, i)).toBe(true);
    expect(canPostInitiativeUpdate({ ...p, memberOf: ["ops"] }, i)).toBe(false);
    expect(canPostInitiativeUpdate({ ...p, isAdmin: true, viewer: true }, i)).toBe(false);
  });
  it("only the author edits or deletes an update", () => {
    expect(canEditInitiativeUpdate(p, { authorId: "me" })).toBe(true);
    expect(canEditInitiativeUpdate(p, { authorId: "x" })).toBe(false);
    expect(canEditInitiativeUpdate({ ...p, commenter: true }, { authorId: "me" })).toBe(false);
  });
});

import { worksOnInitiative, canManageInitiativeTeams, contributingTeamError, teamTaskCounts } from "./initiatives";
describe("F20 contributing teams (AC74, AC75)", () => {
  const i = { unitId: "sales", ownerId: "emma" };
  const p = { personId: "ida", isAdmin: false, leadOf: [] as string[], memberOf: ["legal"] };
  it("a contributing member works on it but does not manage it or its teams", () => {
    expect(worksOnInitiative(p, i, ["legal"])).toBe(true);
    expect(worksOnInitiative(p, i, [])).toBe(false);
    expect(canManageInitiativeTeams(p, i)).toBe(false);
    expect(canManageInitiativeTeams({ ...p, personId: "emma" }, i)).toBe(true);
    expect(canManageInitiativeTeams({ ...p, leadOf: ["sales"] }, i)).toBe(true);
    expect(worksOnInitiative({ ...p, commenter: true }, i, ["legal"])).toBe(false);
  });
  it("refuses the owning team and duplicates", () => {
    expect(contributingTeamError(i, "sales", [])).toBe("initTeam.err.owning");
    expect(contributingTeamError(i, "legal", ["legal"])).toBe("initTeam.err.already");
    expect(contributingTeamError(i, "legal", [])).toBeNull();
  });
  it("counts a team's tasks by the doer's home team", () => {
    const home = (id: string) => ({ ida: "legal", sam: "security" })[id];
    expect(teamTaskCounts([{ status: "done", ownerId: "ida" }, { status: "todo", ownerId: "ida" }, { status: "todo", ownerId: "sam" }, { status: "todo", ownerId: null }], home, "legal")).toEqual({ done: 1, open: 1 });
  });
});
