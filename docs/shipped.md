# Features

The product is rebuilt one feature at a time. Each entry: date, what it does, what was left out on purpose.

## 0. Foundation (2026-12-09)
- Public pages: landing, sign in, sign up, forgot / reset password, verify email, invite.
- App shell (icon rail, section sidebar, top bar with unit switch and person menu) and an empty Home.
- Settings › Organization: units (structure, departments, teams) and users: add, invite, import CSV, change role / home unit, delete, all with Undo.
- Demo organisation Northwind Group with roles, 15 people and 13 units; no other data.
- Left out: everything else from v1 (strategy, plans, work, meetings, governance, maps, lab). It is on the `archive/v1` branch.

## 1. UI system v1 (2026-12-09)
- Tokens in two layers (primitives → semantic). Tailwind is reset to our scales only: 6 type sizes, a 4 px spacing grid, 3 radii + full, 2 shadows, 2 animation durations.
- Every component snapped to the scales: 20 font sizes became 6, and leftover feature tokens were removed. Controls take variants only.
- Templates: ListPage, ListBox (table / board / cards + search, filters) and DetailDrawer. Settings › Organization uses them; people and units open in the drawer.
- Enforced by the `design/tokens` lint rule. A `/<org>/dev/ui` catalogue with a screenshot baseline.
- Left out: FormPage and OverviewPage templates (built with the first feature that needs them), a restyle, Storybook and Figma, dark mode, mobile.

