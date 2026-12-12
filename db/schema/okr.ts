import { sqliteTable, text, real, integer, index, uniqueIndex, check, type AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { base, units, people } from "./app";
import { pillars, periods } from "./strategy";
import { CHECKIN_STATUSES, KR_FORMATS, DECISIONS, KR_DIRECTIONS, OBJECTIVE_KINDS, COMMENT_KINDS, COMMENT_ON, APPROVAL_STATES, CHANGE_STATES, CHANGE_KINDS, VISIBILITIES, CADENCES, ACCESS_STATES, TEMPLATE_LEVELS, TEMPLATE_STATUSES, TEMPLATE_SOURCES } from "../../lib/domain/enums";

/** An objective of one unit. A team objective can support a company (or parent unit) key result. */
export const objectives = sqliteTable("objectives", {
  ...base(),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  supportsKrId: text("supports_kr_id").references((): AnySQLiteColumn => keyResults.id, { onDelete: "set null" }),
  /** The strategic pillar a company objective serves. */
  pillarId: text("pillar_id").references(() => pillars.id, { onDelete: "set null" }),
  /** The period (quarter) the objective belongs to. Every objective has one; the column is nullable only for old rows. */
  periodId: text("period_id").references(() => periods.id, { onDelete: "cascade" }),
  /** The objective this one was carried over from (previous period). */
  carriedFromId: text("carried_from_id").references((): AnySQLiteColumn => objectives.id, { onDelete: "set null" }),
  /** Close: Done / Carry over / Drop, and one line of what we learned. Graded = decision set. */
  decision: text("decision", { enum: DECISIONS }),
  learning: text("learning").notNull().default(""),
  /** Retrospective per OKR (F10): what worked and what did not (the learning is above). */
  retroWorked: text("retro_worked").notNull().default(""),
  retroNotWorked: text("retro_not_worked").notNull().default(""),
  /** The template it was created from (F17, F23: times used and average score). */
  templateId: text("template_id"),
  kind: text("kind", { enum: OBJECTIVE_KINDS }).notNull().default("committed"),
  /** Why it matters and what done looks like (AC20: concurrent edits are merged). */
  description: text("description").notNull().default(""),
  /** Due date (YYYY-MM-DD) inside its period; null = the period's last day (Timeline, AC28). */
  dueOn: text("due_on"),
  /** Planning (F9): Draft → In review → Approved → Published, and the reviewer's note when changes were requested. */
  approval: text("approval", { enum: APPROVAL_STATES }).notNull().default("published"),
  reviewNote: text("review_note").notNull().default(""),
  /** F9: the reviewers who approved so far (person ids; with the rule "all must approve") and when the review is due (YYYY-MM-DD). */
  approvedBy: text("approved_by", { mode: "json" }).$type<string[]>().notNull().default([]),
  reviewDue: text("review_due"),
  /** F13: people a private or unit-only objective is shared with, and people the owner delegated edit rights to for its cycle. */
  sharedWith: text("shared_with", { mode: "json" }).$type<string[]>().notNull().default([]),
  delegates: text("delegates", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** F2/F5: more key results it supports, next to the main supports link (links are many-to-many). */
  alsoSupports: text("also_supports", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** Peer feedback (AC23): a draft shared with peer teams' leads, who comment but cannot edit. */
  peerFeedback: integer("peer_feedback", { mode: "boolean" }).notNull().default(false),
  /** Co-owners (F2): people who may edit it next to the owner. Tags: free labels for filtering. */
  coOwnerIds: text("co_owner_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** Visibility (F13): private objectives are seen by the owner, leads of the unit and above, and admins; the reason says why. */
  visibility: text("visibility", { enum: VISIBILITIES }).notNull().default("public"),
  privateReason: text("private_reason").notNull().default(""),
  /** Trash (AC16): set when deleted; restorable for 30 days, then purged. */
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("objectives_unit").on(t.unitId), index("objectives_period").on(t.periodId)]);

/** A measurable result under an objective, from start to target. Its current value and status are its latest check-in. */
export const keyResults = sqliteTable("key_results", {
  ...base(),
  objectiveId: text("objective_id").notNull().references(() => objectives.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  /** Trash (design rule 5): set when deleted; restorable for 30 days, then purged by the daily job. */
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  format: text("format", { enum: KR_FORMATS }).notNull().default("count"),
  startValue: real("start_value").notNull().default(0),
  target: real("target").notNull(),
  direction: text("direction", { enum: KR_DIRECTIONS }).notNull().default("increase"),
  /** Due date (YYYY-MM-DD) inside the period; null = the period's end. Cadence: how often it is checked in. */
  dueOn: text("due_on"),
  cadence: text("cadence", { enum: CADENCES }).notNull().default("weekly"),
  /** F23: the template it was created from. */
  templateId: text("template_id"),
  /** 1–3: its share in the objective's progress. */
  weight: integer("weight").notNull().default(1),
  /** Close: an adjusted score (0.0–1.0) and why; null = the calculated score counts. */
  score: real("score"),
  scoreReason: text("score_reason").notNull().default(""),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("key_results_objective").on(t.objectiveId), index("key_results_unit").on(t.unitId)]);

/** People who contribute to a key result besides its owner. */
export const krContributors = sqliteTable("kr_contributors", {
  ...base(),
  keyResultId: text("key_result_id").notNull().references(() => keyResults.id, { onDelete: "cascade" }),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("kr_contributors_kr_person").on(t.keyResultId, t.personId)]);

/** A weekly update on a key result: value, status and a note. `week` is the Monday (YYYY-MM-DD). */
export const checkIns = sqliteTable("check_ins", {
  ...base(),
  keyResultId: text("key_result_id").notNull().references(() => keyResults.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  week: text("week").notNull(),
  value: real("value").notNull(),
  status: text("status", { enum: CHECKIN_STATUSES }).notNull(),
  note: text("note").notNull().default(""),
  /** Confidence 1–10 (High 8–10, Medium 5–7, Low 1–4); null on old rows. */
  confidence: integer("confidence"),
  /** A skipped week: value and status carried from the last check-in; the note holds the reason. */
  skipped: integer("skipped", { mode: "boolean" }).notNull().default(false),
  /** Set when the owner overrode the calculated status: why. Empty = calculated. Clears with the next check-in. */
  overrideReason: text("override_reason").notNull().default(""),
  /** Back-dated check-in (AC6): the day it counts for (YYYY-MM-DD); null = the day it was entered (created_at). */
  effectiveOn: text("effective_on"),
}, (t) => [index("check_ins_kr_week").on(t.keyResultId, t.week)]);

/** Discussion (F18): comments and kudos on objectives, key results and check-ins, and reactions on check-ins. A reply has a parent; resolving closes a thread. */
export const comments = sqliteTable("comments", {
  ...base(),
  on: text("on", { enum: COMMENT_ON }).notNull(),
  entityId: text("entity_id").notNull(),
  kind: text("kind", { enum: COMMENT_KINDS }).notNull().default("comment"),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  parentId: text("parent_id").references((): AnySQLiteColumn => comments.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
}, (t) => [index("comments_entity").on(t.orgId, t.on, t.entityId)]);

/** Access requests (F13): someone asks to see an objective they may not see; an editor grants (shares it) or denies. */
export const accessRequests = sqliteTable("access_requests", {
  ...base(),
  objectiveId: text("objective_id").notNull().references(() => objectives.id, { onDelete: "cascade" }),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  status: text("status", { enum: ACCESS_STATES }).notNull().default("pending"),
  decidedBy: text("decided_by").references(() => people.id, { onDelete: "set null" }),
  decidedAt: integer("decided_at", { mode: "timestamp_ms" }),
}, (t) => [index("access_requests_objective").on(t.objectiveId)]);

/** Change requests (F10): a key result's target change during the period, with a reason. Committed OKRs need the approver; approved changes show as markers on the chart. */
export const changeRequests = sqliteTable("change_requests", {
  ...base(),
  keyResultId: text("key_result_id").notNull().references(() => keyResults.id, { onDelete: "cascade" }),
  before: real("before").notNull(),
  after: real("after").notNull(),
  reason: text("reason").notNull(),
  requestedBy: text("requested_by").references(() => people.id, { onDelete: "set null" }),
  status: text("status", { enum: CHANGE_STATES }).notNull().default("pending"),
  decidedBy: text("decided_by").references(() => people.id, { onDelete: "set null" }),
  decidedAt: integer("decided_at", { mode: "timestamp_ms" }),
  decisionNote: text("decision_note").notNull().default(""),
  /** The date the new target applies from (AC12); the chart marker sits there. Empty = the approval date. */
  effectiveOn: text("effective_on"),
  /** F10: target (before/after), due (dueOn), owner (ownerId), weight (before/after), drop (the key result goes) or add (a new key result waiting for approval). */
  kind: text("kind", { enum: CHANGE_KINDS }).notNull().default("target"),
  /** For due and owner changes: the old and new value as text (a date or a person id). */
  beforeText: text("before_text").notNull().default(""),
  afterText: text("after_text").notNull().default(""),
}, (t) => [index("change_requests_kr").on(t.keyResultId)]);

/** Team retrospective at close (F10): three answers per unit and period. */
export const retros = sqliteTable("retros", {
  ...base(),
  periodId: text("period_id").notNull().references(() => periods.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  worked: text("worked").notNull().default(""),
  notWorked: text("not_worked").notNull().default(""),
  change: text("change").notNull().default(""),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
}, (t) => [uniqueIndex("retros_period_unit").on(t.periodId, t.unitId)]);

/** A suggested edit (F2, AC21): someone without edit rights proposes a new title; the owner accepts or declines. */
export const suggestions = sqliteTable("suggestions", {
  ...base(),
  on: text("on", { enum: ["objective", "kr"] }).notNull(),
  entityId: text("entity_id").notNull(),
  field: text("field").notNull().default("title"),
  value: text("value").notNull(),
  note: text("note").notNull().default(""),
  suggestedBy: text("suggested_by").references(() => people.id, { onDelete: "set null" }),
  status: text("status", { enum: ["pending", "accepted", "declined"] }).notNull().default("pending"),
  decidedBy: text("decided_by").references(() => people.id, { onDelete: "set null" }),
  decidedAt: integer("decided_at", { mode: "timestamp_ms" }),
}, (t) => [index("suggestions_entity").on(t.entityId)]);

/** A unit's health metric (F16): something that must not break, with green and red thresholds; not an OKR, no score. */
export const healthMetrics = sqliteTable("health_metrics", {
  ...base(),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  /** "above" = higher is better (uptime), "below" = lower is better (churn). */
  better: text("better", { enum: ["above", "below"] }).notNull().default("above"),
  green: real("green").notNull(),
  red: real("red").notNull(),
  suffix: text("suffix").notNull().default(""),
  sort: integer("sort").notNull().default(0),
}, (t) => [index("health_metrics_unit").on(t.unitId)]);

/** A weekly value of a health metric (one per week; a new one replaces it). */
export const healthCheckIns = sqliteTable("health_checkins", {
  ...base(),
  metricId: text("metric_id").notNull().references(() => healthMetrics.id, { onDelete: "cascade" }),
  week: text("week").notNull(),
  value: real("value").notNull(),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
}, (t) => [uniqueIndex("health_checkins_week").on(t.metricId, t.week)]);

/** Team planning session (F9, P14): a candidate objective on the ideas board for a unit and period; becomes a draft objective when chosen. */
export const sessionIdeas = sqliteTable("session_ideas", {
  ...base(),
  periodId: text("period_id").notNull().references(() => periods.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  objectiveId: text("objective_id").references(() => objectives.id, { onDelete: "set null" }),
}, (t) => [index("session_ideas_period_unit").on(t.periodId, t.unitId)]);

/** One dot vote on an idea (3 per person per session). */
export const sessionVotes = sqliteTable("session_votes", {
  ...base(),
  ideaId: text("idea_id").notNull().references(() => sessionIdeas.id, { onDelete: "cascade" }),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("session_votes_idea_person").on(t.ideaId, t.personId)]);

/** Confidence poll (F3/F8): each person's 1–10 vote on a draft key result's target. */
export const confidenceVotes = sqliteTable("confidence_votes", {
  ...base(),
  keyResultId: text("key_result_id").notNull().references(() => keyResults.id, { onDelete: "cascade" }),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  value: integer("value").notNull(),
}, (t) => [uniqueIndex("confidence_votes_kr_person").on(t.keyResultId, t.personId)]);

/** The team planning session's shared step timer (F9, P14): which step runs and when it ends. One row per team and period. */
export const sessionTimers = sqliteTable("session_timers", {
  ...base(),
  periodId: text("period_id").notNull().references(() => periods.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  /** The running step; -1 = none yet (the row only holds roles). */
  step: integer("step").notNull(),
  endsAt: integer("ends_at", { mode: "timestamp_ms" }).notNull(),
  /** P14 session roles: the facilitator (besides the team's leads) runs the steps; the scribe keeps the notes. Everyone else present is a participant. */
  facilitatorId: text("facilitator_id").references(() => people.id, { onDelete: "set null" }),
  scribeId: text("scribe_id").references(() => people.id, { onDelete: "set null" }),
  notes: text("notes").notNull().default(""),
}, (t) => [uniqueIndex("session_timers_period_unit").on(t.periodId, t.unitId)]);

/** Where a key result gets its value (F15 data connectors): a URL (JSON or CSV), a Jira query or a Linear filter. Synced daily and on demand; a sync records a check-in. */
export const krSources = sqliteTable("kr_sources", {
  ...base(),
  keyResultId: text("key_result_id").notNull().references(() => keyResults.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["url", "sheets", "jira", "linear", "hubspot", "salesforce", "initiatives"] }).notNull(),
  /** URL, JQL or a Linear filter like "team:ENG label:Q3". */
  query: text("query").notNull(),
  /** URL: a JSON path (data.total) or CSV column; Jira/Linear: "done" (count of done issues) or "percent" (share done). */
  measure: text("measure").notNull().default(""),
  lastValue: real("last_value"),
  lastAt: integer("last_at", { mode: "timestamp_ms" }),
  lastError: text("last_error").notNull().default(""),
  /** The last successful sync (F15): after 7 days of failures the value is marked stale. */
  lastOkAt: integer("last_ok_at", { mode: "timestamp_ms" }),
}, (t) => [uniqueIndex("kr_sources_kr").on(t.keyResultId)]);

/** An initiative (F4): the work that should move one or more key results. Keeps its own status; never sets a key result's progress
 *  unless that key result's source is "initiatives". Task counts are calculated from `tasks` (F19); the typed count columns are no longer used. */
export const initiatives = sqliteTable("initiatives", {
  ...base(),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  brief: text("brief").notNull().default(""),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  status: text("status", { enum: ["not_started", "in_progress", "blocked", "done"] }).notNull().default("not_started"),
  plannedHours: real("planned_hours").notNull().default(0),
  spentHours: real("spent_hours").notNull().default(0),
  milestone: text("milestone").notNull().default(""),
  milestoneDate: text("milestone_date"),
  /** F23: the template it was created from. */
  templateId: text("template_id"),
  /** Trash (design rule 5): set when deleted; restorable for 30 days, then purged by the daily job. */
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
}, (t) => [index("initiatives_unit").on(t.orgId, t.unitId)]);

/** A task (F19): light work with exactly one parent, an initiative or a key result (small actions). Counts on initiatives are calculated from these. */
export const tasks = sqliteTable("tasks", {
  ...base(),
  initiativeId: text("initiative_id").references(() => initiatives.id, { onDelete: "cascade" }),
  keyResultId: text("key_result_id").references(() => keyResults.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  dueOn: text("due_on"),
  status: text("status", { enum: ["todo", "doing", "blocked", "done"] }).notNull().default("todo"),
  blockedReason: text("blocked_reason").notNull().default(""),
  sort: integer("sort").notNull().default(0),
  /** F23: the template it was created from. */
  templateId: text("template_id"),
}, (t) => [index("tasks_initiative").on(t.orgId, t.initiativeId), index("tasks_kr").on(t.orgId, t.keyResultId),
  // AC57: exactly one parent, an initiative or a key result; the database refuses anything else.
  check("tasks_one_parent", sql`(${t.initiativeId} IS NULL) <> (${t.keyResultId} IS NULL)`)]);

/** People who joined a task (F19 "Work together"). Tracked. */
export const taskCollaborators = sqliteTable("task_collaborators", {
  ...base(),
  taskId: text("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("task_collaborators_pair").on(t.taskId, t.personId)]);

/**
 * A help request (F19): the one way to ask for help, to a person or a team, about a key result, initiative or task.
 * Replaces Follow-up asks and F5 dependencies. Open → Accepted → Done, or Declined (reason) or Withdrawn (by the asker).
 */
export const helpRequests = sqliteTable("help_requests", {
  ...base(),
  fromPersonId: text("from_person_id").references(() => people.id, { onDelete: "set null" }),
  toPersonId: text("to_person_id").references(() => people.id, { onDelete: "cascade" }),
  toUnitId: text("to_unit_id").references(() => units.id, { onDelete: "cascade" }),
  keyResultId: text("key_result_id").references(() => keyResults.id, { onDelete: "cascade" }),
  initiativeId: text("initiative_id").references(() => initiatives.id, { onDelete: "cascade" }),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  dueOn: text("due_on"),
  status: text("status", { enum: ["open", "accepted", "done", "declined", "withdrawn"] }).notNull().default("open"),
  acceptedById: text("accepted_by_id").references(() => people.id, { onDelete: "set null" }),
  declineReason: text("decline_reason").notNull().default(""),
  /** AC92: when the receiving team's lead was reminded (once), after 3 working days open. */
  remindedAt: integer("reminded_at", { mode: "timestamp_ms" }),
  /** F19 Offer help: someone outside the addressee offered to help; the asker may accept the offer. */
  offeredById: text("offered_by_id").references(() => people.id, { onDelete: "set null" }),
}, (t) => [index("help_requests_to_unit").on(t.orgId, t.toUnitId), index("help_requests_to_person").on(t.orgId, t.toPersonId),
  check("help_requests_one_to", sql`(${t.toPersonId} IS NULL) <> (${t.toUnitId} IS NULL)`),
  check("help_requests_one_about", sql`((${t.keyResultId} IS NOT NULL) + (${t.initiativeId} IS NOT NULL) + (${t.taskId} IS NOT NULL)) = 1`)]);

/** A contributing team on an initiative (F20, AC74): the team, its contact and what it delivers. Added and removed by the initiative owner or the owning team's lead; tracked. */
export const initiativeTeams = sqliteTable("initiative_teams", {
  ...base(),
  initiativeId: text("initiative_id").notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  contactId: text("contact_id").references(() => people.id, { onDelete: "set null" }),
  delivers: text("delivers").notNull().default(""),
}, (t) => [uniqueIndex("initiative_teams_pair").on(t.initiativeId, t.unitId), index("initiative_teams_unit").on(t.orgId, t.unitId)]);

/** An initiative update (F19, AC66): a short note by the initiative's people, with any help needed. Edited or deleted by its author; tracked. */
export const initiativeUpdates = sqliteTable("initiative_updates", {
  ...base(),
  initiativeId: text("initiative_id").notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  text: text("text").notNull(),
  helpNeeded: text("help_needed").notNull().default(""),
}, (t) => [index("initiative_updates_initiative").on(t.orgId, t.initiativeId)]);

/** Which initiatives serve which key result (many to many), with a weight for the "initiatives" progress source. */
export const krInitiatives = sqliteTable("kr_initiatives", {
  ...base(),
  keyResultId: text("key_result_id").notNull().references(() => keyResults.id, { onDelete: "cascade" }),
  initiativeId: text("initiative_id").notNull().references(() => initiatives.id, { onDelete: "cascade" }),
  weight: real("weight").notNull().default(1),
}, (t) => [uniqueIndex("kr_initiatives_pair").on(t.keyResultId, t.initiativeId)]);

/** A team's share of a shared key result (F3, AC22): its own target; the key result's value is the sum of the shares' latest values. */
export const krShares = sqliteTable("kr_shares", {
  ...base(),
  keyResultId: text("key_result_id").notNull().references(() => keyResults.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  target: real("target").notNull(),
}, (t) => [uniqueIndex("kr_shares_kr_unit").on(t.keyResultId, t.unitId)]);

/** A share's weekly check-in (one per share and week; a second one replaces the first). */
export const shareCheckIns = sqliteTable("share_check_ins", {
  ...base(),
  shareId: text("share_id").notNull().references(() => krShares.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => people.id, { onDelete: "set null" }),
  week: text("week").notNull(),
  value: real("value").notNull(),
  confidence: integer("confidence"),
  note: text("note").notNull().default(""),
}, (t) => [index("share_check_ins_share_week").on(t.shareId, t.week)]);

/** Following an objective (F12): it shows in the person's weekly digest. */
export const follows = sqliteTable("follows", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  objectiveId: text("objective_id").notNull().references(() => objectives.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("follows_person_objective").on(t.personId, t.objectiveId)]);

/** Home visits (F21, AC85): when a person last opened a Home tab ("company", "me" or "team:<unit id>"). `seenAt` is the latest open;
 *  `sinceAt` starts What changed (null = first visit: the last 7 days). Bookkeeping, not tracked in the history log. */
export const homeVisits = sqliteTable("home_visits", {
  ...base(),
  personId: text("person_id").notNull().references(() => people.id, { onDelete: "cascade" }),
  tab: text("tab").notNull(),
  seenAt: integer("seen_at", { mode: "timestamp_ms" }).notNull(),
  sinceAt: integer("since_at", { mode: "timestamp_ms" }),
}, (t) => [uniqueIndex("home_visits_person_tab").on(t.personId, t.tab)]);

/** A saved report (F11): a Reports tab with its filters (the query string), private to its owner or shared with the organisation. */
export const savedReports = sqliteTable("saved_reports", {
  ...base(),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  query: text("query").notNull(),
  shared: integer("shared", { mode: "boolean" }).notNull().default(false),
  /** F11: email the report to its owner every week (with the Monday digest). */
  emailWeekly: integer("email_weekly", { mode: "boolean" }).notNull().default(false),
});

/** F11: an event on a date ("price change") that shows as a marker on every progress chart for that scope (a unit and the units under it; null = everywhere). */
export const annotations = sqliteTable("annotations", {
  ...base(),
  unitId: text("unit_id").references(() => units.id, { onDelete: "cascade" }),
  on: text("on").notNull(),
  label: text("label").notNull(),
});

/** A template (F17, F23) at one of four levels: an objective with its tree, a key result with its initiatives, an initiative with
 *  its tasks, or a task. Fill-in fields are written as [name] in titles and descriptions. Altely's library is copied into every org
 *  (source "altely"); company templates are published by admins; a person's own drafts are theirs. Tracked. */
export const templates = sqliteTable("templates", {
  ...base(),
  level: text("level", { enum: TEMPLATE_LEVELS }).notNull().default("objective"),
  name: text("name").notNull(),
  /** Function (sales, product, …) and priority type (F17 filters). */
  fn: text("fn").notNull().default(""),
  priority: text("priority").notNull().default(""),
  description: text("description").notNull().default(""),
  fields: text("fields", { mode: "json" }).$type<{ name: string; label: string; default?: string; required?: boolean }[]>().notNull().default([]),
  status: text("status", { enum: TEMPLATE_STATUSES }).notNull().default("draft"),
  source: text("source", { enum: TEMPLATE_SOURCES }).notNull().default("company"),
  ownerId: text("owner_id").references(() => people.id, { onDelete: "set null" }),
  coAuthorIds: text("co_author_ids", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** Save as template (F23): the object it was made from. */
  createdFromType: text("created_from_type"),
  createdFromId: text("created_from_id"),
}, (t) => [index("templates_org_level").on(t.orgId, t.level)]);

/** The tree a template creates (F23). The root item has no parent; titles and descriptions may hold [field] placeholders. */
export const templateItems = sqliteTable("template_items", {
  ...base(),
  templateId: text("template_id").notNull().references(() => templates.id, { onDelete: "cascade" }),
  parentId: text("parent_id").references((): AnySQLiteColumn => templateItems.id, { onDelete: "cascade" }),
  level: text("level", { enum: TEMPLATE_LEVELS }).notNull(),
  sort: integer("sort").notNull().default(0),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  /** Key results: metric type, direction, unit and a suggested target (baselines stay blank). */
  format: text("format", { enum: KR_FORMATS }),
  direction: text("direction", { enum: KR_DIRECTIONS }),
  unit: text("unit").notNull().default(""),
  target: real("target"),
}, (t) => [index("template_items_template").on(t.templateId)]);

/** One use of a template (F23): times used, average final score and Recent templates in the New menu. Undo removes it with the items. */
export const templateUses = sqliteTable("template_uses", {
  ...base(),
  templateId: text("template_id").notNull().references(() => templates.id, { onDelete: "cascade" }),
  personId: text("person_id").references(() => people.id, { onDelete: "set null" }),
  objectType: text("object_type", { enum: TEMPLATE_LEVELS }).notNull(),
  objectId: text("object_id").notNull(),
  values: text("values", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
}, (t) => [index("template_uses_template").on(t.templateId), index("template_uses_person").on(t.orgId, t.personId)]);

/** A published mid-cycle review (F10, AC24): the summary as it was published; board viewers see these, not the live draft. */
export const publishedReviews = sqliteTable("published_reviews", {
  ...base(),
  periodId: text("period_id").notNull().references(() => periods.id, { onDelete: "cascade" }),
  moved: text("moved", { mode: "json" }).$type<string[]>().notNull().default([]),
  atRisk: text("at_risk", { mode: "json" }).$type<string[]>().notNull().default([]),
  decisions: text("decisions", { mode: "json" }).$type<string[]>().notNull().default([]),
  publishedBy: text("published_by").references(() => people.id, { onDelete: "set null" }),
  /** F10: Draft → Scheduled → Held → Published. Board viewers see published only. */
  state: text("state", { enum: ["draft", "scheduled", "held", "published"] }).notNull().default("published"),
  scheduledOn: text("scheduled_on"),
  /** F10: each decision is Open or Done, with an owner and a due date (same order as `decisions`). */
  items: text("items", { mode: "json" }).$type<{ ownerId: string | null; dueOn: string | null; done: boolean }[]>().notNull().default([]),
  /** F10 live review: who captures the decisions. */
  scribeId: text("scribe_id").references(() => people.id, { onDelete: "set null" }),
  /** F10 live review: the agenda item whose timer runs, and when it ends (shared with everyone in the review). */
  timerItem: integer("timer_item"),
  timerEndsAt: integer("timer_ends_at", { mode: "timestamp_ms" }),
}, (t) => [index("published_reviews_period").on(t.periodId)]);

/** F13: an anonymous, read-only link to the company board pack. Only a hash of the token is stored; it stops on `expires_on` or when revoked. */
export const shareLinks = sqliteTable("share_links", {
  ...base(),
  tokenHash: text("token_hash").notNull().unique(),
  label: text("label").notNull().default(""),
  expiresOn: text("expires_on").notNull(),
  revoked: integer("revoked", { mode: "boolean" }).notNull().default(false),
});

/** A submitted team planning session (AC25): its ideas with their votes and what became of each, kept with the session. */
export const sessionRecords = sqliteTable("session_records", {
  ...base(),
  periodId: text("period_id").notNull().references(() => periods.id, { onDelete: "cascade" }),
  unitId: text("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  submittedBy: text("submitted_by").references(() => people.id, { onDelete: "set null" }),
  ideas: text("ideas", { mode: "json" }).$type<{ title: string; votes: number; objectiveId: string | null }[]>().notNull().default([]),
}, (t) => [index("session_records_period_unit").on(t.periodId, t.unitId)]);

/** A snapshot of a period's objectives and key results (F1, AC52), taken when the period becomes current ("start") and when it closes ("close").
 *  Never edited: scope change since start (added, dropped, re-targeted) is measured against the start snapshot. */
export type SnapshotItem = { objectiveId: string; title: string; unitId: string; ownerId: string | null; approval: string; kind: string;
  krs: { id: string; title: string; ownerId: string | null; target: number; startValue: number; weight: number; direction: string }[] };
export const periodSnapshots = sqliteTable("period_snapshots", {
  ...base(),
  periodId: text("period_id").notNull().references(() => periods.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["start", "close"] }).notNull(),
  items: text("items", { mode: "json" }).$type<SnapshotItem[]>().notNull().default([]),
}, (t) => [index("period_snapshots_period").on(t.periodId, t.kind)]);
