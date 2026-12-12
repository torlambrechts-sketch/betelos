<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# OKR feature: screens

One section per screen. Every screen has an ID used everywhere: here, in the [screen catalogue](../../screens/README.md), in `docs/screens/wireframes/<id>.html`, the image, and the design-canvas board `PW-<id>`. Build from the layout file and map every value to tokens.

One wireframe and one short specification for every page and tab in the app's menu. Every page uses the same top stack, boxes and toolbar (see Page anatomy); the violet letters mark the regions: **S** summary, **T** toolbar, **C** content, **P** side panel. Each wireframe opens full size from its “Full size” link, and its “Canvas board” link names the matching board on the design canvas page “Altely · Page wireframes (spec v17)” ([open the canvas](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)).

**Source of truth.** This document, and the web page built from it, is what gets built. The design canvas is where screens are designed and explored. A board on the canvas becomes binding only when its wireframe and specification are copied into this document, with a changelog entry. When the two differ, this document wins. Each wireframe here and its canvas board share one name: `w-<page>` here, `PW-<page>` on the canvas.

### Page regions

#### Page regions: the same stack on every page

ID: `w-page-regions`

![Page regions: the same stack on every page](../../../public/specs/okr/pages/w-page-regions.png)

Layout: [`w-page-regions`](../../../docs/screens/wireframes/w-page-regions.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-page-regions.png) · Canvas board [PW-page-regions](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

### Home

#### Home › Company

ID: `w-home-company`

![Home › Company](../../../public/specs/okr/pages/w-home-company.png)

Layout: [`w-home-company`](../../../docs/screens/wireframes/w-home-company.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-home-company.png) · Canvas board [PW-home-company](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What needs me today, then how the company is doing and what changed (F21, AC80–AC84, AC87). |
| Header | Kicker (name · date · week · days left) · Period picker |
| Summary | Needs you card: check-ins due · asks and help requests for me · decisions waiting (approvals, change requests) · my overdue tasks; each with its own action. Then 3 answer tiles: Are we on track? (with 8-week confidence sparkline) · What moved? · What needs a look? |
| Toolbar | On the key results box only: Search · Filter · Show (default Objectives · Key results) · count |
| Content | Company key results grouped by objective (tree): key result, owner, status, progress, last check-in. No Unit column, no separate confidence chart |
| Side panel | Help wanted across the company (top 3, Offer help) · What changed since your last visit (from the history log) · Teams (compact: status bar and confidence; opens the team page) |
| Components | NeedsYouCard (new), SignalCard, Sparkline (new), ContentBox, PageToolbar, ShowLevels, DataTable (tree), HelpRequestCard, FeedItem, PersonAvatar, StatusPill |
| Notes | Template: Home (action first) — PageHeader → PageTabs → Needs you card → 3 answer tiles → main (two thirds) and side (one third). Same template on all three tabs. |

#### Home › My team

ID: `w-home-team`

![Home › My team](../../../public/specs/okr/pages/w-home-team.png)

Layout: [`w-home-team`](../../../docs/screens/wireframes/w-home-team.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-home-team.png) · Canvas board [PW-home-team](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What the team owes today, then how its OKRs and work are going and where help is wanted (F21 on the F20 team page; AC70, AC62, AC66, AC80–AC86). |
| Header | Kicker: Teams · department · lead; title = team name; Period picker · Team check-in (primary) · Follow · Start planning session (in the More menu) |
| Summary | Needs us card: team check-ins due (who) · asks and help requests to us · blocked tasks · decisions waiting. Then 3 answer tiles: Are we on track? (sparkline) · What moved? · What needs a look? |
| Toolbar | On the key results box only: Search · Filter · Show (default Objectives · Key results) · count |
| Content | Our key results grouped by objective (tree) · Who is on what (person, doing now, blocked, due this week, including helpers from other teams) |
| Side panel | Help wanted: from us and to us (Accept, Decline, Offer help) · What changed since your last visit · Check-ins this week (who has, who has not) |
| Components | NeedsYouCard, SignalCard, Sparkline, ContentBox, PageToolbar, ShowLevels, DataTable (tree), HelpRequestCard, FeedItem, PersonAvatar, StatusPill |
| Notes | Template: Home (action first) — PageHeader → PageTabs → Needs you card → 3 answer tiles → main (two thirds) and side (one third). Same template on all three tabs. Home › My team opens this team page (AC70); this is the same page under both paths. |

#### Home › Me

ID: `w-home-me`

![Home › Me](../../../public/specs/okr/pages/w-home-me.png)

Layout: [`w-home-me`](../../../docs/screens/wireframes/w-home-me.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-home-me.png) · Canvas board [PW-home-me](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What waits on me today, then my key results and my work for the week (F21; AC65, AC80–AC86). |
| Header | Kicker · Period picker · Check in now (primary) |
| Summary | Needs you card: check-ins due · asks and help requests to accept or decline · questions to answer · overdue tasks. Then 3 answer tiles: My key results on track (sparkline of my average confidence) · What moved? · What needs a look? |
| Toolbar | On the key results box only: Search · Show (default Objectives · Key results) · count |
| Content | My key results grouped by objective, with Check in in the row · My work: tasks I own or help on, grouped Overdue · Today · This week, tick to complete in place |
| Side panel | Help I asked for and help I give (status) · What changed on my things since your last visit |
| Components | NeedsYouCard, SignalCard, Sparkline, ContentBox, PageToolbar, ShowLevels, DataTable (tree), Button, HelpRequestCard, FeedItem, StatusPill |
| Notes | Template: Home (action first) — PageHeader → PageTabs → Needs you card → 3 answer tiles → main (two thirds) and side (one third). Same template on all three tabs. My work (F19, AC65) is a box on this page, no longer a separate section. |

### Strategy

#### Strategy › Foundation

ID: `w-strategy-foundation`

![Strategy › Foundation](../../../public/specs/okr/pages/w-strategy-foundation.png)

Layout: [`w-strategy-foundation`](../../../docs/screens/wireframes/w-strategy-foundation.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-foundation.png) · Canvas board [PW-strategy-foundation](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Why we exist, where we are going and the priorities the company objectives sit under. |
| Header | Period picker · Edit foundation |
| Summary | None |
| Toolbar | None (reading page) |
| Content | Purpose and vision · Strategic priorities (4 cards with objectives, key results and progress) |
| Side panel | Values |
| Components | ContentBox, PriorityCard, ProgressBar |

#### Strategy › Company OKRs · Overview

ID: `w-strategy-company-overview`

![Strategy › Company OKRs · Overview](../../../public/specs/okr/pages/w-strategy-company-overview.png)

Layout: [`w-strategy-company-overview`](../../../docs/screens/wireframes/w-strategy-company-overview.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-overview.png) · F22 Company OKR views

| Region | Specification |
| --- | --- |
| Purpose | How the company's objectives are doing against the expected line, and why; the default view (F22, AC94, AC95). |
| Header | Kicker · Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Summary | Summary strip: progress, on track · at risk · off track, average confidence, checked in this week |
| Toolbar | Search · Filter · Show (default Objectives · Key results) · count · view switch Overview · Rows · Cards · Columns · Map · Display; the Overview box has its own switch Brief · Objectives · Decisions |
| Content | Objectives as expandable rows: progress against expected (bar with the expected mark), status, Open objective. An open objective lists its key results (value, points against expected, status, Quick view); a selected key result lists the initiatives moving it with progress and task counts. Brief: a written summary of the week; Decisions: change requests and help requests waiting for a decision |
| Side panel | The selected objective or key result: value now, expected by now, against expected, confidence, Why it reads this way (latest check-in note), Progress by week, Open |
| Components | SummaryStrip, PageToolbar, ShowLevels, ContentBox, GroupSection, StatusPill, ProgressBar, SidePanel, Sparkline |

#### Strategy › Company OKRs · Rows

ID: `w-strategy-company-rows`

![Strategy › Company OKRs · Rows](../../../public/specs/okr/pages/w-strategy-company-rows.png)

Layout: [`w-strategy-company-rows`](../../../docs/screens/wireframes/w-strategy-company-rows.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-rows.png) · Canvas board [PW-strategy-company-rows](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Every level of the company's OKRs in one tree, from strategic priority to task (F22, AC96). |
| Header | Kicker · Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Summary | Summary strip |
| Toolbar | Search · Filter · Show (default Objectives · Key results) · count · view switch Overview · Rows · Cards · Columns · Map · Display; shown here with Show open and all four levels ticked |
| Content | Grouped by strategic priority: objective › key result › initiative › task, with a key result's own tasks directly under it. Each row has a level label (Obj, KR, Init, Task). Columns adapt to the level: progress (key results and objectives), tasks done and blocked (initiatives), status (task statuses for tasks), confidence (key results), people, due or last update, Help (open help requests). Closed rows say what they hold ("2 initiatives · 7 tasks") |
| Side panel | None; rows open the side window of their level |
| Components | SummaryStrip, PageToolbar, ShowLevels, ContentBox, DataTable (tree), StatusPill, ProgressBar, PersonAvatar |

#### Strategy › Company OKRs · Display

ID: `w-strategy-company-display`

![Strategy › Company OKRs · Display](../../../public/specs/okr/pages/w-strategy-company-display.png)

Layout: [`w-strategy-company-display`](../../../docs/screens/wireframes/w-strategy-company-display.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-display.png) · F22 Company OKR views

| Region | Specification |
| --- | --- |
| Purpose | How the list looks: group, sort, fields and how many levels open (F22, AC97). |
| Header | Kicker · Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Summary | Summary strip |
| Toolbar | Search · Filter · Show (default Objectives · Key results) · count · view switch Overview · Rows · Cards · Columns · Map · Display; Display open |
| Content | Display popover: Group by Strategic priority, Team, Owner, Status or None; Sort Status, Progress, Due or Title; Fields Progress, Status, Confidence, People, Due · last update, Help requests, Team, Tags; Open levels All, Objectives only, Down to key results; saved per person; Reset. Show decides the levels, Display how they look |
| Side panel | None |
| Components | PageToolbar, Display (popover), Checkbox, SegmentedControl |

#### Strategy › Company OKRs · Cards

ID: `w-strategy-company-cards`

![Strategy › Company OKRs · Cards](../../../public/specs/okr/pages/w-strategy-company-cards.png)

Layout: [`w-strategy-company-cards`](../../../docs/screens/wireframes/w-strategy-company-cards.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-cards.png) · F22 Company OKR views

| Region | Specification |
| --- | --- |
| Purpose | One card per item at the lowest level shown, grouped by its parents (F22, AC98). |
| Header | Kicker · Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Summary | Summary strip |
| Toolbar | Search · Filter · Show (default Objectives · Key results) · count · view switch Overview · Rows · Cards · Columns · Map · Display |
| Content | With Show Objectives · Key results · Initiatives: initiative cards grouped by objective › key result, with status, help, people, owning and contributing teams, due date, progress and task counts. With Objectives · Key results: key result cards grouped by objective (as on Execution) |
| Side panel | None; a card opens its side window |
| Components | PageToolbar, ShowLevels, CardGrid, GroupSection, StatusPill, ProgressBar |

#### Strategy › Company OKRs · Columns

ID: `w-strategy-company-columns`

![Strategy › Company OKRs · Columns](../../../public/specs/okr/pages/w-strategy-company-columns.png)

Layout: [`w-strategy-company-columns`](../../../docs/screens/wireframes/w-strategy-company-columns.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-columns.png) · F22 Company OKR views

| Region | Specification |
| --- | --- |
| Purpose | Drill down from a chosen start: the first column is your choice and every next column follows from the selected card (F22, AC99, AC100). |
| Header | Kicker · Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Summary | Summary strip (stays when the view changes, PLAT-AC-44) |
| Toolbar | Search · Filter · Show (default Objectives · Key results) · count · view switch Overview · Rows · Cards · Columns · Map · Display; shortcuts row in the box: Click drill into · N new in column · ↵ save · ⌥L link · ← → move between columns |
| Content | Column browser: first column header is a dropdown "Start the view with" (Strategic priority, Objective, Team, Key result, Initiative, Owner, each showing its chain); columns Objectives › Key results › Initiatives (with "On the key result" tasks) › Tasks; the selected card is navy with an arrow; + or N adds in place with Owner, Due and Supports; levels unticked in Show are skipped. Under the columns: how the selected item connects (supports, help requests, contributing teams, shared key results) with + Link |
| Side panel | None |
| Components | ColumnBrowser, PageToolbar, ShowLevels, Card, QuickAdd, LinkCard |

#### Strategy › Company OKRs · Map

ID: `w-strategy-company-map`

![Strategy › Company OKRs · Map](../../../public/specs/okr/pages/w-strategy-company-map.png)

Layout: [`w-strategy-company-map`](../../../docs/screens/wireframes/w-strategy-company-map.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-company-map.png) · Canvas board [PW-strategy-company-map](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The company's OKRs as a map: company on top, company objectives under it, the teams behind each objective under those (F22, AC31–AC33, AC101). |
| Header | Kicker · Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Summary | Summary strip (stays when the view changes, PLAT-AC-44) |
| Toolbar | Search · Filter · Show (default Objectives · Key results) · count · view switch Overview · Rows · Cards · Columns · Map · Display; in the box: Objectives · Teams, Depth (3; 4 adds strategic priorities), Colour (status or confidence) |
| Content | MapCanvas: cards with a status colour bar, key results progress and confidence (1–10) with change and trend lines, counts and Expand to list key results; one card expanded; viewers, notes, list, layout, full screen, export and link buttons; zoom and lock at the bottom right |
| Side panel | None |
| Components | MapCanvas, MapCard, Sparkline, StickyNote, PersonAvatar |

#### New menu · Company OKRs

ID: `w-new-menu`

![New menu · Company OKRs](../../../public/specs/okr/pages/w-new-menu.png)

Layout: [`w-new-menu`](../../../docs/screens/wireframes/w-new-menu.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-new-menu.png) · F23 Create

| Region | Specification |
| --- | --- |
| Purpose | Create an objective, key result, initiative or task in one of three ways from one shared button (F23, AC102–AC104). |
| Header | Kicker · Period picker · Start review · New (primary dropdown, F23) · ⋯ (Export) |
| Summary | Summary strip |
| Toolbar | The page keeps its toolbar |
| Content | NewMenu popover under the New button: left, the level (Objective, Key result, Initiative, Task) with where it will go; right, the way for the chosen level: Blank (B), Guided (G), From template (T) with the template count, Recent templates (3) and Browse all templates. N opens the menu; arrows move; Escape closes. On a selected row the menu starts on the level below it, with that row as parent |
| Side panel | None |
| Components | NewButton, NewMenu (popover), Kbd |

#### Form: Guided create

ID: `w-new-guided`

![Form: Guided create](../../../public/specs/okr/pages/w-new-guided.png)

Layout: [`w-new-guided`](../../../docs/screens/wireframes/w-new-guided.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-new-guided.png) · F23 Create

| Region | Specification |
| --- | --- |
| Purpose | Write an objective with its key results and work in five steps, with checks and suggestions (F23, AC105, AC106). |
| Header | Form header: context line (level · Guided · page) and title; back, next, full screen and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Stepper Supports · Outcome · Key results · Work · Review. Shown at Key results: key results written so far (metric, baseline → target, cadence, owner), Add a key result, Suggested by Ask Altely with Add per suggestion, Checks (count 2–5, a number on every key result, missing baselines). Footer Back · Save draft · Next. Key result, initiative and task use the same window with fewer steps |
| Side panel | This is the side window (600 px) |
| Components | SideWindow, Stepper, Field, QualityScore, Suggestion |

#### Modal: From template

ID: `w-new-template`

![Modal: From template](../../../public/specs/okr/pages/w-new-template.png)

Layout: [`w-new-template`](../../../docs/screens/wireframes/w-new-template.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-new-template.png) · F23 Create

| Region | Specification |
| --- | --- |
| Purpose | Pick a template, fill its fields and see exactly what will be created (F23, AC107–AC109). |
| Header | Modal header: context line (level · From template · page); close button |
| Summary | None |
| Toolbar | Level switch Objective · Key result · Initiative · Task · Search · Function · Source (Company, Altely, Mine) · count, all on one line |
| Content | Template cards (function, name, what it holds, times used) in two columns; preview on the right: source and owner, use and average score, fill-in fields (here Region), What will be created as a tree with a tick per item. Footer: what will be created as drafts, Cancel, Use template (opens the Guided window at Review) |
| Side panel | This is the large modal (1120 px) |
| Components | Modal (large), SegmentedControl, FilterBar, Card, Field, TreeChecklist |

#### Strategy › Alignment

ID: `w-strategy-alignment`

![Strategy › Alignment](../../../public/specs/okr/pages/w-strategy-alignment.png)

Layout: [`w-strategy-alignment`](../../../docs/screens/wireframes/w-strategy-alignment.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-alignment.png) · Canvas board [PW-strategy-alignment](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Which objectives serve which priority, which priority has no OKRs, and what is not linked. |
| Header | Period picker |
| Summary | None |
| Toolbar | Search · Filter · view switch Matrix / Tree · Display |
| Content | Units × priorities matrix (count of objectives per cell) |
| Side panel | Not linked (objectives without a priority) |
| Components | PageToolbar, ContentBox, HeatMatrix, TreeView |

#### Strategy › Initiatives

ID: `w-strategy-initiatives`

![Strategy › Initiatives](../../../public/specs/okr/pages/w-strategy-initiatives.png)

Layout: [`w-strategy-initiatives`](../../../docs/screens/wireframes/w-strategy-initiatives.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-initiatives.png) · Canvas board [PW-strategy-initiatives](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The work behind the key results: status, tasks, hours, next milestone and each person's load. |
| Header | Period picker · New initiative (primary) |
| Summary | None |
| Toolbar | Search · Filter · Show (default Initiatives) · count · view switch Table / Kanban / Workload · Display |
| Content | Initiatives table grouped by priority |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, DataTable |

#### Strategy › History

ID: `w-strategy-history`

![Strategy › History](../../../public/specs/okr/pages/w-strategy-history.png)

Layout: [`w-strategy-history`](../../../docs/screens/wireframes/w-strategy-history.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-strategy-history.png) · Canvas board [PW-strategy-history](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | How past periods ended. |
| Header | Period picker |
| Summary | None |
| Toolbar | Search only |
| Content | Past periods table (objectives, average score, done/carried/dropped, check-in rate) |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable |

### Execution

#### Execution

ID: `w-execution`

![Execution](../../../public/specs/okr/pages/w-execution.png)

Layout: [`w-execution`](../../../docs/screens/wireframes/w-execution.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-execution.png) · Canvas board [PW-execution](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Every objective and key result, in the view that suits the task. |
| Header | Period picker · Team picker · Share view · New objective (primary) · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter · Show (default Objectives · Key results) · count · view switch Table / Cards / Kanban / Timeline / Columns · Display |
| Content | One box “All OKRs”; Table groups by priority (Display). Selecting rows shows the selection bar with Bulk edit. |
| Side panel | None |
| Components | PageToolbar, ViewSwitch, ContentBox, GroupSection, DataTable, CardGrid, KanbanBoard, Timeline, ColumnBrowser, HeatMatrix, MapCanvas |

#### Execution · Columns view

ID: `w-execution-columns`

![Execution · Columns view](../../../public/specs/okr/pages/w-execution-columns.png)

Layout: [`w-execution-columns`](../../../docs/screens/wireframes/w-execution-columns.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-execution-columns.png) · Canvas board [PW-execution-columns](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Drill from a chosen start down the hierarchy and add in place. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar, Columns active; “Start with” (priority, department, objective, key result, initiative, owner) sits in the content box header |
| Content | ColumnBrowser inside the same “All OKRs” box: Departments → Objectives → Key results → Initiatives → Tasks; the selected item's links show under the columns |
| Side panel | None |
| Components | ColumnBrowser, ContentBox, StatusDot, PersonAvatar, InlineAdd |

#### Execution › Cycle › Planning

ID: `w-cycle-planning`

![Execution › Cycle › Planning](../../../public/specs/okr/pages/w-cycle-planning.png)

Layout: [`w-cycle-planning`](../../../docs/screens/wireframes/w-cycle-planning.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-cycle-planning.png) · Canvas board [PW-cycle-planning](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The next period's board: drafts go to review, are approved or sent back, and admins publish. |
| Header | Period picker · Team picker · Publish approved (primary) |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Trash (left) · Search · Filter · Show (default Objectives · Key results) · count |
| Content | Board with columns Draft · In review · Approved · Published; one card per team objective |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, KanbanBoard |

#### Execution › Cycle › Session

ID: `w-cycle-session`

![Execution › Cycle › Session](../../../public/specs/okr/pages/w-cycle-session.png)

Layout: [`w-cycle-session`](../../../docs/screens/wireframes/w-cycle-session.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-cycle-session.png) · Canvas board [PW-cycle-session](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | A team's planning session: look back, ideas, vote, draft, confidence poll. |
| Header | Period picker · Team picker · End session (primary) |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Trash (left) · Search |
| Content | Session steps and the ideas board with dot votes (3 each) |
| Side panel | Participants (votes left) |
| Components | PageToolbar (section switch), ContentBox, Stepper, IdeaCard |

#### Execution › Cycle › Close

ID: `w-cycle-close`

![Execution › Cycle › Close](../../../public/specs/okr/pages/w-cycle-close.png)

Layout: [`w-cycle-close`](../../../docs/screens/wireframes/w-cycle-close.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-cycle-close.png) · Canvas board [PW-cycle-close](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Each objective gets its final score, a decision and what we learned. |
| Header | Period picker · Team picker · Publish close (primary) |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Trash (left) · Search · Filter · Show (default Objectives · Key results) · count |
| Content | Close table: objective, final score, decision (Done · Carry over · Drop), what we learned |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Execution › Cycle › Trash

ID: `w-cycle-trash`

![Execution › Cycle › Trash](../../../public/specs/okr/pages/w-cycle-trash.png)

Layout: [`w-cycle-trash`](../../../docs/screens/wireframes/w-cycle-trash.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-cycle-trash.png) · Canvas board [PW-cycle-trash](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Deleted objectives, kept for 30 days. |
| Header | Period picker · Team picker |
| Summary | None |
| Toolbar | Section switch Planning / Session / Close / Trash (left) · Search · Filter |
| Content | Deleted objectives with who, when, days left and Restore |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

### Follow-up

#### Follow-up › For me

ID: `w-follow-me`

![Follow-up › For me](../../../public/specs/okr/pages/w-follow-me.png)

Layout: [`w-follow-me`](../../../docs/screens/wireframes/w-follow-me.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-follow-me.png) · Canvas board [PW-follow-me](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | My tasks, and help requests to me, to my teams and sent by me; overdue first. |
| Header | Period picker · Team picker · New task (primary) |
| Summary | None |
| Toolbar | Search · Filter · Show (Tasks and help requests, default; or Help requests only) · count · view switch Table / Kanban · Display (group by) |
| Content | One box “Tasks and help requests”, grouped: My tasks · Help requests to me and my teams · Help requests I sent; tasks show To do, Doing, Blocked, Done; help requests show Open, Accepted, Done |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, DataTable, StatusPill |

#### Follow-up › All

ID: `w-follow-all`

![Follow-up › All](../../../public/specs/okr/pages/w-follow-all.png)

Layout: [`w-follow-all`](../../../docs/screens/wireframes/w-follow-all.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-follow-all.png) · Canvas board [PW-follow-all](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Everyone's tasks and help requests. |
| Header | Period picker · Team picker · New task (primary) |
| Summary | None |
| Toolbar | Search · Filter · Show (Tasks and help requests, default; or Help requests only) · count · view switch Table / Kanban · Display (group by) |
| Content | The same box grouped by team |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, DataTable, StatusPill |

### Inbox

#### Inbox

ID: `w-inbox`

![Inbox](../../../public/specs/okr/pages/w-inbox.png)

Layout: [`w-inbox`](../../../docs/screens/wireframes/w-inbox.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-inbox.png) · Canvas board [PW-inbox](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What needs me: check-ins, status changes, confidence drops, help requests and task updates. |
| Header | Mark all read |
| Summary | None |
| Toolbar | Search · Filter (unread, type) |
| Content | Notifications grouped by day; unread in bold with a dot |
| Side panel | None |
| Components | PageToolbar, ContentBox, GroupSection, NotificationRow |

#### Inbox › Settings

ID: `w-inbox-settings`

![Inbox › Settings](../../../public/specs/okr/pages/w-inbox-settings.png)

Layout: [`w-inbox-settings`](../../../docs/screens/wireframes/w-inbox-settings.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-inbox-settings.png) · Canvas board [PW-inbox-settings](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Which notifications reach me, and where. |
| Header | Save (primary) |
| Summary | None |
| Toolbar | None (form page) |
| Content | Trigger × channel table with toggles (in app, email, Slack); asks to me are always on |
| Side panel | None |
| Components | ContentBox, Toggle |

### Reports

#### Reports › Overview

ID: `w-reports-overview`

![Reports › Overview](../../../public/specs/okr/pages/w-reports-overview.png)

Layout: [`w-reports-overview`](../../../docs/screens/wireframes/w-reports-overview.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-reports-overview.png) · Canvas board [PW-reports-overview](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | How the period is going, in numbers. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | Summary strip (same four numbers as Company OKRs) |
| Toolbar | Search · Filter (team) · Display |
| Content | Progress against expected (line) · Key result health by week (stacked bars) · By strategic priority (table) |
| Side panel | None |
| Components | SummaryStrip, PageToolbar, ContentBox, LineChart, StackedBars, DataTable |

#### Reports › Teams

ID: `w-reports-teams`

![Reports › Teams](../../../public/specs/okr/pages/w-reports-teams.png)

Layout: [`w-reports-teams`](../../../docs/screens/wireframes/w-reports-teams.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-reports-teams.png) · Canvas board [PW-reports-teams](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Each team's key results and check-ins by week. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter (team) · Display |
| Content | Heat map: teams × weeks (share of key results checked in) |
| Side panel | None |
| Components | PageToolbar, ContentBox, HeatMatrix |

#### Reports › Cycles

ID: `w-reports-cycles`

![Reports › Cycles](../../../public/specs/okr/pages/w-reports-cycles.png)

Layout: [`w-reports-cycles`](../../../docs/screens/wireframes/w-reports-cycles.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-reports-cycles.png) · Canvas board [PW-reports-cycles](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Periods side by side. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter · Display |
| Content | Average score by period (bars) and the periods table |
| Side panel | None |
| Components | PageToolbar, ContentBox, BarChart, DataTable |

#### Reports › Compare

ID: `w-reports-compare`

![Reports › Compare](../../../public/specs/okr/pages/w-reports-compare.png)

Layout: [`w-reports-compare`](../../../docs/screens/wireframes/w-reports-compare.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-reports-compare.png) · Canvas board [PW-reports-compare](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Every key result on two dates and the edits in between; the dates are in the link. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | None |
| Toolbar | Search · Filter · From and To date pickers |
| Content | Table: value on each date, change, status, edits |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable |

#### Reports › Mid-cycle review

ID: `w-reports-review`

![Reports › Mid-cycle review](../../../public/specs/okr/pages/w-reports-review.png)

Layout: [`w-reports-review`](../../../docs/screens/wireframes/w-reports-review.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-reports-review.png) · Canvas board [PW-reports-review](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Objectives against the expected pace, what needs attention and why. |
| Header | Period picker · Team picker · Save report · ⋯ (Export) |
| Summary | Summary strip: pace, need attention, confidence, change requests |
| Toolbar | Search · Filter · Display |
| Content | Objectives against expected pace (bars with expected marker) |
| Side panel | Needs attention (key results and why) |
| Components | SummaryStrip, PageToolbar, ContentBox, PaceBar |

#### Reports › Board pack

ID: `w-reports-board`

![Reports › Board pack](../../../public/specs/okr/pages/w-reports-board.png)

Layout: [`w-reports-board`](../../../docs/screens/wireframes/w-reports-board.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-reports-board.png) · Canvas board [PW-reports-board](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Company OKRs laid out to print or save as PDF for the board. |
| Header | Period picker · Print · Save as PDF (primary) |
| Summary | None |
| Toolbar | None |
| Content | A4 preview of the board pack |
| Side panel | None |
| Components | ContentBox, PrintPreview |

#### Reports › Saved

ID: `w-reports-saved`

![Reports › Saved](../../../public/specs/okr/pages/w-reports-saved.png)

Layout: [`w-reports-saved`](../../../docs/screens/wireframes/w-reports-saved.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-reports-saved.png) · Canvas board [PW-reports-saved](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Reports kept for me or shared. |
| Header | Period picker · Team picker |
| Summary | None |
| Toolbar | Search · Filter |
| Content | Saved reports table |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable |

### Settings

#### Settings › Organization › Structure

ID: `w-settings-structure`

![Settings › Organization › Structure](../../../public/specs/okr/pages/w-settings-structure.png)

Layout: [`w-settings-structure`](../../../docs/screens/wireframes/w-settings-structure.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-structure.png) · Canvas board [PW-settings-structure](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The organisation's units and how they hang together. |
| Header | Add unit (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Org chart of units with people counts |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, OrgChart |

#### Settings › Organization › Departments

ID: `w-settings-departments`

![Settings › Organization › Departments](../../../public/specs/okr/pages/w-settings-departments.png)

Layout: [`w-settings-departments`](../../../docs/screens/wireframes/w-settings-departments.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-departments.png) · Canvas board [PW-settings-departments](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Departments and their leads. |
| Header | Add department (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Departments table |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › Organization › Teams

ID: `w-settings-teams`

![Settings › Organization › Teams](../../../public/specs/okr/pages/w-settings-teams.png)

Layout: [`w-settings-teams`](../../../docs/screens/wireframes/w-settings-teams.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-teams.png) · Canvas board [PW-settings-teams](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Teams, their department and lead. |
| Header | Add team (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Teams table |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › Organization › Users

ID: `w-settings-users`

![Settings › Organization › Users](../../../public/specs/okr/pages/w-settings-users.png)

Layout: [`w-settings-users`](../../../docs/screens/wireframes/w-settings-users.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-users.png) · Canvas board [PW-settings-users](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | People, their role and team; invite more. |
| Header | Invite people (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Users table with role and state |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › Organization › Periods

ID: `w-settings-periods`

![Settings › Organization › Periods](../../../public/specs/okr/pages/w-settings-periods.png)

Layout: [`w-settings-periods`](../../../docs/screens/wireframes/w-settings-periods.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-periods.png) · Canvas board [PW-settings-periods](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The cycles OKRs run in; admins start the next one. |
| Header | Start next period (primary) |
| Summary | None |
| Toolbar | Section switch Structure / Departments / Teams / Users / Periods (left) · Search · Filter |
| Content | Periods table with state |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, DataTable |

#### Settings › OKRs › Cycle

ID: `w-settings-okrs-cycle`

![Settings › OKRs › Cycle](../../../public/specs/okr/pages/w-settings-okrs-cycle.png)

Layout: [`w-settings-okrs-cycle`](../../../docs/screens/wireframes/w-settings-okrs-cycle.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-okrs-cycle.png) · Canvas board [PW-settings-okrs-cycle](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | The weekly check-in day, the period length and the cycle calendar. |
| Header | Save (primary) |
| Summary | None |
| Toolbar | Section switch Cycle / Templates / Import (left) · Search |
| Content | Rhythm form · Cycle calendar (13 weeks) |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, Field |

#### Settings › OKRs › Templates

ID: `w-settings-okrs-templates`

![Settings › OKRs › Templates](../../../public/specs/okr/pages/w-settings-okrs-templates.png)

Layout: [`w-settings-okrs-templates`](../../../docs/screens/wireframes/w-settings-okrs-templates.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-okrs-templates.png) · F17 OKR library and templates · F23 Create

| Region | Specification |
| --- | --- |
| Purpose | Write, edit and publish templates for every level: objectives (with their key results, initiatives and tasks), key results, initiatives and tasks (F17, F23). Picking a template happens in the New menu. |
| Header | New template (primary) |
| Summary | None |
| Toolbar | Section switch Cycle · Templates · Import (left) · Search · Filter · Show (default all levels) · view switch Cards · Table · Display |
| Content | Template cards: level label, function, status (Draft shown), times used, name, what it holds; Use template opens the From template modal on that template; Edit for owners and admins |
| Side panel | None |
| Components | PageToolbar (section switch, view switch), ShowLevels, ContentBox, CardGrid |

#### Settings › OKRs › Import

ID: `w-settings-okrs-import`

![Settings › OKRs › Import](../../../public/specs/okr/pages/w-settings-okrs-import.png)

Layout: [`w-settings-okrs-import`](../../../docs/screens/wireframes/w-settings-okrs-import.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-okrs-import.png) · Canvas board [PW-settings-okrs-import](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Bring OKRs in from a CSV file or another tool, as drafts in the planning period. |
| Header | Import (primary) |
| Summary | None |
| Toolbar | Section switch Cycle / Templates / Import (left) · Search |
| Content | Upload area · column mapping table · row errors |
| Side panel | None |
| Components | PageToolbar (section switch), ContentBox, Field |

#### Settings › Integrations

ID: `w-settings-integrations`

![Settings › Integrations](../../../public/specs/okr/pages/w-settings-integrations.png)

Layout: [`w-settings-integrations`](../../../docs/screens/wireframes/w-settings-integrations.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-settings-integrations.png) · Canvas board [PW-settings-integrations](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Connect Altely to other tools. |
| Header | Add webhook (primary) |
| Summary | None |
| Toolbar | None |
| Content | Webhooks box · API keys box (side by side) |
| Side panel | None |
| Components | ContentBox, Toggle, Button |

### Side windows, forms and views

These screens open over, or switch the content box of, a page above. Side windows are 600 px and float 12 px from the edges; modals are 600 px and centred; both sit over a dimmed page that keeps its rail, top bar and tabs. A view switch changes only the content box.

#### Objective side window

ID: `w-side-objective`

![Objective side window](../../../public/specs/okr/pages/w-side-objective.png)

Layout: [`w-side-objective`](../../../docs/screens/wireframes/w-side-objective.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-side-objective.png) · Canvas board [PW-side-objective](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | One objective with its supports chain, key results, people and activity. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Tabs Overview · Key results · Initiatives · Check-ins · History · Discussion; Overview shows the supports chain, key results with progress and who is viewing |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, StatusPill, ProgressBar, PersonAvatar, Tabs |

#### Key result side window

ID: `w-side-kr`

![Key result side window](../../../public/specs/okr/pages/w-side-kr.png)

Layout: [`w-side-kr`](../../../docs/screens/wireframes/w-side-kr.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-side-kr.png) · Canvas board [PW-side-kr](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | One key result: progress against the expected line, confidence, latest check-in and linked work. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Progress chart with the expected line; value now and target; confidence history; latest check-in; linked initiatives |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, LineChart, ConfidenceBars, CheckInCard, LinkedWork |

#### Key result side window · History tab

ID: `w-side-history`

![Key result side window · History tab](../../../public/specs/okr/pages/w-side-history.png)

Layout: [`w-side-history`](../../../docs/screens/wireframes/w-side-history.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-side-history.png) · Canvas board [PW-side-history](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Every change to the key result: who, when, before and after. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | History timeline grouped by day: value changes, status changes, target edits (with approver), owner changes |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, HistoryTimeline |

#### Key result side window · Discussion tab

ID: `w-form-discussion`

![Key result side window · Discussion tab](../../../public/specs/okr/pages/w-form-discussion.png)

Layout: [`w-form-discussion`](../../../docs/screens/wireframes/w-form-discussion.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-discussion.png) · Canvas board [PW-form-discussion](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Talk about the key result where it lives: threads, mentions and suggested edits. |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Thread with a mention, a suggested target edit to accept or reject, and the reply box |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, CommentThread, SuggestedEdit, Mention |

#### Form: New objective

ID: `w-form-objective`

![Form: New objective](../../../public/specs/okr/pages/w-form-objective.png)

Layout: [`w-form-objective`](../../../docs/screens/wireframes/w-form-objective.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-objective.png) · Canvas board [PW-form-objective](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Write an objective and link it to what it supports. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Title, description, owner, team, supports (priority or company objective), period, visibility; live quality score |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | SideWindow, Field, QualityScore |

#### Form: New key result

ID: `w-form-kr`

![Form: New key result](../../../public/specs/okr/pages/w-form-kr.png)

Layout: [`w-form-kr`](../../../docs/screens/wireframes/w-form-kr.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-kr.png) · Canvas board [PW-form-kr](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Add a measurable key result with a preview of how it will be tracked. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Title, metric type, direction, baseline, target, unit, owner, check-in cadence, linked work; live progress preview |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | SideWindow, Field, SegmentedControl, ProgressPreview |

#### Form: Weekly check-in

ID: `w-form-checkin`

![Form: Weekly check-in](../../../public/specs/okr/pages/w-form-checkin.png)

Layout: [`w-form-checkin`](../../../docs/screens/wireframes/w-form-checkin.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-checkin.png) · Canvas board [PW-form-checkin](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Check in on every key result due this week in one form. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | One row per due key result: new value, confidence 1–10, status preview and a note; skip with a reason |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | SideWindow, Field, ConfidenceScale, StatusPill |

#### Form: Status override

ID: `w-form-override`

![Form: Status override](../../../public/specs/okr/pages/w-form-override.png)

Layout: [`w-form-override`](../../../docs/screens/wireframes/w-form-override.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-override.png) · Canvas board [PW-form-override](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Set a status by hand when the computed one is wrong, with a reason. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Modal: computed status, new status, required reason, how long the override lasts |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | Modal, Field, StatusPill |

#### Form: Target change request

ID: `w-form-change`

![Form: Target change request](../../../public/specs/okr/pages/w-form-change.png)

Layout: [`w-form-change`](../../../docs/screens/wireframes/w-form-change.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-change.png) · Canvas board [PW-form-change](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Ask to change the target of a committed key result; an approver decides. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Modal: current target, new target, reason, approver; the change is logged in History |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | Modal, Field, PersonPicker |

#### Form: Share

ID: `w-form-share`

![Form: Share](../../../public/specs/okr/pages/w-form-share.png)

Layout: [`w-form-share`](../../../docs/screens/wireframes/w-form-share.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-share.png) · Canvas board [PW-form-share](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Share an objective with people, teams or a channel, or by link. |
| Header | Form header: context line and title; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Modal: add people or teams, list with access level, Slack channel, link with viewer permissions |
| Side panel | The form opens in the side window (600 px) or, for short confirmations, a 600 px modal |
| Components | Modal, PersonPicker, Toggle |

#### Execution · Cards view

ID: `w-exec-cards`

![Execution · Cards view](../../../public/specs/okr/pages/w-exec-cards.png)

Layout: [`w-exec-cards`](../../../docs/screens/wireframes/w-exec-cards.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-exec-cards.png) · Canvas board [PW-exec-cards](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Execution in the Cards view. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; Cards active in the view switch |
| Content | Inside the same “All OKRs” box: one card per key result (the lowest level shown), grouped by objective, with owner, status, progress and confidence |
| Side panel | None |
| Components | CardGrid, GroupSection, ContentBox |

#### Execution · Kanban view

ID: `w-exec-kanban`

![Execution · Kanban view](../../../public/specs/okr/pages/w-exec-kanban.png)

Layout: [`w-exec-kanban`](../../../docs/screens/wireframes/w-exec-kanban.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-exec-kanban.png) · Canvas board [PW-exec-kanban](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Execution in the Kanban view. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; Kanban active in the view switch |
| Content | Inside the same box: key result cards (the lowest level shown) in columns by status (Not started, On track, At risk, Off track, Done); drag a card to override its status (asks for a reason). With Tasks shown, columns are To do, Doing, Blocked, Done |
| Side panel | None |
| Components | KanbanBoard, ContentBox |

#### Execution · Timeline view

ID: `w-exec-timeline`

![Execution · Timeline view](../../../public/specs/okr/pages/w-exec-timeline.png)

Layout: [`w-exec-timeline`](../../../docs/screens/wireframes/w-exec-timeline.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-exec-timeline.png) · Canvas board [PW-exec-timeline](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Execution in the Timeline view. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; Timeline active in the view switch |
| Content | Inside the same box: key results (the lowest level shown) as bars across the cycle's 13 weeks, grouped by objective, with today and the mid-cycle review marked |
| Side panel | None |
| Components | Timeline, ContentBox |

#### Execution · empty, loading and error states

ID: `w-exec-states`

![Execution · empty, loading and error states](../../../public/specs/okr/pages/w-exec-states.png)

Layout: [`w-exec-states`](../../../docs/screens/wireframes/w-exec-states.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-exec-states.png) · Canvas board [PW-exec-states](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | What the content box shows when there is nothing yet, while loading and when loading fails. |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Same toolbar; it stays usable in all three states |
| Content | The body of the “All OKRs” box in three states: empty (first objective button and template link), loading (skeleton rows), error (message and Try again) |
| Side panel | None |
| Components | ContentBox, EmptyState, Skeleton, ErrorState |

#### Team page · Team check-in

ID: `w-team-checkin`

![Team page · Team check-in](../../../public/specs/okr/pages/w-team-checkin.png)

Layout: [`w-team-checkin`](../../../docs/screens/wireframes/w-team-checkin.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-team-checkin.png) · Canvas board [PW-team-checkin](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Run the weekly team meeting from Altely, one key result at a time, with its blocked tasks (F6, F20, AC60, AC71). |
| Header | Opened from the team page: title Team check-in; Period picker · End check-in (primary) |
| Summary | None |
| Toolbar | None; the step controls (previous, 2 of 4, next) sit in the box header |
| Content | The current key result large: value, status, confidence by person, latest note, blocked tasks on it with who can unblock and the open help request, and a decision or next-step input that creates a task on the key result |
| Side panel | Agenda: all key results with their state and blocked-task count |
| Components | ContentBox, ConfidenceBars, SidePanel, TaskList, HelpRequestCard, QuickAdd |

#### Strategy › Initiatives · Workload view

ID: `w-init-workload`

![Strategy › Initiatives · Workload view](../../../public/specs/okr/pages/w-init-workload.png)

Layout: [`w-init-workload`](../../../docs/screens/wireframes/w-init-workload.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-init-workload.png) · Canvas board [PW-init-workload](https://claude.ai/artifact/4d4Z6okkG6HTGQKDdU6G2u)

| Region | Specification |
| --- | --- |
| Purpose | Planned hours per person against their capacity, week by week. |
| Header | Period picker · New initiative (primary) |
| Summary | None |
| Toolbar | Search · Filter · Show (Initiatives; kept when switching views) · count · view switch Table / Kanban / Workload (Workload active) · Display |
| Content | One row per person: weekly bars of planned hours against capacity; over capacity in red |
| Side panel | None |
| Components | PageToolbar, ContentBox, WorkloadBars |

#### Execution · Show all levels

ID: `w-exec-tasks`

![Execution · Show all levels](../../../public/specs/okr/pages/w-exec-tasks.png)

Layout: [`w-exec-tasks`](../../../docs/screens/wireframes/w-exec-tasks.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-exec-tasks.png) · F19 Tasks and collaboration (v21)

| Region | Specification |
| --- | --- |
| Purpose | One view from outcome to work: objectives, key results, the initiatives that should move them and their tasks (F19, AC59). |
| Header | Same as Execution |
| Summary | None |
| Toolbar | Search · Filter · Show (Objectives, Key results, Initiatives, Tasks; open here with all four ticked; page default Objectives · Key results) · view switch · Display |
| Content | The same tree table one level deeper: objective › key result › initiative (task counts, blocked) › task (owner, due, status). Key result tasks sit directly under the key result. Rows open their side window |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable (tree), StatusPill, PersonAvatar |

#### Initiative side window · Tasks tab

ID: `w-side-initiative-tasks`

![Initiative side window · Tasks tab](../../../public/specs/okr/pages/w-side-initiative-tasks.png)

Layout: [`w-side-initiative-tasks`](../../../docs/screens/wireframes/w-side-initiative-tasks.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-side-initiative-tasks.png) · F19 Tasks and collaboration (v21)

| Region | Specification |
| --- | --- |
| Purpose | The work behind an initiative: its tasks, who is on them, what is blocked, and asking for help (F19, AC57, AC58, AC60, AC63). |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Header line: status, owner, counts calculated from tasks (6 of 14 done · 1 blocked), next milestone. Tasks tab: quick add, tasks grouped Blocked · Doing · To do · Done; a blocked task shows its reason and the open help request; tick to complete; Join on any task. Tabs Overview · Tasks · Updates · History · Discussion |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, Tabs, TaskList, QuickAdd, StatusPill, PersonAvatar |

#### Form: Ask for help

ID: `w-form-help`

![Form: Ask for help](../../../public/specs/okr/pages/w-form-help.png)

Layout: [`w-form-help`](../../../docs/screens/wireframes/w-form-help.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-form-help.png) · F19 Tasks and collaboration (v21)

| Region | Specification |
| --- | --- |
| Purpose | Ask a person or a team for help on a task, initiative or key result; also opens when a task is marked Blocked (F19, AC60, AC61). |
| Header | Form header: Ask for help; close button |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | On (the task, initiative or key result) · Ask a person or a team · What do you need · By when · Mark the task Blocked until someone helps (on when opened from Blocked) · what happens next |
| Side panel | 600 px modal over the page |
| Components | Modal, Field, PersonOrTeamPicker, TextArea, DateField, Checkbox, Button |

#### Teams › All teams

ID: `w-teams-all`

![Teams › All teams](../../../public/specs/okr/pages/w-teams-all.png)

Layout: [`w-teams-all`](../../../docs/screens/wireframes/w-teams-all.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-teams-all.png) · F20 Teams (v23)

| Region | Specification |
| --- | --- |
| Purpose | Every team in one list: who leads it, how its OKRs are doing, what is blocked and where it needs or gives help (F20, AC69). |
| Header | Period picker · New team (admins) |
| Summary | None |
| Toolbar | Search · Filter (department, lead, needs attention) · Show is not used here · count · view switch Table · Cards (Cards reuses the shared CardGrid). Empty state: "No teams yet" with Add team for admins |
| Content | One row per team: name and department, lead, members, on track (share of key results), checked in this week, blocked tasks, help wanted (from · to), contributing to (initiatives of other teams). My teams first. A row opens the team page |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable, PersonAvatar, StatusPill |

#### Team page · Overview

ID: `w-team-overview`

![Team page · Overview](../../../public/specs/okr/pages/w-team-overview.png)

Layout: [`w-team-overview`](../../../docs/screens/wireframes/w-team-overview.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-team-overview.png) · F20 Teams (v23)

| Region | Specification |
| --- | --- |
| Purpose | A team's week in one place, action first: what the team owes today, then how its OKRs and work are going and where help is wanted (F20 AC70, AC71; F21 AC80–AC86). Home › My team opens this page for your own team. |
| Header | Kicker: Teams · department · lead; title = team name; Period picker · Team check-in (primary) · Follow |
| Summary | Needs us card: team check-ins due · asks and help requests to us · blocked tasks · decisions waiting. Then 3 answer tiles: Are we on track? (sparkline) · What moved? · What needs a look? |
| Toolbar | On the key results box only: Search · Filter · Show (default Objectives · Key results) · count |
| Content | Our key results grouped by objective (tree) · Who is on what, including helpers from other teams · Initiative updates, including initiatives we contribute to |
| Side panel | Help wanted: from us and to us (Accept, Decline, Offer help) · What changed since your last visit · Check-ins this week |
| Components | NeedsYouCard, SignalCard, Sparkline, ContentBox, PageToolbar, ShowLevels, DataTable (tree), HelpRequestCard, FeedItem, PersonAvatar, StatusPill |
| Notes | Same layout and content as Home › My team (one page, two paths). Uses the Home (action first) template. |

#### Team page · Work

ID: `w-team-work`

![Team page · Work](../../../public/specs/okr/pages/w-team-work.png)

Layout: [`w-team-work`](../../../docs/screens/wireframes/w-team-work.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-team-work.png) · F20 Teams (v23)

| Region | Specification |
| --- | --- |
| Purpose | All work the team owns or does: its initiatives, initiatives of other teams it contributes to, and tasks its members do, each tied to an outcome (F20, AC73, AC77). |
| Header | As the team page: kicker Teams · department · lead; Period picker · Follow · Team check-in (primary) |
| Summary | None |
| Toolbar | Search · Filter (person, status) · Show (default Initiatives · Tasks) · Ours · Contributing · All · count of tasks · view switch Table · Kanban · Timeline |
| Content | Tree: initiative (owning team, contributing teams, counts) › tasks. Initiatives we contribute to are marked 'Contributing' with what we deliver. Tasks done by our members on other teams' initiatives show here too |
| Side panel | None; rows open the initiative or task side window |
| Components | PageToolbar, ContentBox, DataTable (tree), StatusPill, PersonAvatar, TeamChip |

#### Team page · OKRs

ID: `w-team-okrs`

![Team page · OKRs](../../../public/specs/okr/pages/w-team-okrs.png)

Layout: [`w-team-okrs`](../../../docs/screens/wireframes/w-team-okrs.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-team-okrs.png) · F20 Teams

| Region | Specification |
| --- | --- |
| Purpose | The team's objectives and key results, and key results other teams share with us (F20, AC72). |
| Header | As the team page: kicker Teams · department · lead; Period picker · Follow · Team check-in (primary) |
| Summary | None |
| Toolbar | Search · Filter (owner, status) · Show (default Objectives · Key results) · count · view switch Table · Cards · Kanban · Timeline · Display |
| Content | The Execution list scoped to the team: our objectives › key results; a group "Shared with us" lists other teams' key results we contribute to, with our share |
| Side panel | None; rows open the objective or key result side window |
| Components | PageToolbar, ShowLevels, ContentBox, DataTable (tree), StatusPill, PersonAvatar, TeamChip |

#### Team page · Help wanted

ID: `w-team-help`

![Team page · Help wanted](../../../public/specs/okr/pages/w-team-help.png)

Layout: [`w-team-help`](../../../docs/screens/wireframes/w-team-help.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-team-help.png) · F20 Teams

| Region | Specification |
| --- | --- |
| Purpose | Help requests from and to the team, with who asked, for what and since when; anyone can offer help (F19, F20, AC79, AC92). |
| Header | As the team page: kicker Teams · department · lead; Period picker · Follow · Team check-in (primary) |
| Summary | None |
| Toolbar | Search · Filter (status, person) · From us · To us · All · count |
| Content | Two groups. To us: Open requests first (overdue after 3 working days marked), with Accept, Decline and Offer help; Accepted ones with who took them. From us: Open, Accepted and Done, with Withdraw, Remind and Mark done |
| Side panel | None; a row opens the request with its thread |
| Components | PageToolbar, ContentBox, GroupSection, HelpRequestCard, StatusPill, PersonAvatar |

#### Team page · Members

ID: `w-team-members`

![Team page · Members](../../../public/specs/okr/pages/w-team-members.png)

Layout: [`w-team-members`](../../../docs/screens/wireframes/w-team-members.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-team-members.png) · F20 Teams (v23)

| Region | Specification |
| --- | --- |
| Purpose | Who is in the team, who leads it, what each person owns and is working on, and helpers from other teams (F20, AC76). |
| Header | As the team page; Manage members links to Settings › Organization › Teams (admins and the lead) |
| Summary | None |
| Toolbar | Search · count |
| Content | Members: name and title, role in team (lead, member), key results owned, tasks open, last check-in · Helping us: people from other teams on our tasks |
| Side panel | None |
| Components | PageToolbar, ContentBox, DataTable, PersonAvatar |

#### Initiative side window · Overview with contributing teams

ID: `w-side-initiative-teams`

![Initiative side window · Overview with contributing teams](../../../public/specs/okr/pages/w-side-initiative-teams.png)

Layout: [`w-side-initiative-teams`](../../../docs/screens/wireframes/w-side-initiative-teams.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

[Full size](https://altely.com/specs/okr/pages/w-side-initiative-teams.png) · F20 Teams (v23)

| Region | Specification |
| --- | --- |
| Purpose | Who owns an initiative and who contributes: one owning team, contributing teams with a contact and what they deliver (F20, AC74, AC75). |
| Header | Side window header: context line, title, status; previous, next, expand and close buttons |
| Summary | None |
| Toolbar | None; the page behind keeps its toolbar |
| Content | Overview tab: owning team (accountable) and owner; Contributing teams: team, contact, what they deliver, their tasks done / open; Add contributing team (owner and owning team's lead); serves key results; milestone |
| Side panel | This is the side window: 600 px, floating 12 px from the edges, radius 16, over a dimmed page |
| Components | SideWindow, Tabs, Field, TeamChip, PersonAvatar, DataTable |
