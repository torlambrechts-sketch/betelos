// Fixed domain vocabulary the code branches on. Labels shown to people live in lib/strings.ts.
export const UNIT_TYPES = ["group", "department", "company", "team"] as const;
export type UnitType = (typeof UNIT_TYPES)[number];

export const MEMBER_ROLES = ["admin", "leader", "member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const MEMBER_STATUSES = ["active", "invited", "inactive"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const STATUSES = ["on_track", "at_risk", "off_track", "completed", "not_started"] as const;
export type Status = (typeof STATUSES)[number];

export const EVENT_KINDS = ["edited", "added", "removed"] as const;
export const VISIBILITIES = ["public", "unit", "private"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** A check-in's status; a key result's health is its latest check-in's status. */
export const CHECKIN_STATUSES = ["on_track", "at_risk", "off_track"] as const;
export type CheckinStatus = (typeof CHECKIN_STATUSES)[number];

/** How a key result's numbers are shown. */
export const KR_FORMATS = ["count", "currency", "percent", "minutes", "milestone"] as const;
/** How often a key result is checked in (F3); weekly is the default. */
export const CADENCES = ["weekly", "biweekly", "monthly"] as const;
export type Cadence = (typeof CADENCES)[number];
export type KrFormat = (typeof KR_FORMATS)[number];

/** Follow-ups: an action (we do it) or an ask (another team does it). Actions are open or done; asks are open, accepted or done. */
export const FOLLOW_UP_KINDS = ["action", "ask"] as const;
export type FollowUpKind = (typeof FOLLOW_UP_KINDS)[number];
export const FOLLOW_UP_STATUSES = ["open", "accepted", "done", "declined"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];
/** closing = grading open, check-ins locked (F1). */
export const PERIOD_STATES = ["closed", "closing", "current", "next"] as const;
export type PeriodState = (typeof PERIOD_STATES)[number];
/** How a key result moves: up or down to its target, or stay above / below a threshold (target). */
/** between = a range: stay from the start value (low end) to the target (high end). */
export const KR_DIRECTIONS = ["increase", "decrease", "above", "below", "between"] as const;
export type KrDirection = (typeof KR_DIRECTIONS)[number];
/** Committed objectives are expected at 1.0; aspirational ones at about 0.7. */
export const OBJECTIVE_KINDS = ["committed", "aspirational"] as const;
export type ObjectiveKind = (typeof OBJECTIVE_KINDS)[number];
/** In-app notification triggers (F12). Asks addressed to you cannot be muted. */
export const NOTIFY_KINDS = ["checkin_due", "checkin_missed", "team_missed", "confidence_drop", "status_change", "ask", "mention", "review", "digest", "task"] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];
/** Discussion (F18): a comment, a kudos on a done key result, or a reaction on a check-in. Comments sit on objectives, key results and check-ins. */
export const COMMENT_KINDS = ["comment", "kudos", "reaction"] as const;
export type CommentKind = (typeof COMMENT_KINDS)[number];
/** "period": the cycle's kickoff thread (F1). */
export const COMMENT_ON = ["objective", "kr", "check_in", "initiative", "period", "task", "map"] as const;
export type CommentOn = (typeof COMMENT_ON)[number];
export const REACTIONS = ["👍", "🎉", "👀"] as const;
export const DECISIONS = ["done", "carry", "drop"] as const;
export type Decision = (typeof DECISIONS)[number];

/** Planning and approval (F9): an objective's state. Objectives made for the next period start as drafts; everything else is published. */
export const APPROVAL_STATES = ["draft", "in_review", "approved", "published"] as const;
export type ApprovalState = (typeof APPROVAL_STATES)[number];

/** Change requests (F10): a target change on a key result during the period, and its state. */
export const CHANGE_STATES = ["pending", "approved", "rejected"] as const;
/** F10: what a mid-cycle change request changes on a key result. */
export const CHANGE_KINDS = ["target", "due", "owner", "weight", "drop", "add"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export type ChangeState = (typeof CHANGE_STATES)[number];

/** F13 access requests. */
export const ACCESS_STATES = ["pending", "granted", "denied"] as const;
export type AccessState = (typeof ACCESS_STATES)[number];

/** F23: the four levels a template (and the New menu) works at; a template's status (F17) and where it comes from. */
export const TEMPLATE_LEVELS = ["objective", "kr", "initiative", "task"] as const;
export type TemplateLevel = (typeof TEMPLATE_LEVELS)[number];
export const TEMPLATE_STATUSES = ["draft", "published", "retired"] as const;
export const TEMPLATE_SOURCES = ["company", "altely", "person"] as const;
