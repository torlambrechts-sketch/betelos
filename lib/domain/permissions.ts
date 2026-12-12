// Permission rules (SQLite has no RLS). Pure functions, called by server actions before writes.
export type Actor = { personId: string; isAdmin: boolean; /** F13 "CEO / strategy lead": leads the top unit. */ ceo?: boolean; leadOf: string[]; /** Board viewer (F13): read-only, company OKRs only. */ viewer?: boolean; /** Commenter (F13): sees what members see, comments and suggests, changes nothing. */ commenter?: boolean; /** Units the person is in (F2 "unit only" visibility). */ memberOf?: string[]; /** P13: members may create objectives for their own team. */ membersCreate?: boolean };

/** Organisation settings, units and people: admins. */
export const canManageOrg = (a: Actor) => a.isAdmin;
/** A unit's own details: admins and that unit's leaders. */
export const canEditUnit = (a: Actor, unitId: string) => a.isAdmin || a.leadOf.includes(unitId);

/** F13 Check in: admins, the CEO, leads of the key result's unit, its owner and its contributors (shared key results check in per share). */
export const canCheckIn = (a: Actor, kr: { ownerId: string | null; contributorIds: string[]; unitId?: string | null }) =>
  !a.viewer && !a.commenter && (a.isAdmin || !!a.ceo || (!!kr.unitId && a.leadOf.includes(kr.unitId)) || kr.ownerId === a.personId || kr.contributorIds.includes(a.personId));

/** F13: a person's access has ended when the day after `until` has started (admins never lose access). */
export const accessEnded = (until: string | null | undefined, today: string, isAdmin = false) => !isAdmin && !!until && today > until;
/** F13: read-only people (board viewers and commenters) never change values. */
export const readOnly = (a: Actor) => !!a.viewer || !!a.commenter;
/** F18: everyone who can see an item may comment, reply, react and give kudos on it; board viewers only read. */
export const canDiscuss = (a: Actor) => !a.viewer;


// Every rule that decides who may do what, in one place (F13). The rules live next to their feature's logic; import them from here.
export { canCreateObjective, canEditObjective, canEditKr, canShareObjective } from "./okrEdit";
export { canSeeObjective, canRestore } from "./visibility";
export { canSuggest, canDecide } from "./suggestions";
export { canManageHealth, canCheckInHealth } from "./health";
export { canKudos } from "./discussion";
export { canJoinSession } from "./session";
export { canManageInitiative, canPostInitiativeUpdate, canEditInitiativeUpdate, canManageInitiativeTeams } from "./initiatives";
export { canWriteRetro } from "./retro";
export { canCarry } from "./carryOver";
export { canCheckInShare } from "./shares";
export { canEditTemplate, canPublishTemplate } from "./templates";
export { canPublishReview, canSeeLiveReview, canSeeReview, canRunReviewTimer } from "./reviews";
export { canGrade } from "./grading";
export { canSeeCloseReadiness } from "./cycleOverview";
export { canApproveChange } from "./changes";
export { canFacilitate, canWriteNotes } from "./presence";
export { canAddFollowUp, canAccept, canDecline, canFinish } from "./followUps";
export { canReview } from "./approval";
export { canEditTask, canAddTask, canJoinTask, canTakeTask, canSetTaskStatus } from "./tasks";
export { canAcceptHelp, canDeclineHelp, canWithdrawHelp, canFinishHelp, canOfferHelp, canAcceptOffer, canRemindHelp } from "./helpRequests";
