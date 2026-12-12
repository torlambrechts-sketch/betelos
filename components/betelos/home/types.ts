// View models for Home (built on the server in lib/db/home.ts, shown by the home components). Plain data only.
import type { CheckinStatus, KrFormat, KrDirection, ObjectiveKind, Cadence } from "@/lib/domain/enums";
import type { Tone } from "@/lib/domain/okr";

export type P = { id: string; name: string; initials: string; color: string };
export type ReplyRow = { id: string; author: P | null; body: string; atLabel: string };
/** A discussion thread: a comment or kudos with its replies (F18). */
export type ThreadRow = ReplyRow & { kind: "comment" | "kudos" | "reaction"; resolved: boolean; replies: ReplyRow[] };
export type Reaction = { emoji: string; n: number; mine: boolean };
export type CheckInRow = { id: string; week: string; weekLabel: string; at: string; atLabel: string; valueText: string; status: CheckinStatus; note: string; author: P | null; confidence?: number | null; skipped?: boolean; overrideReason?: string; /** Back-dated (AC6): the day it counts for. */ effectiveLabel?: string; reactions?: Reaction[]; discussion?: ThreadRow[] };
export type KrRow = {
  id: string; title: string; objective: string; unitId: string; unitName: string;
  owner: P | null; contributors: P[];
  status: CheckinStatus | null; tone: Tone; valueText: string; progress: number;
  lastCheckIn: string | null; checkedInThisWeek: boolean; history: CheckInRow[];
  /** Latest confidence (1–10) and its band, the "Confidence drop" flag, and the value expected this week. */
  confidence?: number | null; confidenceBand?: "high" | "medium" | "low" | null; confidenceDrop?: boolean; expectedText?: string;
  /** Expected progress now (0–100), and the reason when the owner overrode the latest status. */ expectedPct?: number; override?: string | null;
  /** Close: the score that counts (0.0–1.0), the calculated one, and the reason when it was adjusted. */
  score?: number; scoreCalc?: number; scoreReason?: string; adjusted?: boolean;
  /** Value by week of the current period against the ideal path (when the org has a strategy period). */
  trend?: Trend;
  /** For the check-in form: whether the viewer may check in, the current value and the target as text. */
  canCheckIn?: boolean; value?: number; targetText?: string;
  /** "€0.5m / €1.2m" */
  valueShort?: string;
  /** The current value alone ("€2.9m"). */ valueNow?: string;
  followUps?: FollowUpRow[]; follow?: { asks: number; actions: number; overdue: boolean }; canAddFollowUp?: boolean;
  /** Whether the viewer may edit or delete it, and its raw fields for the edit form. */
  canEdit?: boolean; edit?: KrEdit;
  /** A declined ask raised the risk flag (AC10). */ riskFlag?: boolean;
  /** Suggested titles (AC21) and whether the viewer may suggest one. */ suggestions?: SuggestionRow[]; canSuggest?: boolean;
  /** Target change requests (F10), whether the viewer may ask for one, and whether one waits. */ changes?: ChangeRow[]; canRequestChange?: boolean; pendingChange?: boolean;
  /** Discussion threads, and whether kudos can be given (target met). */ discussion?: ThreadRow[]; canKudos?: boolean;
};
export type KrEdit = { objectiveId: string; ownerId: string | null; contributorIds: string[]; format: KrFormat; startValue: number; target: number; direction: KrDirection; weight: number; dueOn: string | null; cadence: Cadence;
  /** The first check-in's day: the baseline is locked since then (null = not locked). */ baselineLockedOn: string | null };
