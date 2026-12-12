<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# Page anatomy

Every page in every module (Strategy, OKRs, Teams, Work, Meetings, Insights) is built from the same nine parts in the same order, so pages, views, filters and actions are always in the same place.

1. **Icon rail:** Home · Strategy · Execution · Teams · Follow-up · Reports; Settings at the bottom. Modules only.
2. **Top bar (72 px):** collapse, breadcrumb Altely / Module / Page, Ask Altely, organisation button, inbox bell, person menu.
3. **Tab row (48 px):** always present, directly under the top bar, uppercase; the module's tabs (Home: Company · My team · Me). One row only, never views.
4. **Page header:** kicker (organisation · period · week · days left) with help; title = the tab's name, or the section's name on pages with sections. No description line, no chips.
5. **Header actions, right, in this order:** period picker, team picker, secondary buttons, one primary button, ⋯ (Export and rare actions).
6. **Summary strip (optional):** one white box with 3–4 numbers in a row. There are no navy boxes.
7. **Page toolbar (38 px):** section switch at the left on pages with sections (Cycle: Planning · Session · Close · Trash), then Search, Filter with the count of active filters and the number shown; the view switch and Display at the right.
8. **Content:** the main content box(es). Groups inside are collapsible sections, open by default. Main boxes have no collapse button.
9. **Side panel (optional):** a 360 px column on the right; the only kind of box with a collapse button.

![Page regions: the same stack on every page](../../../public/specs/okr/pages/w-page-regions.png)

Layout: [`w-page-regions`](../../../docs/screens/wireframes/w-page-regions.html) · catalogue: [`docs/screens`](../../../docs/screens/README.md)

**Never:**

- a section sidebar, or views listed as menu items;
- views as page tabs: Outline, Kanban, Heat map and Map are views of one page, not pages;
- a second row of tabs, or tabs placed under the page header or under a summary;
- navy or coloured boxes: navy is only for the rail, primary buttons, the active view and a selected item;
- a collapse button on a main content box;
- search, filter, view switch, group, export or bulk edit repeated inside each box or group;
- a view change that moves, hides or adds anything outside the content box;
- a grouping offered as a view or tab: “Strategy” (group by strategic priority) is a Display choice, not a view;
- chips or summaries in the page header (“24 days left” goes in the kicker; numbers go in the summary strip);
- a breadcrumb that repeats a word, such as Execution / Execution.

**Example, Execution:** rail Execution; tabs EXECUTION · CYCLE; breadcrumb Altely / Execution; header Q2 FY27 and My teams pickers, Share view, New objective, ⋯; toolbar Search · Filter · Table | Cards | Kanban | Timeline | Columns | Heat map | Map · Display (group by strategic priority, team, owner or none); content one box “All OKRs” with a collapsible section per strategic priority. Acceptance criteria: AC39–AC45.

**Top of the page, the same on every page:** top bar 72 px · 16 px · tab row 48 px · 24 px · page header · 20 px · summary strip (if any) · 16 px · toolbar · 16 px · content. Everything starts on the same left edge: 48 px from the rail at 1440 px, 32 px from 1024 px, 16 px below. Nothing sits outside that edge, the tabs included. The tab row is never placed under a summary or inside a box, and the header never changes when the view changes.

**Boxes:** white, radius 12, 1 px line border, a 56 px header with the title (18 px bold) and a count, body padding 20 px. Dashboard tabs (Home) use a row of four signal cards, then the main box with a side panel (two thirds and one third), then full-width boxes; gaps are 16 px. Collapsible group sections and side panels are open by default and remember the person's choice.

**Views change the content only:** switching Rows ↔ Map or Table ↔ Cards replaces the body of the content box and nothing else. The tab row, header, summary strip and toolbar keep their size and place. Tools that belong to one view (map pointer, hand, zoom and layers; the Columns view's “Start with”) sit at the right of the content box header.

## Acceptance criteria

| ID | Was | Feature | Requirement (EARS) |
| --- | --- | --- | --- |
| PLAT-AC-39 | AC39 | Page anatomy | WHEN any page in any module is opened, THE SYSTEM SHALL ensure that views can be chosen only in the toolbar's view switch; no sidebar, tab or menu item opens a view. |
| PLAT-AC-40 | AC40 | Page anatomy | WHEN a page shows several groups, for example one per strategic priority, THE SYSTEM SHALL ensure that the groups are collapsible sections in one content box under one toolbar; no group has its own search, filter, view switch or actions. |
| PLAT-AC-41 | AC41 | Page anatomy | WHEN the view is changed, THE SYSTEM SHALL ensure that only the content changes: tab, breadcrumb, search, filters and grouping stay, and the URL changes only its view part. |
| PLAT-AC-42 | AC42 | Page anatomy | WHEN rows are selected in Table, THE SYSTEM SHALL ensure that a selection bar with the count and Bulk edit appears over the toolbar's left side; Esc clears the selection. |
| PLAT-AC-43 | AC43 | Page anatomy | WHEN any two pages are opened, THE SYSTEM SHALL ensure that the top bar, tab row, header, toolbar and content start on the same left edge and at the same heights; the tab row sits directly under the top bar. |
| PLAT-AC-44 | AC44 | Page anatomy | WHEN the view is switched, for example Rows to Map, THE SYSTEM SHALL ensure that the summary strip, toolbar and header stay as they were; only the body of the content box changes, and the view's own tools appear in the box header. |
| PLAT-AC-45 | AC45 | Boxes | WHEN any page is opened, THE SYSTEM SHALL ensure that main boxes have no collapse button and no navy fill; group sections and side panels can collapse, are open by default and remember the choice. |
