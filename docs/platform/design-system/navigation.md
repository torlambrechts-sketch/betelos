<!-- Generated from the Altely OKR spec document; edit the document, not this file. -->

# Navigation and site structure

Applies to every module. Page layout rules are in [anatomy.md](anatomy.md).

OKR work is spread over the app's modules: Home, Strategy, Execution, Teams, Follow-up and Reports on the icon rail, Inbox as the bell in the top bar and Settings at the bottom of the rail. Every objective and key result opens in the same side window from any page. Each page and tab has a wireframe and specification under Page wireframes and specification.

**Rail and tabs:** Home · Strategy · Execution · Teams · Follow-up · Reports on the icon rail, Settings at its foot and Inbox as the bell in the top bar. Each module has one row of uppercase tabs under the top bar: Home (Company · My team · Me), Strategy (Foundation · Company OKRs · Alignment · Initiatives · History), Execution (Execution · Cycle), Teams (All teams; a team page has its own tabs Overview · OKRs · Work · Help wanted · Members), Follow-up (For me · All), Inbox (Inbox · Settings), Reports (Overview · Teams · Cycles · Compare · Mid-cycle review · Board pack · Saved) and Settings (Organization · OKRs · Integrations). Where a tab has sections (Cycle, Organization, OKRs), they are a section switch at the left of the toolbar, never a second tab row. The period and team pickers sit in the page header; views, search and filters in the page toolbar (see Page anatomy).

### Site map

### Navigation model

| Element | Where | What it does |
| --- | --- | --- |
| Rail | Left: 72 px navy icon rail with the peak logo tile; no section sidebar, so a module's pages are the tabs under the top bar | Home · Strategy · Execution · Teams · Follow-up · Reports; Settings at the bottom; Inbox is the bell in the top bar; the current module is a white tile |
| Top bar | Top of every page | Collapse button, breadcrumb, Ask Altely (search and questions), organisation button, inbox, person menu. Never pickers, filters or views |
| Page tabs | Under the top bar, uppercase, underlined | The module's tabs only, never views. Home: Company · My team · Me; Strategy: Foundation · Company OKRs · Alignment · Initiatives · History; Execution: Execution · Cycle; Teams: All teams, and on a team page Overview · OKRs · Work · Help wanted · Members; Follow-up: For me · All; Inbox: Inbox · Settings; Reports: Overview · Teams · Cycles · Compare · Mid-cycle review · Board pack · Saved; Settings: Organization · OKRs · Integrations |
| View switch | Right end of the page toolbar, once per page | The page's views as one segmented control: Table · Cards · Kanban · Timeline · Columns, or Rows · Map, Matrix · Tree, as the page allows; never a menu item, tab or per-box control. Below 1024 px it collapses to a “View: Table ▾” menu in the same place. The choice is kept per person and in the URL |
| Side window | Opens over the page from the right | Objective (P7), key result (P8) and every form; the list row stays highlighted; Esc or × closes it |
| Breadcrumb | In the top bar on every page | Altely / Module / Tab, for example Altely / Strategy / Company OKRs; with a section, Altely / Execution / Cycle / Planning; when the tab has the module's name only Altely / Module is shown, so no word repeats. A team page reads Altely / Teams / \<team>, or Altely / Home / My team / \<team> when opened from Home. Each part is a link; views are not part of it |
| Deep links | Every page, tab, view and side window has its own URL | Share links open the same place with the viewer's permissions, for example `/s/okrs/list?okr=O-142` |

### Where each feature lives