## 2. Home v1: Company, My team, Me (2026-12-09)
- Data: objectives (per unit, can support a key result above), key results (owner, contributors, start, target, format) and weekly check-ins (value, status, note). Read-only; the Northwind seed has 10 objectives, 22 key results and 8 weeks of check-ins ending this week.
- Rules in `lib/domain/okr.ts` (unit-tested): progress = (current − start) / (target − start), capped 0–100; net confidence = (on track − off track) / all × 100 from each key result's latest check-in; rollups include sub-units; "due" = an owned key result with no check-in this week.
- Company: four answer tiles (are we on track, what needs me, what moved, what needs a look), confidence over 8 weeks, key result health (each status filters the key result list), departments with members, confidence and progress.
- My team (the viewer's home unit): header with people, lead, confidence and progress; our OKRs with what they support; members with owns / contributes and done / due; this week's check-ins.
- Me: check-ins due this week and my key results (owned or contributing).
- Any key result opens in the drawer with its check-in history.
- UI system: OverviewPage template; AnswerTile, WeekBars, HealthDonut, ConfidenceRing, MemberRow, FeedItem in the catalogue; chart tokens. ListBox can start with filters and leave the drawer to the page.
- The demo stays current: a weekly job (Vercel cron, Mondays 03:00 UTC, `/api/cron/reseed-demo`, needs `CRON_SECRET`) rebuilds Northwind so its check-ins end in the current week. Changes made in the demo reset weekly.
- Polish to match the mockups (same day): tab titles with a person · date · week kicker; Company counts only company-level key results; tiles with a tone edge, a sentence and a link; values on every confidence bar; teams as lines; OBJ and supports chips, status marks and feed sentences on My team.
- Left out: editing OKRs and check-ins, asks between teams, replies / reactions / mentions / wins, the written read, Ask Betelos and search, the team round button, the Updates / Asks / Wins switch, the new rail labels.

## 3. Team view: one tree, OKRs ⇄ Members (2026-12-09)
- Home › My team shows the team's key results as a tree table, full width, with a switch: OKRs (objective → key results, with what the objective supports) or Members (person → the key results they own or contribute to, with done / due).
- Columns: name with OBJ / KR chips, value, owner, status, progress, last check-in. Rows fold with the chevron or ← →; key result rows open the drawer.
- UI system: DataTable takes `tree` (parent per row; depth, toggle and hidden rows from `components/betelos/tree.ts`, unit-tested); a tree example in the catalogue. The separate Members box on My team is gone (the Members grouping replaces it); This week moved under the tree.
- Left out: editing in the tree (Enter / Tab / `/`, reorder), pillars, initiatives and tasks, owner / level / quarter filters, Columns / Map / Timeline, zooming into a branch, a separate Teams page.

## 4. Strategy › Foundation and Execution › Outline (2026-12-09)
- Data: `strategies` (one per org: purpose, ambition, horizon, current period with start and length in weeks, next review, owner, published date, how we work) and `pillars` (title, owner, colour 1–4). Company objectives point at a pillar (`objectives.pillar_id`). Migration `0002_strategy`. The Northwind seed maps its four company objectives to the pillars from the mockup and places the current period so this week is week 10 of 13.
- Strategy › Foundation (read-only): purpose and ambition, four pillar cards (owner, objectives, key results with status and value of target; key results open the drawer), how we work, the strategy period with a Published chip.
- Execution › Outline (the first OKR view; Kanban, Heat map, Map… come later as tabs): objectives → key results as a tree for my teams (default), the whole organisation or one unit and everything under it (`?scope=`). Columns: objective / key result with unit and what it supports, progress (value of target, coloured), people, last check-in (day · note). Search and a status filter keep the parents of what matches.
- The key result drawer shows a trend: value by week of the current period against a dashed ideal path from start to target (`lib/domain/strategy.ts`, unit-tested).
- Several teams: My team gets a team picker (`?team=`) when the viewer is a member of more than one unit; home unit first.
- UI system: TrendLine and PillarCard in the catalogue; pillar and ideal-path colour tokens; ListBox takes `tree` (and `opens` for which rows open the drawer); UnitPicker can drive any query key; the drawer body is keyboard-scrollable.
- Left out: follow-ups, asks, conversation, check-in / ask / add follow-up buttons, editing, Share, Discussion, History and Company OKRs tabs, readers, saved views, quarters, other Execution views, drawer prev / next, a Teams settings screen (next feature).

## 5. Teams v1: who is in a team (2026-12-09)
- Units are teams for now (no new tables). Settings › Organization › Teams lists every unit with members (plus teams and companies), in org-chart order, with member avatars.
- A team opens in the drawer with two tabs. Overview: type, part of, lead, headcount, the company key results its objectives support (each opens that key result) and its OKR counts. Members: lead, members and contributors (people who own or help on the team's key results without being members), with owns / with counts and the other units they are in.
- Rules in `lib/domain/teams.ts` (unit-tested). Existing unit editing and delete stay as they were.
- Left out: cross-team and project teams with end dates, badges, role dropdowns, Add people, New team, team round, channel, visibility, a left-list / right-panel layout, new rail modules and renamed Settings tabs, "About this screen".

## 6. Check-ins: the first OKR write (2026-12-09)
- The owner and contributors of a key result can check in from its drawer (Home, Outline, Strategy, Teams): value, status and one sentence (max 280 characters). Others don't see the button (`canCheckIn` in `lib/domain/permissions.ts`, unit-tested; checked again by the server action).
- One check-in per key result per week: a second one in the same week replaces the first ("Update this week's check-in"). Writes go through `writeWithEvents` (check-ins are a tracked table), with a toast and Undo. Zod validates the input.
- Everything that reads check-ins moves with it: due lists, status, progress, the trend, confidence, the feed.
- The drawer no longer closes when you click in a toast (so Undo keeps the drawer open).
- In the demo, check-ins made by visitors stay until the weekly re-seed.
- Left out: editing or deleting past check-ins, confidence as a separate number, comments and reactions, asks, reminders and notifications, check-ins by admins on behalf of others, bulk check-in.

## 7. Polish to the Strategy and Outline mockups (2026-12-09)
- Foundation: the four pillars side by side under purpose and ambition (with a PILLAR kicker); How we work and the strategy period below. Key result titles wrap in the narrower cards.
- Outline: the views tab row shows even with one view (ListPage `keepTabs`); progress reads "€0.5m / €1.2m".
- Key result drawer: previous / next buttons (DetailDrawer `nav`), owner / with / objective fields, and a summary with the value, bar, status and last check-in above the trend.
- Left out: Group: team, quarters, saved views, Share view, the Follow-up column, asks, conversation, Discussion and the readers line.

## 8. Follow-ups and asks v1 (2026-12-09)
- One `follow_ups` table (migration `0003_follow_ups`): per key result, an action (someone does it) or an ask (another team helps), with text (max 200), owner (doer or asker), asked team, due day and status (actions open / done; asks open / accepted / done).
- Key result drawer: a Follow-up section lists actions (checkbox, owner, due) and asks (team, status chip, Accept / Done). The owner and contributors get Add follow-up and Ask for help (inline forms). Every write has a toast with Undo.
- Rules in `lib/domain/followUps.ts` (unit-tested): owner and contributors add; the action's owner or the KR owner ticks an action done; a member or lead of the asked team accepts an ask and marks it done; overdue = past its due day and not done.
- Outline gets a Follow-up column ("1 ask · 1 action", red with "Overdue"). Home › My team gets an "Asks to us" box with Accept, each ask linking to its key result.
- Demo seed: follow-ups on the German key results, including one overdue ask to Security Operations.
- Left out: notifications and email, comments on asks, decline / reassign, edit / delete, a Follow-up rail module, reminders, conversation.

## 9. Create and edit OKRs v1 (2026-12-09)
- New objective (Outline header and Home › My team): team, title (max 120), owner, the key result it supports, and a pillar for company objectives. The new objective opens in its drawer.
- Objective drawer (`?open=obj:<id>`; objective rows in the Outline and My team open it): owner, what it supports (opens that key result), pillar, its key results; Edit, Add key result and Delete.
- Key result form (Add key result, and Edit in the key result drawer): title, owner, contributors, format (number / € / % / minutes), start and target. Past check-ins stay when the target changes; progress follows.
- Delete asks first and says what goes with it ("1 key result and 7 check-ins"); Undo brings back the key results, check-ins, contributors, follow-ups and links from objectives that supported them.
- Rules in `lib/domain/okrEdit.ts` (unit-tested): admins and the team's leads create objectives in that team; they and the objective's owner edit and delete it and its key results. Server actions in `lib/db/okrEditActions.ts` check again, with Zod and `writeWithEvents`.
- UI system: ListBox `kind` can be per row (objectives and key results in one tree).
- Left out: reordering, moving to another team, drafts or approval, periods and quarters, templates and suggestions, bulk import, editing past check-ins.

## 10. Ask notifications v1 (2026-12-10)
- Email (Brevo, `lib/db/mail.ts` `sendAskMail`) when an ask is sent (to the asked team's Lead), accepted and done (both to the asker). The link opens the key result's drawer: the lead lands on My team for that team, the asker on Me.
- Rules in `lib/domain/askMail.ts` (unit-tested): never to the person who did it, only active people with an email address; never in the demo organisation. Mails go out after the response (`after()`), so a mail problem never blocks or undoes the write; failures are logged.
- Fix on the way: a unit's Lead (the Lead field on the team) now counts as its lead for permissions and My team, not only members with a leader role. Without it, the lead who got the email could not accept the ask.
- e2e: in a new private org, an ask emails the team lead; the lead opens the link, accepts, and the asker gets the "accepted" email.
- Left out: actions, opt-out and settings, digests, an in-app bell, reminders for overdue asks, a mail when an ask is undone.

## 11. Execution views + Kanban v1 (2026-12-10)
- Execution has view tabs: Outline and Kanban. The scope (my teams, whole organisation, one unit) stays when switching tabs (PageTabs keeps `?scope=`).
- Kanban: the key results in scope in four columns, No check-in, On track, At risk, Off track (`BOARD_COLUMNS` / `boardColumn` in `lib/domain/okr.ts`, unit-tested). Cards show the team, title, value / target, last check-in, progress, people and follow-ups; they open the key result drawer. Search and a team filter above. A check-in moves the card; Undo moves it back.
- UI system: ListBox can start in a view and hide the view switch (`view`, `only`), for a page tab that is a board.
- Left out: dragging cards (status comes from check-ins), swimlanes, objective cards, Heat map / Canvas / Map / Plan map / History tabs, saved views, Group by.

## 12. Strategy tabs v1: Company OKRs (2026-12-10)
- Strategy has tabs: Foundation | Company OKRs. Company OKRs lists the top unit's objectives grouped by pillar (one box per pillar, in pillar order; objectives without a pillar under "No pillar"), as the same tree as Outline (progress, people, follow-up, last check-in). Each objective shows "Supported by N team objectives". Rows open the same drawers; New objective for admins.
- `supportCount` / `byPillar` in `lib/domain/strategy.ts` (unit-tested); `companyOkrs(ctx)` in `lib/db/strategy.ts`. OutlineTree takes `boxKey` and `title`.
- Left out: History (comes with Quarters), Discussion, Share, Edit strategy, Readers.

## 13. Quarters + History v1 (2026-12-10)
- New `periods` table (label, first Monday, weeks, state closed | current | next) and `objectives.period_id`. Migration `0004_periods` moves each org's period from `strategies` into `periods` and puts existing objectives in it; the period columns leave `strategies`.
- Period picker (`?period=`, shown when there is more than one period) on Outline, Kanban, Company OKRs and every Home tab. A closed period is judged at its last week and is read-only: a note says so, and there are no check-ins, follow-up changes or edits. Server actions enforce this too. Check-ins go into the current period only. The next period can be planned: New objective puts objectives into the period on screen.
- Strategy › History: one box per closed period with progress, on track / at risk / off track, counts and its company objectives (each opens its drawer), plus Open in Outline.
- Settings › Organization › Periods: every period with its dates, state and objective count. Admins can Start next period (it asks first): the current period closes, the next one becomes current, and a new next period follows. The toast has Undo.
- Rules in `lib/domain/periods.ts` (unit-tested): pickPeriod, evalWeek, isOpen, takesCheckIns, nextLabel, startNext. Demo: Q1 FY27 (closed, with 13 weeks of check-ins), Q2 FY27 (current) and Q3 FY27 (next, empty).
- Left out: carry-over of unfinished objectives, editing period dates or labels, automatic close on the end date, period retrospectives or notes, comparing periods.

## 14. Follow-up page v1 (2026-12-10)
- New rail module Follow-up with tabs For me and All. One table of actions and asks on the current period's key results: the item and its key result, team (asker → asked team), owner, due day (red when overdue), status, and Accept / Done in the row (toast with Undo). Rows open the key result drawer.
- For me lists my open actions, open asks to my teams and open asks I sent. All lists everyone's, done items last. Order: overdue first, then by due day. Search, plus filters for type, team, status (including Overdue) and, on For me, why it is mine.
- The rail icon and sidebar show my overdue count ("1 overdue"), using a new alert-with-text badge form (`!key|ui.string`).
- Rules `whyMine` / `followOrder` in `lib/domain/followUps.ts` (unit-tested). ListBox takes `openKey`, so a row can open another item. No schema change.
- Left out: editing or deleting follow-ups, decline / reassign, comments, past periods, digests and reminders.

## 15. Rebrand to Altely (2026-12-10)
- The product is now Altely, following OKR spec v6/v7. Changed: the app name (page titles, landing, sign-in and sign-up, email sender and subjects), the peak logo (Logo component: `light` on white tiles, `navy` on the accent tile) in the rail and site header, a favicon (`app/icon.svg`), the catalogue (new Logo box, baseline updated), README and CLAUDE.md.
- The name is now fixed in `lib/config.ts`; the `NEXT_PUBLIC_APP_NAME` and `EMAIL_FROM_NAME` overrides are gone, so an old value in Vercel can no longer bring "Betelos" back.
- Left out: the Vercel URL, the repository, folder and package names, the `betelos.error` log tag and the cookie names (all internal; renaming them would break links or sessions). Colours are unchanged.

## 16. Carry-over v1 (2026-12-10)
- People who can edit an objective in the current period see "Carry over to <next period>" in its drawer. After a confirm, the objective is copied into the next period with only its unfinished key results; each starts at its latest value with the same target, owner and contributors. The toast has Undo.
- The original stays as history and shows "Carried over to Q3 FY27". The copy shows "Carried over from Q2 FY27" (new column `objectives.carried_from_id`, migration `0005_carry_over`). An objective can be carried once.
- `canCarry` / `carriedKrs` in `lib/domain/carryOver.ts` (unit-tested). e2e: carry, Undo, carry again, find the copy in the next period, delete it.
- Spec v7 (F1/F10) places carry-over in the quarter close as one decision (Done / Carry over / Drop). The close step can call the same action later.
- Left out: carrying a whole team at once, picking key results, carrying from closed periods, copying "supports" links (they must be set again).

## 17. Close and grade v1 (2026-12-10)
- New Execution tab, Close: the current period's objectives (with the scope picker) and how many are graded. Grade opens a form with each key result's final value and a calculated score (progress as 0.0–1.0, red / amber / green). The owner or a team lead can change a score, but a changed score needs a reason.
- Each objective gets a decision (Done / Carry over / Drop) and one line of what we learned. Carry over runs the existing carry-over in the same save. Every save shows a toast with Undo.
- History shows final scores per objective and per period, plus the decision. Start next period warns (does not block) when objectives in the current period are ungraded.
- New columns `key_results.score`, `score_reason`, `objectives.decision`, `learning` (migration `0006_grading`); a score is stored only when it differs from the calculated one. The demo's Q1 history is graded.
- Rules in `lib/domain/grading.ts` (unit-tested). e2e: grade with an adjusted score and reason, Undo; History shows scores and decisions.
- Left out: a separate Closing state, team retrospective, confidence accuracy, team-lead confirmation, mid-cycle review, PDF export.

## 18–20. Check-ins, key result rules and calculated status v2 (2026-12-10)
Slices 18–20 of `docs/features/okr/tasks.md` (spec F2, F3, F6, F7).
- **Check-in:**
  - confidence 1–10 is required (High 8–10, Medium 5–7, Low 1–4);
  - the form shows the last value and the value expected now;
  - "No change" keeps the value;
  - "Skip this week" needs a reason and keeps value and status;
  - history shows confidence and "Skipped";
  - a drop of 3+ points in a week shows a "Confidence drop" chip on the key result.
- **Calculated status:** the gap between progress and the expected straight line decides it (on ≥ −10, at risk −10 to −25 or confidence ≤ 4, off below −25; a met target is on track). It is stored with the check-in. The owner can override it with a reason. The chip then shows "· override" with the reason as its title, and the override clears with the next check-in (AC7, AC8).
- **Key results:**
  - direction Increase / Decrease / Stay above / Stay below, and the target must fit the direction;
  - weight 1–3 (objective and unit progress are weighted averages);
  - the start value locks at the first check-in, with a lock note and date (AC4).
- **Objectives:** type Committed or Aspirational (shown in the drawer, kept on carry-over).
- **Data:** migrations `0007_checkin_confidence`, `0008_kr_rules` (backfills decrease where target < start), `0009_checkin_override`. Rules `confidenceBand`, `confidenceDrop`, `calcStatus`, `expectedPct`, `targetError`, `baselineLocked` are unit-tested.
- **Left out:**
  - the in-app alert to the team lead on a confidence drop (AC9; comes with the inbox, slice 21);
  - "within range" and milestone key results;
  - back-dated check-ins;
  - Submit all for several key results;
  - logging target changes with a reason (slice 28);
  - org settings for the 10 / 25 thresholds.

## 21. Notifications inbox and reminders v1 (2026-12-10)
Slice 21 of `docs/features/okr/tasks.md` (spec F12, AC9, AC18).
- **Inbox:** a new rail module, Inbox, with a red unread badge ("2 new" in the sidebar). It lists my notifications, newest first, with unread in bold. You can search and filter read / unread. Open marks an item read and goes to it. Mark all read has Undo.
- **Triggers:**
  - confidence drop of 3+ points → the team lead (AC9);
  - a key result turned At risk or Off track → objective owner, key result owner and team lead;
  - an ask for help → the asked team's lead (alongside the existing email);
  - never to the person who caused it.
- **Reminders:** a daily job (`/api/cron/reminders`, weekdays 08:00 UTC, needs `CRON_SECRET`).
  - Friday: "check-in due" to owners with key results not checked in this week.
  - Monday: "check-in missed" to owners who missed last week; after two misses in a row the team lead is told (AC18).
  - These go in-app and by email (no email in the demo). Never at weekends.
- **Settings tab:** mute any trigger except asks addressed to you. Saving has Undo.
- **Data:**
  - new table `notifications` (migration `0010_notifications`);
  - mutes are stored in `user_prefs` (`notify.muted`);
  - the demo seeds a few items for Tor L. and Paul W.;
  - rules `isMuted`, `dueReminders`, `missedReminders`, `worsened` are unit-tested.
- **Left out:**
  - the inbox lives in the rail, not the top bar;
  - per-user time zones and quiet hours (UTC for now);
  - weekly and leadership digests;
  - Slack / Teams;
  - mention and review notifications (they come with discussion, slice 22, and approval, slice 26);
  - grouping by object.

## 22. Discussion and kudos v1 (2026-12-10)
Slice 22 of `docs/features/okr/tasks.md` (spec F18; collaboration part of every feature).
- **Discussion on objectives and key results** (in their drawers):
  - threads with replies; Resolve / Reopen; resolved threads fold to one line;
  - an open-thread count;
  - anyone in the org can comment;
  - `@Name` mentions notify the person (inbox, "Mention"), and the owner is told of new comments.
- **Check-ins:** reactions 👍 🎉 👀 with counts (mine pressed), and a small thread per check-in ("Comment").
- **Kudos:** "Give kudos" on a key result that reached its target. It posts to the discussion and to the team's "This week" feed, and tells the owner.
- Every post, reply, resolve, reaction and kudos shows a toast with Undo.
- **Data:** table `comments` (kind comment / kudos / reaction, on objective / kr / check_in, reply parent, resolved; migration `0011_comments`). The demo has a thread on Hamburg partners signed. Rules `mentions`, `threads`, `reactionCounts`, `canKudos` are unit-tested.
- **Left out:**
  - suggested edits (slice 31);
  - editing or deleting a comment (Undo covers mistakes);
  - mention autocomplete;
  - an unanswered-questions count per team;
  - Slack / Teams posting;
  - live presence.

## 23. History and Compare (2026-12-10)
Slice 23 of `docs/features/okr/tasks.md` (spec F14, AC14).
- **History tab** in the objective and key result drawers (next to Overview):
  - one timeline, newest first, of check-ins (week, value, status, confidence, note), changes (field, before → after) and comments, replies and kudos;
  - each line shows who and when; a "Show" filter limits it to check-ins, changes or comments;
  - an objective's history includes its key results, each line naming its key result.
- **Reports › Compare** (new Reports module in the rail):
  - every key result of the current period on two dates: value and status on each date, the change in progress points and the check-ins in between;
  - search, a "Moved" filter (status changed, up, down, no change), and rows open the key result drawer;
  - below the table, the edits to objectives and key results between the dates, with before and after, who made them and when;
  - the dates are in the link (`reports?tab=compare&from=…&to=…`) so a comparison can be shared; the default is period start to today.
- **Data:** reads the existing `events` table (written by every tracked change), plus check-ins and comments; no migration. The demo has three past edits. Rules `timeline`, `compareRange`, `stateAt`, `compareKr` are unit-tested.
- **Left out:**
  - the rest of Reports (slice 24);
  - comparing past periods (current period only);
  - history for units, people and follow-ups;
  - exporting the comparison.

## 24. Reports (2026-12-10)
Slice 24 of `docs/features/okr/tasks.md` (spec F11). Reports now has four tabs: Overview, Teams, Cycles, Compare.
- **Overview** (with a period picker):
  - tiles for average progress (weighted), on track, checked in this week, and net confidence;
  - progress by week and check-in rate by week;
  - key result health;
  - **By strategic pillar**: key results grouped by the pillar their objective serves, directly or through the objective it supports.
- **Teams:** each team's own key results (progress, on / risk / off / none, this week's and the average check-in rate), plus the **check-in discipline heat map** (teams × weeks; green 80%+, amber 50%+, red below).
- **Cycles:** every period with OKRs side by side, including the average key result score of closed periods.
- **CSV export:** key results (team, objective, owner, start / current / target, progress, status, confidence, last check-in) and teams. UTF-8 with a BOM; cells starting with = + − @ are escaped.
- **Shared:** a new `HeatMap` chart (in the catalogue), and a `percent` option on `WeekBars`. Rules `checkInRate`, `rateTone`, `rollup`, `toCsv` are unit-tested. No migration.
- **Left out:**
  - "By priority" (the spec's priorities are covered by strategic pillars);
  - scheduled or emailed reports;
  - PDF board pack;
  - custom report builder;
  - filters by person.

## 25. Quality checker (2026-12-10)
Slice 25 of `docs/features/okr/tasks.md` (spec F8, wave 1; AC11).
- **Live hints while typing** in the objective and key result forms. They are advice, never a block, and screen readers announce them.
  - Key result:
    - reads like a task (starts with launch, build, hold, create, implement, run, ship, set up, roll out and similar), "This reads like a task" (AC11);
    - the target equals the start.
  - Objective:
    - title under 10 or over 120 characters;
    - no supports link (not needed at the top of the organisation).
- **Grade A–D** on every objective, in its drawer (Quality), with the hints behind it. The grade also counts:
  - no key results, or more than 5;
  - more than 3 objectives in the team this period;
  - each key result's hints.
  - A means no issues, B one, C two or three, D four or more.
- Rules `krHints`, `objectiveHints`, `grade` are unit-tested. No migration.
- **Left out:**
  - AI drafts and AI summaries (wave 2, not in this MVP);
  - reviewer hints as comments;
  - the set check for a planning session (coverage, leading / lagging balance, owner workload);
  - "all key results are milestones" (there is no milestone type yet).

## 26. Planning and approval (2026-12-10)
Slice 26 of `docs/features/okr/tasks.md` (spec F9; AC2, AC3).
- **Approval state** per objective: Draft → In review → Approved → Published.
  - Objectives made in (or carried to) the next period start as drafts. Everything in the current period is published, so mid-cycle objectives skip review.
  - The objective drawer shows the state and, after "Request changes", the reviewer's note.
- **Send to review** (owner, admins, unit leads):
  - disabled, with the reason shown, while the objective has no supports link (AC2), no key results, or a key result whose target equals its start (AC3, as far as our data goes);
  - tells the lead of the unit above.
- **Review:** admins and leads of any unit above can Approve (next period: Approved, waiting to publish; current period: published at once) or Request changes with a note (back to Draft). The owner is told in the inbox.
- **Planning board:** Execution › Planning shows the next period's objectives by state, with search, a team filter, a grade, the first blocker and the owner. Cards open the drawer.
- **Publish approved:** admins publish every approved objective of the next period in one step, and owners are told. Starting the period itself stays in Settings › Periods.
- Every step shows a toast with Undo.
- **Data:** `objectives.approval` and `objectives.review_note` (migration `0012_approval`; existing next-period objectives become drafts). The demo's Q3 has one draft without a link, one objective in review and one approved. Rules `sendBlockers`, `canReview`, `approvedState`, `newState` are unit-tested.
- **Left out:**
  - review on whole team sets and peer feedback;
  - several reviewers and due dates;
  - resolving the request-changes thread before resubmitting;
  - checking open dependencies before the cycle starts;
  - the planning session (P14);
  - AC1's "publish cycle makes it Active" (publishing and starting stay two steps).

## 27. Dependencies v2 and alignment (2026-12-10)
Slice 27 of `docs/features/okr/tasks.md` (spec F5; AC10).
- **Decline an ask:**
  - Anyone in the asked team can decline an open or accepted ask. A reason is required (AC10).
  - The ask shows "Declined" and the reason, in Asks to us, the key result's follow-up and the Follow-up list (new "Declined" filter).
  - The asking key result shows an **Ask declined** risk flag next to its status.
  - The asker and the key result's owner are told in the inbox.
  - Undo reopens the ask.
  - Declined asks no longer count as open or overdue.
- **Strategy › Alignment:**
  - a matrix of units (tree order) × strategic pillars, plus "Not linked";
  - each cell lists the objectives serving that pillar, directly or through the key result they support up the chain, with a status dot, and opens the objective drawer;
  - each pillar's header shows its coverage, or "No OKRs support this" in red;
  - a period picker.
- **Data:** `follow_ups.status` gains `declined`, plus `follow_ups.decline_reason` (migration `0013_declined`). Rules `canDecline`, `riskFlag`, `isClosed`, `pillarOf`, `alignment` are unit-tested.
- **Left out:**
  - the alignment tree, org chart and cascade views;
  - many-to-many supports links;
  - a separate thread per dependency (use the key result's discussion);
  - "Delivered" as its own state (Done covers it);
  - sharing or exporting a filtered alignment view;
  - surfacing declined asks in the next review (slice 28).

## 2026-12-10 — Mid-cycle review and target change requests (slice 28, spec F10, AC12)
- **What it does:**
  - an owner or editor of a key result in the running period clicks "Change target", gives a new target and a reason;
  - on a committed OKR, someone who cannot approve sends a request: the nearest unit lead is notified, the drawer shows "Target change waiting" and the request; editing the target directly is blocked with a pointer to the request;
  - approvers (admins and leads of the unit or a unit above), and anyone on an aspirational OKR, change the target at once; the change is still recorded;
  - the approver approves or turns the request down in the drawer; the requester is notified; on approval the target changes and the trend chart shows a dashed marker on the week of the decision, with "Target changed from X to Y";
  - Reports › Mid-cycle review: week n of N, the expected progress by now, objectives on pace, objectives against the expected pace (furthest behind first, with the gap), average confidence by week, and a "Needs attention" list of key results with why (off track, at risk, no check-in for two weeks, ask declined, confidence dropped, target change waiting); a row opens the key result.
  - Every write shows a toast with Undo.
- **Data:** `change_requests` (before, after, reason, requested by, status, decided by and when, note), migration `0014_change_requests`. Rules `canApproveChange`, `needsApproval`, `isStale`, `attention` are unit-tested. The demo has one approved change (Alerts handled automatically) and one waiting for Samuel O. (Automation playbooks live).
- **Left out:**
  - changes to anything other than the target (title, owner and start edit as before);
  - a review meeting mode with notes and agreed actions;
  - a decision note field in the UI (the column exists);
  - several pending requests on one key result (one at a time).

## 2026-12-10 — Team retrospective and confidence accuracy (slice 29, spec F10, UF8)
- **What it does:**
  - Execution › Close gains "Team retrospectives": one row per team with key results in the period, showing average confidence at mid-cycle, final score, confidence accuracy and the retrospective;
  - the team lead (or a lead above, or an admin) writes three short answers: what worked, what did not, what we change next period; saving shows a toast with Undo; editing replaces the answers;
  - "Confidence accuracy": a scatter of each key result's confidence at mid-cycle (0–10) against its final score (0.0–1.0), with the ideal diagonal and the overall accuracy;
  - accuracy = 100 minus the mean gap between confidence/10 and score, in points;
  - closed periods show their retrospectives via the period picker; the demo has last quarter's for Security Operations.
- **Data:** `retros` (period, unit, worked, not worked, change, author; one per unit and period), migration `0015_retros`. Rules `midWeek`, `confidenceAccuracy`, `canWriteRetro`, `retroDone` are unit-tested.
- **Left out:**
  - review states (Draft, Scheduled, Held, Published) and a published read-only review page;
  - adding the review to a meeting agenda or board pack, PDF export;
  - retro learnings as the first step of the next planning session;
  - comments on retrospective answers.

## 2026-12-10 — Visibility, board viewer and trash (slice 30, spec F13, F2; AC15, AC16, AC24)
- **What it does:**
  - an objective can be private, with a reason: only its owner, leads of its unit or a unit above, and admins see it (and its key results, history and discussion); for anyone else the link shows nothing and it is left out of every list, chart and report;
  - board members (role permission `okrs: company`) are read-only and see only the public company OKRs;
  - deleting an objective moves it to Execution › Trash with its key results and check-ins, logs a delete event, and shows Undo; whoever may edit it can restore it for 30 days; older items are purged when the trash is opened;
  - the drawer shows "Private: reason"; the objective form has Visibility and the reason.
- **Data:** `objectives.visibility`, `private_reason`, `deleted_at` (migration `0016_visibility_trash`). Rules `canSeeObjective`, `inTrash`, `daysLeft`, `canRestore`, `privateError` are unit-tested.
- **Left out:**
  - sharing a private objective with named people, access requests, expiring board links;
  - counting private objectives in reports as "private";
  - trash for single key results (they are still deleted at once, with Undo);
  - delegated edit rights and the commenter role.

## 2026-12-10 — Suggested edits (slice 31, spec F2, AC21)
- **What it does:**
  - anyone who sees an objective or key result but cannot edit it (not board viewers) clicks "Suggest a title", gives a new title and an optional reason;
  - the owner is notified; the drawer shows "Suggested titles" with Accept and Decline for whoever may edit;
  - Accept renames the item; Decline keeps it; the suggester is notified, and the decision is in the item's History; every step has Undo.
- **Data:** `suggestions` (on, entity, field, value, note, suggested by, status, decided by and when), migration `0017_suggestions`. Rules `canSuggest`, `canDecide`, `suggestionError` are unit-tested.
- **Left out:** suggestions on fields other than the title (targets go through change requests), inline tracked-changes view, and suggestions on comments or check-ins.

## 2026-12-10 — Health metrics (slice 32, spec F16)
- **What it does:**
  - Home › My team has a "Health metrics" panel: up to 8 per team, each with an owner, whether higher or lower is better, and green and red thresholds (amber in between);
  - each row shows this week's value and status, the last 4 weeks as coloured values, and a trend arrow (better, worse, flat);
  - a metric red in each of the last two weeks shows "Red for 2 weeks: consider a key result for it next period";
  - leads (and admins) add and delete metrics (with a confirm); the owner or a lead checks in this week's value; every write has Undo;
  - the demo has two for Security Operations (false positives red for two weeks) and Partner NPS for Germany.
- **Data:** `health_metrics`, `health_checkins` (one value per metric and week), migration `0018_health`. Rules `healthStatus`, `thresholdError`, `healthTrend`, `redForTwoWeeks`, `canManageHealth`, `canCheckInHealth` are unit-tested.
- **Left out:** checking health metrics in on the KR check-in form, editing a metric (delete and add), the weekly digest and sharing, comments on a breach, and creating the suggested key result in one click.

## 2026-12-10 — OKR library (slice 33, spec F17)
- **What it does:**
  - Execution › Library: 10 templates by function (sales, product, engineering, customer success, people, finance, operations) and priority type (grow revenue, enter a market, improve retention, certification); cards or table, search and filters;
  - each template has an objective, 3–4 key results with suggested metrics and baselines, and suggested initiatives;
  - "Use template" opens New objective pre-filled; New objective also has "Start from template"; creating adds the key results (owned by the objective's owner), with Undo for all of it.
- **Data:** none new: the library is product data in `lib/domain/templates.ts` (unit-tested: every template has 3–4 valid key results; filters).
- **Left out:** company templates written by users (draft, publish, retire), times used and average score, co-authors and comments, template packs for a planning session, and creating initiatives from the suggestions.

## 2026-12-10 — OKR import from CSV (slice 34, spec F15 wave 1, AC17)
- **What it does:**
  - Settings › OKRs › Import (admins): upload or paste a CSV with one row per key result;
  - Altely guesses the column mapping from the header (including Viva Goals, Perdoo and Tability style names), and each field can be changed;
  - the preview lists every bad row with its error (no objective, unknown team or owner, a non-number, a missing target, start equal to target, unknown format) and the good rows in a table;
  - Import groups rows into objectives (same title and team) and creates them as Draft in the planning period (next, else current), with their key results; Undo removes everything.
- **Data:** none new; the rules are in `lib/domain/okrImport.ts` (unit-tested, including AC17's 3 bad rows).
- **Left out:** Excel files, ready-made mappings per tool, inviting the owners by email, and importing check-in history.

## 2026-12-10 — Cycle settings (slice 35, spec F1)
- **What it does:**
  - Settings › OKRs › Cycle (admins edit, others read): the current and next period with their dates;
  - the check-in day (Monday–Friday, default Friday): "check-in due" reminders go out that day, and "missed" reminders on the next working day;
  - the length of the next period (4–26 weeks); later periods follow it; Save shows a toast with Undo;
  - "Download calendar (.ics)" (`/<org>/calendar.ics`): for every open period, the planning week (3 weeks before the start), the weekly check-in, the mid-cycle review and the close;
  - objectives added 2 or more weeks into an active period show "Added late" in their side window (demo: Deliver bundles on time).
- **Data:** `orgs.settings.checkInDay`; no migration. Demo objectives are now dated in the planning week before their period. Rules in `lib/domain/cycle.ts` (unit-tested).
- **Left out:** a separate annual cycle, editing a period's dates, a Closing state with a grading window, cycle kickoff notes and announcements, countdown chips, team readiness on the cycle, and department champions.

## 2026-12-10 — Team planning session (slice 36, spec F9 P14, UF11)
- **What it does:**
  - Execution › Session, per team (Team picker), for the next period;
  - step 1, look back: last period's objectives with score, decision and learning, and the retro's "change";
  - steps 2–3: everyone in the team adds ideas and dot-votes (3 votes each, one per idea); the top 3 are marked, and a lead turns one into a draft objective with an owner chosen in the room;
  - step 4, confidence poll: everyone votes 1–10 on each draft key result's target; the average and range show, and a spread over 4 points says "Wide spread: discuss";
  - step 5: a link to the planning board to send the set to review. Every step has Undo.
- **Data:** `session_ideas`, `session_votes`, `confidence_votes` (migration 0019); rules in `lib/domain/session.ts` (unit-tested). Demo: Security Operations has 4 ideas with votes and a poll with a wide spread.
- **Left out:** live presence, the timer and facilitator/scribe roles (need a realtime service), grouping duplicate ideas, template packs beside the board, and the capacity bar.

## 2026-12-10 — Board pack (slice 37, spec F11 / UF9)
- **What it does:** Reports › Board pack: the mid-cycle review for company OKRs only (where we are, expected by now, objectives on pace, what needs attention, confidence by week), with an "as of" date and a "Print or save as PDF" button. Printing leaves out the app chrome, tabs, filters and buttons and lays the page out A4 landscape.
- **Data:** none new (`reportReview` with a company-only option).
- **Left out:** a server-made PDF file, scheduled email of the pack, and adding published reviews and meeting notes to it.

## 2026-12-10 — Integrations: Slack, Teams, webhooks and the public API (slice 38, spec F15)
- **What it does:** Settings › Integrations (admins): add a Slack, Teams or generic webhook for check-ins and worsened status, send a test, see the last delivery status, remove with Undo; create an API key (shown once) and revoke it. API v1 with a Bearer key: `GET /api/v1/objectives`, `GET /api/v1/key-results`, `POST /api/v1/key-results/<id>/check-ins`.
- **Data:** `api_keys` (only a SHA-256 hash is stored), `webhooks` (migration 0020); rules in `lib/domain/integrations.ts` (https only, private hosts blocked, Slack/Teams hosts checked; unit-tested). The demo org records deliveries without sending.
- **Left out:** Jira/Linear sync, Slack slash commands and interactive check-ins, OAuth apps, per-key scopes and rate limits.

## 2026-12-10 — Presence, session timer, stale-edit guard (slice 39, spec F14, AC19–20)
- **What it does:** "Also here: …" in objective and key result side windows and in the session room (heartbeat every 2 s, gone after 10 s); the lead starts each session step and its timer counts down for everyone (Undo); saving an objective someone else changed meanwhile is refused with a clear message.
- **Data:** `presence`, `session_timers` (migration 0021); rules in `lib/domain/presence.ts` (unit-tested).
- **Left out:** realtime co-editing and live cursors, facilitator/scribe roles.

## 2026-12-10 — Drafted OKRs and review summary (slice 40, spec F8, F10/F11)
- **What it does:** New objective › "Draft from a goal or priority" suggests a title and 3–4 key results (start 0, the team sets its baseline), marked as drafted until Create; Reports › Mid-cycle review › "Draft summary": what moved since last week, what is at risk and why (with the latest check-in note), decisions needed, with Copy. Uses Claude when `ANTHROPIC_API_KEY` is set, otherwise rules (closest library template; review rules). Nothing is saved until a person creates the objective (toast with Undo).
- **Data:** none new; rules in `lib/domain/drafts.ts` (unit-tested), Claude call in `lib/ai/claude.ts`. The shared Modal now scrolls when a form is taller than the window.
- **Left out:** a persisted "AI-drafted" flag on saved items, the weekly digest email, and drafting from a pillar picker.

## 2026-12-10 — Data connectors: URL, Jira, Linear (slice 41, spec F15)
- **What it does:** a key result's side window has a "Data source": a URL (JSON path or CSV column), a Jira JQL query or a Linear filter (`team:KEY label:Name project:Name`), counting done issues or the share done. "Sync now" and a daily job (`/api/cron/sync`, 06:00 UTC) record this week's check-in as the owner, noted "Synced from …", with Undo. Admins connect Jira (site, email, API token) or Linear (API key) in Settings › Integrations; tokens are stored AES-GCM encrypted.
- **Data:** `connections`, `kr_sources` (migration 0022); rules in `lib/domain/connectors.ts` (unit-tested). Demo: "Automation playbooks live" syncs from Jira, simulated (the demo org never calls out).
- **Left out:** OAuth apps for Jira/Linear, BI tools (Looker, Power BI) beyond a URL that returns JSON or CSV, and syncing initiatives' status both ways.

## 2026-12-10 — Calendar subscriptions and live refresh (slice 42, spec F1 Share, F14, AC19)
- **What it does:** Settings › OKRs › Cycle has "Add to Google Calendar" and "Add to Outlook" (Microsoft 365) next to the .ics download; both subscribe to a signed feed URL that needs no sign-in and shows only cycle dates. Objective and key result side windows and the session room now update live: when anyone saves something on the item, the page refreshes within 2 seconds and open forms keep what was typed.
- **Data:** none new (`lib/db/calendarFeed.ts` signs the feed; the presence heartbeat returns a version of the item).
- **Left out:** live cursors and character-by-character merging, and creating single events in people's calendars through Microsoft Graph.


## 2026-12-10 — Initiatives, workload and capacity (slice 43, spec F4, AC3)
- **What it does:** Strategy › Initiatives lists the work behind the key results (status, tasks done/open/blocked, hours spent/planned, next milestone, key results served) with search, team and status filters, New initiative, and a side window (edit, delete with confirm, linked key results, thread). Workload shows each person's open initiatives and hours left; Capacity compares each team's planned hours with members × 13 weeks × 8 focus hours. A key result's side window has Work: linked initiatives, Link work / New initiative, Unlink (all with Undo), blocked count, "Work done, outcome not moving" (more than half the work done, a quarter of the outcome or less), and initiative threads. Send to review is blocked when an objective has no pillar, no supports link and a key result with no linked work (AC3). "Linked initiatives" is a progress source for key results.
- **Data:** `initiatives`, `kr_initiatives`, `units.capacity_hours` (migration 0023); rules in `lib/domain/initiatives.ts` (unit-tested). Demo: four initiatives, one blocked with a thread.
- **Left out:** task lists inside an initiative (counts only), syncing initiatives from Jira/Linear, per-week capacity planning.

## 2026-12-10 — Check in on all, back-dated check-ins (slice 44, spec F6, AC5, AC6)
- **What it does:** Home › Me has "Check in on all (n)": one form with every due key result (last value, expected now, live status, value, confidence, note, No change), Tab between fields, Submit all saves them in one action with one toast ("1 updated, 2 no change") and one Undo. The check-in form has "Counts for": a check-in up to 14 days back is stored with its effective date and entry time, placed in its week on the chart, and shown as "for Mon 30 Nov, entered Thu 10 Dec".
- **Data:** `check_ins.effective_on` (migration 0024); rules in `lib/domain/checkins.ts` (unit-tested).
- **Left out:** a separate P4 page (it is a form on Home › Me), and alerts for back-dated check-ins (they do not notify).

## 2026-12-10 — Timeline and Columns views, view memory, board override, description merge (slice 45 + parts of 47–48, spec F2, AC20, AC26–30)
- **What it does:** Execution › Outline has Table, Timeline and Columns. Timeline puts each objective on a bar from the period start to its due date with month ticks and a today line; drag the bar's end (or focus it and use the arrow keys, Shift for a week, Enter to save) to move the due date, logged in History, with Undo. Columns starts with Team or Owner, then lists that group's objectives, then the chosen objective's key results (which open their side window). The chosen view is kept per person; the link carries view, search and filters, so a shared link opens the same way. On Kanban, dropping a key result in another status column asks why (required); Cancel changes nothing; saving overrides the status with Undo. Objectives have a description edited on its own; when two people edit it at once, both changes are kept (three-way merge by line) and the second person is told.
- **Data:** `objectives.due_on`, `objectives.description` (migrations 0025–0026); rules in `lib/domain/timeline.ts` and `lib/domain/merge.ts` (unit-tested). New shared components: `Timeline`, `ColumnBrowser`; `ListBox` takes extra `views` and `linkable`.
- **Left out:** key result due dates and cadence, co-owners, tags and levels (slice 47 remainder), live cursors in the description, Timeline for key results.

## 2026-12-10 — Company map on MapCanvas (slice 46, spec F7, AC31–38)
- **What it does:** Strategy › Company OKRs has Rows | Map (kept per person and in the link). The map shows the company, its priorities, the company objectives (progress, "n of m key results have a team", red at none) and the team objectives that support them; a dashed "No team yet" card with Assign a team under an objective no team supports; a banner counts company key results with no team. Layers: Key results, Teams, Lines, Show gaps only (kept per person and in the link). The shared MapCanvas has Pointer and Hand tools (or hold Space), Ctrl/⌘ + scroll zooms around the cursor within 25–200% (zoom menu, −, +, Fit), plain scroll pans, a minimap, and drag and drop: a team card dropped on another company objective opens the link form (team objective + company key result), invalid targets stay dimmed and refuse the drop. Keyboard: Enter opens a card; M, arrow keys and Enter move it to the same form; Escape cancels. The link is logged in History, with Undo.
- **Data:** none new (uses `objectives.supports_kr_id`); layout, zoom and fit rules in `lib/domain/map.ts` (unit-tested).
- **Left out:** Colour by confidence, the Team filter, NCS on cards, and a team spanning two objectives as one card (it shows under each).

## 2026-12-10 — Shared key results and peer feedback (slice 49, spec F3, F18, AC22–23)
- **What it does:** A key result can be shared between teams ("Share with teams" in its side window: a team and a target each). Each team checks in its own share (value, confidence, note); the key result gets that week's roll-up automatically — the sum of the shares and the lowest confidence — in one toast with one Undo. The side window lists the shares with value of target, confidence and who checked in, the roll-up and the confidence spread ("Confidence 5–8"). Only members of a share's team (and the key result's owner) check in a share. A draft objective can be shared with peer teams for feedback ("Ask peers for feedback"): the leads of sibling teams get an inbox item, comment in its discussion and cannot edit; the planning card and the drawer show "Peer feedback" until it is stopped.
- **Data:** `kr_shares`, `share_check_ins` (migration 0027), `objectives.peer_feedback` (0028); rules in `lib/domain/shares.ts` (unit-tested). The demo splits Partner-sourced pipeline between the Partner channel and Northwind Germany.
- **Left out:** share history charts, weighting shares, peer feedback on a check-in (it is on the draft set). The board-viewer report link (AC24) was already covered by slice 30.

## 2026-12-10 — Objective details (slice 47 remainder, spec F2, F3)
- **What it does:** Objectives get co-owners ("Also responsible"; they may edit like the owner) and tags; the side window shows Co-owners, Tags and Level (the unit type). Key results get a due date and a check-in cadence (every week, two weeks or month; "due" follows the cadence), and two more types: Milestone (done or not: start 0, target 1, shown as Done / Not done) and Stay in a range (low and high end; 100% inside the range).
- **Data:** `objectives.co_owner_ids`, `objectives.tags`, `key_results.due_on`, `key_results.cadence` (migration 0029); `cadenceDue` and the range rule in `lib/domain/okr.ts` (unit-tested).
- **Left out:** filtering lists by tag, KR due dates on the Timeline.

## 2026-12-10 — Cycle states and asks Delivered (slice 48 remainder, spec F1, F5)
- **What it does:** Settings › Organization › Periods has "Start closing" (the current quarter moves to Closing: grading and carry-over stay open, check-ins lock) and "Add annual cycle" (a 52-week cycle named after the fiscal year, for company objectives, next to the quarters; Start next period ignores it). Asks that are done show as Delivered, with a "Mark delivered" button.
- **Data:** state `closing`, `periods.annual` (migration 0030); rules in `lib/domain/periods.ts` (unit-tested).
- **Left out:** automatic Closing on the close date + 7 days, readiness per team on the cycle, objectives spanning an annual cycle with quarterly key results.

## 2026-12-10 — Reports v2: team filter, saved and shared reports, follow, weekly digest (slice 50, spec F11, F12)
- **What it does:** Reports › Overview and Teams take a Team filter (a unit and everything under it). "Save report" keeps the open tab with its period and team, for yourself or shared with everyone; Reports › Saved lists yours and the shared ones (open, Share / Stop sharing, Delete with confirm, all with Undo). Objectives have Follow / Following. The Monday job sends everyone with key results or follows a weekly digest (in the inbox, and by email outside the demo): their key results by status and the progress of the objectives they follow.
- **Data:** `follows`, `saved_reports` (migration 0031); digest rules in `lib/domain/digest.ts` (unit-tested). The demo has a shared "Sales & Marketing this quarter" report.
- **Left out:** filters by owner or tag, scheduled report emails, unsubscribe per digest section.

## 2026-12-10 — Org settings v2: wording, status thresholds, own templates (slice 51, spec F7, F17, F19)
- **What it does:** Settings › OKRs › Cycle has Wording and status: call objectives Objectives or Goals, key results Key results, Results or Measures (the whole interface follows), and set how many points behind expected progress a key result turns at risk / off track (default 10 / 25), with Undo. From an objective's side window, "Save as template" saves it with its key results as a draft template; Execution › Library shows the organisation's templates under "Our templates" (drafts only for their owner and admins), admins Publish / Unpublish with Undo, and "Use template" starts a new objective from it.
- **Data:** `orgs.settings.terms`, `orgs.settings.thresholds`, `org_templates` (migration 0032); `lib/domain/terms.ts` (unit-tested).
- **Left out:** custom words beyond the lists, per-team thresholds, editing a saved template (save it again instead).

## 2026-12-10 — More integrations: Excel, Sheets, HubSpot, Salesforce, Slack, write API, SSO (slice 52, spec F13, F15)
- **What it does:** Import OKRs and Invite people take an Excel file (.xlsx, first sheet) as well as CSV. Key results can sync from a Google Sheets cell (shared sheet, e.g. `B4`), a HubSpot deal measure (open pipeline, won deals or won amount) or a Salesforce report value, with HubSpot and Salesforce connections in Settings › Integrations. With a Slack connection (team ID), `/checkin` lists your key results and `/checkin <key result> <value> [note]` checks in. The API key can now create objectives (`POST /api/v1/objectives`) and key results (`POST /api/v1/objectives/{id}/key-results`), acting as the key's owner. With `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET` set, sign-in shows "Sign in with SSO" (OpenID Connect with PKCE; only people who already have a login get in).
- **Data:** new source and connection kinds; parsers in `lib/domain/xlsx.ts`, `connectors.ts`, `slack.ts` and `lib/auth/oidc.ts` (unit-tested). New env: `SLACK_SIGNING_SECRET`, `OIDC_*`.
- **Left out:** SAML, creating accounts on first SSO sign-in (SCIM), Slack interactive buttons and reminders, Salesforce OAuth (uses an access token), Excel sheets other than the first.

## 2026-12-10 — OKR views and Foundation layout (from Tor's mockups)
- **What it does:** Execution's tabs are now the OKR views, with Outline first: Outline (tree with status squares, progress, people, last check-in and follow-up; Table, Timeline or Columns), Strategy (the same objectives grouped under the pillar they serve), Kanban, Heat map (each team against each pillar: share of key results on track) and Map (the company map). Planning, Session, Close, Library and Trash moved to a new Cycle page under Execution (same links as before). "Share view" copies the link to the open view. Strategy › Foundation: pillar cards keep each key result on one line, and How we work, Strategy period and a new Discussion box (latest comments on company OKRs) sit side by side. Share copies the page link.
- **Data:** no new tables; `pillarGroups` and `okrHeatMap` in `lib/db/strategy.ts`, share-on-track rule in `lib/domain/heat.ts` (unit-tested).
- **Left out:** Canvas and Plan map views, "Group: team" on Outline, saved named views, Edit on Foundation, the "About this screen" box (help stays behind the ? button), the "Readers" line on Strategy period.

## 2026-12-10 — List and alignment views (slice 53, spec P2, P3)
- **What it does:** Outline has Group (none, team, owner or status, worst first), a Cards view (one card per objective: team, status, progress, owner, key results), Export CSV (objectives and key results as shown) and Bulk edit: tick key results you may edit, pick a new owner and Set owner; one Undo puts every owner back. Strategy › Alignment switches between Matrix, Tree (priorities → company objectives → teams on the map) and Chart (the org chart on the map, each unit with its objective and key result counts and its share on track; a card opens that team). The view is kept per person and in the link.
- **Data:** no new tables; `groupObjectives` and `outlineCsv` in `lib/domain/outline.ts`, `treeLayout` in `lib/domain/map.ts` (unit-tested); `bulkSetKrOwner` server action; `orgChart` query.
- **Left out:** bulk edit of fields other than owner; sorting the Cards view.

## 2026-12-10 — Bulk edit fields, Cards sort, session draft owners told (spec P2, AC25)
- **What it does:** Bulk edit sets the owner, due date and check-in cadence of the selected key results in one step (one toast, one Undo). Cards can be sorted by status, progress, due date or owner. Turning a planning-session idea into a draft objective tells its new owner in the inbox (AC25).
- **Data:** no new tables; `bulkUpdateKrs` server action, `cardOrder` in `lib/domain/outline.ts` (unit-tested).
- **Left out:** bulk edit of team and tags.

## 2026-12-10 — Page anatomy: one place for pages, views, filters and actions (spec v15, AC39–AC42)
- **What it does:** Every page follows the same nine parts. The icon rail has modules only, and the section sidebar is gone (the collapse button hides the rail). The breadcrumb reads Altely / Module / Page and never repeats a word. Page tabs are the module's pages only: Execution has **Execution · Cycle**. Views sit in one view switch at the right end of the page toolbar: Table · Cards · Kanban · Timeline · Columns · Heat map · Map. The switch keeps the rest of the address (search, filters, scope) and is kept per person. Search and filter sit in that toolbar, above and outside the box. **Display** holds group by (strategic priority, team, owner or status), sort (Cards) and fields (Table). The old Strategy view is now Table grouped by strategic priority, with groups as collapsible sections in one box. Old `?tab=` links still work. Export CSV moved to the header's ⋯ menu. There is no standing Bulk edit button: selecting key results shows a selection bar with the count, Bulk edit and Clear selection, and Esc clears it. Cycle's stages (Planning, Session, Close, Library, Trash) are its view switch. Strategy › Company OKRs is one box grouped by strategic priority, and its Rows · Map switch and Alignment's Matrix · Tree · Chart switch sit in the page toolbar.
- **Data:** no new tables; `pillarMap` query, strategic-priority grouping in `groupObjectives` (unit-tested), `/[org]/execution/export` CSV route; shared `PageToolbar`, `PageViewSwitch`, `DisplayMenu`, `MoreMenu` (in the catalogue); ListBox `toolbar` and `selection` slots.
- **Left out:** bulk edit of team and tags. (Ask Altely and the other modules' toolbars followed in the next entry.)

## 2026-12-10 — Spec listener (GitHub Action)
- **What it does:** `.github/workflows/spec-sync.yml` runs when a push to main changes `public/specs/**`, or when started by hand with a "since" commit. Claude Code reads the spec diff, changelog and changed mockups, updates the application on a `spec-sync/<sha>` branch following CLAUDE.md, adds tests, logs the change here and runs `npm run check`. The workflow then runs build + e2e and opens a pull request with Claude's summary and the e2e result. It never merges.
- **Removed 11 Dec 2026:** the workflow was dropped; spec changes are built by instructing Claude Code directly.
- **Setup:** the repository secret `ANTHROPIC_API_KEY`. API usage is billed per run.
- **Left out:** auto-merge, screenshots in the pull request.

## 2026-12-10 — Ask Altely, inbox in the top bar, one toolbar everywhere, audit fixes (spec v15, AC1, AC7, AC20, AC39, AC40)
- **What it does:** **Ask Altely** in the top bar (button or Ctrl/⌘ + K) searches objectives, key results, people and pages, and answers simple questions: "what is off track?", "my key results at risk", "no check-in yet" (the answer line counts the key results; each result opens its item). The **inbox** bell moved from the rail to the top bar, with its unread count. Follow-up, Inbox, Reports › Teams and Cycles, Strategy › Initiatives and every Cycle stage (Planning, Close, Library, Trash) now have one toolbar above the box (search, filters, the view switch); boxes stacked under it (team retrospectives, workload, capacity) have no search bar of their own, and Library no longer shows its own Table/Cards switch. From the spec audit: a key result that falls more than the Off track threshold behind expected now shows Off track without waiting for a check-in (unless that week's check-in or an override says otherwise) (AC7); publishing approved objectives of the next cycle makes it the active cycle when no cycle is running (AC1); saving a key result that someone else changed since the form opened is refused instead of overwriting it (AC20). Strategy › Foundation has **Edit** (admins: purpose, ambition, how we work; Undo) and a **Readers** line under Strategy period. Fixed: a write queue that could get stuck after a page refresh, so a later Undo did nothing.
- **Data:** no new tables; `askIntent`/`askAnswer` in `lib/domain/ask.ts`, `liveStatus` in `lib/domain/okr.ts`, `overwrites` in `lib/domain/okrEdit.ts` (all unit-tested); `askAltely` and `updateFoundation` server actions; ListBox `pageBar` and `bare` options.
- **Left out:** free-text answers from a language model (questions are pattern-matched); blocking cycle close until every objective has a decision (the start dialog warns instead, AC13); time-zone-aware reminders (AC18); "people viewed this month" on Readers (no page-view tracking; it shows everyone who can read it); actor and time per row in Compare (AC14); live Timeline refresh for other viewers (AC28).

## 2026-12-10 — Spec audit, second pass (AC12, AC13, AC14, AC18, AC28)
- **What it does:** A target change request has an **Applies from** date; the chart marker sits on that week, and the approver gets the request in the inbox (AC12). **Start next period** refuses while any objective of the closing period has no decision, and says how many are left (AC13). **Compare** lists check-ins and deleted objectives among the changes, each with who and when, and the table has a "Last change by" column (AC14). Reminders go out at **09:00 in the organisation's time zone** (Settings › OKRs › Cycle; default Europe/Berlin): the job runs at 07, 08 and 09 UTC and each organisation is handled in its own 09:00 hour (AC18). The **Timeline** refreshes for everyone watching when someone moves a bar (AC28).
- **Data:** migration `0033_change_effective_on` (`change_requests.effective_on`); `ungradedCount` in `lib/domain/periods.ts`, `localClock`/`timeZoneOf` in `lib/domain/cycle.ts` (unit-tested); `objectivesVersion` server action; three reminder crons in `vercel.json`.
- **Left out:** per-person time zones (the org's is used).

## 2026-12-10 — Published reviews, session submit, map search, team check-in mode (AC24, AC25, AC31, F6)
- **What it does:** An admin or team lead can **Publish review** from the quarterly review draft in Reports; board viewers see only published reviews (and the board pack), never the live draft or the attention list (AC24). A planning session ends with **Submit the session** (step 5): the record is stored, the approver is told in the inbox, and the team's planning cards show "Session submitted" with the date (AC25). The company **Map** has the page toolbar's search and status filter, and the count of objectives shown (AC31). **Team check-in mode** on Home › My team steps through the team's key results, the ones without a check-in this week first, with Previous / Check in / Next (F6). Every write has Undo.
- **Data:** migration `0034_reviews_sessions` (`published_reviews`, `session_records`); `canPublishReview`, `canSeeLiveReview`, `sessionSummary` in `lib/domain/reviews.ts`, `teamWalk` in `lib/domain/checkins.ts` (unit-tested); `publishReview` and `submitSession` server actions.
- **Also:** below 1024 px the view switch collapses to one **View: Table ▾** menu (spec v15 page anatomy).
- **Left out:** editing a review after publishing (publish again instead); the rest of the page is still desktop-only (min 1280).

## 2026-12-11 — Spec audit, feature and page gaps (F1, F2, F10–F12, F14–F18, P3–P5, P7, P8, P11, P13, P14)
- **What it does:** Closes the gaps the feature (F) and page (P) audit found.
  - **Home:** a company overview; Me shows "waiting on me" and "following"; the team week box shows check-in completion. **Submit all** has Skip with a reason and a status override per row, plus health metrics in the same Undo (P4, F16).
  - **Objective and key result drawers:** share, a Done chip, confidence history, a summary line (P7), the locked baseline (P8), and **Hand over** to a new owner with a note, which posts a comment and tells them (F2).
  - **Cycles:** a countdown chip on the period picker and auto-Closing at the period end (F1). Close asks "What worked" and "What did not work" (F10). The library shows how often each template is used (F17).
  - **Settings › OKRs › Cycle:** limits per team (soft hints, hard cap) and which changes need approval (P13).
  - **Strategy:** the alignment matrix has a search (P3). Planning shows a coverage strip and open asks (P11). Session shows a capacity check against 8 OKR hours per person per week (P14).
  - **Reports:** the review has Pace and Owner filters, a 4-week trend column and pending target changes (F11, P5).
  - **Feed, history and connections:** the feed shows status changes "from → to" (F18). History shows where a change came from: web, API, Slack, sync or AI (F14). Connections flag a data source that has failed to sync for 7 days (F15).
  - **Digest:** the weekly digest lists kudos, and admins and top-level team leads get a leadership digest (F12).
  - **Strategy › Outline:** status, confidence and owner, with more quality hints.
- **Data:** migration `0035_spec_gaps` (`events.source`, `kr_sources.last_ok_at`, `objectives.retro_worked`, `retro_not_worked`, `template_id`). Domain logic, all unit-tested: `countdown`/`dueToClose`, `weekCompletion`, `objectiveSummary`, `handOverError`, `isStale`, `limitsOf`/`overHardCap`, `templateUsage`, `kudosLines`/`leadershipDigest`, `capacityCheck`. e2e in `e2e/spec-gaps.spec.ts` and `e2e/spec-gaps-2.spec.ts`.
- **Left out:** per-person capacity settings (8 hours a week for everyone) and showing the event source in Compare. Limits are one organisation-wide setting, as the spec describes ("admin setting for the hard cap").

## 2026-12-11 — Planning board by team, personal time zone, locked tag list (P11, F12, F2, AC18)
- **What it does:** The planning board shows **one column per team**, matching the P11 mockup. Under each team name is the state of its set (Draft, In review, Approved or Published); a set is only as far as its least advanced objective. Each card shows its own state. A **Set state** filter sits next to Team. In **Settings › OKRs › Cycle** an admin can lock the **tag list**: new tags on an objective must then come from it (tags it already has stay; an empty list means free tags). In **Inbox › Settings**, each person can choose **My time zone**: reminders and digests reach them at 09:00 on working days there. The organisation's zone is the default.
- **Data:** no migration. `setState` in `lib/domain/approval.ts`, `personTimeZone` in `lib/domain/cycle.ts` and `tagsNotAllowed` in `lib/domain/limits.ts` (all unit-tested). The tag list is stored with the limits in the org settings. The zone is stored as the user preference `notify.timeZone`, through the `setTimeZone` server action (Undo). Kanban columns take an optional `badge`.
- **Left out:** nothing; any time zone followed in the next entry.

## 2026-12-11 — Any time zone, adjustable planning capacity (F12, AC18, P14)
- **What it does:** The organisation's time zone (Settings › OKRs › Cycle) and each person's own (Inbox › Settings) can be any of the 418 IANA time zones, not just a European list. The reminder job runs every hour, and each person gets reminders and digests in the 09:00 hour on a working day where they are. In Settings › OKRs › Cycle an admin sets **OKR hours per person per week** (default 8, 1–40). The planning session's capacity check uses it: people × weeks × hours.
- **Data:** no migration. `ALL_TIME_ZONES` in `lib/domain/timezones.ts` (a fixed list, so server and browser match), `isTimeZone` in `lib/domain/cycle.ts`, `okrHours` in the org limits (`lib/domain/limits.ts`, unit-tested). Twenty-four daily cron entries in `vercel.json`, one per UTC hour.
- **Not gaps, checked against the spec:** Ask Altely is specified as "search and questions" (no language model), and Compare shows before, after, actor and time as AC14 asks. Where a change came from is shown in History (F14).

## 2026-12-11 — Ask Altely drafts an objective from a goal or a priority; Compare shows where a change came from (F8, F14, AC14)
- **What it does:** In **Ask Altely**, any text that is not one of the built-in questions also offers **Draft an objective: <text>**. It opens Execution with the New objective form, and the objective with 3–4 key results is drafted from that goal straight away (Claude when a key is set, the rules otherwise; baselines start at 0). Nothing is created until the person presses Create, so Undo is the usual Undo of the create. In **Reports › Compare**, the "Changed by" column and the change list show where a check-in came from (Slack, the API or a connected source), as History does.
- **Data:** no migration. The link is `/<org>/execution?draft=<goal>`; `NewObjectiveButton` opens the form from it and drops the parameter when the form closes. e2e in `e2e/drafts.spec.ts`.
- **Priorities:** asking "priorities" lists the strategic priorities (with any other words narrowing the list); picking one drafts a company objective for it with the Pillar already set. `askIntent(...).priorities` in `lib/domain/ask.ts` (unit-tested).
- **Left out:** nothing.

## 2026-12-11 — Spec re-read, item by item: fixes (AC7, AC20, AC26/31/41, F2, F7, F11, F12, P4, P7)
- **How:** the spec was re-read against the code item by item (F1–F18, P1–P14, AC1–AC42). The gaps found and fixed here:
  - **Same filters in every Execution view (AC26, AC31, AC41):** Table, Kanban and Map all offer Status, Owner and Team under the same link keys (`f.status`, `f.owner`, `f.team`), so switching views shows the same OKRs. The Heat map (rows are teams) has the Team filter and keeps the others in the link. `lib/domain/okrFilters.ts` (unit-tested).
  - **Off track without waiting (AC7):** a key result more than 25 points behind expected reads Off track everywhere, also when it has no check-in yet or only one from last week. Counts and tiles agree with the rows. "Not started" stays for the first weeks, as the spec says.
  - **Check-ins are append-only (AC20, spec business rules):** a second check-in for the same week is a new row with the source "correction"; the latest counts, the earlier one stays in the history, and Undo removes only the new one. Nobody's check-in is overwritten.
  - **Objective status (F7):** the summary line takes the worst status of its key results (each already using the org's thresholds) and weights progress by key result weight.
  - **F2 rules:** up to 2 co-owners; the owner must be in the owning team or a team under it (company objectives: anyone); a third visibility, **Unit only** (people in the team and teams under it, plus leads above and admins).
  - **F12:** followers of an objective are told when one of its key results gets worse; the inbox is grouped by the objective, key result or initiative each notification is about.
  - **F11:** every report shows its as-of time (organisation time zone).
  - **P4:** a lead can **Nudge the rest** (Home › My team): an in-app reminder to everyone with key results still due, with Undo.
  - **P7:** the objective drawer has the tabs Overview · Key results · Initiatives · Check-ins · History · Discussion.
- **Data:** no migration (the new enum values are plain text in SQLite). Unit tests for every rule; e2e in `e2e/spec-gaps-2.spec.ts`, `kanban.spec.ts` (the card now starts Off track), `dependencies.spec.ts`.
- **Left out, next batch:** the larger F/P items: several supports links per objective (F2/F5), change requests beyond target changes (F10), approver settings and several reviewers (F9), sharing with people and expiring links plus the commenter role (F13), the full report filter set (F11), scoring/permission/notification settings with preview (P13), editable period dates and a kickoff thread (F1), Kanban objective cards and Columns starts (F2), session roles (P14).

## 2026-12-11 — Change requests for any committed change; approver settings and several reviewers (F10, F9)
- **What it does (F10):** on a committed key result, **Request a change** now covers the target, the due date, the owner, the weight, dropping the key result, and (when a new key result is added to a committed objective) the addition itself. Each request has a reason and an effective date, waits for the approver, and shows on the key result with before and after. Approving applies it; rejecting an added key result removes it. Every step has Undo. Editing those fields directly on a committed key result is refused with a pointer to Request a change.
- **What it does (F9):** in **Settings › OKRs › Limits and approvals** an admin picks **who approves team OKRs** (the department lead, the CEO, or both) and, with several reviewers, **any one approves** or **all must approve**. Company OKRs stay with admins (the CEO or strategy lead role). The objective drawer shows the assigned reviewers (✓ once they approved), the rule and the **review due date** (a week after it was sent). Reviewers can **Approve**, **Approve with comments** (the comment shows on the objective and goes to the owner) or **Request changes**. With "all must approve" each approval is recorded and the objective moves on only after the last one; an admin's approval always completes it.
- **Data:** migration `0036_change_kinds`: `change_requests.kind`, `before_text`, `after_text`; `objectives.approved_by`, `review_due`. `changePatch`/`guardedChanges` in `lib/domain/changes.ts`; `reviewerUnits`, `approveStep`, `reviewDueOn` in `lib/domain/approval.ts` (all unit-tested). e2e in `e2e/changes.spec.ts` and `e2e/planning.spec.ts`. Default: both reviewers, any one approves (as before).
- **Left out:** review comments on single key results (comments go on the objective's discussion), and the review states Scheduled/Held for F10's mid-cycle review.

## 2026-12-11 — Report filters, rules and notification settings with a preview, one History box, Alignment keeps its search (F11, P13, AC40, AC41)
- **Report filters (F11):** Reports › Overview and Teams have one line with search and the filters **Owner, Priority, Status and Type** next to the team and cycle pickers. They are kept in the link (`?q=`, `?f.owner=` …), so a saved or shared report keeps them; the line shows how many key results are in the report. `matchesReport` in `lib/domain/reports.ts` (unit-tested).
- **Rules, permissions and notifications (P13):** a new box in Settings › OKRs: team objectives need a supports link (on by default; off lets them go to review without one), members may create their own team's objectives (off by default), and the check-in day reminder, missed check-in reminder and weekly digest can each be switched off for the organisation. A **preview** says in plain words what the choices mean before you save; Save has Undo. `rulesOf`/`rulesPreview` in `lib/domain/orgRules.ts` (unit-tested); the reminder job, `sendBlockers` and `canCreateObjective` follow them.
- **Strategy › History (AC40):** one box, "Closed periods", with a collapsible section per period instead of a box each.
- **Alignment (AC41):** the toolbar with search and the view switch stays the same in Matrix, Tree and Chart; the search also narrows the Tree and the Chart (matching units with the units above them), and stays in the link.
- **Data:** no migration (settings are JSON on the org).
- **Left out:** chart annotations and scheduled report emails (F11), and scoring-band settings (P13: the bands stay 0.0–0.3 / 0.4–0.6 / 0.7–1.0 as the spec sets them).

## 2026-12-11 — Cycle dates set by the admin and a kickoff thread (F1)
- **What it does:** Settings › OKRs › Cycle now sets the next period's **start date** as well as its length. It must be a Monday after the current period ends (within a year); Save has Undo, and the .ics calendar follows. The planning board has a **Kickoff** box: the cycle's discussion thread, where leaders talk through the plan and any date changes before an admin applies them (comment, reply, resolve, Undo, @mentions as everywhere else; board viewers only read).
- **Data:** no migration. `nextStartError` in `lib/domain/cycle.ts` (unit-tested); comments `on = "period"` (plain text in SQLite). e2e in `e2e/cycle.spec.ts` and `e2e/planning.spec.ts`.
- **Left out:** the per-team planning-week checklist with owners and due dates (the planning board's set state per team covers draft → review → approved), and cycle champions per department.

## 2026-12-11 — Approve re-checks the review rules; a link to a hidden OKR says access is denied (AC3, AC15)
- **AC3:** approving an objective runs the same checks as Send to review (supports link, key results with a target, linked work or a priority). If key results changed while it was in review, the reviewer is told what is missing and nothing is approved.
- **AC15:** opening a link to an objective or key result the person may not see shows "You don't have access to that item" and nothing else about it.
- **Data:** no migration. `openDenied` in `lib/db/visibility.ts`; e2e in `e2e/visibility.spec.ts`.
- **Left out:** nothing.

## 2026-12-11 — Share with people, delegate edit rights, access requests (F13)
- **What it does:** the objective drawer has a **Sharing** field. The owner, the unit's leads and admins can **Share…** an objective with named people (they see it even when it is private or unit only) and **delegate edit rights for the cycle** (delegates edit it and its key results; every change is logged in History). Someone who opens a link to an objective they may not see gets "You don't have access" and a **Request access** button; the owner is told, and the drawer lists the request as **Pending** with **Grant** (shares it) and **Deny**. Decided requests show **Granted** or **Denied** and who decided. Every step has Undo and tells the person.
- **Data:** migration `0037_sharing`: `objectives.shared_with`, `objectives.delegates`, table `access_requests`. `canSeeObjective`, `canEditObjective`, `canShareObjective` (unit-tested); actions in `lib/db/accessActions.ts`; e2e in `e2e/visibility.spec.ts`.
- **Left out:** expiring board links and a separate commenter role (members who don't own an OKR already comment and suggest without editing), and team leads opening drafting rights to the whole team during planning week (the "members can create" rule in Settings › OKRs covers it).

## 2026-12-11 — Several supports links per objective (F2, F5)
- **What it does:** besides its main supports link, an objective can **also support** up to five more key results (company objectives, priorities' OKRs or other teams' key results). The form adds them as chips; the drawer lists them as links; the company map shows a team objective under each company key result it supports.
- **Data:** migration `0038_also`: `objectives.also_supports` (JSON list of key result ids, checked to be in the organisation). e2e in `e2e/okr-edit.spec.ts`.
- **Left out:** the alignment matrix and coverage counts still follow the main link; the map draws one line per team objective.

## 2026-12-11 — Alignment › Cascade (F5)
- **What it does:** a fourth Alignment view, **Cascade**: the top-down list from each strategic priority to its company objectives and the team objectives that support them, as a foldable tree with team and progress. It shares the page's search (a match keeps its parents) and opens items in the side window.
- **Data:** no new data; it uses the company map's data. e2e in `e2e/okr-views.spec.ts`.
- **Left out:** image export of the alignment views.

## 2026-12-11 — Kanban by team or owner; overrides and owner changes on the chart (F2, F14)
- **What it does:** OKRs › Kanban has a **Columns** choice: Status (key result cards, as before), Team or Owner (objective cards with progress, status and confidence). Dropping an objective on another team asks to confirm, then moves it (the owner stays if they belong to the new team, otherwise the team lead takes over); dropping on another owner opens the hand-over with that person picked. The choice is kept in the link (`?by=`). Progress charts now also mark status overrides (with the reason) and direct owner changes, next to approved change requests.
- **Data:** no new tables; owner changes come from the event log. Unit test in `lib/domain/okr.test.ts`, e2e in `e2e/views.spec.ts`.
- **Left out:** nothing (Alt+← / Alt+→ moves a focused card to the column before or after, added 2026-12-11).

## 2026-12-11 — Review states, decisions and a live review mode (F10)
- **What it does:** a drafted mid-cycle review can be **saved as a draft**, **scheduled** for a date, **held** and then **published** (publishing straight from the draft still works). Board viewers see published reviews only. Each decision has an owner, a due date and Open/Done. **Live review** on a scheduled review shows who else is here, the agenda (at-risk items first) with a 5-minute timer per item, and a scribe role: whoever takes notes adds decisions.
- **Data:** migration `0039_review_states` adds `state`, `scheduled_on`, `items` and `scribe_id` to `published_reviews`. Unit test in `lib/domain/reviews.test.ts`, e2e in `e2e/drafts.spec.ts`.
- **Left out:** nothing (since 2026-12-11 the agenda timer is shared through the review heartbeat, and leads and admins are reminded the day before a scheduled review).

## 2026-12-11 — Events on charts and weekly report emails (F11)
- **What it does:** Reports › Overview has **Events on charts**: admins (anywhere) and leads (their teams) annotate a date with an event ("Price change") for the whole organisation or one team; it shows as a marker on every progress chart of that team and the teams under it. A saved report can be **emailed weekly** to its owner (with the Monday digest; in-app always, email outside the demo).
- **Data:** migration `0040_annotations` adds `annotations` and `saved_reports.email_weekly`. Unit test in `lib/domain/reports.test.ts`, e2e in `e2e/reports-v2.spec.ts`.
- **Left out:** nothing (since 2026-12-11 a point on the progress chart starts a comment on that week, and the weekly email carries the headline numbers and attaches the key results as CSV).

## 2026-12-11 — Commenter role and access that ends on a date (F13)
- **What it does:** a new system role, **Commenter**, sees what members see and can comment and suggest edits, but never checks in, creates, edits or shares. Admins can set **Access until** on a person (Settings › Organization › Users, in the person's side window): after that day the person (e.g. a board member) opens nothing in the organisation and sees "Your access has ended"; in the demo a button goes back to the default person. Admins never lose access.
- **Data:** migration `0041_access_until` adds `people.access_until`; the Commenter role is in the product defaults and the demo seed (`permissions.okrs = "comment"`). Unit tests in `lib/domain/permissions.test.ts`, e2e in `e2e/visibility.spec.ts`.
- **Left out:** guests (external advisors): the spec puts them in wave 3. Anonymous share links shipped on 2026-12-11 (see below).

## 2026-12-11 — Save maps and alignment views as images (F5)
- **What it does:** **Save as image** downloads the whole company map (every map on MapCanvas, from its tools) or the current Alignment view (Matrix, Chart, Cascade) as a PNG for a board pack. PDF stays with the browser's print dialog.
- **Data:** none; uses the `html-to-image` package in the browser. e2e in `e2e/okr-views.spec.ts`.
- **Left out:** nothing (since 2026-12-11 a dialog offers the whole picture or only the visible area, and the status legend under the image).

## 2026-12-11 — Planning session roles (P14)
- **What it does:** the session room shows the **facilitator**, the **scribe** and the **participants** present. A team lead names a facilitator from the team, who can then run the step timers like a lead; anyone takes the scribe role with **Take notes** and keeps the session notes, which everyone sees live.
- **Data:** migration `0042_session_roles` adds `facilitator_id`, `scribe_id` and `notes` to `session_timers` (a row with step −1 holds roles before any step runs). Unit test in `lib/domain/presence.test.ts`, e2e in `e2e/drafts.spec.ts`.
- **Left out:** nothing (since 2026-12-11 leads, admins and the facilitator merge a duplicate idea into another; its votes move over).

## 2026-12-11 — Columns: "+" rows and ⌥ L linking (F2, F5)
- **What it does:** in OKRs › Columns, a **+ Add objective** row adds an objective to the team chosen on the left, and **+ Add key result** adds a key result to the chosen objective (for people who may). With an objective selected, **⌥ L** (Alt+L) links it to another team's key result (its "supports" link), with Undo.
- **Data:** none; reuses the objective and key result forms and the supports link. e2e in `e2e/views.spec.ts`.
- **Left out:** nothing (since 2026-12-11 a fourth column lists the chosen key result's initiatives; "Open the key result" opens its drawer).

## 2026-12-11 — Closing the remaining gaps (F2, F5, F10, F11, F13, P14)
- **Kanban (F2):** Alt+← / Alt+→ moves a focused card, the same as a drop (status cards ask for the override reason; team and owner cards confirm).
- **Columns (F2):** a fourth column lists the chosen key result's initiatives; one opens the initiative, "Open the key result" opens its drawer.
- **Image export (F5):** "Save as image" asks for the whole picture or only the visible area (maps) and adds the status legend under it; the minimap is left out.
- **Live review (F10):** the agenda timer is stored on the review and shared through its heartbeat, so every screen shows the same item and time; leads, admins or the scribe start it (Undo). The day before a scheduled review, leads and admins get a notification.
- **Charts and report emails (F11):** a point on a key result's progress chart starts a comment on that week; the weekly saved-report email carries the headline numbers (also in the inbox) and attaches the key results as CSV.
- **Share links (F13):** on Reports › Board, admins create an anonymous, read-only link to the board pack that works until a date (from tomorrow up to 90 days), see their links and revoke them (Undo). `/share/<token>` shows the company OKRs only, without signing in; an expired or revoked link says so. Only a hash of the token is stored, and the link is shown once.
- **Planning session (P14):** leads, admins and the facilitator merge a duplicate idea into another; its votes move over (a person who voted on both gets that vote back); Undo restores both.
- **Data:** migration 0043 (published_reviews timer columns, share_links table).
- **Left out:** guests (external advisors) stay in wave 3 as the spec says; share links cover the board pack only.


## 2026-12-11 — Page layout to spec v16 (AC43–AC45)
- **Spec:** every page has the same top stack: top bar → one tab row (48 px) → header → optional summary strip → toolbar → content, all on one left edge (48 px from 1440 px, 32 px below), with no maximum width.
- **Tab row:** sits directly under the top bar on every page. A module with several pages shows its pages (Execution · Cycle; Organization · OKRs · Integrations). A one-page module shows that page's tabs.
- **Sections:** where a tab has sections (Cycle, Organization, OKRs), they are a section switch at the left of the toolbar. There is no second tab row, and the title is the section's name.
- **Breadcrumb:** Altely / Module / Tab / Section, never repeating a word.
- **Header:** no chips or summaries; "24 days left" is in the kicker. The navy overview box is gone. Strategy › Company OKRs, Reports › Overview and the Mid-cycle review have a white summary strip instead.
- **Boxes:** main boxes have no collapse button; only side panels do. Box header is 56 px with the view's own tools at its right: the map's pointer, hand, zoom, layers and image export, and the Columns view's "Start with".
- **Page actions move to the header:** Publish approved, Mark all read, New initiative, Submit the session, and on the Board pack, Print and Save as PDF.
- **Toolbars added:**
  - Compare: Search, Filter, From/To;
  - Saved: Search, Filter;
  - History: Search;
  - Settings: section switch, with search on the lists.
- **Mid-cycle review:** the objectives list comes first, and "Needs attention" is a side panel.
- **Board pack:** has no toolbar.
- **Tests:**
  - unit test for `shellNav` (tab row, sections, breadcrumb);
  - e2e for AC43–AC45;
  - the existing specs were moved to the new places.
- **Left out:**
  - Board pack as an A4 print preview (it still prints the page as it is);
  - Reports chart changes (line chart, stacked health bars, Cycles bar chart);
  - Display menus on the Reports tabs;
  - one Save in the header for Settings › OKRs › Cycle (each form keeps its own Save);
  - a header "New action" on Follow-up (actions are added from a key result);
  - "New template" in the Library;
  - group sections remembering open/closed (History periods open each visit).

## 2026-12-11 — Side windows to spec v17 (slice 58: w-side-objective, w-side-kr, w-side-history, w-form-discussion)
- **Spec:** objective and key result side windows as in the v17 layouts. Tor chose 600 px for side windows and modals (the v17 screens), over the 440 / 560 px still written in `components.md` and `visual-style.md`.
- **Side window (every item: objectives, key results, initiatives, units, people):**
  - 600 px card, 12 px from the window edges, radius 16, over a dimmed page; the rows behind still open another item;
  - header: context line, title, status line (status, owners, confidence or team, last check-in, who is viewing), then tabs;
  - buttons ‹ › ⤢ ✕: previous, next, expand to the whole content area, close;
  - footer: the main actions at the right; rare actions and Copy link behind ⋯.
- **Modals:** 600 px and centred.
- **Key result:** tabs Overview · Check-ins · Work · History · Discussion.
  - Overview: value now, "of target · %", chart with the expected line, confidence by week as coloured blocks with each person's latest confidence, latest check-in, linked work, details (baseline lock with icon and date, AC4).
  - Check-ins: the check-in form (Check in opens this tab), shares, the history with reactions and comments, kudos.
  - Work: linked initiatives, progress source, asks to other teams.
  - Footer: Edit target (a change request when the OKR is committed and running, AC12) and Check in.
- **Objective:** Overview shows progress against expected with a full-width bar, the supports chain (priority › supported key result › this objective › supported by n team objectives), the key results with progress and status, the description and details. Footer: Share · Follow · Add key result; Share opens the share form with a Copy link row.
- **History tab:** grouped by day, newest first; "All changes" type filter and a "Since" filter; each line reads "name + what they did":
  - a check-in shows value before → after and the confidence change;
  - a status change between check-ins shows as its own line by Altely;
  - a target changed through a request names the requester and "approved by" the approver;
  - a "Compare two dates" link opens Reports › Compare from the chosen date (AC14).
- **Discussion tab:** suggested edits above the threads. People without edit rights can now suggest a new **target** as well as a title (AC21). Accepting a target files it as a target change: applied at once, or sent to the approver when the OKR is committed and running (AC12). Undo reverts both.
- **Code:** the change-request logic moved to `lib/db/changeCore.ts` so suggestions reuse it.
- **Fix:** the team page's "Start planning session" button showed `{step} ({n} min)`; it now has its own label.
- **Tests:**
  - unit test for target suggestions;
  - e2e specs updated for the new tabs, the ⋯ actions and the "name + verb" history lines.
- **Left out (later slices):**
  - forms inside the side window (they are still modals): slice 58b;
  - live quality score, progress preview, override form with "Keep until", the full share form (teams, Slack, access levels);
  - the suggested edit shown inside its thread (it shows above the threads);
  - tab choice in the URL.

## 2026-12-11 — Cycle wave 1 (slice 59: OKR-AC-13, OKR-AC-46–OKR-AC-52)
- **History of the cycle (AC46–AC48):**
  - every change to the cycle settings (check-in day, time zone, wording, thresholds, limits, rules) is logged per setting with who, when, before and after; Undo is logged too;
  - the daily job's moves to Closing and the trash's 30-day purge are logged as "Altely" (source "job");
  - Settings › OKRs › Cycle has a History box listing these, newest first.
- **Snapshots (AC52):** starting a period stores its objectives and key results as a "start" snapshot, and closing one stores a "close" snapshot (new table `period_snapshots`, migration 0044). Undo removes them with the step.
- **Late grading (AC13):** starting the next period with objectives ungraded now warns instead of blocking. The confirm lists the teams not done (with counts); the admin can start anyway, and those teams can still grade in the closed period.
- **Fixes:**
  - the planning session looks back on the running quarter, not the last closed one (AC49);
  - Home › My team button text has no placeholder (AC50, fixed in #92; now tested);
  - the coverage strip shows how many planned objectives are not linked to a priority, with "Link them" (AC51).
- **Tests:** unit tests for late grading, the look-back period, setting changes and teams not done; e2e `cycle-wave-1.spec.ts`. The old "can't start while ungraded" e2e was removed (the rule changed).
- **Left out (wave 2, slice 60):** reading snapshots (scope change view, period compare), the one-view cycle overview in Execution › Cycle, and AC53–AC56.

## 2026-12-11 — Cycle wave 2 (slice 60: OKR-AC-53–OKR-AC-56)
- **Overview (AC53):** Execution › Cycle opens on a new Overview section (Overview · Planning · Session · Close · Library · Trash).
  - Summary strip: stage, time left, share of key results on pace, and scope change since start (added, dropped, re-targeted), measured against the period's start snapshot.
  - Each scope figure opens the Scope change list filtered to it, with who and when (from the event log, or the approved change request); a row opens its key result.
  - Timeline of the running period: start, mid-cycle review, end (and when the next period starts), grading closes, today.
  - Teams table: key results, on pace, checked in this week, and the next period's plan (draft, in review, approved, or not started).
- **Planning (AC54):** a Teams table under the board lists every team in scope, also those with no drafts ("Not started"), with draft, in review and approved counts and the session date; board columns show the same counts. The header shows "Planning closes in N days".
- **Close (AC55):** admins and leads of top-level units see Close readiness per team: objectives graded (every key result has a final score), decisions made, retrospective written, ready or not.
- **Carry-over chain (AC56):** an objective carried over two or more times shows its chain in the side window ("Carried over 2 times: Q1 FY27 → Q2 FY27 → Q3 FY27"); Reports › Cycles has a "Carried 2+ times" column.
- **Demo data:** Q2 FY27 has a start snapshot (three key results re-targeted since, two added with "Deliver bundles on time"); Security Operations' triage objective is carried twice.
- **Tests:** unit tests for scope change, on pace, stage, planning counts, close readiness and who sees it, and the carry chain; e2e `cycle-wave-2.spec.ts`.
- **Left out:**
  - the scope chart over time (the figures and the list are there; the chart needs a snapshot per week);
  - comparing two periods from their close snapshots;
  - a wireframe for Overview (none in the catalogue; built from the spec section with the shared components).

## 2026-12-11 — Forms in the side window (slice 58b: w-form-objective, w-form-kr, w-form-checkin, w-form-dependency)
- **Spec:** the four forms the v17 screens put in the side window move there from centred modals. Override, target change and Share stay modals, as the spec says.
- **Side-window form** (the shared `Modal` with `side`): 600 px, 12 px from the edges, the page dimmed; context line over the title, ✕; the body scrolls and Cancel / the main action stay pinned in the footer.
- **New / edit objective:** a live quality box replaces the loose hints: "Quality · Grade B", the checks passed (✓ clear outcome, ✓ supports a priority, ✓ 2 to 5 key results) and the hints still open (!). Tor chose the A–D grade over the wireframe's 0–100 score, so one scale is used across the app. Button "Create objective".
- **New / edit key result:** the metric is a switch (Number · % · Currency · Minutes · Milestone) instead of a dropdown; a live preview line "€1.6m → €4.2m · expected €3.5m by week 10" (a straight line over the period, for increase and decrease). Button "Add key result".
- **Weekly check-in** (all due key results): title "Check in · n key results", "Value now (was €2.9m)", confidence as a 1–10 scale of buttons, then the note; No change, Skip with a reason and the status override stay.
- **Ask another team:** a side window with team, what is needed, by when, the key result, and a "What they will see" preview; the key result's own team is no longer offered.
- **Code:** `ViewSwitch` gained a `radio` mode (a radio group for form choices); `objectiveChecks` (quality) and `krPreview` (okrEdit) in `lib/domain` with unit tests.
- **Tests:** unit tests for the quality checks and the preview line; e2e specs updated for the side-window forms, the metric switch and the confidence scale.
- **Left out:**
  - "Save draft" on the check-in (needs storage for drafts);
  - picking linked work inside the new key result form (it stays on the Work tab);
  - the new override form ("Keep until") and the full share form (teams, Slack, access levels);
  - the wireframe's 0–100 quality score (A–D grade used instead).

## 2026-12-11 — Correctness fixes (slice 64: OKR-AC-20, PLAT-AC-45)
- **Spec:** the fixes found by the full review against spec v22. Tor chose design.md's rule for confidence.
- **Edits saved per field (AC20):**
  - the edit forms for objectives and key results remember the values they opened with;
  - the server keeps every field the form did not change as it is saved now, so someone else's change made meanwhile survives;
  - only a field both people changed to different values is refused, and the message names it ("Someone else changed the tags …");
  - errors in the objective and key result side-window forms now sit in the pinned footer, so they are visible without scrolling.
- **Status:** confidence 4 or less makes an otherwise on-track key result At risk. Behind expected still wins: Off track stays Off track.
- **Expected progress** runs from the period start to the key result's due date when it has one inside the period. This changes the status, the "expected" value and the ideal line in the trend.
- **Reminders:** for a check-in day of Monday to Thursday, the "missed" reminder the next day now checks the same week. Only Friday check-ins are checked on the following Monday.
- **Publish (F9):** publishing the whole cycle notifies everyone in the organisation. A partial publish still notifies only the owners.
- **Discussion:**
  - board viewers can no longer comment, react, give kudos or resolve (`canDiscuss` in `permissions.ts`);
  - resolving checks that the person can see the item;
  - the check-in lookup is scoped to the organisation.
- **Rules:**
  - deleting a person goes through `writeWithEvents`, so it is logged in History, and Undo brings back their memberships and the units they led;
  - API, calendar and connector messages and "Done" / "Not done" now live in `lib/strings.ts`;
  - the "on pace" tone moved to `lib/domain`;
  - preferences are validated with Zod.
- **PLAT-AC-45:**
  - tree groups (Outline, Inbox and other tree tables in a list box) remember which ones a person closed;
  - History sections remember whether they are open or closed.
- **Tests:**
  - unit tests for `mergeFields`, the confidence rule, `krExpectedPct`, `missedWeekOf`, `onPaceTone` and `canDiscuss`;
  - e2e: two people edit one objective at once (views.spec), and a History section stays closed after a reload (close.spec).
- **Left out:**
  - a key result with no check-in becoming At risk after two weeks;
  - objective status from committed key results only;
  - an admin "Reopen period" action (BR6);
  - challenging an override and a per-KR definition of done (F7);
  - archiving a cycle (F1);
  - the screen gaps against the v17 wireframes;
  - F19 tasks (slices 61–63).

## 2026-12-12 — Fixes from the v23 spec review (slice 67: PLAT-AC-43, PLAT-AC-44; re-verified OKR-AC-01, 03, 04, 08, 09, 14, 18, 19, 21, 47, 48, 52, PLAT-AC-45)
- **Rights as in F13:**
  - admins, the CEO (lead of the top unit) and the unit's lead check in, alongside owners and contributors;
  - a key result's owner edits and deletes their own key result;
  - the CEO edits objectives and initiatives; read-only people never manage initiatives;
  - every `can*` rule is exported from `lib/domain/permissions.ts` (a unit test checks it).
- **Undo:** undoing an insert or a delete logs "added" or "removed" with source "undo"; undoing a check-in logs "removed".
- **Trash:** key results (also when dropped through a change request) and initiatives go to Trash for 30 days, like objectives (migration `0045_trash_krs_initiatives`). The daily job (`/api/cron/sync`) purges objectives, key results and initiatives after 30 days and logs each with actor Altely and source "job". Auto-Closing already ran there.
- **`lib/db/actions.ts`:** adding and deleting units, changing a role or home unit, and invites (one or by CSV) go through `writeWithEvents` with `org_id` filters and Undo.
- **Every route** has `error` and `not-found` files (one line with Try again; "This item was deleted or you can't see it" with a link back), from `RouteError` and `RouteNotFound`. Route `loading` files were built and taken out again: with them, opening a side window (`?open=…`) fetched the page but the navigation never landed, so rows and cards stopped opening. Boxes keep their own skeleton loading state.
- **Keyboard and focus:** one focus ring everywhere (2 px accent outline, 2 px offset). Kanban: Space picks a card up, arrows choose the column, Space drops, Escape cancels. Timeline already moved a focused bar with the arrows (Shift for a week).
- **Tokens:**
  - added: `--kicker` (#1F3FD1);
  - changed: `--size-modal` 560 and `--size-sidebar` 360;
  - removed: `--on-accent-soft` and `--ov-*`.
- **Delete confirms:** deleting a report annotation now asks first.
- **Tests:**
  - e2e titles use PLAT-AC-34 to 45;
  - `e2e/ac-coverage.spec.ts` proves OKR-AC-01, 03, 04, 08, 09, 14, 18, 19, 21, 47, 48 and 52;
  - the page-anatomy test (PLAT-AC-43 to 45) now runs axe.
- **Left out (spec unclear, reported to Tor):**
  - where deleted key results and initiatives are listed and restored: the Trash screen (`w-cycle-trash`) shows objectives only, so they come back through Undo;
  - deleting comments: F13 does not say who may;
  - route `loading` files (see above): they need a different way to open side windows first;
  - `canSee` on an initiative parent: it moves to slice 61 with tasks;
  - Undo of a unit delete does not bring back the unit's OKRs: it never did.

## 2026-12-12 — Tasks: the object and one tree (slice 61: OKR-AC-57 partial, OKR-AC-58, OKR-AC-59 partial, OKR-AC-67, OKR-AC-68, OKR-AC-88, OKR-AC-89)
- **Brought in the 61a work** (from the unmerged PR #97 branch): `tasks`, the initiative Tasks tab, the key result Work tab and the Show switch on Execution › Table.
- **Database** (migration `0046_tasks`):
  - `tasks` has a check that it has exactly one parent, an initiative or a key result; the database refuses anything else (OKR-AC-57).
  - New `task_collaborators` and `help_requests` tables. Each help request goes to exactly one person or team and is about exactly one key result, initiative or task.
  - The typed task count columns on `initiatives` are dropped; counts come from tasks (OKR-AC-58).
- **The task migration:**
  - Every Follow-up action is now a task on the same key result, with the same owner, due date and status (OKR-AC-67).
  - Every ask is copied into `help_requests` with the same key result, asker, team, due date, status and decline reason (OKR-AC-88). The copy keeps each ask's id.
  - Until slices 62 and 63:
    - Follow-up reads actions from key result tasks; "Add action" creates a task.
    - Asks stay in `follow_ups`. Slice 62 refreshes the copies, then drops `follow_ups`.
- **Rights:**
  - Adding a task checks the parent is visible and not in the trash. `canSee` now covers initiatives: an initiative is visible unless all the key results it serves are hidden from the person (moved here from slice 67).
  - Who manages a key result's tasks follows `canEditKr`.
- **Work together:** Join and Leave on every task, each with Undo. A task shows who joined ("With …").
- **Show switch** (OKR-AC-59):
  - **Execution › Cards and Kanban** follow the lowest level shown. Cards show that level grouped under its parents. Kanban shows tasks by status (To do, Doing, Blocked, Done); moving a card changes its status with Undo, and Blocked asks why. Initiatives show by their own status.
  - **Strategy › Initiatives** has its own Show switch: Initiatives by default; add Tasks to see them under each initiative, or tick Tasks alone for a flat list. The page offers only these two levels.
  - Each page keeps its own default and each person's choice.
- **Tests:**
  - Unit tests: page defaults and offers, joining.
  - New `e2e/tasks.spec.ts` covers OKR-AC-57 (the database check, Join), 59 (Initiatives, Cards, Kanban), 67 and 88.
  - The existing tests now carry AC IDs: OKR-AC-57/58, 59, 68 and 89.
- **Left out:**
  - My work (68), so OKR-AC-57 stays partial.
  - Show on Timeline, Columns, Planning, Close, Follow-up, the team pages, Company OKRs and Home (slices 63, 65, 66, 68, 69).
  - Help request behaviour and the Ask for help form (62).
  - Handing a task over with a note.
  - Discussion on tasks.

## 62. Help requests and working together (2026-12-12)
Spec v28, slice 62 (F19, F5, F12, F13, F18). ACs: OKR-AC-60, 61, 63, 64, 92; OKR-AC-10 re-verified.
- **One help request model** (`help_requests`): Open, Accepted, Done, Declined, Withdrawn; to a person or a team; about a key result, an initiative or a task. Rules are pure functions in `lib/domain/helpRequests.ts`, exported from `permissions.ts`.
  - **Accept** (OKR-AC-61): the person asked, or any member of the asked team who is not read-only. The first accept takes it. Accepting a request about a task joins the helper to the task; otherwise they are named as the helper.
  - **Decline** needs a reason and notifies the asker. A declined request about a key result shows its risk flag (OKR-AC-10).
  - The asker can **withdraw** it or **mark it Done**; the helper who accepted may mark it Done too.
  - Every write goes through `writeWithEvents` with Undo.
- **One Ask for help form** (w-form-help, a 600 px modal): On · Ask a person or a team · What do you need? · By when · "Mark the task Blocked until someone helps" · what happens next. It replaces the old ask form on the key result's Follow-up.
  - It opens from Ask for help on a task, an initiative's Tasks tab and a key result's Follow-up.
  - **Blocked** opens it with the Blocked box ticked; sending creates the request and blocks the task in one step, with one Undo (OKR-AC-60). The request text becomes the Blocked reason.
- **Where requests show:** under each task, at the top of an initiative's Tasks tab, and (about key results) on Follow-up, My team › Asks to us and the key result's Work tab. Withdrawn requests drop out.
- **Inbox (F12):**
  - A new request reaches the person asked, or every member and the lead of the asked team.
  - Accept, decline and done go back to the asker. Requests about key results still email as asks did.
  - New notification kind "task": a task's owner and collaborators hear about its status changes and comments (OKR-AC-63).
- **Lead reminder** (OKR-AC-92): the daily job reminds a team's lead once about a request still Open after 3 working days, and the request shows Overdue.
- **Discussion on tasks** (OKR-AC-64): every task has a Discussion (comment, mention, reply, resolve, with Undo), using the same component as objectives, key results and initiatives. Discussion on initiatives now checks that the initiative is visible.
- **Migration 0047:**
  - Refreshes each ask's copy in `help_requests` (same id) and copies any action added since slice 61 as a task.
  - Then drops `follow_ups`; Follow-up now reads its asks from `help_requests`.
  - The demo seed writes tasks and help requests directly, plus one blocked task waiting a week on Finance.
- **Tests:**
  - Unit tests: who may accept, decline, withdraw and finish; working days; the reminder rule.
  - New `e2e/help.spec.ts` covers OKR-AC-60, 61 (two tests), 63, 64 and 92.
  - The AC10 test now carries its AC ID. The follow-up, email, initiative and task specs use the new form.
- **Left out:**
  - The team check-in and the team's Help wanted tab, including Overdue there: slice 65 (Teams) is not merged yet. OKR-AC-60 and OKR-AC-92 are partial.
  - My work (slice 68), so "sees it in My work" in OKR-AC-63 is partial.
  - Requests about tasks and initiatives are not listed on the Follow-up page; slice 63 rebuilds that page.
  - Reactions and kudos on tasks: the shared Discussion offers reactions only on check-ins and kudos only on key results that hit target, so OKR-AC-64 is partial.

## 69. Company OKR views (2026-12-12)
- **Strategy › Company OKRs** has the view switch Overview (default) · Rows · Cards · Columns · Map. The page opens in the person's last view. The link carries the view, Show, Display (`group`, `sort`, `fields`, `expand`), the Columns `start` and `path`, and the Map's `mapview`, `depth` and `colour`.
- **Shared controls:** Show (`show:strategy.company`) and Display (Group, Sort, Fields, Open levels, Reset to default) are saved per person on this page and change the list in place.
- **Overview** (OKR-AC-94, 95):
  - objectives against the expected line (a mark on the progress bar, "x% of y% expected");
  - key results with points against expected;
  - the selected key result lists its initiatives;
  - a side panel shows value now, expected by now, gap, confidence, the latest check-in note and progress by week;
  - Brief (this week in sentences) and Decisions (pending changes, open asks, help requests).
- **Rows** (OKR-AC-96, 97): every level from priority to task, with level chips, holds ("1 initiative · 8 tasks"), Help, Team and Tags columns. Open levels decides which rows start closed.
- **Cards** (OKR-AC-98): one card per item at the lowest level shown, grouped under parent paths. Initiative cards show progress, team, milestone and help.
- **Columns** (OKR-AC-99, 100):
  - built on the shared ColumnBrowser, which gains a header slot, an inline slot, N to add, ↑↓ within a column and ←→ between columns;
  - "Start the view with" sits in the first column header;
  - unticked levels are skipped;
  - add in place (title, Owner, Due, Supports): Enter saves with Undo, Esc cancels, and permissions are checked on the server;
  - a "how it connects" links box sits under the columns.
- **Map** (OKR-AC-101), built on the shared MapCanvas:
  - cards have a status bar, progress and confidence with change and trend lines, and Expand to list key results;
  - Depth 3/4, Colour by status or confidence, Objectives · Teams;
  - viewers (presence on `map:<period>`) and notes (a discussion on the cycle's map).
- **Data:** `companyOkrs` adds weekly progress and confidence for the company, its objectives and linked team objectives. `COMMENT_ON` and presence accept `map`. There is no migration.
- **Accessibility fixes:** map cards are focusable groups (not buttons) so Expand and Assign inside them are valid. Overview key result rows select through a real button.
- **Tests:**
  - Unit tests: `lib/domain/companyViews.test.ts` and new map layout tests.
  - `e2e/company-okrs.spec.ts` covers OKR-AC-94 to 101.
  - The company, map and page-anatomy specs were updated for the Overview default and Depth.
  - The OKR-AC-59 test now waits for the side window to close before Reset. Before this, it failed on main too.
- **Left out:**
  - Show and Display on Overview (OKR-AC-95 partial).
  - In Columns, the Team chain goes through team objectives, and + Link opens the objective's side window (OKR-AC-99 partial).
  - Sticky notes placed on the map canvas: notes are in a panel (OKR-AC-101 partial).
  - PLAT-AC-44 conflict: the Map has no summary strip (screens.md), so the strip is now compared between Rows and Cards.

## 65. Teams: the team page (2026-12-12)
PR #97 rebuilt on main: only its Teams commit was kept. The old 61a commits it carried were replaced by slice 61.
- **Teams in the rail** (OKR-AC-69): All teams lists every team with lead, members, on track, checked in this week, blocked tasks, help from · to and what it contributes to. Your teams come first, and a row opens the team page.
- **Team page** (`/teams?unit=<id>`): tabs Overview · OKRs · Work · Help wanted · Members.
  - Every tab has the same header: Period picker · team picker (for people in several teams, OKR-AC-70) · Follow · Team check-in (primary).
  - Home › My team opens your team's page.
- **Follow** (decided with Tor): following a team follows each of its objectives in the period (`follows`, through `writeWithEvents`, one Undo). It shows as Following only when all of them are followed. Objectives added later are not followed automatically.
- **Overview** (OKR-AC-71): tiles for on track, blocked, help and what moved; the team tree; Who is on what, including helpers from other teams; help to and from the team; health; this week.
- **Team check-in** (`tab=checkin`, w-team-checkin, OKR-AC-71): a page replaces the old modal.
  - It shows one key result at a time: value, previous value, confidence by person, the latest note and "Blocked tasks · n".
  - The tasks on the key result (its own and its initiatives', blocked first, with their help requests) use the shared `TaskList`.
  - The add field turns a decision or next step into a task on the key result, with Undo.
  - Previous and Next live in the link (`step`). An agenda in the side panel shows every key result with its state and blocked count. End check-in returns to Overview.
- **OKRs** (OKR-AC-72): the Execution list scoped to the team, with Show defaulting to Objectives · Key results.
  - Our key results that are shared name the other teams.
  - A **Shared with us** box lists other teams' key results shared with this team, with "Our share x of y · owned by …".
- **Work** (OKR-AC-73, partial), **Members** (OKR-AC-76) and **Help wanted** (OKR-AC-79, partial) are as in PR #97. Help wanted now reads the slice 62 help requests.
- **Tests:**
  - Unit tests: `teamFollowPlan`, `tasksOnKr` and `checkInAgenda`.
  - `e2e/teams.spec.ts` names each AC and runs axe, with new tests for the header on every tab, Follow with Undo, the check-in walk and Shared with us.
  - The team check-in spec now uses the page.
- **Left out:**
  - Contributing teams (`initiative_teams`, slice 66).
  - Offer help, Remind and Withdraw on Help wanted (slice 63).
  - The Home action-first layout of Overview (slice 68).
  - Start planning session in a More menu: it stays a button on Overview.
  - Kanban and Timeline on Work.

## 63. Team collaboration lists (2026-12-12)
- **Help wanted** (team page › Help wanted, w-team-help, OKR-AC-79):
  - One box with two groups. To us: Open first (overdue after 3 working days marked), then Accepted with who took it. From us: Open, Accepted and Done.
  - Each row shows the request, what it is about (Key result / Initiative / Task · title), from → to and since when. A row opens the key result or initiative side window with its thread.
  - Actions per row, by the rules in `lib/domain/helpRequests.ts`: Accept, Decline (with a reason), **Offer help** (anyone in the organisation who is not asked and not read-only), **Accept offer** (the asker), **Remind** (the asker or the asking team's lead), Mark done, Withdraw. Every write has Undo; Remind only notifies.
  - Toolbar: Search · Filter (From us · To us, status, person) · count.
  - New column `help_requests.offered_by_id` (migration 0048).
- **Initiative updates** (F19, OKR-AC-66): new table `initiative_updates` (tracked, through `writeWithEvents`).
  - The initiative side window has an Updates tab (Overview · Tasks · Updates · Discussion): post an update with an optional "Help needed"; the author edits or deletes it (delete asks first; Undo on every write).
  - Who may post follows F13 (admin, CEO, lead or member of the owning unit, the initiative owner); contributing units join in slice 66.
  - Updates show in the team feed (team page Overview, this week) and in the weekly digest ("Initiative updates: …", with help needed). The owner and the owning lead are notified.
- **Follow-up** (w-follow-me, w-follow-all): one box "Tasks and help requests" replaces the old actions-and-asks table.
  - For me: My tasks · Help requests to me and my teams · Help requests I sent. All: grouped by team.
  - Header: Period picker · Team picker · New task (primary, on a key result or initiative, with Undo). Toolbar: Search · Filter (Show, status, team) · count · Table / Board · Display (group by).
- **Company OKRs**: the summary strip shows on every view again, Columns and Map included; the PLAT-AC-44 test compares the strip and title on all five views.
- **Tests:** unit tests for the new rules (offer, accept offer, remind, which side of a team, post and edit updates, list order and groups, digest lines); `e2e/initiative-updates.spec.ts` (OKR-AC-66), Help wanted tests in `e2e/teams.spec.ts` (OKR-AC-79), a rewritten `e2e/follow-up.spec.ts`, and the PLAT-AC-44 test.
- **Spec readings** are in `docs/spec-questions.md` (who hears about an update, how offers are stored, who may remind, the Show switch, to us / from us).
- **Left out:**
  - The initiative History tab.
  - The team Overview still shows the old help boxes; slice 68 rebuilds Overview.
  - Contributing teams in update rights and notifications (slice 66).

## 66. Teams: contributing teams (2026-12-12)
- **Data:** new table `initiative_teams` (initiative, team, contact, what they deliver; one row per team), tracked through `writeWithEvents` with Undo (migration 0049). The owning team stays `initiatives.unit_id`.
- **Initiative side window › Overview** (w-side-initiative-teams, OKR-AC-74):
  - Owning team (accountable) and owner.
  - Contributing teams: team, contact, what they deliver, and their tasks done / open (counted by the task owner's home team).
  - Add contributing team (team, contact, what they deliver) and Remove (asks first). Both have Undo. Allowed for the initiative owner and the owning team's lead (and admins and the CEO, per F13).
  - A line saying which team pages the initiative shows on.
- **Notifications (F12):** the contributing team's contact (or its lead, when no contact is set) hears when the team is added or removed, when an update is posted and when the initiative's status changes.
- **Rights (F13, OKR-AC-75, OKR-AC-93)** live in `lib/domain/tasks.ts` and `lib/domain/initiatives.ts` and are re-exported from `permissions.ts`:
  - People in the owning or a contributing team, and the initiative owner, add tasks, **Take** a task (assign to me, with Undo) and post updates.
  - They complete a task (any status change) when they own it or collaborate on it.
  - Edit and delete stay with the task's owner or creator and the owning team's managers. The initiative's status, closing and deleting stay with the owning team.
  - Everyone else can join a task and comment. Instead of the add field they see "Only people in … add and take tasks here". The server refuses add, take, status, edit, delete and update posts with a message naming the teams (or, for edit and delete, who can).
- **Team page › Work (OKR-AC-73):** a named contributing team sees the initiative marked "Contributing · what we deliver". Ours · Contributing · All (Filter › Whose) works as before. Tasks done by our members on other teams' initiatives still show (OKR-AC-77).
- **Demo seed:** Security Operations (contact Samuel O.) and Finance (contact Jonas H.) contribute to "MDR partner offer".
- **Tests:**
  - Unit tests for add, take, complete and edit rights, the team list in refusals, the contributing team checks, task counts per team, and the named relation.
  - `e2e/contributing-teams.spec.ts` covers OKR-AC-73, 74, 75, 77 and 93, with axe.
- **Left out:**
  - My work on Home › Me arrives with the Home template in slice 68, so OKR-AC-77 is partial (proven on both Work tabs and in Follow-up › For me).
  - Contributing teams' updates do not yet show in the contributing team's own feed (only the owning team's).
  - Hand-over with a note (F19) is not part of this slice.

## 68. Home: action first (2026-12-12)
- **One template:** `HomePage` (components/betelos/templates) on Home › Company, Home › Me and the team page Overview (Home › My team opens it): PageHeader → PageTabs → Needs you card (Needs us on a team) → three answer tiles → main (two thirds) and side (one third) (OKR-AC-80).
- **Needs you card** (OKR-AC-81, OKR-AC-82): one cell per kind with its count, the oldest item, who and when, and its own action.
  - Company and Me: check-ins due (Check in opens the key result), asks for you (Accept, Decline in place), decisions waiting (Review), overdue tasks (Mark done in place, Open My work).
  - Team: check-ins due (who; Team check-in), asks to us (Accept, Decline, Offer help), blocked tasks (opens the initiative), decisions.
  - Every action shows a toast with Undo and the count drops without leaving Home. All zero reads "Nothing waits on you this week."
- **Answer tiles** (OKR-AC-83): Are we on track? (My key results on Me) with the 8-week confidence sparkline and the latest value, What moved?, What needs a look?. The confidence bar chart and the health donut are gone.
- **Key results box** (OKR-AC-84): OutlineTree grouped by objective with key result, owner, status, progress and last check-in (new `fields` prop); Show (default Objectives · Key results) adds initiatives and tasks.
- **My work** on Home › Me (OKR-AC-65, completes OKR-AC-57 and OKR-AC-77): my check-ins due, then tasks I own or joined grouped Overdue · Today · This week; tick to complete in place with Undo.
- **What changed** (OKR-AC-85): history log events, check-ins and comments on the tab's key results, initiatives and tasks since the last visit (new table `home_visits`, migration 0050; the first visit shows 7 days); at most 5 rows; See all opens Strategy › History with a "Changes on …" box.
- **Help wanted** (OKR-AC-86): Company the oldest 3 open requests with Offer help; team From us and To us with their actions; Me I asked and I help on with status.
- **Side boxes:** Teams on Company (confidence and status bar; the name opens the team page, OKR-AC-87); Check-ins this week on a team (who has, who has not; Nudge for the lead).
- **Team Overview** (completes OKR-AC-71): Needs us, tiles, our key results, Who is on what, Initiative updates (including initiatives we contribute to), Health metrics; side Help wanted, What changed, Check-ins this week.
- **Tests:** unit tests for the visit window, My work groups, the Needs you cells and the 5-row cut (`lib/domain/homeFirst.test.ts`); `e2e/home-first.spec.ts` covers OKR-AC-80 to 87, 65 and 71, with axe.
- **Left out:**
  - The "Questions" cell on Me (no addressed questions yet; Decisions waiting stands in).
  - Check in in the key result row on Me (Check in is in Needs you, My work and the side window).
  - Home › Company no longer filters key results by status from the old donut.
