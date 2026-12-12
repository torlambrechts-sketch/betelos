<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# Shared components

Built once in `components/betelos`, reused by every page.

## Catalogue

- **AppShell:** icon rail, top bar, one tab row.
- **PageHeader:** kicker with help, title, actions on one line (period picker, team picker, secondary buttons, one primary, ⋯); no description line and no chips.
- **SummaryStrip (optional):** one white box with 3–4 numbers. It replaces the navy overview box everywhere.
- **SignalCard (Home tabs and the team page Overview):** question, headline, one line and a link, with a 4 px status line on top.
- **PageToolbar:** section switch, search, filter, then the view switch and Display at the right.
- **ContentBox:** heading and count; no collapse button; view tools at the right of the header.
- **GroupSection:** a collapsible group inside a box, open by default.
- **SidePanel:** a 360 px right-hand box that can collapse.
- **DataTable** (outliner rows), **CardGrid**, **KanbanBoard**, **Timeline**, **ColumnBrowser**, **HeatMatrix (one shared heat table for Alignment and Reports; the two hand-written ones are replaced), MapCanvas** (pointer and hand tools, zoom and fit, layers, minimap and drag and drop; see Map component under shared rules).
- Side window for item detail; buttons in one size (36 px); searchable dropdowns wherever there are more than three options.

#### Show switch (one component on every list page)

One shared control decides which levels a list shows: Objectives, Key results, Initiatives, Tasks. It replaces separate level views and the Display › Levels setting. Decided 11 Dec 2026.

- **Where:** in the toolbar, on the same line as search and Filter. A dropdown "Show: …" with a checkbox per level, not four buttons, to save space. Part of the shared FilterBar (`ShowLevels`); pages never build their own.
- **Several levels at once.** Levels next to each other nest as a tree: objective › key result › initiative › task, with a key result's own tasks directly under it. Lower levels alone list flat, each row naming what it belongs to; grouping by parent is one click.
- **Views follow the lowest level shown:** Kanban columns are that level's statuses (tasks: To do, Doing, Blocked, Done), and Timeline and Cards show that level. The toolbar count ("14 shown") counts the lowest level shown.
- **Defaults and memory:** each page has a default; each person's choice is remembered per page; Reset returns to the default.
- **Pages keep their purpose.** Show changes only what is listed, not the page.

| Page | Default | Notes |
| --- | --- | --- |
| Execution (all views) | Objectives · Key results | Any combination, down to tasks |
| Strategy › Company OKRs (all views) | Objectives · Key results | Columns skips unticked levels; Map draws a card per level shown |
| Strategy › Initiatives | Initiatives | Add Tasks to see the work behind each initiative |
| Execution › Cycle › Planning | Objectives · Key results | Drafts for the next period |
| Execution › Cycle › Close | Objectives · Key results | Add Tasks to see open work before grading |
| Follow-up (For me, All) | Tasks | Default Tasks and help requests; the other choice is Help requests only |
| Teams › team page › OKRs | Objectives · Key results | The Execution list scoped to the team |
| Teams › team page › Work | Initiatives · Tasks | Ours, Contributing or All; tasks done by our members on other teams' work included |
| Settings › OKRs › Templates | Objectives · Key results · Initiatives · Tasks | The level of each template; cards carry the level label |
| Home (Company, My team, Me) · key results box | Objectives · Key results | Scoped to the tab; F21 |

#### States, deletes, Undo and keyboard (every component)

- **States:** every list, box and board owns four states. Empty: a one-line invitation and the main action ("No tasks yet. Add a task"), with the count 0. Loading: skeleton rows in the box, never a page spinner. Error: one line saying what failed and a Try again button, keeping the page around it. Not found: "This item was deleted or you can't see it" with a link back. Each route has `loading`, `error` and `not-found` files.
- **Delete always asks first** (ConfirmDelete): it names what goes, what goes with it, and whether it can be restored from Trash. Then the toast offers Undo.
- **Undo** is offered on every write that can be taken back. Sends that cannot be taken back (publishing a cycle with its notifications, the kickoff email, a Slack or Teams share, an email digest) confirm first instead and offer no Undo.
- **Keyboard and focus:** every control shows the same visible focus ring (2 px accent outline, 2 px offset). Every drag has a keyboard path: in Kanban, Space picks a card up, arrows move it, Space drops and Escape cancels; in Timeline, a focused bar's dates move with the arrow keys (Shift for a week).
- **Sizes come from tokens only:** side window `--size-drawer` 600 px, modal `--size-modal` 560 px, large modal --size-modal-lg 1120 px (template picker, F23), side panel `--size-sidebar` 360 px.

#### Names used in screen specs

Screen specs may name these parts; each is one shared component, not a new one: NeedsYouCard (Home header card, F21) · Sparkline (small trend line in an answer tile) · HelpRequestCard (one help request with its actions) · FeedItem (one line of What changed or an update) · TeamChip (team name pill) · QuickAdd (one-line add row in a list) · PersonPicker, TeamPicker and PersonOrTeamPicker (the searchable Select in its person, team or both modes) · DateField (Field with a date picker) · SideWindow (= DetailDrawer) · CommentThread (the Discussion tab) · SuggestedEdit (a suggestion card in Discussion) · ShowLevels (the Show switch).

The page toolbar is not used on dashboards and other pages that are not level lists: Reports, Session, Trash, Inbox and Settings. Home tabs and the team page Overview put Search and Show inside their key results box (F21).

