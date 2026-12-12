// Help requests (F19, AC10, AC61, AC92): who may answer, withdraw and finish a request, and when a team's lead is reminded.
import type { Actor } from "./permissions";

export const HELP_STATUSES = ["open", "accepted", "done", "declined", "withdrawn"] as const;
export type HelpStatus = (typeof HELP_STATUSES)[number];
export type HelpRequest = { status: HelpStatus; fromPersonId: string | null; toPersonId: string | null; toUnitId: string | null; acceptedById?: string | null };

const readOnly = (a: Actor) => !!a.viewer || !!a.commenter;
/** Addressed to me, or to a team I am in (member or lead). */
export const addressedToMe = (r: HelpRequest, a: Actor, myUnitIds: string[]) =>
  r.toPersonId === a.personId || (!!r.toUnitId && myUnitIds.includes(r.toUnitId));

/** AC61: the person asked, or any member of the asked team who is not read-only, accepts an open request; the first accept takes it. */
export const canAcceptHelp = (a: Actor, r: HelpRequest, myUnitIds: string[]) => r.status === "open" && !readOnly(a) && addressedToMe(r, a, myUnitIds);
/** AC10 / AC61: the same people decline an open or accepted request, with a reason. */
export const canDeclineHelp = (a: Actor, r: HelpRequest, myUnitIds: string[]) =>
  (r.status === "open" || r.status === "accepted") && !readOnly(a) && addressedToMe(r, a, myUnitIds);
/** AC61: the asker withdraws a request nobody has finished. */
export const canWithdrawHelp = (a: Actor, r: HelpRequest) => (r.status === "open" || r.status === "accepted") && r.fromPersonId === a.personId;
/** AC61: the asker marks it Done when helped; the helper who accepted it may too. */
export const canFinishHelp = (a: Actor, r: HelpRequest) =>
  (r.status === "open" || r.status === "accepted") && (r.fromPersonId === a.personId || (!!r.acceptedById && r.acceptedById === a.personId));

export const isHelpClosed = (r: Pick<HelpRequest, "status">) => r.status === "done" || r.status === "declined" || r.status === "withdrawn";

/** Whole working days (Mon–Fri) from `from` to `to`, both YYYY-MM-DD; the start day does not count. */
export function workingDaysBetween(from: string, to: string): number {
  const d = new Date(`${from}T00:00:00Z`), end = new Date(`${to}T00:00:00Z`);
  let n = 0;
  while (d < end) {
    d.setUTCDate(d.getUTCDate() + 1);
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) n++;
  }
  return n;
}

/** AC92: a request to a team still Open after 3 working days is overdue. */
export const helpOverdue = (r: Pick<HelpRequest, "status" | "toUnitId">, createdOn: string, today: string) =>
  r.status === "open" && !!r.toUnitId && workingDaysBetween(createdOn, today) >= 3;

/** AC92: remind the team's lead once, when the request is overdue and nobody was reminded yet. */
export const needsLeadReminder = (r: Pick<HelpRequest, "status" | "toUnitId"> & { remindedAt: unknown }, createdOn: string, today: string) =>
  !r.remindedAt && helpOverdue(r, createdOn, today);

/** F19 / AC79: anyone in the organisation who is not read-only, not the asker and not already addressed may offer help on an open request. */
export const canOfferHelp = (a: Actor, r: HelpRequest & { offeredById?: string | null }, myUnitIds: string[]) =>
  r.status === "open" && !readOnly(a) && r.fromPersonId !== a.personId && !addressedToMe(r, a, myUnitIds) && r.offeredById !== a.personId;
/** F19: the asker accepts an offer; the offerer becomes the helper. */
export const canAcceptOffer = (a: Actor, r: HelpRequest & { offeredById?: string | null }) =>
  r.status === "open" && !!r.offeredById && r.fromPersonId === a.personId;
/** F20 Help wanted › From us: the asker, or a lead of the asking team, reminds the addressee of an open request. */
export const canRemindHelp = (a: Actor, r: HelpRequest, fromUnitId: string | null) =>
  r.status === "open" && !readOnly(a) && (r.fromPersonId === a.personId || (!!fromUnitId && a.leadOf.includes(fromUnitId)));

/** F20 Help wanted: which side of a team a request is on. To us: addressed to the team or one of its people. From us: about the team's work. */
export function helpSide(r: { toUnitId: string | null; toPersonId: string | null; fromUnitId: string | null }, teamIds: string[], teamPeople: string[]): "to" | "from" | null {
  if ((r.toUnitId && teamIds.includes(r.toUnitId)) || (r.toPersonId && teamPeople.includes(r.toPersonId))) return "to";
  if (r.fromUnitId && teamIds.includes(r.fromUnitId)) return "from";
  return null;
}
