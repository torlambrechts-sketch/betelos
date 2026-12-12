import { describe, it, expect } from "vitest";
import { digestFor, digestLines, kudosLines, leadershipDigest } from "./digest";
import type { Kr, CheckIn } from "./okr";

const kr = (id: string, owner: string, obj = "o1"): Kr => ({ id, objectiveId: obj, unitId: "u", title: id, ownerId: owner, contributorIds: [], format: "count", startValue: 0, target: 10 });
const ci = (k: string, value: number, status: CheckIn["status"]): CheckIn => ({ id: k + value, keyResultId: k, authorId: null, week: "2026-12-07", value, status, note: "", createdAt: new Date() });

describe("weekly digest (F12)", () => {
  it("counts my key results by status and gives followed objectives' progress", () => {
    const krs = [kr("a", "p1"), kr("b", "p1"), kr("c", "p2", "o2")];
    const d = digestFor("p1", krs, [ci("a", 5, "on_track"), ci("c", 2, "off_track")], "2026-12-07", [{ id: "o2", title: "Grow" }])!;
    expect(d).toMatchObject({ on: 1, risk: 0, off: 0, none: 1, followed: [{ title: "Grow", progress: 20 }] });
    expect(digestLines(d).followed).toBe("Grow 20%");
  });
  it("skips people with nothing to report", () => {
    expect(digestFor("p9", [kr("a", "p1")], [], "2026-12-07", [])).toBeNull();
  });
});

describe("leadership digest and kudos (F12)", () => {
  it("counts the whole period, the check-in rate and the three furthest behind", () => {
    const krs = [kr("a", "p1"), kr("b", "p1"), kr("c", "p2"), kr("d", "p2")];
    const d = leadershipDigest(krs, [ci("a", 5, "on_track"), ci("b", 2, "off_track"), ci("c", 6, "at_risk"), ci("d", 1, "off_track")], "2026-12-07")!;
    expect(d).toEqual({ on: 1, risk: 1, off: 2, none: 0, rate: 100, worst: ["d", "b", "c"] });
    expect(leadershipDigest([], [], "2026-12-07")).toBeNull();
    expect(kudosLines([{ krTitle: "Hamburg", from: "Emma B." }])).toBe("Hamburg (Emma B.)");
  });
});

import { updateLines } from "./digest";
describe("digest initiative updates (AC66)", () => {
  it("lists each update with any help needed", () => {
    expect(updateLines([{ title: "Partner portal", text: "Beta live", helpNeeded: "" }, { title: "SOC page", text: "Copy done", helpNeeded: "German review" }]))
      .toBe("Partner portal: Beta live; SOC page: Copy done (help needed: German review)");
    expect(updateLines([])).toBe("");
  });
});