## Components used by the OKR pages

| Component | Spec | OKR use |
| --- | --- | --- |
| Button | h 36 (sm) or 44 (lg), radius 8; primary navy fill, outline navy border and text, ghost, danger | One primary action per page header; outline for the rest |
| FilterBar | Search icon + borderless input, selects h 36, toggles; one line | Every list (P2, P3, P6, P11, P12) |
| ViewSwitch | Navy-bordered segmented control, active segment navy | List / Board, Tree / Chart / Matrix |
| ContentBox | White, radius 12, shadow-box, heading row with a subtle divider | All lists and panels |
| SummaryStrip | White box, radius 12, line border; 3–4 cells with value (26 px bold), label and sub line, divided by lines (replaces the navy overview box) | P1, P4, P5, P11 (not on Home) |
| DataTable | 14 px, header 600 muted, rows with subtle dividers and hover in page grey | List, reviews, reports, import |
| Field | Label 14 600 muted above; input radius 8, border line-input; focus = navy border + selected ring | Every form |
| StatusPill, ProgressBar, UnitTag, PersonAvatar | As above; avatars 28 px with initials | Every OKR row |
| DetailDrawer | 600 px side window (token --size-drawer) with header, body and footer | P7, P8 and all side forms |
| Modal | 560 px | Override, change request, share |
| Toast with Undo | Bottom, after every write | Every save, check-in and delete |

## Map component (MapCanvas)

One standard map component, used wherever OKRs are shown as a map: Overview › Map (company OKRs), Alignment › Tree and the strategy plan map. It follows the map tools people already know from Figma, Miro and Lucid, so it works the same everywhere.

| Part | Behaviour |
| --- | --- |
| Tools | **Pointer (V)**: select, open and drag cards; drag on empty space to box-select; Shift-click adds to the selection. **Hand (H, or hold Space)**: drag to pan; the cursor shows a hand |
| Pan | Hand tool, Space + drag, middle-mouse drag, two-finger scroll on a trackpad, arrow keys when the map has focus |
| Zoom | − and + step through 25, 50, 75, 100, 150 and 200%; the zoom menu offers the steps, 100%, Fit and Zoom to selection; Ctrl/⌘ + scroll and pinch zoom around the cursor; keys + / − / 0 (100%) / Shift+1 (fit) / Shift+2 (selection) |
| Level of detail | From 100% cards show everything chosen in Layers; below 60% only title, status and progress; below 35% coloured blocks, with the title on hover |
| Layers | Show or hide levels (strategic priorities, objectives, key results, teams, initiatives), card details (progress, confidence bar, NCS and trend, owners, team coverage) and lines (supports, depends on) |
| Minimap | Toggled in the toolbar; shows the whole map with the visible area as a frame; click or drag the frame to move |
| Drag and drop | Pointer tool only. A dragged card outlines valid targets in navy with a label ("Drop to link Product") and dims invalid ones. A drop that links or moves OKRs opens the confirm form; Esc cancels; every drop can be undone from the toast and shows in History |
| Expand and collapse | A chevron on each card hides or shows its children; the card shows how many are hidden |
| Layout | Top-down (default) or left-right. Positions are automatic: dragging changes links, not free positions |
| Saved view | Zoom, centre, layers and expanded cards are kept per person and carried in shared links; Reset view returns to Fit |
| Export | PNG or PDF of the visible area or the whole map, with the legend |

**Accessibility and performance**

- Each card is a focusable tree item (role treeitem with level and expanded state). Tab enters the map, arrow keys move between cards, Enter opens, Space selects; every map has a Rows or Outline view as the list alternative.
- Drag and drop has a keyboard path: select a card, press M, choose the target with the arrow keys, Enter to drop.
- Zoom and pan are not animated when the person has reduced motion on; toolbar buttons are 32 px with tooltips that name the shortcut.
- Only cards in view are rendered, so maps stay smooth at 500 cards.
- Acceptance criteria: AC34–AC38.

![Strategy › Company OKRs · Map](../../../public/specs/okr/pages/w-strategy-company-map.png)

Layout: [`w-strategy-company-map`](../../../docs/screens/wireframes/w-strategy-company-map.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

## Acceptance criteria

| ID | Was | Feature | Requirement (EARS) |
| --- | --- | --- | --- |
| PLAT-AC-34 | AC34 | MapCanvas | WHEN Ctrl/⌘ + scroll over the map, THE SYSTEM SHALL ensure that it zooms around the cursor point within 25–200%, and the zoom menu shows the new level. |
| PLAT-AC-35 | AC35 | MapCanvas | WHEN the Hand tool is on, or Space is held, and the map is dragged, THE SYSTEM SHALL ensure that the map pans; no card moves, opens or is selected. |
| PLAT-AC-36 | AC36 | MapCanvas | WHEN Key results is turned on in Layers, THE SYSTEM SHALL ensure that key result cards appear under each objective, and the setting is kept on the next visit and in a shared link. |
| PLAT-AC-37 | AC37 | MapCanvas | WHEN a card is dragged onto an invalid target, THE SYSTEM SHALL ensure that the target stays dimmed, the drop is refused and nothing changes. |
| PLAT-AC-38 | AC38 | MapCanvas | WHEN a card is moved with the keyboard (M, arrow keys, Enter), THE SYSTEM SHALL ensure that the same confirm form opens as with the mouse, and Undo in the toast reverts it. |
