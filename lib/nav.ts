// The app's menu: modules in the left bar, their pages in the side menu, tabs on a page. New page = a new entry here.
import type { NavItem } from "@/components/betelos/nav";

type NavSeed = { key: string; kind: "module" | "section" | "page" | "tab" | "link"; label: string; route?: string; icon?: string; help?: string; badge?: string; scope?: "unit"; children?: NavSeed[] };

const NAV_SEED: NavSeed[] = [
  { key: "home", kind: "module", label: "Home", icon: "home", route: "home", children: [
    { key: "home.start", kind: "page", label: "Home", route: "home", help: "How the company, your team and you are doing on this quarter's OKRs. Confidence is the share of key results on track minus the share off track.", children: [
      { key: "home.company", kind: "tab", label: "Company", route: "home?tab=company" },
      { key: "home.team", kind: "tab", label: "My team", route: "home?tab=team" },
      { key: "home.me", kind: "tab", label: "Me", route: "home?tab=me" },
    ] },
  ] },
  { key: "strategy", kind: "module", label: "Strategy", icon: "star", route: "strategy", children: [
    { key: "strategy.main", kind: "page", label: "Strategy", route: "strategy", help: "Why we exist, where we are going and the pillars our company objectives sit under. Company OKRs lists the company's objectives by pillar, with how many team objectives support each. Alignment is a matrix of units and pillars: which objectives serve which pillar, which pillar has no OKRs, and what is not linked. Initiatives is the work behind the key results: status, tasks, hours and the next milestone, and each person's workload. History shows how past periods ended.", children: [
      { key: "strategy.foundation", kind: "tab", label: "Foundation", route: "strategy?tab=foundation" },
      { key: "strategy.company", kind: "tab", label: "Company OKRs", route: "strategy?tab=company" },
      { key: "strategy.alignment", kind: "tab", label: "Alignment", route: "strategy?tab=alignment" },
      { key: "strategy.initiatives", kind: "tab", label: "Initiatives", route: "strategy?tab=initiatives" },
      { key: "strategy.history", kind: "tab", label: "History", route: "strategy?tab=history" },
    ] },
  ] },
  { key: "execution", kind: "module", label: "Execution", icon: "align-left", route: "execution", children: [
    { key: "execution.main", kind: "page", label: "Execution", route: "execution", help: "Every objective and key result. Pick a view at the right end of the toolbar: Table is the tree of objectives with their key results, progress, people, the latest check-in and open follow-ups; Cards, Kanban (key results by status), Timeline and Columns show the same OKRs; Heat map shows each team against each strategic priority as the share of key results on track; Map is the company map. Display groups the table by strategic priority, team, owner or status, sorts the cards and picks the fields. Select key results to bulk edit them; Export is in the ⋯ menu. Pick a period to see past quarters (read-only)." },
    { key: "execution.cycle", kind: "page", label: "Cycle", route: "execution?tab=overview", help: "Running the OKR cycle; pick a stage in the toolbar. Overview shows the stage, time left, how many key results are on pace, what changed in scope since the period started, and each team's state. Planning is the next period's board: drafts are sent to review, approved or sent back with a note, and admins publish what is approved. Session is a team's planning session: look back, add ideas, dot-vote (3 votes each), turn the top ideas into draft objectives and run a confidence poll on each target. Close is where each objective gets its final scores, a decision (Done, Carry over, Drop) and what we learned. Trash keeps deleted objectives for 30 days; restore them from there.", children: [
      { key: "execution.overview", kind: "tab", label: "Overview", route: "execution?tab=overview" },
      { key: "execution.planning", kind: "tab", label: "Planning", route: "execution?tab=planning" },
      { key: "execution.session", kind: "tab", label: "Session", route: "execution?tab=session" },
      { key: "execution.close", kind: "tab", label: "Close", route: "execution?tab=close" },
      { key: "execution.trash", kind: "tab", label: "Trash", route: "execution?tab=trash" },
    ] },
  ] },
  { key: "teams", kind: "module", label: "Teams", icon: "users", route: "teams", children: [
    { key: "teams.main", kind: "page", label: "Teams", route: "teams", help: "Every team, with its lead, members, how many key results are on track, who checked in this week, blocked tasks, help asked from and to it, and the initiatives it works on for other teams. Your own teams come first. Open a team for its page: Overview (how it is doing and who is on what), OKRs (its objectives and key results), Work (the initiatives it owns or contributes to, with their tasks), Help wanted (asks from and to the team) and Members. Members are changed in Settings › Organization › Teams.", children: [
      { key: "teams.overview", kind: "tab", label: "Overview", route: "teams?tab=overview", scope: "unit" },
      { key: "teams.okrs", kind: "tab", label: "OKRs", route: "teams?tab=okrs", scope: "unit" },
      { key: "teams.work", kind: "tab", label: "Work", route: "teams?tab=work", scope: "unit" },
      { key: "teams.help", kind: "tab", label: "Help wanted", route: "teams?tab=help", scope: "unit" },
      { key: "teams.members", kind: "tab", label: "Members", route: "teams?tab=members", scope: "unit" },
    ] },
  ] },
  { key: "follow", kind: "module", label: "Follow-up", icon: "square-check", route: "follow-up", children: [
    { key: "follow.main", kind: "page", label: "Follow-up", route: "follow-up", badge: "!followOverdue|follow.overdueN", help: "Actions and asks on this quarter's key results. For me lists your actions, asks to your teams and asks you sent; All lists everyone's. Overdue items come first.", children: [
      { key: "follow.mine", kind: "tab", label: "For me", route: "follow-up?tab=mine" },
      { key: "follow.all", kind: "tab", label: "All", route: "follow-up?tab=all" },
    ] },
  ] },
  { key: "inbox", kind: "module", label: "Inbox", icon: "bell", route: "inbox", children: [
    { key: "inbox.main", kind: "page", label: "Inbox", route: "inbox", badge: "!unread", help: "What needs you: check-ins due or missed, status changes and confidence drops on your teams' key results, and asks for help. Settings lets you mute any of them except asks addressed to you.", children: [
      { key: "inbox.list", kind: "tab", label: "Inbox", route: "inbox?tab=list" },
      { key: "inbox.settings", kind: "tab", label: "Settings", route: "inbox?tab=settings" },
    ] },
  ] },
  { key: "reports", kind: "module", label: "Reports", icon: "chart-line", route: "reports", children: [
    { key: "reports.main", kind: "page", label: "Reports", route: "reports", help: "How the period is going, in numbers. Overview: progress, health and check-in rate by week, and the period by strategic pillar, with CSV export. Teams: each team's key results and a heat map of check-ins by week. Cycles: periods side by side. Compare: every key result on two dates and the edits in between; the dates are in the link, so you can share a comparison. Mid-cycle review: objectives against the expected pace, the key results that need attention and why, and confidence by week. Board pack: the same for company OKRs only, laid out to print or save as PDF for the board. Filter Overview and Teams by team, and Save report to keep a view for yourself or share it; Saved lists them.", children: [
      { key: "reports.overview", kind: "tab", label: "Overview", route: "reports?tab=overview" },
      { key: "reports.teams", kind: "tab", label: "Teams", route: "reports?tab=teams" },
      { key: "reports.cycles", kind: "tab", label: "Cycles", route: "reports?tab=cycles" },
      { key: "reports.compare", kind: "tab", label: "Compare", route: "reports?tab=compare" },
      { key: "reports.review", kind: "tab", label: "Mid-cycle review", route: "reports?tab=review" },
      { key: "reports.board", kind: "tab", label: "Board pack", route: "reports?tab=board" },
      { key: "reports.saved", kind: "tab", label: "Saved", route: "reports?tab=saved" },
    ] },
  ] },
  { key: "settings", kind: "module", label: "Settings", icon: "settings", route: "settings/organization", children: [
    { key: "settings.organization", kind: "page", label: "Organization", route: "settings/organization", badge: "units", help: "Your organisation's structure: units (company, departments, teams) and the people in them. Periods are the quarters your OKRs run in; admins start the next one.", children: [
      { key: "settings.organization.structure", kind: "tab", label: "Structure", route: "settings/organization?tab=structure" },
      { key: "settings.organization.departments", kind: "tab", label: "Departments", route: "settings/organization?tab=departments", badge: "departments" },
      { key: "settings.organization.teams", kind: "tab", label: "Teams", route: "settings/organization?tab=teams", badge: "teams" },
      { key: "settings.organization.users", kind: "tab", label: "Users", route: "settings/organization?tab=users", badge: "people" },
      { key: "settings.organization.periods", kind: "tab", label: "Periods", route: "settings/organization?tab=periods" },
    ] },
    { key: "settings.okrs", kind: "page", label: "OKRs", route: "settings/okrs", help: "How OKRs work in your organisation. Cycle sets the weekly check-in day and the length of the next period, and gives you the cycle calendar. Templates holds the templates for objectives, key results, initiatives and tasks: write, edit and publish them here, and pick one from the New menu. Import brings existing OKRs in from a CSV file or an export from another tool, as drafts in the planning period.", children: [
      { key: "settings.okrs.cycle", kind: "tab", label: "Cycle", route: "settings/okrs?tab=cycle" },
      { key: "settings.okrs.templates", kind: "tab", label: "Templates", route: "settings/okrs?tab=templates" },
      { key: "settings.okrs.import", kind: "tab", label: "Import", route: "settings/okrs?tab=import" },
    ] },
    { key: "settings.integrations", kind: "page", label: "Integrations", route: "settings/integrations", help: "Connect Altely to other tools. Webhooks post check-ins and status changes to a Slack or Teams channel (paste the channel's incoming-webhook URL) or send them as JSON to any URL. API keys let your own scripts read OKRs and check in through the public API." },
  ] },
];

const build = (xs: NavSeed[]): NavItem[] => xs.map((n) => ({ id: n.key, key: n.key, kind: n.kind, label: n.label, route: n.route ?? null, icon: n.icon ?? null, help: n.help ?? null, badge: n.badge ?? null, ...(n.scope ? { scope: n.scope } : {}), children: build(n.children ?? []) }));
export const NAV: NavItem[] = build(NAV_SEED);
