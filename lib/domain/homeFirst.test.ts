import { describe, it, expect } from "vitest";
import { homeTab, nextVisit, workGroups, needsCell, nothingWaits, latest, NEEDS_KINDS } from "./homeFirst";

const DAY = 86_400_000;

describe("F21 Home: action first", () => {
  it("names tabs for home visits", () => {
    expect(homeTab("company")).toBe("company");
    expect(homeTab("team", "u1")).toBe("team:u1");
  });
  it("starts What changed at the previous visit, 7 days back on the first, and keeps it for a refresh (AC85)", () => {
    const now = 1_000 * DAY;
    expect(nextVisit(null, now)).toEqual({ seenAt: now, sinceAt: null, since: now - 7 * DAY });
    expect(nextVisit({ seenAt: now - DAY, sinceAt: null }, now)).toEqual({ seenAt: now, sinceAt: now - DAY, since: now - DAY });
    expect(nextVisit({ seenAt: now - 60_000, sinceAt: now - DAY }, now).since).toBe(now - DAY);
    expect(nextVisit({ seenAt: now - 60_000, sinceAt: null }, now).since).toBe(now - 7 * DAY);
  });
  it("groups My work Overdue · Today · This week; done, later and undated left out (AC65)", () => {
    const g = workGroups([
      { id: "a", status: "todo", dueOn: "2026-12-10" }, { id: "b", status: "doing", dueOn: "2026-12-12" }, { id: "c", status: "todo", dueOn: "2026-12-19" },
      { id: "d", status: "todo", dueOn: "2026-12-20" }, { id: "e", status: "todo", dueOn: null }, { id: "f", status: "done", dueOn: "2026-12-11" },
    ], "2026-12-12");
    expect(g.map((x) => [x.group, x.tasks.map((t) => t.id)])).toEqual([["overdue", ["a"]], ["today", ["b"]], ["week", ["c"]]]);
  });
  it("counts a Needs you cell and finds the oldest item (AC81)", () => {
    expect(needsCell([{ at: 5, id: "x" }, { at: 2, id: "y" }])).toEqual({ count: 2, oldest: { at: 2, id: "y" } });
    expect(needsCell([])).toEqual({ count: 0, oldest: null });
    expect(nothingWaits([{ count: 0 }, { count: 0 }])).toBe(true);
    expect(nothingWaits([{ count: 0 }, { count: 1 }])).toBe(false);
    expect(NEEDS_KINDS.team).toEqual(["checkins", "asks", "blocked", "decisions"]);
  });
  it("keeps at most 5 changes since the visit, newest first (AC85)", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7].map((at) => ({ at }));
    expect(latest(rows, 1).map((r) => r.at)).toEqual([7, 6, 5, 4, 3]);
  });
});