| Feature | Main place in the app | Also appears in |
| --- | --- | --- |
| F1 Cycles | Settings › OKRs › Cycle; Settings › Organization › Periods | Period picker in page headers; Execution › Cycle |
| F2 Objectives | Execution (Table), objective side window | Strategy › Company OKRs; Home tabs |
| F3 Key results | Key result side window | Execution; Home › Me (check in) |
| F4 Initiatives and linked work | Strategy › Initiatives | Key result side window › Work tab; Execution › Columns |
| F5 Alignment and dependencies | Strategy › Alignment | Execution › Columns and Map; Cycle › Planning |
| F6 Weekly check-ins | Home › Me (Check in now) | Home › My team; key result side window; Inbox |
| F7 Progress, status and confidence | Every OKR row and side window | Summary strip on Strategy › Company OKRs and Reports › Overview |
| F8 Quality checker and AI | Objective and key result forms | Cycle › Session; Cycle › Planning |
| F9 Planning and approval | Execution › Cycle › Planning | Cycle › Session |
| F10 Reviews | Execution › Cycle › Close; Reports › Mid-cycle review | Reports › Board pack |
| F11 Dashboards and reports | Reports (seven tabs) | Home › Company; summary strip on Company OKRs |
| F12 Notifications and digests | Inbox | Inbox › Settings; email, Slack, Teams |
| F13 Permissions and visibility | Share window; Settings › Organization › Users | Every side window |
| F14 History and audit | History tab in each side window | Reports › Compare; Strategy › History |
| F15 Integrations | Settings › Integrations; Settings › OKRs › Import | Slack and Teams |
| F16 Health metrics | Home › My team | Cycle › Session |
| F17 OKR library | Settings › OKRs › Templates | New menu on Company OKRs (F23); Cycle › Session |
| F18 Discussion and recognition | Discussion tab in each side window | Inbox; Home › Me (Needs you) |
| Follow-up (tasks and help requests) | Follow-up › For me, All | Home › Me; Execution (Follow-up column) |
| F19 Tasks and collaboration | Show switch on every list; initiative side window › Tasks | Home › Me (My work); team page › Help wanted; Follow-up |
| F20 Teams | Teams (All teams, team page) | Home › My team; initiative side window |
| F21 Home: action first | Home (Company, My team, Me) | Team page › Overview |
| F22 Company OKR views | Strategy › Company OKRs (Overview, Rows, Cards, Columns, Map) | Reports › Board pack |
| F23 Create: New button, guided, templates | Strategy › Company OKRs (New button) | Settings › OKRs › Templates; ⋯ Save as template on every item |

### Pages

