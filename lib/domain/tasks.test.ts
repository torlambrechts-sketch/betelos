import { describe, expect, it } from "vitest";
import { canAddTask, canEditTask, canJoinTask, canTakeTask, canSetTaskStatus, teamList, defaultDue, levelsOf, nests, oneParent, taskCounts, taskOverdue, taskStatusError } from "./tasks";

const me = { personId: "p1", isAdmin: false, leadOf: [] };

describe("tasks (F19)", () => {
  it("has exactly one parent (AC57)", () => {
    expect(oneParent({ initiativeId: "i" })).toBe(true);
    expect(oneParent({ keyResultId: "k" })).toBe(true);
    expect(oneParent({ initiativeId: "i", keyResultId: "k" })).toBe(false);
    expect(oneParent({})).toBe(false);
  });
  it("calculates an initiative's counts from its tasks (AC58)", () => {
    expect(taskCounts([])).toEqual({ open: 0, done: 0, blocked: 0, total: 0 });
    expect(taskCounts([{ status: "done" }, { status: "blocked" }, { status: "todo" }, { status: "doing" }])).toEqual({ open: 3, done: 1, blocked: 1, total: 4 });
  });
  it("needs a reason when blocked", () => {
    expect(taskStatusError("blocked", " a ")).toBe("task.err.reason");
    expect(taskStatusError("blocked", "Waiting on legal")).toBeNull();
    expect(taskStatusError("done", "")).toBeNull();
  });
  it("defaults the due date to a week out and flags overdue open tasks", () => {
    expect(defaultDue("2026-12-28")).toBe("2027-01-04");
    expect(taskOverdue({ status: "todo", dueOn: "2026-12-10" }, "2026-12-11")).toBe(true);
    expect(taskOverdue({ status: "done", dueOn: "2026-12-10" }, "2026-12-11")).toBe(false);
    expect(taskOverdue({ status: "todo", dueOn: null }, "2026-12-11")).toBe(false);
  });
  it("lets the owner or the parent's managers edit; read-only people never", () => {
    expect(canEditTask(me, { ownerId: "p1" }, false)).toBe(true);
    expect(canEditTask(me, { ownerId: "p2" }, false)).toBe(false);
    expect(canEditTask(me, { ownerId: "p2" }, true)).toBe(true);
    expect(canEditTask({ ...me, commenter: true }, { ownerId: "p1" }, true)).toBe(false);
    expect(canAddTask(me)).toBe(true);
    expect(canAddTask({ ...me, viewer: true })).toBe(false);
  });
  it("remembers the Show levels per page, falling back to the default (AC59)", () => {
    expect(levelsOf(undefined, "execution")).toEqual(["objectives", "krs"]);
    expect(levelsOf(["tasks", "krs", "junk"], "execution")).toEqual(["krs", "tasks"]);
    expect(levelsOf([], "execution")).toEqual(["objectives", "krs"]);
    expect(nests(["objectives", "krs", "initiatives"], "initiatives")).toBe(true);
    expect(nests(["objectives", "tasks"], "tasks")).toBe(false);
    expect(nests(["objectives"], "objectives")).toBe(false);
  });
  it("keeps each page's own default and offers (AC59)", () => {
    expect(levelsOf(undefined, "strategy.initiatives")).toEqual(["initiatives"]);
    expect(levelsOf(["objectives", "tasks"], "strategy.initiatives")).toEqual(["tasks"]);
    expect(levelsOf(["objectives"], "strategy.initiatives")).toEqual(["initiatives"]);
  });
  it("lets anyone who is not read-only join a task", () => {
    expect(canJoinTask(me)).toBe(true);
    expect(canJoinTask({ ...me, viewer: true })).toBe(false);
    expect(canJoinTask({ ...me, commenter: true })).toBe(false);
  });
});

describe("F20 contributing teams: task rights (AC75, AC93)", () => {
  const me = { personId: "p1", isAdmin: false, leadOf: [] as string[] };
  it("edits and deletes: owner, creator or whoever manages the parent", () => {
    expect(canEditTask(me, { ownerId: "p2", createdBy: "p1" }, false)).toBe(true);
    expect(canEditTask(me, { ownerId: "p2", createdBy: "p3" }, false)).toBe(false);
  });
  it("adds and takes only when working on the initiative", () => {
    expect(canAddTask(me, false)).toBe(false);
    expect(canAddTask(me, true)).toBe(true);
    expect(canTakeTask(me, { ownerId: "p2" }, true)).toBe(true);
    expect(canTakeTask(me, { ownerId: "p1" }, true)).toBe(false);
    expect(canTakeTask(me, { ownerId: "p2" }, false)).toBe(false);
    expect(canTakeTask({ ...me, viewer: true }, { ownerId: "p2" }, true)).toBe(false);
  });
  it("completes as owner, or as a collaborator in a working team", () => {
    expect(canSetTaskStatus(me, { ownerId: "p2" }, false, true, ["p1"])).toBe(true);
    expect(canSetTaskStatus(me, { ownerId: "p2" }, false, false, ["p1"])).toBe(false);
    expect(canSetTaskStatus(me, { ownerId: "p2" }, false, true, [])).toBe(false);
    expect(canSetTaskStatus(me, { ownerId: "p1" }, false, false, [])).toBe(true);
  });
  it("names the teams who can", () => {
    expect(teamList(["Sales"], "or")).toBe("Sales");
    expect(teamList(["Sales", "Legal", "Security", "Legal"], "or")).toBe("Sales, Legal or Security");
  });
});