export type Option = { value: string; label: string };
/** Choices for the OKR forms. */
export type OkrOptions = { units: Option[]; krs: Option[]; pillars: Option[]; rootUnitId: string | null; /** The period new objectives go into. */ periodId?: string | null };
export type TrendPoint = { n: number; label: string; actual: number | null; ideal: number; actualText: string | null; idealText: string };
export type Trend = { points: TrendPoint[]; week: number; startText: string; targetText: string; /** Approved target changes (AC12): week number and label. */ markers?: { n: number; label: string }[] };
/** A target change request on a key result (F10). */
export type ChangeRow = { id: string; /** F10: target, due, owner, weight, drop or add. */ kind: string; beforeText: string; afterText: string; reason: string; status: "pending" | "approved" | "rejected"; by: P | null; atLabel: string; canDecide: boolean };
export type ObjectiveRow = { id: string; title: string; owner: P | null; supports: { krId: string; title: string; unitName: string } | null; /** F2/F5: more supports links. */ alsoSupports?: { krId: string; title: string; unitName: string }[]; krIds: string[]; unitName?: string; progress?: number;
  unitId?: string; ownerId?: string | null; supportsKrId?: string | null; pillarId?: string | null; canEdit?: boolean;
  /** Company OKRs: how many objectives support one of its key results. */
  supportedBy?: number;
  /** Why it matters (AC20). */ description?: string;
  /** Timeline (AC28): the period's first and last day and the objective's due date. */ startOn?: string; endOn?: string; dueOn?: string;
  /** Planning (F9): approval state, the reviewer's note, why it cannot be sent to review, and what the viewer may do. */
  /** Suggested titles (AC21) and whether the viewer may suggest one. */ suggestions?: SuggestionRow[]; canSuggest?: boolean;
  /** Visibility (F13) and why it is private. */ visibility?: "public" | "unit" | "private"; privateReason?: string;
  /** Co-owners (F2), tags, and level (the unit type: group, department, team…). */ coOwnerIds?: string[]; tags?: string[]; level?: string;
  /** Added 2+ weeks into an active period (F1). */ addedLate?: boolean;
  /** Last change (ms): an edit made from an older version is refused (AC20). */ version?: number;
  approval?: "draft" | "in_review" | "approved" | "published"; reviewNote?: string; peerFeedback?: boolean; blockers?: string[]; canSubmit?: boolean; canReview?: boolean;
  reviewers?: { name: string; approved: boolean }[]; sharedWith?: string[]; delegates?: string[]; canShare?: boolean; accessRequests?: { id: string; name: string; status: "pending" | "granted" | "denied"; by: string | null }[]; reviewRule?: "any" | "all"; reviewDue?: string | null;
  /** Quality checker (F8): grade A–D and the hints behind it (a hint on a key result names it). */
  quality?: { grade: "A" | "B" | "C" | "D"; hints: { key: string; on: string | null }[] };
  /** Carry-over: the next period's label when it can be carried now; where it went, or where it came from. */
  carryTo?: string | null; carriedTo?: string | null; carriedFrom?: string | null; /** AC56: periods it was carried through (oldest first), when carried two or more times. */ carryChain?: string[]; /** AC55: every key result has a final score. */ graded?: boolean;
  /** Close: decision, learning, objective score and whether the viewer may grade it now. */
  kind?: ObjectiveKind; decision?: "done" | "carry" | "drop" | null; learning?: string; /** F10 retro per OKR. */ worked?: string; notWorked?: string; score?: number | null; canGrade?: boolean; discussion?: ThreadRow[] };
export type PillarCard = { id: string; title: string; tone: number; owner: P | null; objectives: { id: string; title: string; krs: KrRow[] }[] };
export type FeedRow = { id: string; krId: string; krTitle: string; author: P | null; atLabel: string; valueText: string; status: CheckinStatus; note: string; /** A kudos in the feed instead of a check-in. */ kudos?: boolean; /** F18: the status before this check-in, when it changed. */ statusFrom?: CheckinStatus; /** AC66: an initiative update instead of a check-in (krTitle holds the initiative's title). */ update?: { initiativeId: string; helpNeeded: string } };
export type MemberLine = { person: P; title: string; owns: number; contributes: number; due: number; lead: boolean };
export type UnitLine = { id: string; name: string; lead: P | null; people: P[]; members: number; confidence: number | null; tone: Tone; progress: number; krs: number };
export type WeekPoint = { label: string; value: number | null };
export type Tile = { id: string; question: string; answer: string; detail: string; tone: Tone; action?: string; openKr?: string; href?: string; /** F21 (AC83): the 8-week confidence sparkline, oldest first. */ spark?: (number | null)[] };
export type RosterRow = { person: P; title: string; role: "lead" | "member" | "contributor"; owns: number; with: number; alsoIn: string[] };
/** A unit seen as a team (Settings › Organization › Teams). */
export type TeamInfo = { people: P[]; supports: { krId: string; title: string }[]; objectives: number; krs: number; roster: RosterRow[] };
export type FollowUpRow = {
  id: string; kind: "action" | "ask"; text: string; owner: P | null; toUnit: string | null; dueLabel: string; overdue: boolean;
  status: "open" | "accepted" | "done" | "declined"; canAccept: boolean; canFinish: boolean; krId: string; krTitle: string;
  /** Declined asks (AC10): whether the viewer may decline, and the reason given. */ canDecline?: boolean; declineReason?: string;
  /** F19: the asker may withdraw an ask nobody has finished. */ canWithdraw?: boolean;
  /** Due day (YYYY-MM-DD), the key result's team, and why it is on my list (null = not mine). */
  dueOn?: string; fromUnit?: string; why?: "action" | "toUs" | "sent" | null;
};