| Page | Route | What it shows | Header actions |
| --- | --- | --- | --- |
| Home › Company | `/[org]/home?tab=company` | What needs me today, then how the company is doing and what changed (F21). | Period picker |
| Home › My team | `/[org]/home?tab=team` | Opens my home team's page (Teams › team › Overview), the same page under both paths. | Period picker · Start planning session |
| Home › Me | `/[org]/home?tab=me` | What waits on me today, then my key results and my work for the week (F21). | Period picker · Check in now (primary) |
| Strategy › Foundation | `/[org]/strategy?tab=foundation` | Why we exist, where we are going and the priorities the company objectives sit under. | Period picker · Edit foundation |
| Strategy › Company OKRs · Rows | `/[org]/strategy?tab=company` | Without a view the page opens in Overview (or the person's last view); views Overview, Rows, Cards, Columns and Map are set with &view= (F22). | Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Strategy › Company OKRs · Map | `/[org]/strategy?tab=company&view=map` | The same page with the Map view in the content box. | Period picker · Start review · New (primary; menu F23) · ⋯ (Export) |
| Strategy › Alignment | `/[org]/strategy?tab=alignment` | Which objectives serve which priority, which priority has no OKRs, and what is not linked. | Period picker |
| Strategy › Initiatives | `/[org]/strategy?tab=initiatives` | The work behind the key results: status, tasks, hours, next milestone and each person's load. | Period picker · New initiative (primary) |
| Strategy › History | `/[org]/strategy?tab=history` | How past periods ended. | Period picker |
| Execution | `/[org]/execution` | Every objective and key result, in the view that suits the task. | Period picker · Team picker · Share view · New objective (primary) · ⋯ (Export) |
| Execution · Columns view | `/[org]/execution?view=columns` | Drill from a chosen start down the hierarchy and add in place. | Same as Execution |
| Execution › Cycle › Planning | `/[org]/execution?tab=planning` | The next period's board: drafts go to review, are approved or sent back, and admins publish. | Period picker · Team picker · Publish approved (primary) |
| Execution › Cycle › Session | `/[org]/execution?tab=session` | A team's planning session: look back, ideas, vote, draft, confidence poll. | Period picker · Team picker · End session (primary) |
| Execution › Cycle › Close | `/[org]/execution?tab=close` | Each objective gets its final score, a decision and what we learned. | Period picker · Team picker · Publish close (primary) |
| Settings › OKRs › Templates | `/[org]/settings/okrs?section=templates` | Write, edit and publish templates for every level; picking happens in the New menu (F23). | New template (primary) |
| Execution › Cycle › Trash | `/[org]/execution?tab=trash` | Deleted objectives, kept for 30 days. | Period picker · Team picker |
| Follow-up › For me | `/[org]/follow-up?tab=mine` | My tasks, and help requests to me, to my teams and sent by me; overdue first. | Period picker · Team picker · New task (primary) |
| Follow-up › All | `/[org]/follow-up?tab=all` | Everyone's tasks and help requests. | Period picker · Team picker · New task (primary) |
| Teams › All teams | /\[org\]/teams | Every team: lead, on track, check-ins, blocked work and help between teams. | Period picker · New team (admins, primary) |
| Team page (Overview, OKRs, Work, Help wanted, Members) | /\[org\]/teams/\[team\]?tab=overview\|okrs\|work\|help\|members | One team's week: what it owes, its OKRs, its work, help from and to it, and its people. | Period picker · Follow · Team check-in (primary) · ⋯ (Start planning session) |
| Inbox | `/[org]/inbox?tab=list` | What needs me: check-ins, status changes, confidence drops, help requests and task updates. | Mark all read |
| Inbox › Settings | `/[org]/inbox?tab=settings` | Which notifications reach me, and where. | Save (primary) |
| Reports › Overview | `/[org]/reports?tab=overview` | How the period is going, in numbers. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Teams | `/[org]/reports?tab=teams` | Each team's key results and check-ins by week. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Cycles | `/[org]/reports?tab=cycles` | Periods side by side. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Compare | `/[org]/reports?tab=compare` | Every key result on two dates and the edits in between; the dates are in the link. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Mid-cycle review | `/[org]/reports?tab=review` | Objectives against the expected pace, what needs attention and why. | Period picker · Team picker · Save report · ⋯ (Export) |
| Reports › Board pack | `/[org]/reports?tab=board` | Company OKRs laid out to print or save as PDF for the board. | Period picker · Print · Save as PDF (primary) |
| Reports › Saved | `/[org]/reports?tab=saved` | Reports kept for me or shared. | Period picker · Team picker |
| Settings › Organization › Structure | `/[org]/settings/organization?tab=structure` | The organisation's units and how they hang together. | Add unit (primary) |
| Settings › Organization › Departments | `/[org]/settings/organization?tab=departments` | Departments and their leads. | Add department (primary) |
| Settings › Organization › Teams | `/[org]/settings/organization?tab=teams` | Teams, their department and lead. | Add team (primary) |
| Settings › Organization › Users | `/[org]/settings/organization?tab=users` | People, their role and team; invite more. | Invite people (primary) |
| Settings › Organization › Periods | `/[org]/settings/organization?tab=periods` | The cycles OKRs run in; admins start the next one. | Start next period (primary) |
| Settings › OKRs › Cycle | `/[org]/settings/okrs?tab=cycle` | The weekly check-in day, the period length and the cycle calendar. | Save (primary) |
| Settings › OKRs › Import | `/[org]/settings/okrs?tab=import` | Bring OKRs in from a CSV file or another tool, as drafts in the planning period. | Import (primary) |
| Settings › Integrations | `/[org]/settings/integrations` | Connect Altely to other tools. | Add webhook (primary) |
