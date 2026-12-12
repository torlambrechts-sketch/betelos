import { describe, it, expect } from "vitest";
import { canAcceptHelp, canDeclineHelp, canWithdrawHelp, canFinishHelp, workingDaysBetween, helpOverdue, needsLeadReminder, type HelpRequest } from "./helpRequests";
import type { Actor } from "./permissions";

const me: Actor = { personId: "me", isAdmin: false, leadOf: [] };
const toTeam: HelpRequest = { status: "open", fromPersonId: "pw", toPersonId: null, toUnitId: "legal" };
const toMe: HelpRequest = { status: "open", fromPersonId: "pw", toPersonId: "me", toUnitId: null };

describe("help requests (F19, AC10, AC61, AC92)", () => {
  it("AC61: the person asked or any team member who is not read-only accepts an open request", () => {
    expect(canAcceptHelp(me, toMe, [])).toBe(true);
    expect(canAcceptHelp(me, toTeam, ["legal"])).toBe(true);
    expect(canAcceptHelp(me, toTeam, ["sales"])).toBe(false);
    expect(canAcceptHelp({ ...me, commenter: true }, toTeam, ["legal"])).toBe(false);
    expect(canAcceptHelp({ ...me, viewer: true }, toMe, [])).toBe(false);
  });
  it("AC61: the first accept takes it — an accepted request cannot be accepted again", () => {
    expect(canAcceptHelp(me, { ...toTeam, status: "accepted", acceptedById: "x" }, ["legal"])).toBe(false);
  });
  it("AC10: open or accepted requests can be declined by the people asked", () => {
    expect(canDeclineHelp(me, toTeam, ["legal"])).toBe(true);
    expect(canDeclineHelp(me, { ...toTeam, status: "accepted" }, ["legal"])).toBe(true);
    expect(canDeclineHelp(me, { ...toTeam, status: "done" }, ["legal"])).toBe(false);
    expect(canDeclineHelp(me, toTeam, [])).toBe(false);
  });
  it("AC61: the asker withdraws and marks done; the helper may mark done", () => {
    const mine = { ...toTeam, fromPersonId: "me" };
    expect(canWithdrawHelp(me, mine)).toBe(true);
    expect(canWithdrawHelp(me, toTeam)).toBe(false);
    expect(canWithdrawHelp(me, { ...mine, status: "declined" })).toBe(false);
    expect(canFinishHelp(me, mine)).toBe(true);
    expect(canFinishHelp(me, { ...toTeam, status: "accepted", acceptedById: "me" })).toBe(true);
    expect(canFinishHelp(me, { ...toTeam, status: "accepted", acceptedById: "x" })).toBe(false);
  });
  it("AC92: counts working days and flags team requests open for 3 of them, reminding once", () => {
    expect(workingDaysBetween("2026-12-11", "2026-12-14")).toBe(1); // Fri → Mon
    expect(workingDaysBetween("2026-12-07", "2026-12-10")).toBe(3); // Mon → Thu
    expect(helpOverdue(toTeam, "2026-12-07", "2026-12-09")).toBe(false);
    expect(helpOverdue(toTeam, "2026-12-07", "2026-12-10")).toBe(true);
    expect(helpOverdue(toMe, "2026-12-01", "2026-12-10")).toBe(false);
    expect(helpOverdue({ ...toTeam, status: "accepted" }, "2026-12-01", "2026-12-10")).toBe(false);
    expect(needsLeadReminder({ ...toTeam, remindedAt: null }, "2026-12-07", "2026-12-10")).toBe(true);
    expect(needsLeadReminder({ ...toTeam, remindedAt: new Date() }, "2026-12-07", "2026-12-10")).toBe(false);
  });
});

import { canOfferHelp, canAcceptOffer, canRemindHelp, helpSide } from "./helpRequests";
describe("Help wanted (F19, F20, AC79)", () => {
  it("AC79: anyone not asked and not the asker may offer help on an open request; read-only people may not", () => {
    expect(canOfferHelp(me, toTeam, [])).toBe(true);
    expect(canOfferHelp(me, toTeam, ["legal"])).toBe(false);
    expect(canOfferHelp(me, toMe, [])).toBe(false);
    expect(canOfferHelp({ ...me, personId: "pw" }, toTeam, [])).toBe(false);
    expect(canOfferHelp({ ...me, viewer: true }, toTeam, [])).toBe(false);
    expect(canOfferHelp(me, { ...toTeam, offeredById: "me" }, [])).toBe(false);
    expect(canOfferHelp(me, { ...toTeam, status: "accepted" }, [])).toBe(false);
  });
  it("the asker accepts an open offer", () => {
    const asker: Actor = { ...me, personId: "pw" };
    expect(canAcceptOffer(asker, { ...toTeam, offeredById: "x" })).toBe(true);
    expect(canAcceptOffer(asker, toTeam)).toBe(false);
    expect(canAcceptOffer(me, { ...toTeam, offeredById: "x" })).toBe(false);
  });
  it("the asker or the asking team's lead reminds an open request", () => {
    expect(canRemindHelp({ ...me, personId: "pw" }, toTeam, null)).toBe(true);
    expect(canRemindHelp({ ...me, leadOf: ["sales"] }, toTeam, "sales")).toBe(true);
    expect(canRemindHelp(me, toTeam, "sales")).toBe(false);
    expect(canRemindHelp({ ...me, personId: "pw" }, { ...toTeam, status: "done" }, null)).toBe(false);
  });
  it("splits requests into to us and from us", () => {
    expect(helpSide({ toUnitId: "legal", toPersonId: null, fromUnitId: "sales" }, ["legal"], [])).toBe("to");
    expect(helpSide({ toUnitId: null, toPersonId: "ann", fromUnitId: "sales" }, ["legal"], ["ann"])).toBe("to");
    expect(helpSide({ toUnitId: "legal", toPersonId: null, fromUnitId: "sales" }, ["sales"], [])).toBe("from");
    expect(helpSide({ toUnitId: "legal", toPersonId: null, fromUnitId: "ops" }, ["sales"], [])).toBe(null);
  });
});