/** One entry of an objective's or key result's history (F14): a check-in, a change (field before → after) or a comment. */
export type TimelineRow = { id: string; type: "checkin" | "change" | "comment"; at: number; atLabel: string; actor: P | null; title: string; detail: string; subject: string | null; note?: string; status?: CheckinStatus | null; /** F14: where the change came from, when not the web app (Slack, API, AI, sync). */ source?: string };
/** A key result on two dates (Reports › Compare). */
export type CompareRow = { id: string; title: string; unitName: string; objective: string; fromText: string; toText: string; fromStatus: CheckinStatus | null; toStatus: CheckinStatus | null; delta: number; checkIns: number; /** Who made the last change in the range, and when (AC14). */ changedBy?: string };
/** One line of a report table: a pillar, a team or a period, with progress, health and check-in discipline (F11). */
export type ReportGroup = { id: string; name: string; sub: string; krs: number; progress: number; on: number; risk: number; off: number; none: number; onShare: number | null; rate: number | null; avgRate: number | null; score?: number | null; /** AC56: objectives carried over two or more times (Reports › Cycles). */ carried2?: number };
/** The check-in heat map: teams by week, each cell the share of key results checked in. */
export type HeatRow = { id: string; label: string; cells: (number | null)[] };

/** Mid-cycle review (F10): an objective against the expected pace, and a key result that needs attention with why. */
export type ReviewObjective = { id: string; title: string; unitName: string; progress: number; expected: number; gap: number; /** F11: owner (for the filter) and the change in progress over the last 4 weeks. */ owner?: string; trend?: number };
export type AttentionRow = { id: string; title: string; unitName: string; owner: P | null; status: KrRow["status"]; reasons: string[]; note?: string | null };
/** Close (F10): a team's retrospective and how well its mid-cycle confidence predicted the final score. */
export type RetroRow = { unitId: string; name: string; krs: number; midConfidence: number | null; score: number | null; accuracy: number | null;
  retro: { worked: string; notWorked: string; change: string; by: P | null; done: boolean } | null; canWrite: boolean };
/** One key result on the confidence accuracy chart: confidence (0–10) at mid-cycle and the final score (0.0–1.0). */
export type AccuracyPoint = { id: string; label: string; confidence: number; score: number };
/** An objective in the trash (AC16): restorable until `daysLeft` reaches 0. */
export type TrashRow = { id: string; title: string; unitName: string; owner: P | null; krs: number; deletedLabel: string; daysLeft: number };
/** A suggested title on an objective or key result (AC21). */
export type SuggestionRow = { id: string; /** What is suggested; a target shows before → after. */ field?: "title" | "target"; before?: string; value: string; note: string; status: "pending" | "accepted" | "declined"; by: P | null; atLabel: string; canDecide: boolean };
/** A team's health metric (F16) with its latest value, status, last 4 weeks and what the viewer may do. */
export type HealthRow = { id: string; title: string; owner: P | null; rule: string; valueText: string | null; tone: "green" | "amber" | "red" | null; trend: "better" | "worse" | "flat";
  weeks: { label: string; value: string | null; tone: "green" | "amber" | "red" | null }[]; redHint: boolean; checkedThisWeek: boolean; canCheckIn: boolean; canManage: boolean };

/** Execution › Cycle › Overview (AC53): a key result added, dropped or re-targeted since the start snapshot, with who and when. */
export type ScopeRow = { id: string; krId: string; kind: "added" | "dropped" | "retargeted"; kindLabel: string; title: string; objective: string; change: string; by: P | null; atLabel: string };
/** Overview (AC53): one team in the running period. */
export type TeamReadyRow = { id: string; name: string; krs: number; onPace: number | null; checkedIn: number; plan: string };
/** Close (AC55): a team's close readiness. */
export type ReadinessRow = { id: string; name: string; objectives: number; graded: number; decided: number; retro: boolean; ready: boolean };
/** Planning (AC54): a team's draft, in review and approved counts. */
export type PlanTeam = { id: string; name: string; draft: number; inReview: number; approved: number };
