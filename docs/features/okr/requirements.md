<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# OKR feature: requirements

What to build and how to know it works. Screens: [screens.md](screens.md) · data and rules: [design.md](design.md) · build order: [tasks.md](tasks.md). Platform rules (navigation, anatomy, components, visual style, collaboration) are in [`docs/platform`](../../platform/README.md) and are not repeated here.

## Summary

The Altely OKR feature turns the company strategy into team-owned objectives and key results, tracked through a weekly Friday check-in and closed with a graded retrospective every quarter. It is built team-first: teams own most OKRs, company OKRs set direction, and every key result links back to a strategic priority or initiative, so the line from strategy to daily work is never broken.

**Scope of this specification**

- All OKR pages, objects, flows, rules and calculations in the simplified Altely app (`/[org]/s`).
- Links into the rest of Altely: Strategy (foundation, priorities, initiatives), Teams, Work (workspaces, sprints, tasks), Meetings and Insights.
- Out of scope for this document: performance reviews, compensation, and the business-case and portfolio approval flow.

**Design principles**

1. **Few and focused.** At most 3 objectives per team and 2–5 key results per objective. The product warns above these limits; it never blocks.
2. **Outcomes, not tasks.** A key result measures a change in a number from a baseline to a target by a date. Tasks and initiatives sit under it, not in it.
3. **Linked, not cascaded.** Teams link their OKRs to company OKRs or priorities ("supports"). Nothing is copied down the hierarchy.
4. **Weekly rhythm.** One check-in per key result per week: value, confidence and a short note. Progress is the number; confidence is the human judgement.
5. **Status is calculated, owners can override.** Status comes from progress against the expected pace. The owner can override it, and every override needs a reason and is logged.
6. **Full history.** Every change stores who, when, the value before and the value after. Any date range can be replayed.
7. **Transparent by default.** Everyone sees every OKR unless it is marked private.
8. **Learning is part of the cycle.** Each cycle ends with a score, a reflection and a decision for each OKR: carry over, drop or done.
9. **The Altely layout.** A navy icon rail with icons only (no section sidebar), a top bar with the breadcrumb and Ask Altely, uppercase page tabs, a page header and Source Sans 3 (see Visual style). Filters sit on the same line as search. Items open in a side window. Existing components are reused.

**Personas**

| Persona | Main need | Key moments |
| --- | --- | --- |
| CEO / strategy lead | See whether the strategy is on track, and where to step in | Cycle planning, mid-cycle review, close |
| Team lead | Set team OKRs that support the company, and run the weekly rhythm | Planning week, Friday check-in, team review |
| Key-result owner | Update the number and the confidence quickly, and flag blockers | Every Friday |
| Contributor | Know what matters and how their work moves it | Day 1, daily work |
| Board member / investor | A short, trustworthy view of progress and risk | Board meeting, quarter close |
| Admin / OKR champion | Set up cycles, rules and permissions, and coach quality | Before the cycle, planning week |


## Features

Twenty-three features (F1–F23) make up the OKR module. Each spec gives the purpose, the behaviour, the rules, the edge cases and how a team collaborates on it (status, sharing, working together and team planning); the calculations are in *Data model and rules* and the testable statements in *Acceptance criteria*.

**Terms used everywhere in this spec and in the app:** *cycle* is the OKR period people see (the table is `periods`; user text never says period or quarter for it); *team* is a unit of type team, and *unit* means any level of the organisation (company, department, team); *help request* is the one word for asking another person or team for help (no dependencies or asks); *collaborator* is a person who joined a task; *contributor* is a person or team sharing a key result; *contributing team* is a team helping on another team's initiative; *key result* is written out in text, KR only in tight tables; *organisation* in prose, Organization only as the Settings tab name.

**Old page codes and names:** some feature texts still use page codes (P1–P14) or older names. Each maps to a screen ID:

| Old code or name | Screen |
| --- | --- |
| P1 OKRs overview | Strategy › Company OKRs (w-strategy-company-rows, w-strategy-company-map) |
| P2 List | Execution (w-execution and its views) |
| P3 Alignment; Coverage matrix | Strategy › Alignment (w-strategy-alignment) |
| P4 Friday check-in | Form: Weekly check-in (w-form-checkin), opened from Home › Me (w-home-me) |
| P5 Reviews | Execution › Cycle › Close (w-cycle-close); Reports › Mid-cycle review (w-reports-review) |
| P6 Reports; Progress trend; Confidence history and spread; Confidence accuracy | Reports › Overview, Cycles and Compare (w-reports-overview, w-reports-cycles, w-reports-compare) |
| P7, P8 side windows | Objective side window (w-side-objective); Key result side window (w-side-kr) |
| P9 Team › OKRs; Health metrics panel | Team page · OKRs (w-team-okrs); health metrics show on Team page · Overview when built |
| P10 Home | Home › Company, My team, Me (w-home-company, w-home-team, w-home-me) |
| P11 Planning board | Execution › Cycle › Planning (w-cycle-planning) |
| P12 OKR library; OKRs › OKR library | Settings › OKRs › Templates (w-settings-okrs-templates) |
| P13 Settings › OKRs; Settings › OKRs › Approvals and permissions | Settings › OKRs › Cycle (w-settings-okrs-cycle) |
| P14 Team planning session | Execution › Cycle › Session (w-cycle-session) |
| Team › Rhythm; Team check-in mode | Team page · Team check-in (w-team-checkin) |
| Work module; Capacity vs planned work | Strategy › Initiatives and its Workload view (w-strategy-initiatives, w-init-workload) |
| Settings › Notifications; Inbox Monday digest | Inbox › Settings (w-inbox-settings); Inbox (w-inbox) |
| Check-in rate by team and week | Reports › Teams (w-reports-teams) |

A view offered in a view switch without its own wireframe (for example Kanban on Initiatives or Follow-up, Table on Settings › OKRs › Templates, Cards on All teams, Kanban and Timeline on a team's Work) is the shared view component showing that page's items and toolbar.

The features follow the app menu: each main section below is a page tab in OKRs (or the place outside OKRs where the feature lives), and each feature sits under the page where it lives. Feature numbers F1–F23 stay the same, so references elsewhere in this document still hold.

Collaboration on every feature follows [the collaboration model](../../platform/collaboration.md).

### Strategy › Company OKRs

The landing page of the OKRs module (P1): the summary strip, then company objectives as expandable rows. Features: F7.

#### F22 Company OKR views

##### Purpose and behaviour

**Purpose:** let leaders read, explore and plan the company's OKRs at every level from one page, choosing the view that fits the question. Decided 12 Dec 2026 from the planner, Plan map (WS15) and Executive brief (WB01) designs.

- **Views:** Overview (default), Rows, Cards, Columns and Map, in the toolbar's view switch. The toolbar is the shared one: Search · Filter · Show · count · view switch · Display. Kanban and Timeline stay on Execution. Each person's last view is kept, and a shared link opens the view, Show levels, Display and Columns path it was shared with.
- **Show and Display:** Show decides which levels are listed (objectives, key results, initiatives, tasks); Display decides how they look (group by, sort, fields, how many levels open). Both are saved per person on this page; Reset returns to the default (Objectives · Key results).
- **Overview:** company objectives as expandable rows with progress against the expected line and status; an open objective lists its key results with points against expected; a selected key result lists the initiatives moving it. A side panel answers "why" for the selected item: value now, expected by now, the gap, confidence, the latest check-in note and progress by week. A switch in the box offers Brief (a written week summary) and Decisions (change requests and help requests waiting).
- **Rows:** one tree from strategic priority down to task, with a key result's own tasks directly under it, a level label on every row, columns that adapt to the level, a Help column for open help requests, and closed rows that say what they hold.
- **Cards:** one card per item at the lowest level shown, grouped under its parents.
- **Columns:** the first column is your choice (strategic priority, objective, team, key result, initiative or owner) and each next column lists the children of the selected card; unticked levels are skipped. Add in place with + or N; keyboard moves between columns. Under the columns, the selected item's links: what it supports, help requests, contributing teams and shared key results.
- **Map:** the company on top, company objectives under it and the teams behind each objective under those (Depth 4 adds strategic priorities). Each card has a status colour bar, key result progress and confidence with change and trend lines, and Expand to list its key results. Objectives | Teams switches the tree; Colour shows status or confidence; viewers and notes are shown on the map.

##### Data

- No new tables. View, Show, Display and the Columns path are per-person preferences and part of the link. Map notes are comments on the cycle's company map. Overview numbers come from check-ins and the expected-progress line (*Data model and rules*).

##### Where it lives, screens and flows

- **Navigation:** Strategy › Company OKRs (opens in Overview).
- **Screens:** Overview (w-strategy-company-overview), Rows (w-strategy-company-rows), Display (w-strategy-company-display), Cards (w-strategy-company-cards), Columns (w-strategy-company-columns), Map (w-strategy-company-map).
- **Acceptance criteria:** AC31–AC33, AC94–AC101

##### Not now

Kanban and Timeline on this page, editing values on the map, and custom map layouts.

![Strategy › Company OKRs · Map](../../../public/specs/okr/pages/w-strategy-company-map.png)

Layout: [`w-strategy-company-map`](../../../docs/screens/wireframes/w-strategy-company-map.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

#### F23 Create: one New button, guided and from template

##### Purpose and behaviour

**Purpose:** create an objective, key result, initiative or task from where you are, in the way that suits you: blank, guided or from a template. Decided 12 Dec 2026 with the board.

- **One shared button (NewButton and NewMenu):** the primary header button on Strategy › Company OKRs reads "New" with a caret. The menu has two parts: on the left the level (Objective, Key result, Initiative, Task), each saying where it will go; on the right the way for that level: Blank, Guided, From template (with the number of templates), the three templates the person used last, and Browse all templates. Other pages keep their own primary button for now and reuse the same component when they move over.
- **Context default:** with a row or card selected (Overview, Rows, Cards, Columns), the menu opens on the level below it with that item as parent ("Task under Partner-sourced pipeline"). With nothing selected it opens on Objective under the company. A key result, initiative or task needs a parent; the form asks for one when there is none.
- **Keyboard:** N opens the menu when focus is not in a field; arrows move; B, G and T pick the way; Escape closes.
- **Blank** opens the existing form for that level in the side window.
- **Guided** opens the side window with a stepper. Objective: Supports · Outcome · Key results · Work · Review. Key result: Measure · Target · Work · Review. Initiative: What it moves · Teams · Tasks · Review. Task: Details · Review. Each step shows the F8 quality checks. Ask Altely suggests key results, initiatives and tasks from the objective and earlier periods; Add puts one in the list as an unsaved item. Save draft saves everything so far as drafts; Back and Next keep what was typed.
- **From template** opens the large modal (`--size-modal-lg`, 1120 px). One line holds the level switch, Search, Function, Source (Company, Altely, Mine) and the count. Cards sit in two columns; the preview on the right shows source, owner, times used and average final score, the template's fill-in fields, and What will be created as a tree with a tick per item. Use template opens the Guided window at Review, filled in; nothing is saved until the person saves. Owners, baselines and dates stay blank.
- **Fill-in fields:** a template can define fields (for example Region, Product, Market), each with a name, a label, an optional default and whether it is required. A field is written as \[name\] in any title or description of the template; the picker asks for each value once and fills it everywhere in the preview and the created items. An empty required field keeps Use template disabled.
- **Save as template:** the ⋯ menu of every objective, key result, initiative and task has Save as template. It copies the item and everything under it (titles, descriptions, metric types, directions, units, targets as suggestions, initiatives and tasks) into a Draft template owned by that person, without owners, baselines, values, check-ins, comments or dates, and opens it in Settings › OKRs › Templates, where words can be turned into fill-in fields.
- **Rights:** creating follows F13 for the level and the parent. A level the person may not create is greyed in the menu with the reason, and the server refuses it anyway. Save as template needs view rights on the item; publishing a company template stays with admins (F17).

##### Rules

| Case | Rule |
| --- | --- |
| A lower-level template used under a parent | A key result template needs an objective; an initiative template a key result or none; a task template an initiative or a key result. The parent comes from the context or is picked at Review |
| Template changed after use | Items already created keep their text; times used and average score count only items created from the template |
| Template retired | It leaves the picker and Recent; items created from it keep the link for reporting |
| Field never used in the text | Warned in the template editor and not asked in the picker |
| Undo | A create from any way is one write with a toast and Undo that removes everything it created and the template use |

##### Where it lives, screens and flows

- **Navigation:** the New button on Strategy › Company OKRs; templates are written and published in Settings › OKRs › Templates (F17)
- **Screens:** New menu (w-new-menu), Form: Guided create (w-new-guided), Modal: From template (w-new-template), Settings › OKRs › Templates (w-settings-okrs-templates)
- **Data:** `templates` gains level and fields; new `template_items` and `template_uses`; `objectives`, `key_results`, `initiatives` and `tasks` get `template_id`
- **Reuse:** NewButton and NewMenu are shared components in `components/betelos`; Blank reuses the existing forms; Guided is one SideWindow with a Stepper; the picker is Modal (large) with FilterBar and Card; the Templates page is the shared ListBox
- **Flows:** UF2 (Start from template opens this picker)

##### Not now

The New button on other pages (Execution, team pages, Initiatives, Follow-up, Home), new planning-session template packs beyond F17, and AI-generated templates.

- **Acceptance criteria:** AC102–AC111

#### F7 Progress, status and confidence

##### Purpose and behaviour

**Purpose:** one honest signal per OKR that everyone reads the same way.

- **Progress** (0–100%) comes from the KR value against baseline and target; objective progress is the weighted average of its KRs (formulas in *Data model and rules*).
- **Expected progress** is a straight line from 0% at cycle start to 100% at the due date (setting: back-loaded curve for aspirational OKRs).
- **Calculated status:** On track (progress ≥ expected − 10 points), At risk (between expected − 25 and − 10), Off track (below expected − 25), Not started (no check-in yet), Done (target met), Closed (graded).
- **Owner override:** the owner can set another status with a reason; the override shows a small marker and expires at the next check-in unless renewed.
- **Confidence** is never averaged into progress. It is shown beside it, and a drop of 3 or more points in one week raises a "Confidence drop" flag for the team lead.
- Status rolls up to objectives as the worst status of committed KRs, unless the owner overrides.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for progress, status and confidence |
| --- | --- |
| Collaborate | Every override shows its reason with a thread; anyone in the team can challenge an override, which asks the owner to confirm or change it |
| Status | The same status words and icons on every page, link preview, digest and export |
| Share | Link previews in Slack, Teams and email carry the live status chip and progress |
| Work together | On shared KRs the confidence of each contributor is shown as a spread (lowest–highest), not hidden in one average |
| Team planning | The team agrees a definition of done for each KR in the session; it is shown next to the status so everyone judges progress the same way |

##### Where it lives, screens and flows

- **Navigation:** every OKR row and side window; overview box on P1
- **Screens:** Status override, Confidence history and spread, List as a board
- **Flows:** UF4
- **Acceptance criteria:** AC7, AC8, AC9, AC31–AC33

##### Not now

Custom status sets, a status formula per key result, and confidence averaged into progress.


### Execution

The outliner of all OKRs (P2), the objective and key result side windows (P7, P8) and their forms. Features: F2, F3, F4, F8.

#### List views

The Execution page's view switch sits at the right end of the page toolbar: **Table, Cards, Kanban, Timeline and Columns** (five views; the map lives on Strategy › Company OKRs). The toolbar is Search · Filter · Show (default Objectives · Key results) · count, then the view switch and Display. Every view shows the same items with the same search, filters and Show levels; group by, sort and fields are set in Display. **Views follow the lowest level shown:** with Objectives · Key results, Cards, Kanban and Timeline show key results; with Tasks ticked they show tasks. Each person's last view is kept, and a shared link opens in the view it was shared from.

| View | Shows (lowest level shown) | Grouping control | Best for |
| --- | --- | --- | --- |
| Table | Outliner tree of the levels shown, down to tasks | Group: Team, Owner, Status or none | Scanning and bulk edit |
| Cards | One card per item: team, title, status, progress, owner and confidence | Sort: Status, Progress, Due or Owner | Showing a team's set at a glance |
| Kanban | Cards in columns | Columns: that level's statuses, Team or Owner | Weekly meetings; spotting what is off track |
| Timeline | A bar per item across the cycle's weeks, with progress fill, due dates and a today line | Group: Team or Owner | Timing, overlaps and late starts |
| Columns | Drill-down columns: choose the first column, then each next column lists the children of the item selected to its left (objectives → key results → initiatives → tasks) | Start with: Team, Objective, Owner or Strategic priority | Planning and following one line from team to work |

**Rules**

- Kanban by status: dropping a card in another column opens the status override with a required reason (F7); cancelling changes nothing. Kanban by team or owner: dropping moves the objective after a confirm.
- Timeline: dragging a bar's ends changes the objective's start or due date; dates outside the cycle show an arrow at the edge.
- Columns: the "+" row at the bottom of a column adds an item under the item selected to its left; ⌥ L links the selected item to another team's objective (F5).
- Cards, Kanban and Timeline open the objective side window (P7) on click, like a list row.
- Every view uses the shared empty, loading and error states (Shared components › States).
- Acceptance criteria: AC26–AC30.

![Execution · Cards view](../../../public/specs/okr/pages/w-exec-cards.png)

Layout: [`w-exec-cards`](../../../docs/screens/wireframes/w-exec-cards.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

![Execution · Kanban view](../../../public/specs/okr/pages/w-exec-kanban.png)

Layout: [`w-exec-kanban`](../../../docs/screens/wireframes/w-exec-kanban.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

![Execution · Timeline view](../../../public/specs/okr/pages/w-exec-timeline.png)

Layout: [`w-exec-timeline`](../../../docs/screens/wireframes/w-exec-timeline.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

![Execution · Columns view](../../../public/specs/okr/pages/w-execution-columns.png)

Layout: [`w-execution-columns`](../../../docs/screens/wireframes/w-execution-columns.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

#### F2 Objectives

##### Purpose and behaviour

**Purpose:** a qualitative, motivating statement of what to achieve this cycle.

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| Title | Text, 10–120 characters | Yes | Quality checker runs on save |
| Level | Company / department / team / individual | Yes | Individual OKRs are off by default (setting) |
| Owner | One person | Yes | Must be a member of the owning unit |
| Owning unit | Company, department or team | Yes | Set by level |
| Contributors | People and teams | No | Contributors can check in on key results they are assigned |
| Type | Committed / Aspirational | Yes, default Committed | Committed is expected at 1.0; aspirational at about 0.7 |
| Supports | Company OKR, strategic priority or must-win battle | Yes for team and department OKRs | At least one link; several allowed |
| Cycle | Cycle | Yes | Annual or quarterly |
| Visibility | Public / unit only / private | Yes, default Public | Private needs a reason; admins always see |
| Tags | Labels | No | Free tags, admin can lock the tag list |
| Description | Rich text | No | Why it matters, what success looks like |

- Soft limits: 3 objectives per unit per cycle (warning at 4, admin setting for the hard cap).
- Delete: allowed for everyone with edit rights; an objective with check-ins is moved to trash for 30 days and logged.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for objectives |
| --- | --- |
| Collaborate | Threads on the title, description and each key result; suggested edits from team members, accepted or declined by the owner |
| Status | Approval state (Draft, In review, Approved, Published) and progress status side by side; last update by whom and when |
| Share | Link with a preview card (title, owner, progress, status); share to a channel; add to a meeting agenda; private objectives only with named people |
| Work together | One owner, up to 2 co-owners, contributors; live presence and co-editing of the description; owner handoff with a note that stays in history |
| Team planning | Candidate objectives are proposed by anyone in the session, grouped, and dot-voted (3 votes each); the top 3 become drafts |

##### Where it lives, screens and flows

- **Navigation:** Strategy › Company OKRs (P1), Execution (P2), objective side window (P7), Team › OKRs (P9)
- **Screens:** P1 Overview, P2 List, P7 Objective side window, New objective form, List views (Cards, Kanban, Timeline, Columns)
- **Flows:** UF2, UF3, UF10
- **Acceptance criteria:** AC2, AC16, AC21, AC26–AC30

##### Not now

Dependencies between objectives, OKR scores used in performance reviews, and objectives owned by several units.

#### F3 Key results

##### Purpose and behaviour

**Purpose:** the measurable outcomes that prove the objective is met.

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| Title | Text | Yes | Must describe an outcome; the checker flags task verbs ("launch", "build", "hold") |
| Metric type | Number / percentage / currency / milestone (done or not) | Yes | Milestone KRs are allowed but limited to 1 per objective (warning) |
| Direction | Increase / decrease / stay above / stay below / within range | Yes | Sets the progress formula |
| Baseline (start value) | Number | Yes | Locked after the first check-in; changes are logged |
| Target | Number | Yes | Changes after Active need a reason and are logged |
| Unit | Text or currency code | Yes for number/currency |  |
| Owner | One person | Yes |  |
| Due date | Date | Default cycle end |  |
| Weight | 1–3 | Default 1 | Used in objective progress |
| Progress source | Manual / child key results / milestones / data connector | Default Manual | Only one source per KR |
| Linked initiative or priority | Link | **Yes** | A key result must always be tied to a priority or an initiative |
| Check-in cadence | Weekly / bi-weekly / monthly | Default weekly | Due day = organisation check-in day (Friday) |

- Soft limit: 2–5 key results per objective.
- A KR can be **shared**: one owner team, other teams listed as contributors with the share they deliver.
- Edge cases: a target that is already met at creation is flagged; a decrease KR with baseline below target is refused with a hint.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for key results |
| --- | --- |
| Collaborate | A thread per key result and per check-in; "Ask the owner" posts a question that the owner must answer or resolve |
| Status | Calculated status, confidence and the stale flag; who checked in last and when |
| Share | Share the KR card or its progress chart as a link or image; embed the live card in a meeting agenda |
| Work together | Shared key results: each contributor team checks in its own share and the owner sees the roll-up; contributors see the same chart and thread |
| Team planning | The team sets baselines together from the attached data, then runs a confidence poll on the proposed target (everyone votes 1–10); a spread wider than 4 points prompts a discussion before commit |

##### Where it lives, screens and flows

- **Navigation:** key result side window (P8), opened from any list; check-ins (P4); Home (P10)
- **Screens:** P8 Key result side window, New key result form
- **Flows:** UF2, UF4
- **Acceptance criteria:** AC3, AC4, AC22

##### Not now

Formula key results that combine several metrics, and progress from tasks or issues.

#### F4 Initiatives and linked work

##### Purpose and behaviour

**Purpose:** connect outcomes to the effort that should move them.

- Initiatives are the existing Altely Strategy object; a key result links to one or more initiatives, and an initiative can serve several key results.
- From a key result, "Add work" offers: link an existing initiative, create a new initiative, add tasks (F19); workspaces and sprints come later.
- Linked work shows open/done counts, effort (planned vs spent hours where timesheets exist) and the next milestone.
- **Effort vs progress signal:** when more than 50% of the linked work is done but the key result is below 25% progress, the KR shows "Work done, outcome not moving".
- Initiatives keep their own status; neither initiatives nor their tasks ever set the KR progress.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for initiatives and linked work |
| --- | --- |
| Collaborate | The initiative thread is shown in both the initiative and the KR side window, so delivery and outcome talk happen in one place |
| Status | Initiative status, task counts and the "work done, outcome not moving" signal; blocked tasks surface on the KR |
| Share | Share the initiative brief; workspaces and sprints link back to the KR they serve |
| Work together | Initiative owner plus task assignees; a workload view shows each person's linked work across KRs so nobody is overloaded |
| Team planning | For each draft KR the team adds the initiatives that should move it, then checks planned hours against team capacity before submitting |

##### Where it lives, screens and flows

- **Navigation:** key result side window › Work tab; Strategy › Initiatives; Work module
- **Screens:** New key result form (linked initiative), Capacity vs planned work
- **Flows:** UF2, UF11

##### Data

- `initiatives`, `kr_initiatives`, `initiative_teams` and `initiative_updates` in *Data model and rules*. Task counts are calculated from `tasks` (F19).
- **Acceptance criteria:** AC58, AC89

##### Not now

Budgets, Gantt dependencies between initiatives, workspaces and sprints, and timesheets (planned and spent hours show only where an integration provides them).

#### F19 Tasks and collaboration

##### Purpose and behaviour

**Purpose:** one chain from outcome to work, Objective → Key result → Initiative → Task, built around the team: asking for help, sharing work, comments and doing work together. Decided 11 Dec 2026 (assessment: Altely: OKRs, initiatives and tasks).

- **Task:** a light object with title, owner, collaborators, due date (optional) and status (To do, Doing, Blocked, Done). It has exactly one parent: an initiative, or a key result for small actions. The server and the database refuse a task without one.
- **One view:** every list page has the Show switch (Objectives, Key results, Initiatives, Tasks), so Execution can show the whole chain as one tree. Each page keeps its own default; Execution's stays objectives and key results. Kanban can show tasks by status.
- **Initiatives count real work:** open, done and blocked counts are calculated from tasks. The "Work done, outcome not moving" signal (F4) uses these counts. An initiative with no tasks shows "No tasks yet".
- **Outcome stays separate from output:** tasks never move key result progress. Task completion shows beside the key result as "4 of 9 tasks done".
- **Help requests:** the one way to ask for help (it replaces F5 dependencies and Follow-up asks). From a task, initiative or key result, a person asks a person or a team. States: Open → Accepted → Done, or Declined (reason required) or Withdrawn (by the asker). A request to a person is answered by that person; a request to a team by any member who is not read-only, and the first accept takes it; the team lead is reminded if it is still open after 3 working days. Accepting a request about a task adds the helper as a collaborator; about an initiative or key result it names them as the helper. The asker marks it Done and can thank the helper. A declined request about a key result sets that key result's risk flag and goes into the next review. Marking a task Blocked asks "Who can unblock this?" and creates the request in the same step.
- **Help wanted:** the team page's Help wanted tab and box list open requests from and to the team; Home › Company lists the oldest open requests across the organisation. Anyone in the organisation can offer to help, which sends the asker an offer to accept; a request has one open offer at a time (a later offer replaces it), and accepting makes the offerer the helper. The asker or the asking team's lead can remind an open request; a reminder only notifies, so it has no Undo. On a team's Help wanted, To us means sent to the team, a unit under it or one of its people (Done hidden); From us means about the team's key results, initiatives or tasks (Open, Accepted and Done).
- **Work together:** anyone with access can join a task as a collaborator and leave it again. Owner and collaborators see it in My work and are told about its comments and status changes. The owner can hand a task over to someone else with a note.
- **Comments:** every task and initiative has a discussion thread (F18): mentions, replies, reactions, resolve, kudos when done.
- **Working out loud:** anyone in the owning or a contributing team posts a short initiative update (what moved, what's next, help needed). It shows on the initiative, in the team's What changed and in the weekly digest.
- **My work:** a box on Home › Me (F21) lists my tasks owned or collaborating, grouped Overdue, Today and This week; check-ins due sit in the Needs you card. Each can be completed in place.
- **Follow-up:** the task migration turns each Follow-up action into a task on the same key result, and each ask into a help request about that key result.

##### Data

- `tasks`, `task_collaborators`, `help_requests` and `initiative_updates`, with their fields, in *Data model and rules*. Every write goes through the event log with Undo.
- `help_requests` replaces `follow_ups` asks; Follow-up actions become `tasks`.
- The typed counts on `initiatives` are dropped; counts are calculated from `tasks`.
- New notification triggers are in F12; rights are in F13.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for tasks |
| --- | --- |
| Collaborate | Discussion on every task and initiative; ask for help to a person or a team; join a task |
| Status | To do, Doing, Blocked, Done; blocked tasks show on the key result and in the team check-in |
| Share | Share an initiative or task with another team or person (F13); follow it for updates |
| Work together | Owner plus collaborators; Help wanted on the team page; My work on Home › Me |
| Team planning | In the planning session, each draft key result gets its initiatives and first tasks |

##### Where it lives, screens and flows

- **Navigation:** the Show switch on every list page; initiative side window › Tasks tab; key result side window › Work tab; Home › Me › My work; Home › My team › Help wanted; Follow-up.
- **Screens:** Execution · Show all levels (w-exec-tasks), Initiative side window · Tasks tab (w-side-initiative-tasks), Form: Ask for help (w-form-help), Help wanted and Who is on what on Home › My team (w-home-team), My work on Home › Me (w-home-me), both in the F21 layout. All built from the shared components.
- **Acceptance criteria: AC57–AC61, AC63–AC68, AC88, AC92**

##### Not now

Sprints, story points, timesheets, custom statuses, task dependencies, sub-tasks, recurring tasks, real-time co-editing, team chat rooms, a skills directory, and Jira, Linear or Asana sync.

#### F20 Teams

##### Purpose and behaviour

**Purpose:** a place for each team: its OKRs, its work, the help it gives and gets, and its people, built for collaboration between teams. Decided 12 Dec 2026 after a board review.

- **Teams in the rail**, between Execution and Follow-up: All teams lists every team; each team has a page with the tabs Overview, OKRs, Work, Help wanted and Members. Home › My team opens your home team's page, with a team picker in the header if you are in several teams. Settings › Organization › Teams stays for admin work.
- **Team OKRs:** as today. Every objective has one owning unit; shared key results (F3) cover outcomes several teams own together and name the other teams.
- **Team initiatives:** one owning team stays accountable for the initiative's status, closing and deleting. The initiative owner or the owning team's lead adds contributing teams, each with a contact and what they deliver; the initiative then shows on their Work tab, and their members can add, take (assign to themselves) and complete its tasks, post updates and comment. Removing a contributing team keeps its tasks and their owners. Rights in F13.
- **Tasks:** always tied to an initiative or a key result (F19); there are no team tasks without an outcome. A task shows on the owning team's page, on the home team page of the person doing it, and in that person's My work.
- **Collaboration on the team page:** help requests from and to the team (F19), who is on what including helpers from other teams, initiative updates, and the team check-in.
- **Reuse:** Overview uses the Home template (F21) and is the same page as Home › My team; OKRs and Work are the shared list with the Show switch, scoped to the team; Help wanted is the F19 list; nothing is rebuilt.

##### Data

- `initiative_teams` (in *Data model and rules*): initiative, unit, contact person, what they deliver. The owning team stays `initiatives.unit_id`.
- A task's doing team is its owner's home unit (`people.home_unit_id`); no new task field. A team's Work tab shows an initiative as Contributing when the team is a named contributing team or one of its members does a task on it; tasks done and open per contributing team are counted by the task owner's home unit.
- Writes go through the event log with Undo.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for teams |
| --- | --- |
| Collaborate | Contributing teams on initiatives; asks and help requests between teams; helpers shown on the team page |
| Status | Owned by the owning team; contributing teams see it and its open tasks |
| Share | Team pages are visible to everyone in the organisation who can see the team's OKRs (F13 rules apply) |
| Work together | Contributing teams' members take tasks; tasks show for the owning team and the doer's team |
| Team planning | The planning session and team check-in start from the team page |

##### Where it lives, screens and flows

- **Navigation:** Teams in the rail (All teams; team page: Overview, OKRs, Work, Help wanted, Members); Home › My team opens your team's page; initiative side window Overview shows contributing teams.
- **Screens:** Teams › All teams (w-teams-all), Team page · Overview (w-team-overview), Team page · OKRs (w-team-okrs), Team page · Work (w-team-work), Team page · Help wanted (w-team-help), Team page · Members (w-team-members), Team page · Team check-in (w-team-checkin), Initiative side window · Overview with contributing teams (w-side-initiative-teams).
- **Acceptance criteria:** AC69–AC77, AC79, AC93

##### Not now

Team charter and working agreements, meeting rhythm, team chat, capacity planning, several owning teams on one initiative.

#### F21 Home: action first

##### Purpose and behaviour

**Purpose:** open with what needs me, then show how things are going and what changed, on one shared Home template (chosen by the board from five layouts, 12 Dec 2026).

- **One template on every Home tab and the team page Overview:** PageHeader → PageTabs → Needs you card → three answer tiles → main column (two thirds) and side column (one third). Company, My team (the team page, F20) and Me each fill it at their level.
- **Needs you card** (Needs us on a team): one cell per kind of action, each with its count, the oldest item, when, and its own button. Company and Me: check-ins due, asks and help requests to me, decisions waiting (change requests, approvals) or questions, overdue tasks. Team: check-ins due, asks to us, blocked tasks, decisions. Acting from the card completes in place, with Undo.
- **Three answer tiles:** Are we on track? (with the 8-week confidence sparkline), What moved?, What needs a look?. The separate confidence chart and the key result health donut leave Home; Reports keeps them.
- **Main column:** key results grouped by objective, using the Show switch (default Objectives · Key results); columns key result, owner, status, progress, last check-in; no Unit column. Team adds Who is on what; Me adds My work (F19).
- **Side column:** Help wanted (Company: oldest open requests across the organisation; team: from us and to us; Me: help I asked for and help I give), What changed since your last visit (from the history log, F14), and Teams on Company or Check-ins this week on a team.

##### Data

- `home_visits`: person, tab (company, team id, me), last seen at. Sets the start of What changed; first visit = last 7 days.
- Everything else is read from existing data: check-ins (F6), change requests (F9), help requests and asks (F19), tasks (F19), events (F14). No counts are stored.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works on Home |
| --- | --- |
| Collaborate | Asks, help requests and questions are answered from the Needs you card and the Help wanted box |
| Status | Answer tiles and the grouped key results show status; the sparkline shows the confidence trend |
| Share | Each box opens the full list it summarises (Execution, Follow-up, Strategy › History, the team page) |
| Work together | What changed shows who moved what since your last visit; Help wanted invites anyone to offer help |
| Team planning | The team page keeps Start planning session in its More menu |

##### Where it lives, screens and flows

- **Navigation:** Home › Company, Home › My team (opens the team page), Home › Me; Teams › team page › Overview.
- **Screens:** Home › Company (w-home-company), Home › My team (w-home-team), Home › Me (w-home-me), Team page · Overview (w-team-overview). New shared parts: NeedsYouCard, Sparkline, and the Home template.

##### Not now

Personal layout editing (moving or hiding boxes), a written weekly brief from Ask Altely at the top of Home, and a full-width team scoreboard.

#### F8 Quality checker and AI assistance

##### Purpose and behaviour

**Purpose:** help people write good OKRs and save time on reporting, without writing the OKRs for them.

- **Rule-based checks (wave 1),** shown as hints while typing and as a score A–D on the draft:
  - objective title over 120 characters or under 10;
  - key result without a number, baseline or target;
  - task verbs in a key result (launch, build, hold, create, implement);
  - more than 5 KRs or more than 3 objectives;
  - no supports link;
  - target equal to baseline;
  - all KRs milestone type.
- **AI drafts (wave 2):** from a strategic priority or a free-text goal, Ask Altely suggests an objective and 3–4 key results with baselines left blank for the user. Nothing is saved until the user accepts.
- **AI summaries (wave 2):** weekly team digest and the review draft: what moved, what is at risk and why (from check-in notes), decisions needed. Every sentence links to the check-ins it came from.
- **AI never** changes values, statuses or targets on its own.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for quality checks and AI |
| --- | --- |
| Collaborate | Quality hints are visible to reviewers, who can add their own hint as a comment on the field |
| Status | Quality score A–D on every draft set; AI-drafted text is marked until a person edits or accepts it |
| Share | AI summaries can be shared only after a person has reviewed them; the shared version names the reviewer |
| Work together | In a session, Ask Altely suggestions appear for everyone at once, and the team keeps or drops each one |
| Team planning | A set check for the whole team: coverage of priorities, balance of leading and lagging KRs, number of milestone KRs, owner workload |

##### Where it lives, screens and flows

- **Navigation:** objective and key result forms; planning session (P14); reviews (P5)
- **Screens:** New objective form (quality score), Write key results in the session
- **Flows:** UF2, UF11
- **Acceptance criteria:** AC11

##### Not now

Whole OKR sets written by AI without a person's review, and automatic approval.


### Strategy › Alignment

The matrix and tree from strategic priorities to team objectives (P3). Features: F5.

#### F5 Alignment and dependencies

##### Purpose and behaviour

**Purpose:** show how every OKR supports the strategy, and make cross-team needs explicit.

- **Supports link:** team and department objectives link to a company objective, a strategic priority or a must-win battle. Links are many-to-many.
- **Alignment views:** Matrix (teams × priorities, cells show linked OKRs) and Tree (left to right from the strategy). An org chart and a top-down cascade list come later.
- **Coverage check:** each priority shows how many OKRs support it; a priority with none shows "No OKRs support this" on P3 and in planning.
- **Orphans:** an OKR with no supports link is listed under "Not linked" and blocks approval of a team's OKR set (setting, on by default).
- **Help between teams:** help between teams uses F19 help requests. From a key result, a team asks another team for help with a description and a due date. States: Open → Accepted → Done, or Declined (reason required) or Withdrawn. Accepted requests appear on both teams' Help wanted tabs and in both teams' check-ins.
- A declined help request about a key result sets that key result's risk flag and is surfaced in the next review.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for alignment and dependencies |
| --- | --- |
| Collaborate | Each help request has its own thread for agreeing scope and date between the two teams |
| Status | Open / Accepted / Done / Declined / Withdrawn; coverage colours per priority on the alignment views |
| Share | Share a filtered alignment view (for example one priority) by link; export it as an image for the board |
| Work together | Joint key results between teams; the asker and the person who accepted are named on every help request |
| Team planning | During planning week the planning board lists open help requests between teams, which are accepted or declined before the cycle starts |

##### Where it lives, screens and flows

- **Navigation:** Strategy › Alignment (P3) with Matrix and Tree views; planning board (P11)
- **Screens:** Strategy › Alignment (w-strategy-alignment), Form: Ask for help (w-form-help)
- **Flows:** UF6
- **Acceptance criteria:** AC10

##### Not now

Team OKRs generated automatically from company OKRs, and weighted alignment scores.


### Home › Me (check-ins)

The weekly check-in form for every due key result (P4). Features: F6.

#### F6 Weekly check-ins

##### Purpose and behaviour

**Purpose:** keep the feedback loop short, so goals keep working.

- Check-in day is set per organisation (default Friday). Key results due show on Home, on P4 and in the Friday reminder.
- A check-in captures: **current value** (or done/not done), **confidence** (1–10, shown as High 8–10, Medium 5–7, Low 1–4), **note** (what moved, what is next, optional blocker) and an optional status override with reason.
- Fast entry: P4 lists all my due key results in one form; Tab moves between fields; "Submit all" saves them in one action. Target: a five-KR check-in in under 2 minutes.
- Each check-in shows the previous value, the change and the expected value today, so the owner sees the gap while typing.
- "No change" check-in: one click, keeps the value, asks for confidence.
- Skipped check-in: allowed with a reason (holiday, data not ready). Missed check-ins are counted in the check-in rate.
- Back-dated check-ins: allowed up to 14 days with the effective date; stored with both the effective date and the entry time.
- Contributors on a shared KR can check in; the owner sees who entered each value.
- Slack and Teams: a Friday message with the due KRs and inline fields (wave 2).

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for check-ins |
| --- | --- |
| Collaborate | Replies and reactions on each check-in; the team lead can ask a follow-up question that stays attached to that week |
| Status | Per key result: due, done, skipped; team completion ("6 of 8") on the team page and Home |
| Share | An auto-composed weekly team update (what moved, risks, blockers) that the lead edits and posts to the team channel |
| Work together | Team check-in mode for the weekly meeting: the team walks through the KRs on one screen, each owner updates live, and presence shows who is in |
| Team planning | Each check-in can add "next steps" that become tasks on the key result (or on one of its initiatives, if the owner picks one), so the weekly check-in also plans the next week |

##### Where it lives, screens and flows

- **Navigation:** Home › Me (check-ins) (P4); Home (P10); Team › Rhythm › weekly check-in mode
- **Screens:** P4 Friday check-in, Team check-in mode, Check-in rate by team and week
- **Flows:** UF4
- **Acceptance criteria:** AC5, AC6, AC18

##### Not now

Check-ins by voice, and check-ins from Slack or Teams before wave 2.


### Execution › Cycle › Planning

The planning board (P11) and the team planning session (P14). Features: F9.

#### F9 Planning and approval

##### Purpose and behaviour

**Purpose:** a short, structured planning week that ends with a published, linked set of OKRs.

- Planning board (P11) shows every unit as a column with its OKR set and a state: **Draft → In review → Approved → Published**.
- Company OKRs are approved by the CEO (or the strategy lead role); team OKRs by the department lead or the CEO (setting).
- Review comments sit on the objective or key result; the reviewer can approve, request changes or approve with comments.
- Checks before a set can be sent to review: every objective has a supports link, every KR has baseline, target and a linked initiative or priority, and limits are respected (warnings are allowed through with a note).
- Help requests between teams raised in planning must be accepted or declined before the cycle starts; open requests are listed on the board.
- "Publish cycle" moves the cycle to Active and notifies everyone. OKRs approved later are published one by one.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for planning and approval |
| --- | --- |
| Collaborate | Review comments on each objective and KR; "Request changes" opens a thread that must be resolved before re-submitting |
| Status | Per team set: Draft, Peer feedback, In review, Approved, Published; the assigned reviewer and due date are shown |
| Share | "Ask for feedback" shares a draft set with peers or another team (comment only) before formal review |
| Work together | Co-drafting with presence; several reviewers can be assigned, with the rule "all must approve" or "any one approves" |
| Team planning | The team planning session (UF11, P14) is where the set is drafted; its output lands on the planning board as one set ready for peer feedback |

##### Where it lives, screens and flows

- **Navigation:** Execution › Cycle › Planning board (P11); Team › Start planning session (P14)
- **Screens:** P11 Cycle planning board, P14 Team planning session, Write key results in the session, Capacity vs planned work
- **Flows:** UF3, UF11
- **Acceptance criteria:** AC23, AC25, AC49–AC51, AC54

##### Not now

Approval chains with more than one approver, and budget approval.


### Execution › Cycle › Close

Mid-cycle review and close (P5). Features: F10.

#### F10 Reviews: mid-cycle, close and retrospective

##### Purpose and behaviour

**Purpose:** adapt in the middle, learn at the end.

- **Mid-cycle review** (default week 6 of 13): auto-drafted page with progress vs expected for each OKR, confidence trend, at-risk list, declined help requests and stale KRs (no check-in in 14 days).
- **Change requests** during Active: change target, change due date, drop KR, add KR, change owner. Each needs a reason; committed OKR changes need approval from the approver role. Approved changes are logged and shown as markers on the progress chart.
- **Close:** each KR gets a final value and a score 0.0–1.0 (calculated, owner can adjust with a reason). Objective score = weighted average.
- **Retrospective per OKR:** what worked, what did not, what we learned (short text each) and a decision: Done · Carry over · Drop.
- **Team retrospective:** three questions plus the team's average confidence accuracy (how well confidence predicted the final score).
- Published review becomes a read-only page under Reviews and can be added to a Meetings agenda or the board pack.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for reviews |
| --- | --- |
| Collaborate | The review draft is a pre-read; participants comment on items before the meeting; decisions are recorded on each item, and each action becomes a task on that item's key result |
| Status | Review: Draft, Scheduled, Held, Published; each decision: Open or Done, with an owner and due date |
| Share | Publish to the team feed and to board viewers; export as PDF; link from the meeting notes |
| Work together | Live review mode: shared screen with presence, an agenda timer per item, and a scribe role that captures decisions |
| Team planning | Retro learnings and carry-overs from the close review appear as the first step of the next team planning session |

##### Where it lives, screens and flows

- **Navigation:** Execution › Cycle › Close (P5); added to Meetings agendas and the board pack
- **Screens:** P5 Mid-cycle review, P5 Close, Target change request, Confidence accuracy
- **Flows:** UF5, UF7, UF8
- **Acceptance criteria:** AC12, AC13, AC55, AC56

##### Not now

Feedback on people and performance ratings.


### Reports

Cycle overview, trends and compare (P6). Features: F11.

#### F11 Dashboards and reports

##### Purpose and behaviour

**Purpose:** answer the leadership questions without a spreadsheet.

| Report | Answers | Default view |
| --- | --- | --- |
| Cycle overview | Are we on track overall? | Progress vs expected, status split, top risks |
| By priority | Is each strategic priority being moved? | Priorities with linked OKRs and their progress |
| By team | Which teams need help? | Team rows with progress, status, check-in rate |
| Trend | Is progress accelerating or stalling? | Weekly progress line per objective |
| What changed | What moved between two dates, and who moved it? | Change list with before/after values |
| Check-in discipline | Is the rhythm alive? | Check-in rate per team and week |
| Confidence accuracy | Are our forecasts honest? | Final score vs confidence at mid-cycle |
| Cycle comparison | Are we getting better at OKRs? | Score, completion and check-in rate per cycle |

- Every report filters by cycle, unit, owner, priority, status and type on the line with search.
- Exports: PDF (board pack layout), CSV and a share link with the viewer's permissions.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for dashboards and reports |
| --- | --- |
| Collaborate | Comment on a chart point or a row; annotate a date with an event ("price change") that shows on every chart for that scope |
| Status | Every report shows its as-of time and the scope it covers |
| Share | Saved views shared with a team; scheduled email of a report; share link with the viewer's permissions; board pack PDF |
| Work together | Team dashboards that everyone in the team sees and can pin views to |
| Team planning | A planning report per team: last cycle's scores, capacity vs planned work, and coverage of priorities |

##### Where it lives, screens and flows

- **Navigation:** Reports (P6) with a report picker; overview boxes on P1 and P9
- **Screens:** P6 Reports, Progress trend, Cycle comparison, What changed between two dates
- **Flows:** UF9
- **Acceptance criteria:** AC24

##### Not now

A custom report builder with formulas, and scheduled exports to BI tools.


### Settings › OKRs › Templates

Templates for every level, written and published here and picked from the New menu (P12). Features: F17, F23.

#### F17 OKR library and templates

##### Purpose and behaviour

- Templates by function (sales, product, engineering, customer success, people, finance, operations) and by priority type (grow revenue, enter a market, improve retention, ISO certification).
- Templates exist at four levels (F23): an objective with its key results, initiatives and tasks; a key result with its initiatives; an initiative with its tasks; a task. Metrics are suggested and baselines stay blank. A template can define fill-in fields such as \[region\].
- Company templates: anyone can draft, admins publish, in Settings › OKRs › Templates. Anyone can turn an item into a draft template with Save as template (F23).

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for the OKR library |
| --- | --- |
| Collaborate | Comments on templates and suggested improvements, which the template owner accepts |
| Status | Draft, Published, Retired; times used and average final score of OKRs started from it |
| Share | Share a team template with other teams or publish it to the company library |
| Work together | Co-authors on a template; the admin publishes |
| Team planning | Start a planning session from a template pack (for example "New market entry"), which pre-fills candidate objectives |

##### Where it lives, screens and flows

- **Navigation:** Settings › OKRs › Templates (P12); the New menu (F23) and the planning session
- **Screens:** Settings › OKRs › Templates (w-settings-okrs-templates)
- **Flows:** UF2, UF11

##### Not now

A public template marketplace and AI-generated templates.

- **Acceptance criteria:** AC91


### Home › My team

The OKRs tab on a team page (P9). Features: F16.

#### F16 Health metrics

##### Purpose and behaviour

**Purpose:** keep watching what must not break while the OKRs push for change (the OKR vs KPI separation).

- A unit can track up to 8 health metrics with a green/amber/red threshold (for example churn below 2%, uptime above 99.9%).
- Health metrics are checked in on the same Friday form but are not OKRs and have no score.
- A health metric in red for 2 weeks suggests creating a key result for it next cycle.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for health metrics |
| --- | --- |
| Collaborate | Comment on a breach and agree an action in the thread |
| Status | Green, amber, red with a 4-week trend arrow |
| Share | Health panel on the team page and in the weekly digest; shareable by link |
| Work together | A named owner per metric, who checks it in each Friday |
| Team planning | The session reviews health metrics; any red for 2+ weeks is suggested as a key result candidate |

##### Where it lives, screens and flows

- **Navigation:** Team › OKRs (P9); Friday check-in form (P4)
- **Screens:** Health metrics panel, P9 Team › OKRs tab
- **Flows:** UF4, UF11

##### Not now

Metric import beyond the F15 connectors, and alert escalation chains.

- **Acceptance criteria:** AC90


### Side window tabs

The History and Discussion tabs on every objective and key result. Features: F14, F18.

#### F14 History and audit

##### Purpose and behaviour

**Purpose:** answer "what changed, when, and who changed it" for any date range.

- Every create, edit, delete, check-in, status override, link change and approval writes an event: actor, time, object, field, value before, value after, source (web, Slack, API, AI-accepted) and reason where required.
- History tab on each objective and KR: a timeline with filters by event type.
- Progress charts show markers for target changes, owner changes and overrides.
- "Compare two dates" (P6, and the History tab): values, statuses and the OKR set on date A vs date B, with the change list between them.
- Events are append-only. Deletions are soft for 30 days, then the object is removed but its events are kept, pseudonymised if the user is deleted.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for history and audit |
| --- | --- |
| Collaborate | Comment on any history event ("why did this target change?"); the owner's answer stays with the event |
| Status | Change markers on charts and a change count per OKR in the cycle |
| Share | A compare view keeps both dates in its link, so the exact comparison can be shared |
| Work together | See every contributor's changes in one timeline; restore an earlier version of a text field |
| Team planning | A one-page summary of last cycle's history (target changes, overrides, missed check-ins) opens the team planning session |

##### Where it lives, screens and flows

- **Navigation:** History tab in each side window; Reports › Compare (P6)
- **Screens:** History tab, What changed between two dates
- **Flows:** UF5
- **Acceptance criteria:** AC14

##### Not now

Editing or deleting history, and restoring single fields beyond Undo and Trash.

#### F18 Discussion and recognition

##### Purpose and behaviour

- Comment threads on objectives, KRs and single check-ins; mentions notify; resolved threads collapse.
- Reactions on check-ins (a small set) to make progress visible without a meeting.
- "Kudos" on a done KR posts to the team feed and the weekly digest.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for discussion and recognition |
| --- | --- |
| Collaborate | This is the shared thread component every feature uses: mentions, replies, reactions, resolve |
| Status | Threads open or resolved; a count of unanswered questions per team on the team page |
| Share | Kudos post to the team feed and, if set, the team channel |
| Work together | A team feed that collects check-ins, status changes, decisions and kudos in one stream |
| Team planning | Highlights from the feed (kudos, resolved blockers) are collected into the retro step of the next session |

##### Where it lives, screens and flows

- **Navigation:** Discussion tab in each side window; Team › OKRs feed (P9); inbox
- **Screens:** Discussion and suggested edit, P7 Objective side window, P9 Team › OKRs tab
- **Acceptance criteria:** AC21

##### Not now

Real-time chat rooms and video.


### Inbox

Notifications in the top bar, with email, Slack and Teams digests. Features: F12.

#### F12 Notifications and digests

##### Triggers and channels

| Trigger | Who | Channel | Default |
| --- | --- | --- | --- |
| Check-in due (Friday 09:00 local) | KR owners | In-app, email; Slack/Teams in wave 2 | On |
| Check-in still missing (Monday 09:00) | KR owner; team lead after 2 misses | In-app, email | On |
| Status turned At risk or Off track | Objective owner, team lead, followers | In-app | On |
| Confidence drop of 3+ points | Team lead | In-app | On |
| Help request received, accepted, declined, offered or done; still open after 3 working days | Receiving team lead / requester | In-app, email | On |
| Task assigned to me, handed over, joined by someone, commented on, or its status changed | Task owner and collaborators | In-app | On |
| Task due tomorrow or overdue | Task owner | In-app; in the weekly digest | On |
| Contributing team added or removed; initiative update posted; initiative status changed | Initiative owner, owning team's lead and each contributing team's contact (its lead when no contact is set); listed in the owning team's weekly digest | In-app; in the weekly digest | On |
| Review requested or approved | Approver / owner | In-app, email | On |
| Comment or mention | Mentioned person, owner | In-app, email | On |
| Weekly digest (Monday) | Everyone, scoped to my teams and follows | Email | On |
| Leadership digest (Monday) | CEO, leaders | Email | On |

- Each person can mute any trigger except help requests addressed to them.
- Quiet hours follow the user's time zone; reminders never go out at weekends.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for notifications |
| --- | --- |
| Collaborate | Mentions, replies in threads I take part in, and answers to my questions |
| Status | An inbox with read and unread, grouped by object; the digest lists what is still waiting on me |
| Share | Team channel routing: a team can send its OKR events to its own Slack or Teams channel |
| Work together | Contributors on shared KRs and both sides of a dependency are notified of changes; owner handoffs notify the new owner |
| Team planning | Planning-week reminders per checklist step, sent to the person who owns that step |

##### Where it lives, screens and flows

- **Navigation:** inbox in the top bar; Settings › Notifications; email, Slack and Teams
- **Screens:** Inbox and Monday digest
- **Flows:** UF4
- **Acceptance criteria:** AC18

##### Not now

SMS, and reminder schedules set per person.


### Settings › OKRs

Cycles, rules, scoring, check-ins and permissions (P13), plus Settings › Integrations. Features: F1, F13, F15.

#### F1 Cycles

##### Purpose and behaviour

**Purpose:** a shared time box for setting, tracking and closing OKRs.

- Default: quarterly cycles inside a yearly cycle. Admins can add custom lengths (4–26 weeks) and a separate annual cycle for company objectives.
- States: **Planning** (drafts allowed, not visible in reports) → **Active** (check-ins open) → **Closing** (grading open, check-ins locked after the close date + 7 days) → **Closed** (read-only except late grading, see AC13; stays in history).
- Planning opens 3 weeks before the start date by default; the admin sets the dates.
- An objective can span cycles (annual) while its key results belong to a quarter.
- Carry over at close copies an OKR into the next cycle with a link to its origin; the history of the original is kept.
- Edge cases: a team created mid-cycle can add OKRs in an Active cycle (flagged "added late"); a cycle cannot be deleted once it has check-ins, only archived.

##### Cycle history, snapshots and overview (v18)

From the cycle evaluation of 11 December 2026.

- **History:** every change to the cycle's settings (check-in day, time zone, wording, thresholds, limits, rules) and every automatic step (moving a period to Closing, purging the trash) is logged with who or what did it, when, and the value before and after. Settings › OKRs › Cycle shows this History.
- **Snapshots:** when a period becomes current, and when it closes, Altely stores a snapshot of its objectives and key results (owner, target, start value, weight, approval). Scope change since start (added, dropped, re-targeted) is measured against the start snapshot.
- **Overview:** Execution › Cycle gets an Overview section first in its section switch (Overview · Planning · Session · Close · Trash): the stage and days left, share on pace and scope change since start in the summary strip, a timeline from planning to close with today, a scope chart, and a readiness table per team for the current stage.
- **Planning** lists every team in scope, including teams with no drafts, and shows the planning deadline in the kicker. The coverage strip says how many planned objectives are not linked to a priority.
- **Session** looks back at the current period while the next one is being planned (the last closed period only when there is no current one).
- **Close** shows readiness for every team to admins and leads of top-level units. Starting the next period with objectives ungraded warns and lists them; the admin may proceed, and those teams can still grade in the closed period. Objectives carried over two or more times show the chain.
- Built in two waves: wave 1 (history, snapshots, Session look-back, fixes; AC46–AC52) and wave 2 (Overview, planning and close readiness, carry-over chain; AC53–AC56). Both are built and merged; see Built (v19) below.

##### Built (v19)

Built and merged on 11 December 2026: wave 1 in [PR #93](https://github.com/torlambrechts-sketch/altely.com/pull/93), wave 2 in [PR #94](https://github.com/torlambrechts-sketch/altely.com/pull/94). The screenshots are of the Northwind demo at 1440 × 1000.

- **Overview (AC53):** Execution › Cycle opens on Overview. The summary strip shows the stage, time left, the share of key results on pace and scope change since start (added, dropped, re-targeted). Each scope figure opens the Scope change list filtered to it, with who and when. Below: a timeline of the period (start, mid-cycle review, end and next period's start, grading closes, today) and a Teams table (key results, on pace, checked in this week, next period's plan).
- **Planning (AC54):** the board keeps one column per team that has drafts, each with its draft, in review and approved counts. A Teams table under it lists every team in scope, also those not started, with the same counts and the session date. The header shows "Planning closes in N days". Decided while building: 13 board columns were unreadable at 1440 px, so the full list is a table.
- **Session (AC49):** looks back on the period being finished.
- **Coverage (AC51):** the strip says how many planned objectives are not linked to a priority, with "Link them".
- **Close (AC55):** admins and leads of top-level units see Close readiness per team: objectives graded, decisions made, retrospective written, ready or not.
- **Starting the next period (AC13):** the confirm lists the teams not done grading and offers "Start … anyway"; those teams can still grade in the closed period.
- **Carry-over chain (AC56):** shown in the objective's side window; Reports › Cycles counts objectives carried two or more times.
- **History (AC46–AC48):** Settings › OKRs › Cycle has a History box: setting changes with who, when, before and after, Undo, and the daily job's steps.
- **Snapshots (AC52):** a start snapshot when a period becomes current, a close snapshot when it closes; Undo removes them with the step.
- **Left out:** the scope chart over time (needs a snapshot per week) and comparing two periods from their close snapshots.

![Execution › Cycle › Overview](../../../public/specs/okr/built/cycle-overview.png)

![Overview › Teams](../../../public/specs/okr/built/cycle-overview-teams.png)

![Planning › Teams](../../../public/specs/okr/built/planning-teams.png)

![Planning › Coverage](../../../public/specs/okr/built/planning-coverage.png)

![Session › Look back](../../../public/specs/okr/built/session-look-back.png)

![Close › Close readiness](../../../public/specs/okr/built/close-readiness.png)

![Start next period with objectives ungraded](../../../public/specs/okr/built/start-next-warning.png)

![Objective side window › Carry-over chain](../../../public/specs/okr/built/carry-chain.png)

![Settings › OKRs › Cycle › History](../../../public/specs/okr/built/cycle-history.png)

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for cycles |
| --- | --- |
| Collaborate | A kickoff note and discussion thread on the cycle; leaders discuss date changes in the thread before the admin applies them |
| Status | Planning / Active / Closing / Closed with a countdown chip ("Planning closes in 4 days"); each team's readiness shown on the cycle: not started, drafting, in review, approved |
| Share | Kickoff announcement to everyone (in-app, email, Slack/Teams); a cycle calendar file (.ics) with planning week, check-in day, mid-cycle review and close |
| Work together | Admin and strategy lead co-own the cycle; a cycle champion per department follows up on teams that are late |
| Team planning | Each team gets a planning-week checklist with owners and due dates: retro of last cycle → draft → peer feedback → review → settle dependencies |

##### Where it lives, screens and flows

- **Navigation:** Settings › OKRs (P13); cycle picker in the page header; planning board (P11)
- **Screens:** Cycle setup, Settings › OKRs
- **Flows:** UF1, UF3, UF8
- **Acceptance criteria:** AC1, AC13, AC46–AC48, AC52, AC53

##### Not now

Several overlapping cycles per team, and fiscal calendars other than the organisation's.

#### F13 Permissions and visibility

##### Roles and rights

| Action | Admin | CEO / strategy lead | Unit lead | KR owner | Member | Viewer / board |
| --- | --- | --- | --- | --- | --- | --- |
| Configure cycles and settings | Yes | — | — | — | — | — |
| Create company OKRs | Yes | Yes | — | — | — | — |
| Create unit OKRs | Yes | Yes | Own unit | — | Draft only (setting) | — |
| Approve OKR sets | Yes | Yes | Child units | — | — | — |
| Edit objective / KR | Yes | Yes | Own unit | Own KR | — | — |
| Check in | Yes | Yes | Own unit | Own and shared KRs | If contributor | — |
| Override status | — | Yes | Own unit | Own KR | — | — |
| Delete | Yes | Yes | Own unit | Own KR | — | — |
| View | All | All | Public + own unit | Public + own | Public + own | Public, or as shared |
| Create initiative | Yes | Yes | Own unit | For own KR | — | — |
| Edit, close or delete initiative; add or remove contributing teams | Yes | Yes | Owning unit | Initiative owner | — | — |
| Post an initiative update | Yes | Yes | Owning or contributing unit | Initiative owner | In owning or contributing unit | — |
| Add a task; take a task (assign to me); complete a task | Yes | Yes | Owning or contributing unit | Own KR and its initiatives | In owning or contributing unit; change status (To do, Doing, Blocked, Done) if owner, creator or collaborator | — |
| Join or leave a task as collaborator | Yes | Yes | Yes | Yes | Anyone who can see the task | — |
| Edit, hand over or delete a task | Yes | Yes | Owning unit of the parent | Own KR and its initiatives | Task owner or creator | — |
| Ask for help; withdraw or mark done own request; offer help | Yes | Yes | Yes | Yes | Yes | — |
| Accept or decline a help request | If addressed | If addressed | To own unit | If addressed | To me, or to my unit (first accept wins) | — |
| Resolve a thread; grant an access request | Yes | Yes | Own unit | Own KR | Resolve own thread | — |
| Write a retrospective; publish a review; manage health metrics | Yes | Yes | Own unit | Own KR retro | — | — |
| Save a report; add an annotation; follow | Yes | Yes | Yes | Yes | Yes | Follow only |

- Private OKRs are visible to the owner, the owning unit's lead, the approver and admins, and are left out of public reports (counted as "private").
- Board viewers get a read-only role limited to company OKRs and published reviews.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for permissions and visibility |
| --- | --- |
| Collaborate | A commenter role: can comment and suggest edits, cannot change values; guests (external advisors) follow in wave 3 |
| Status | Access requests: Pending, Granted, Denied, each with who decided and when |
| Share | Share with people, teams or by link; links for board members can expire on a date |
| Work together | An owner can delegate edit rights on an OKR to a contributor for one cycle; the delegation is logged |
| Team planning | During planning week the team lead can open drafting rights to every team member; they close automatically when the set is submitted |

##### Where it lives, screens and flows

- **Navigation:** Share in every side window; Settings › OKRs › Approvals and permissions
- **Screens:** Share, Settings › OKRs
- **Acceptance criteria:** AC15, AC24

##### Not now

Custom roles, field-level permissions, and guests (wave 3).

#### F15 Integrations

##### Integrations by wave

| Integration | What it does | Wave |
| --- | --- | --- |
| CSV / Excel import | Import OKRs with baselines and owners; map columns; preview before saving | 1 |
| Import from Viva Goals, Perdoo, Tability exports | Mapped templates for the common export files | 1 |
| Microsoft 365 calendar | Review and planning meetings with the OKR agenda link | 1 |
| Slack, Microsoft Teams | Check-in prompts with inline entry, digest, status-change alerts | 2 |
| Jira, Linear | Link epics and issues to initiatives; issue completion shows beside the key result, never in its progress | 3 |
| Data connectors (Google Sheets, HubSpot, Salesforce, SQL) | Auto-update KR values on a schedule, with the last sync time shown | 3 |
| Public API and webhooks | Read/write OKRs and check-ins; events for every change | 3 |

- A KR fed by a connector still accepts a confidence and a note each week; a failed sync shows the KR as stale after 7 days.

##### **Collaboration, status, sharing and team planning**

| Aspect | How it works for integrations |
| --- | --- |
| Collaborate | Replies in a Slack or Teams thread about an OKR are saved to its Altely thread (wave 2) |
| Status | Sync status per connector: connected, last sync time, failed with the reason |
| Share | Altely links unfurl in Slack, Teams and Jira with a live status card |
| Work together | Jira and Linear assignees on linked issues appear as contributors on the KR |
| Team planning | Import backlog epics from Jira or Linear as candidate initiatives in the planning session |

##### Where it lives, screens and flows

- **Navigation:** Settings › Integrations; Settings › OKRs › Import
- **Screens:** Import
- **Flows:** UF1
- **Acceptance criteria:** AC17

##### Not now

Two-way sync of tasks with Jira, Linear or Asana, and writing back to source systems.


## User flows

Eleven flows cover the whole cycle, from first import to the board report. Each step names the page and the result; the cycle diagram at the end of this section shows how they connect.

### UF1 First-time setup and import (admin, 20 minutes)

1. Settings › OKRs: pick the cycle model (quarterly in a year), the check-in day (Friday), terminology (OKR or ORBIT terms) and limits.
2. Confirm departments and teams from Settings › Organization (they already exist in Altely).
3. Import existing OKRs: upload CSV or a Viva Goals, Perdoo or Tability export → map columns → preview with errors per row → import as Draft into the planning cycle.
4. Invite owners; each gets a "Your OKRs are waiting" email with a link to P10.
5. Result: a Planning cycle with drafts, owners invited, nothing visible in reports yet.

### UF2 Draft a team OKR (team lead, 10 minutes per objective)

1. Team › OKRs → New objective. The side window opens on the Overview step.
2. Pick what it supports (company OKR or priority) from a searchable dropdown; the priority's description shows for context.
3. Write the title; the quality checker scores it live. Optional: "Suggest with Ask Altely" or "Start from template".
4. Add 2–5 key results: metric type, direction, baseline, target, unit, owner, linked initiative or priority. Hints flag task verbs and missing numbers.
5. Add work: link initiatives or workspaces, or create a new initiative.
6. Save as Draft. The planning board shows the team column with 1 draft.

### UF3 Review and approve an OKR set (department lead or CEO)

1. P11 Planning board → filter "In review" → open a team column.
2. Read each objective with its checks (green ticks or warnings) and its coverage of priorities.
3. Comment on a KR, then choose Approve, Approve with comments or Request changes.
4. When every set is approved and dependencies are settled, the admin clicks Publish cycle on the cycle start date.
5. Result: the cycle is Active; everyone gets the launch email; Home shows My OKRs.

### UF4 Friday check-in (KR owner, 2 minutes)

1. Friday 09:00: reminder in-app and email (Slack/Teams in wave 2) with "Check in now".
2. P4 opens with all my due key results in one form: last value, expected value today, input, confidence slider, note.
3. Enter values; status updates live. Mark one KR "No change" with one click.
4. If the status turns At risk, the note field asks for the blocker and an optional dependency request.
5. Submit all. A short summary confirms: 4 updated, 1 no change, team completion 6 of 8.
6. Result: events logged, charts updated, team lead sees the update in the team feed.

### UF5 Change a target mid-cycle (KR owner + approver)

1. KR side window → Edit target → a change request form opens: new value, reason, effective date.
2. Aspirational OKRs: the change applies at once and is logged. Committed OKRs: the approver gets a request.
3. Approver accepts or declines with a comment.
4. Result: the progress chart shows a marker on the date; history keeps the old and new target.

### UF6 Ask another team for help (help request)

1. KR side window → Ask for help: a team or a person, what is needed, due date.
2. The team's members get it in the Inbox and on the team's Help wanted tab; any member who is not read-only accepts (the first accept takes it) or declines with a reason. The lead is reminded after 3 working days.
3. Accepted: it shows on both teams' Help wanted tabs and in their check-ins until the asker marks it Done. Declined: the key result gets a risk flag and the request goes into the next review. The asker can withdraw it at any time.

### UF7 Mid-cycle review (leadership, 60 minutes)

1. Week 6: the review page (P5) is auto-drafted on Monday and added to the leadership meeting agenda.
2. Leaders read the summary, then go through the at-risk list in order of impact on priorities.
3. For each item: keep, change target, drop or add support. Decisions are recorded as change requests and approved in the meeting.
4. Publish the review; it appears in Reports and the team feeds.

### UF8 Close, grade and retrospect (owners, team lead, 30 minutes per team)

1. Last week of the cycle: owners enter final values; scores are calculated.
2. Owners adjust a score only with a reason; team lead confirms.
3. Each OKR gets a retrospective (worked, did not, learned) and a decision: Done, Carry over or Drop.
4. Team retrospective: three questions and confidence accuracy.
5. Carry-overs are copied as drafts into the next planning cycle with a link back.
6. Result: the cycle moves to Closed after the close date; reports show final scores.

### UF9 Board report (CEO, 10 minutes)

1. Reports → Cycle overview → scope Company → export "Board pack" PDF.
2. Or share the published review with the board viewer role; board members see company OKRs and reviews only.

### UF10 Contributor's day 1

1. Log in → Home shows the company priorities, my team's OKRs and the KRs I contribute to.
2. Opening a KR shows why it matters (the supports chain) and the work linked to it, so the contributor can see how their tasks move the number.

### UF11 Team planning session (whole team, 90 minutes)

1. Team › OKRs → Start planning session (team lead or a facilitator). Everyone in the team gets a link; presence shows who has joined. Roles: facilitator, scribe, participants.
2. **Look back (15 min):** last cycle's scores, retro learnings, carry-overs, health metrics in red and the one-page history summary.
3. **Ideas (15 min):** each person adds candidate objectives on cards, silently first, then the facilitator groups duplicates. Company priorities and template packs sit beside the board.
4. **Vote (10 min):** dot voting, 3 votes each; the top 3 become draft objectives with an owner chosen in the room.
5. **Write key results (30 min):** small groups co-write KRs for each objective with live hints from the quality checker; the confidence poll runs on each target, and wide spreads are discussed.
6. **Link work and capacity (15 min):** add initiatives and dependency requests; the capacity bar compares planned hours with team capacity and turns amber above 85%.
7. **Submit (5 min):** the set check runs; the lead submits the set for peer feedback or review. Unfinished items stay as drafts with owners and due dates.
8. Result: one team set on the planning board, decisions and votes kept in the session record, and every participant notified of what they own.

### How the flows connect

![OKR cycle · how the ten flows connect](../../../public/specs/okr/cycle.png)

The Friday check-in runs every week; the mid-cycle review changes it through approved requests, and the close feeds carry-overs and lessons into the next plan.


## Acceptance criteria

One testable line per criterion, in EARS form. Every task in [tasks.md](tasks.md) names the IDs it satisfies; every e2e test names the ID it proves. Page-anatomy and component criteria are platform rules: see `PLAT-AC` in [anatomy.md](../../platform/design-system/anatomy.md) and [components.md](../../platform/design-system/components.md).

| ID | Was | Feature | Requirement (EARS) |
| --- | --- | --- | --- |
| OKR-AC-01 | AC1 | F1 | WHEN an admin publishes a cycle, THE SYSTEM SHALL ensure that its state becomes Active, every approved OKR in it is Published and each owner is notified within 1 minute. |
| OKR-AC-02 | AC2 | F2 | WHEN a team objective has no supports link, THE SYSTEM SHALL ensure that Send to review is disabled and the reason is shown. |
| OKR-AC-03 | AC3 | F3 | WHEN a KR has no linked initiative or priority, THE SYSTEM SHALL ensure that the objective cannot leave Draft. |
| OKR-AC-04 | AC4 | F3 | WHEN the first check-in is saved, THE SYSTEM SHALL ensure that the baseline field is locked and shows a lock icon with the date. |
| OKR-AC-05 | AC5 | F6 | WHEN an owner submits 5 check-ins with Submit all, THE SYSTEM SHALL ensure that 5 check-in rows and 5+ events are stored, statuses update on every page in the same session, and the team feed shows the update with who and when. |
| OKR-AC-06 | AC6 | F6 | WHEN a check-in is back-dated 10 days, THE SYSTEM SHALL ensure that it is stored with effective date and entry time, and the chart places it on the effective date. |
| OKR-AC-07 | AC7 | F7 | WHEN progress is 30 points below expected, THE SYSTEM SHALL ensure that status shows Off track on P1, P2, P7 and Home. |
| OKR-AC-08 | AC8 | F7 | WHEN an owner overrides status, THE SYSTEM SHALL ensure that a reason is required, a marker shows on the status chip, and the override clears at the next check-in unless the owner sets it again on that check-in. |
| OKR-AC-09 | AC9 | F7 | WHEN confidence drops by 3+ points in a week, THE SYSTEM SHALL ensure that the team lead gets an in-app alert. |
| OKR-AC-10 | AC10 | F5 | WHEN a help request about a key result is declined, THE SYSTEM SHALL ensure that a reason is required and the requesting KR shows a risk flag. |
| OKR-AC-11 | AC11 | F8 | WHEN a KR title starts with "Launch", THE SYSTEM SHALL ensure that the quality hint "This reads like a task" appears before saving. |
| OKR-AC-12 | AC12 | F10 | WHEN a target change is requested on a committed OKR, THE SYSTEM SHALL ensure that the approver receives a request; on approval the chart shows a marker on the effective date. |
| OKR-AC-13 | AC13 | F10 | WHEN the cycle is closed, THE SYSTEM SHALL ensure that every KR has a score, each OKR has a decision, and carry-overs exist as drafts in the next cycle with an origin link; if an admin starts the next period with objectives still ungraded, Altely first lists the teams and objectives not done, the admin confirms, and those teams can still grade in the closed period. |
| OKR-AC-14 | AC14 | F14 | WHEN a user picks two dates in Compare, THE SYSTEM SHALL ensure that the page lists every changed value, status and OKR with before, after, actor and time. |
| OKR-AC-15 | AC15 | F13 | WHEN a viewer opens a private OKR link, THE SYSTEM SHALL ensure that access is denied and nothing about the OKR is shown. |
| OKR-AC-16 | AC16 | F2 | WHEN an objective with check-ins is deleted, THE SYSTEM SHALL ensure that it moves to trash for 30 days, a delete event is logged, and it can be restored. |
| OKR-AC-17 | AC17 | F15 | WHEN a CSV import has 3 bad rows, THE SYSTEM SHALL ensure that the preview lists the 3 rows with the error per row and imports the rest only on confirm. |
| OKR-AC-18 | AC18 | F12 | WHEN a KR owner misses Friday, THE SYSTEM SHALL ensure that a reminder goes out Monday 09:00 local time; after a second miss the team lead is told. |
| OKR-AC-19 | AC19 | All | WHEN two people open the same objective, THE SYSTEM SHALL ensure that each sees the other's avatar in the side window within 2 seconds. |
| OKR-AC-20 | AC20 | All | WHEN two people edit the description at the same time, THE SYSTEM SHALL ensure that both changes are kept; numbers and statuses are saved per field and never overwrite each other silently. |
| OKR-AC-21 | AC21 | F2 | WHEN a team member without edit rights suggests a new title, THE SYSTEM SHALL ensure that the owner gets the suggestion and can accept or decline; the decision is logged. |
| OKR-AC-22 | AC22 | F3 | WHEN a shared KR has contributors from 2 teams, THE SYSTEM SHALL ensure that each team checks in its own share and the owner's chart shows the roll-up and the confidence spread. |
| OKR-AC-23 | AC23 | F9 | WHEN a draft set is shared for feedback, THE SYSTEM SHALL ensure that peers can comment but not edit, and the set shows "Peer feedback" on the planning board. |
| OKR-AC-24 | AC24 | F11 | WHEN a report link is shared with a board viewer, THE SYSTEM SHALL ensure that the viewer sees only company OKRs and published reviews. |
| OKR-AC-25 | AC25 | UF11 | WHEN a team runs a planning session and submits, THE SYSTEM SHALL ensure that the set appears on the planning board, votes and decisions are stored with the session, and each new owner is notified. |
| OKR-AC-26 | AC26 | F2 | WHEN a person switches the List view, THE SYSTEM SHALL ensure that the same OKRs show with the same search and filters, and that view is kept for the person on their next visit. |
| OKR-AC-27 | AC27 | F2 | WHEN a Kanban card is dropped in another status column, THE SYSTEM SHALL ensure that the status override opens with the reason required; cancelling leaves the status unchanged. |
| OKR-AC-28 | AC28 | F2 | WHEN a Timeline bar's end is dragged, THE SYSTEM SHALL ensure that the objective's due date changes, shows in its History tab, and other viewers see it in the same session. |
| OKR-AC-29 | AC29 | F2 | WHEN Columns starts with Team and Sales is selected, THE SYSTEM SHALL ensure that the next column lists only Sales objectives, and the one after lists the selected objective's key results. |
| OKR-AC-30 | AC30 | F2 | WHEN a shared link to the List is opened, THE SYSTEM SHALL ensure that it opens in the view, grouping and filters it was shared with. |
| OKR-AC-31 | AC31 | Company OKR views | WHEN Map is chosen in the Company OKRs box on the Overview, THE SYSTEM SHALL ensure that the company, company objectives and the teams behind them show as a tree (Depth 4 adds strategic priorities), with the same cycle and filters as Rows. |
| OKR-AC-32 | AC32 | Company OKR views | WHEN a company objective has no key result with a team, THE SYSTEM SHALL ensure that its card shows the count in red, a dashed No team yet card sits under it, and the gap banner counts its key results. |
| OKR-AC-33 | AC33 | Company OKR views | WHEN a team is dragged onto an objective, or Assign a team is used, THE SYSTEM SHALL ensure that the link form opens; once saved, the team card shows under the objective and the link appears in the objective's History tab. |
| OKR-AC-46 | AC46 | F1 | WHEN an admin saves the check-in day, time zone, wording, status thresholds, limits or rules, THE SYSTEM SHALL ensure that one event per changed setting is stored with the admin, time, value before and value after, and shows in Settings › OKRs › Cycle › History in the same session. |
| OKR-AC-47 | AC47 | F1 | WHEN the daily job moves a period to Closing, THE SYSTEM SHALL ensure that an event is stored on the period with actor “system”, source “job” and the state before and after. |
| OKR-AC-48 | AC48 | F1 | WHEN the trash purge deletes an objective after 30 days, THE SYSTEM SHALL ensure that an event is stored with actor “system” and the objective's title, unit and period. |
| OKR-AC-49 | AC49 | F9 | WHEN a team lead opens the Session while the next period is in planning, THE SYSTEM SHALL ensure that the look-back shows the current period (scores so far, decisions, retrospective); the last closed period only when there is no current one. |
| OKR-AC-50 | AC50 | F9 | WHEN Home › My team is opened, THE SYSTEM SHALL ensure that its More menu offers “Start planning session”, and no unfilled placeholder such as {team} shows in the header, tabs, answer tiles or boxes. |
| OKR-AC-51 | AC51 | F9 | WHEN planned objectives are not linked to a strategic priority, THE SYSTEM SHALL ensure that the coverage strip shows how many planned objectives are unlinked, with a link to them. |
| OKR-AC-52 | AC52 | F1 | WHEN a period becomes current, or closes, THE SYSTEM SHALL ensure that a start (or close) snapshot of its objectives and key results is stored with owner, target, start value, weight and approval; snapshots are never edited. |
| OKR-AC-53 | AC53 | F1 | WHEN Execution › Cycle › Overview is opened during a current period, THE SYSTEM SHALL ensure that it shows the stage, days left, share on pace and scope change since start (key results added, dropped, re-targeted), each figure opening its list with who and when. |
| OKR-AC-54 | AC54 | F9 | WHEN Planning is opened, THE SYSTEM SHALL ensure that every team in scope is listed, including teams with no drafts, with draft, in review and approved counts, and the planning deadline shows in the kicker. |
| OKR-AC-55 | AC55 | F10 | WHEN an admin or a lead of a top-level unit opens Close, THE SYSTEM SHALL ensure that close readiness shows for every team: objectives graded, decisions made, retrospective written. |
| OKR-AC-56 | AC56 | F10 | WHEN an objective has been carried over two or more times, THE SYSTEM SHALL ensure that the chain shows on the objective and is counted in Reports › Cycles. |
| OKR-AC-57 | AC57 | F19 | WHEN a person adds a task to an initiative or a key result, THE SYSTEM SHALL ensure that the task has exactly one parent, an owner, status To do and a due date if one was given; it shows in that parent's task list and in the owner's My work, and Undo removes it; a task with no parent is refused by the server and by the database. |
| OKR-AC-58 | AC58 | F19 | WHEN a task's status changes, THE SYSTEM SHALL ensure that the initiative's open, done and blocked counts are recalculated from its tasks, and the "Work done, outcome not moving" signal uses them. |
| OKR-AC-59 | AC59 | F19 | WHEN someone ticks Tasks in Show on a list page, THE SYSTEM SHALL ensure that the tree shows objective, key result, initiative and task, with key result tasks directly under the key result; ticked without their parents, tasks list flat with what they belong to; each page keeps its own default and each person's choice is remembered per page. |
| OKR-AC-60 | AC60 | F19 | WHEN a task is marked Blocked, THE SYSTEM SHALL ensure that Altely asks who can unblock it and creates a help request in the same step; the blocked task shows on its key result and in the team check-in. |
| OKR-AC-61 | AC61 | F19 | WHEN someone asks a person or a team for help on a task, initiative or key result, THE SYSTEM SHALL ensure that the request reaches them in the Inbox with status Open; for a team, any member who is not read-only can answer and the first accept takes it; accepting a request about a task adds the helper as a collaborator, otherwise names them as the helper; declining needs a reason and notifies the asker; the asker can withdraw it or mark it Done. |
| OKR-AC-63 | AC63 | F19 | WHEN a person joins a task, THE SYSTEM SHALL ensure that they become a collaborator, see it in My work and are notified of its comments and status changes. |
| OKR-AC-64 | AC64 | F19 | WHEN a task or initiative is discussed, THE SYSTEM SHALL ensure that comments, mentions, replies, reactions, resolve and kudos work as on objectives and key results (F18). |
| OKR-AC-65 | AC65 | F19 | WHEN a person opens Home › Me, THE SYSTEM SHALL ensure that My work lists their check-ins due and their tasks due this week, owned or collaborating, overdue first, each completable in place. |
| OKR-AC-66 | AC66 | F19 | WHEN an initiative owner posts an update, THE SYSTEM SHALL ensure that it shows on the initiative, in the team feed and in the weekly digest, with any help needed. |
| OKR-AC-67 | AC67 | F19 | WHEN the task migration runs, THE SYSTEM SHALL ensure that each existing Follow-up action becomes a task on the same key result with the same owner, due date and status (open → To do, done → Done). |
| OKR-AC-68 | AC68 | F19 | WHEN a task changes, THE SYSTEM SHALL ensure that the key result's progress never changes; task completion shows beside the key result as "done of total tasks". |
| OKR-AC-69 | AC69 | F20 | WHEN someone opens Teams in the rail, THE SYSTEM SHALL ensure that All teams lists every team with its lead, members, share of key results on track, checked in this week, blocked tasks, help from and to it, and initiatives it contributes to; their own teams come first and a row opens the team page. |
| OKR-AC-70 | AC70 | F20 | WHEN someone opens Home › My team, THE SYSTEM SHALL ensure that it opens the team page of their team (the same page, not a copy); a person in several teams lands on their home team and switches with the team picker in the page header. |
| OKR-AC-71 | AC71 | F20 | WHEN a team page's Overview is opened, THE SYSTEM SHALL ensure that it shows on track, blocked tasks, help wanted and what moved, the team's key results, who is on what including helpers from other teams, and help wanted from and to the team; Team check-in starts the team check-in. |
| OKR-AC-72 | AC72 | F20 | WHEN a team page's OKRs tab is opened, THE SYSTEM SHALL ensure that it is the Execution list scoped to that team with the Show switch (default Objectives · Key results); shared key results name the other teams. |
| OKR-AC-73 | AC73 | F20 | WHEN a team page's Work tab is opened, THE SYSTEM SHALL ensure that it lists initiatives the team owns and those it contributes to (marked Contributing, with what it delivers), with their tasks; Show defaults to Initiatives · Tasks and Ours · Contributing · All filters the list. |
| OKR-AC-74 | AC74 | F20 | WHEN an initiative's owner, the owning team's lead, the CEO or an admin adds a contributing team with a contact and what it delivers, THE SYSTEM SHALL ensure that the initiative shows on that team's Work tab, the contact is notified, and Undo removes the team. |
| OKR-AC-75 | AC75 | F20 | WHEN a member of a contributing team works on an initiative, THE SYSTEM SHALL ensure that they can add, take and complete its tasks and comment, and post updates, but the initiative's status, closing and deleting stay with the owning team. |
| OKR-AC-76 | AC76 | F20 | WHEN a team page's Members tab is opened, THE SYSTEM SHALL ensure that it lists members with role, key results owned, tasks open and last check-in, and Helping us lists people from other teams on the team's tasks; editing members stays in Settings › Organization › Teams. |
| OKR-AC-77 | AC77 | F20 | WHEN a member of team B owns a task on team A's initiative, THE SYSTEM SHALL ensure that the task shows on team A's Work tab, on team B's Work tab and in the person's My work. |
| OKR-AC-79 | AC79 | F20 | WHEN a team page's Help wanted tab is opened, THE SYSTEM SHALL ensure that it lists open help requests from and to the team with who asked, for what and since when; Accept, Decline and Offer help work as in F19, and anyone in the organisation can offer to help. |
| OKR-AC-80 | AC80 | F21 | WHEN any Home tab or a team page's Overview opens, THE SYSTEM SHALL ensure that the page shows, in order, the Needs you card (Needs us on a team), three answer tiles, then the main column (two thirds) and the side column (one third); the side column holds What changed on every tab. |
| OKR-AC-81 | AC81 | F21 | WHEN the Needs you card shows, THE SYSTEM SHALL ensure that it has one cell per kind (Company and Me: check-ins due, asks and help requests to me, decisions waiting or questions, overdue tasks; team: check-ins due, asks to us, blocked tasks, decisions), each with its count, the oldest item, when, and its own action; a kind with nothing shows 0; when every count is 0 the card reads "Nothing waits on you this week.". |
| OKR-AC-82 | AC82 | F21 | WHEN someone checks in, accepts, declines, replies or approves from the Needs you card, THE SYSTEM SHALL ensure that the action completes without leaving Home, the count drops in the same session, and a toast with Undo shows. |
| OKR-AC-83 | AC83 | F21 | WHEN the Are we on track? tile shows, THE SYSTEM SHALL ensure that it carries the 8-week confidence sparkline with the latest value; Home has no separate confidence chart and no key result health donut. |
| OKR-AC-84 | AC84 | F21 | WHEN the key results box on any Home tab shows, THE SYSTEM SHALL ensure that key results are grouped under their objectives (Show default Objectives · Key results) with the columns key result, owner, status, progress and last check-in; there is no Unit column; the Show switch changes the levels as on list pages. |
| OKR-AC-85 | AC85 | F21 | WHEN What changed shows, THE SYSTEM SHALL ensure that it lists, newest first, the events from the history log (F14) on the tab's key results, initiatives and tasks since the person last opened that tab, each with who, what (before → after) and when; on a first visit it shows the last 7 days; at most 5 rows, with See all opening Strategy › History filtered the same way. |
| OKR-AC-86 | AC86 | F21 | WHEN the Help wanted box shows, THE SYSTEM SHALL ensure that on Company it lists the oldest 3 open help requests across the organisation with Offer help; on a team it lists from us and to us with Accept, Decline and Offer help; on Me it lists help I asked for and help I give, each with its status. |
| OKR-AC-87 | AC87 | F21 | WHEN the Teams box on Home › Company shows, THE SYSTEM SHALL ensure that it lists every team with a status bar and its confidence, and a click opens that team's page. |
| OKR-AC-88 | AC88 | F19 | WHEN the task migration runs, THE SYSTEM SHALL ensure that each existing ask becomes a help request about the same key result, from the same person to the same team, with the same due date and status (open → Open, accepted → Accepted, done → Done, declined → Declined with its reason), and nothing is lost. |
| OKR-AC-89 | AC89 | F4 | WHEN more than half of the tasks on a key result's initiatives are done while its progress is below 25%, THE SYSTEM SHALL ensure that the key result shows "Work done, outcome not moving" in its side window and on Execution, and the signal goes away when either condition stops holding. |
| OKR-AC-90 | AC90 | F16 | WHEN a health metric is red at two check-ins in a row, THE SYSTEM SHALL ensure that its owner and the team lead are told, and the next planning session lists it as a key result candidate. |
| OKR-AC-91 | AC91 | F17 | WHEN someone starts an objective from a template, THE SYSTEM SHALL ensure that the Guided window opens at Review, filled with the template's objective, key results with metrics and blank baselines, and suggested initiatives; nothing is saved until they save, and the template's times-used count goes up by one. |
| OKR-AC-92 | AC92 | F19 | WHEN a help request to a team is still Open after 3 working days, THE SYSTEM SHALL ensure that the team lead gets a reminder in the Inbox once, and the request shows as overdue on the team's Help wanted tab. |
| OKR-AC-93 | AC93 | F13 | WHEN someone who is not in the owning or a contributing team opens a task on an initiative, THE SYSTEM SHALL ensure that they can join it as a collaborator and comment, but cannot add, edit, take or delete tasks there; the server refuses those actions with a message naming who can. |
| OKR-AC-94 | AC94 | F22 | WHEN someone opens Strategy › Company OKRs, THE SYSTEM SHALL ensure that it opens in Overview the first time and in the person's last view after that; a shared link opens the view, Show levels, Display and Columns path it was shared with. |
| OKR-AC-95 | AC95 | F22 | WHEN a key result is selected in Overview, THE SYSTEM SHALL ensure that the side panel shows value now, expected by now, points against expected, confidence with its change, the latest check-in note under Why it reads this way, and progress by week; its initiatives show under the row; Open key result opens its side window. |
| OKR-AC-96 | AC96 | F22 | WHEN all four levels are ticked in Show in Rows, THE SYSTEM SHALL ensure that the tree shows objective › key result › initiative › task, with a key result's own tasks directly under it; each row has its level label and the columns for its level; a closed row shows what it holds, for example "2 initiatives · 7 tasks"; the count names the lowest level shown. |
| OKR-AC-97 | AC97 | F22 | WHEN someone changes Group by, Sort, Fields or Open levels in Display, THE SYSTEM SHALL ensure that the list changes in place without reloading, the choice is saved for that person on this page, Reset returns to the page default, and Display never changes which levels are listed. |
| OKR-AC-98 | AC98 | F22 | WHEN Cards is chosen, THE SYSTEM SHALL ensure that there is one card per item at the lowest level ticked in Show, grouped under its parents, and a card opens its side window. |
| OKR-AC-99 | AC99 | F22 | WHEN someone picks a start in Start the view with, then clicks a card, THE SYSTEM SHALL ensure that the first column lists the chosen items; each click opens the next column with the selected card's children along the chain shown in the menu; levels unticked in Show are skipped; the path is in the link; arrow keys move between and within columns. |
| OKR-AC-100 | AC100 | F22 | WHEN someone adds an item with + or N in a column, THE SYSTEM SHALL ensure that an inline card opens with Owner, Due and Supports; Enter saves it under the selected parent with a toast and Undo; Escape cancels; the server refuses it if the person may not create that level (F13). |
| OKR-AC-101 | AC101 | F22 | WHEN Map is open, THE SYSTEM SHALL ensure that each card shows a status colour bar, key result progress and confidence with their change since last week and trend lines; Expand lists its key results in the card; Depth, Colour and the Objectives · Teams switch change the map in place; notes and viewers show on the map. |
| OKR-AC-102 | AC102 | F23 | WHEN someone opens New on Strategy › Company OKRs, THE SYSTEM SHALL ensure that the menu shows the four levels with where each goes and, for the chosen level, Blank, Guided and From template with the template count, the three most recent templates and Browse all templates; N opens it, arrows move, B, G and T pick the way, Escape closes. |
| OKR-AC-103 | AC103 | F23 | WHEN a row or card is selected when New opens, THE SYSTEM SHALL ensure that the menu starts on the level below it with that item as parent (a key result gives Task under it, an objective gives Key result under it); with nothing selected it starts on Objective under the company. |
| OKR-AC-104 | AC104 | F23 | WHEN the person may not create a level, THE SYSTEM SHALL ensure that that level is greyed in the menu with the reason, and the server refuses a create sent anyway (F13). |
| OKR-AC-105 | AC105 | F23 | WHEN someone moves through Guided and clicks Save draft, THE SYSTEM SHALL ensure that everything written so far is saved as drafts with a toast and Undo; Back and Next never lose typed text; each step shows its checks live. |
| OKR-AC-106 | AC106 | F23 | WHEN Ask Altely suggests a key result, initiative or task in Guided, THE SYSTEM SHALL ensure that Add puts it in the list as an unsaved item the person can edit or remove; nothing is saved until Save draft or Create. |
| OKR-AC-107 | AC107 | F23 | WHEN someone picks a template and fills its fields, THE SYSTEM SHALL ensure that the preview replaces every \[field\] in titles and descriptions with the value; Use template stays disabled while a required field is empty. |
| OKR-AC-108 | AC108 | F23 | WHEN someone clicks Use template, THE SYSTEM SHALL ensure that the Guided window opens at Review with the ticked items under the chosen parent and owners, baselines and dates blank; unticked items are left out; nothing is saved until they save; saving records a template use and adds one to times used. |
| OKR-AC-109 | AC109 | F23 | WHEN the template picker opens, THE SYSTEM SHALL ensure that it is the 1120 px modal; the level switch, Search, Function, Source and the count sit on one line; the preview shows source, owner, times used, average final score and What will be created. |
| OKR-AC-110 | AC110 | F23 | WHEN someone chooses Save as template in an item's ⋯ menu, THE SYSTEM SHALL ensure that a Draft template of that level is made from the item and everything under it, without owners, baselines, values, check-ins, comments or dates, and opens in Settings › OKRs › Templates. |
| OKR-AC-111 | AC111 | F23 | WHEN a create from any way is undone, THE SYSTEM SHALL ensure that Undo removes every item it created and the template use, in one step. |

## Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | P1–P4 load in under 1.5 s for 500 OKRs and 2,000 KRs; check-in save under 300 ms |
| Scale | 2,000 users, 200 teams, 10 years of history per organisation |
| History | Events are append-only and kept for the life of the account; compare queries return in under 3 s |
| Security | Row-level access by organisation and visibility; SSO (SAML/OIDC) on business plans; audit export for admins |
| Privacy | GDPR: data in the EU by default, deletion pseudonymises events, OKR data is never used to train models |
| Accessibility | WCAG 2.1 AA; status is never shown by colour alone (icon + word) |
| Localisation | English first; terminology settings (OKR or ORBIT terms); dates and numbers follow the user's locale |
| Desktop first | Mobile views come later, as decided for the whole product |

## Open questions

- None open. Resolved 12 Dec 2026: individual OKRs are allowed (F2); every team has exactly one parent unit, and that unit's lead approves; the back-loaded curve is an organisation setting for aspirational OKRs (F7), off by default.
