"use client";
// Teams (F20): All teams and the team page's Work, Members and "who is on what" boxes. Each is the shared ListBox; nothing is rebuilt.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, useT } from "../Strings";
import { ListBox } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { Chip } from "../home/TeamTree";
import { Avatars } from "../home/Okr";
import { ShowLevels } from "../PageToolbar";
import { LinkButton } from "../Button";
import { INIT_PILL, taskSummary, InitiativeDrawer } from "../strategy/Initiatives";
import { TASK_PILL } from "../TaskList";
import { PAGE_LEVELS, type Level } from "@/lib/domain/tasks";
import type { TeamListRow, WorkItem, MemberRow, HelperRow } from "@/lib/db/teams";
import type { ThreadRow } from "../home/types";

const nOfM = (t: ReturnType<typeof useT>, x: { on?: number; done?: number; all: number } | null) => (x && x.all ? t("team.nOfM", { n: x.on ?? x.done ?? 0, m: x.all }) : "—");

/** AC69: every team; mine first; a row opens the team page. */
export function TeamsList({ rows }: { rows: TeamListRow[] }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const columns: Column<TeamListRow>[] = [
    { key: "team", header: t("team.col.team"), sort: (r) => r.name, cell: (r) => <span className="flex flex-col py-1" data-team-row={r.name}>
      <span className="flex items-center gap-2"><b className="text-sm font-semibold text-fg">{r.name}</b>{r.mine && <Chip kind="kr" label={t("team.mine")} />}</span>
      <span className="text-xs text-fg-muted">{r.parent}</span></span> },
    { key: "lead", header: t("team.col.lead"), cell: (r) => (r.lead ? <PersonAvatar initials={r.lead.initials} color={r.lead.color} size={24} /> : null) },
    { key: "members", header: t("team.col.members"), align: "right", sort: (r) => r.members, cell: (r) => <span className="text-sm text-fg-2">{r.members}</span> },
    { key: "on", header: t("team.col.onTrack"), cell: (r) => <span className="text-sm text-fg-2">{nOfM(t, r.onTrack)}</span> },
    { key: "checked", header: t("team.col.checkedIn"), cell: (r) => <span className="text-sm text-fg-2">{nOfM(t, r.checkedIn)}</span> },
    { key: "blocked", header: t("team.col.blocked"), sort: (r) => r.blocked, cell: (r) => (r.blocked ? <StatusPill status="off_track" label={t("team.blockedN", { n: r.blocked })} /> : <span className="text-sm text-fg-2">0</span>) },
    { key: "help", header: t("team.col.help"), cell: (r) => <span className="text-sm text-fg-2" data-help>{r.helpFrom} · {r.helpTo}</span> },
    { key: "contrib", header: t("team.col.contributing"), cell: (r) => <span className="text-sm text-fg-2">{r.contributing.join(", ") || "—"}</span> },
  ];
  return (
    <ListBox<TeamListRow> boxKey="teams.all" title={t("team.box")} sub={t("team.sub", { n: rows.length, m: rows.filter((r) => r.mine).length })} rows={rows} rowKey={(r) => r.id} columns={columns} pageBar
      search={{ placeholder: t("team.search"), text: (r) => `${r.name} ${r.parent} ${r.lead?.name ?? ""}` }}
      onRowClick={(r) => router.push(`/${slug}/teams?tab=overview&unit=${r.id}`)} />
  );
}

type WorkRow =
  | { key: string; parent: null; kind: "init"; w: WorkItem }
  | { key: string; parent: string | null; kind: "task"; x: WorkItem["tasks"][number]; w: WorkItem };

/** AC73: initiatives the team owns and those it contributes to, with their tasks. Show defaults to Initiatives · Tasks; Ours · Contributing filters. */
export function TeamWork({ items, levels: saved, threads }: { items: WorkItem[]; levels: Level[]; threads: Record<string, ThreadRow[]> }) {
  const t = useT();
  const [levels, setLevels] = useState<Level[]>(saved);
  const rows = useMemo<WorkRow[]>(() => {
    const inits = levels.includes("initiatives"), tasks = levels.includes("tasks");
    return items.flatMap((w) => [
      ...(inits ? [{ key: w.init.id, parent: null, kind: "init", w } as WorkRow] : []),
      ...(tasks ? w.tasks.map((x) => ({ key: `task:${x.id}`, parent: inits ? w.init.id : null, kind: "task", x, w }) as WorkRow) : []),
    ]);
  }, [items, levels]);
  const columns: Column<WorkRow>[] = [
    { key: "name", header: t("team.work.col.name"), cell: (r) => r.kind === "init"
      ? <span className="flex flex-col gap-1 py-1" data-work-init={r.w.init.title}>
          <span className="flex items-center gap-2"><Chip kind="init" label={t("show.chip.init")} /><span className="text-fg">{r.w.init.title}</span>
            <span className="text-xs font-semibold text-fg-muted" data-relation={r.w.relation}>{r.w.delivers ? t("team.work.delivers", { what: r.w.delivers }) : t(`team.work.${r.w.relation}`)}</span></span>
          <span className="text-xs text-fg-muted">{t("team.work.owner", { team: r.w.ownerTeam })}</span>
        </span>
      : <span className="flex items-center gap-2" data-work-task={r.x.title}><Chip kind="task" label={t("show.chip.task")} /><span className="text-fg">{r.x.title}</span>
          {(r.x.doerTeam || !levels.includes("initiatives")) && <span className="text-xs text-fg-muted">· {[r.x.doerTeam, levels.includes("initiatives") ? null : r.w.init.title].filter(Boolean).join(" · ")}</span>}</span> },
    { key: "tasks", header: t("team.work.col.tasks"), cell: (r) => (r.kind === "init" ? <span className="whitespace-nowrap text-sm text-fg-2">{taskSummary(t, r.w.init)}</span> : null) },
    { key: "status", header: t("outline.col.status"), cell: (r) => r.kind === "init" ? <StatusPill status={INIT_PILL[r.w.init.status]} label={t(`init.status.${r.w.init.status}`)} /> : <StatusPill status={TASK_PILL[r.x.status]} label={t(`task.status.${r.x.status}`)} /> },
    { key: "people", header: t("outline.col.people"), cell: (r) => {
      if (r.kind === "task") return r.x.owner ? <PersonAvatar initials={r.x.owner.initials} color={r.x.owner.color} size={24} /> : null;
      const ps = [...new Map([r.w.init.owner, ...r.w.tasks.map((x) => x.owner)].filter((p) => !!p).map((p) => [p!.id, p!])).values()];
      return ps.length ? <Avatars people={ps} size={24} /> : null;
    } },
    { key: "due", header: t("team.work.col.due"), cell: (r) => r.kind === "task"
      ? (r.x.dueLabel ? <span className={`text-sm ${r.x.overdue ? "text-danger-fg" : "text-fg-2"}`}>{r.x.dueLabel}</span> : null)
      : (r.w.init.milestone ? <span className="text-sm text-fg-2">{[r.w.init.milestone, r.w.init.milestoneDate].filter(Boolean).join(" · ")}</span> : null) },
  ];
  const nTasks = items.reduce((n, w) => n + w.tasks.length, 0);
  return (
    <ListBox<WorkRow> boxKey="teams.work" title={t("team.work.title")} sub={t("team.work.sub", { n: items.length, m: nTasks })} rows={rows} rowKey={(r) => r.key} columns={columns} pageBar
      search={{ placeholder: t("team.work.search"), text: (r) => (r.kind === "init" ? r.w.init.title : r.x.title) }}
      filters={[{ key: "whose", label: t("team.work.whose"), options: (["ours", "contributing"] as const).map((v) => ({ value: v, label: t(`team.work.${v}`) })), test: (r, v) => r.w.relation === v }]}
      toolbar={<ShowLevels page="teams.work" levels={levels} defaults={PAGE_LEVELS.teamWork!} offers={["initiatives", "tasks"]} onChange={setLevels} />}
      openKey={(r) => `init:${r.w.init.id}`} tree={{ parent: (r) => r.parent }}>
      <InitiativeDrawer rows={items.map((w) => w.init)} threads={threads} />
    </ListBox>
  );
}

/** AC71: who is on what, with helpers from other teams. */
export function WhoIsOnWhat({ members, helpers }: { members: MemberRow[]; helpers: HelperRow[] }) {
  const t = useT();
  type Row = { id: string; person: MemberRow["person"]; doing: string | null; blocked: string | null; helping?: string };
  const rows: Row[] = [
    ...members.map((m) => ({ id: m.person.id, person: m.person, doing: m.doing, blocked: m.blockedOn })),
    ...helpers.map((h) => ({ id: `h:${h.person.id}`, person: h.person, doing: h.on[0] ?? null, blocked: null, helping: h.team })),
  ];
  const columns: Column<Row>[] = [
    { key: "person", header: t("team.col.person"), cell: (r) => <span className="flex items-center gap-2 text-sm text-fg"><PersonAvatar initials={r.person.initials} color={r.person.color} size={24} />
      <span className="flex flex-col">{r.person.name}{r.helping && <span className="text-xs text-fg-muted" data-helper>{t("team.helpingFrom", { team: r.helping })}</span>}</span></span> },
    { key: "doing", header: t("team.who.doing"), cell: (r) => <span className="text-sm text-fg-2">{r.doing ?? "—"}</span> },
    { key: "blocked", header: t("team.who.blocked"), cell: (r) => (r.blocked ? <StatusPill status="off_track" label={r.blocked} /> : <span className="text-sm text-fg-muted">—</span>) },
  ];
  return <ListBox<Row> boxKey="teams.who" title={t("team.who")} sub={t("team.who.sub", { n: members.length, h: helpers.length })} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false} bare
    search={{ placeholder: t("team.members.search"), text: (r) => r.person.name }} />;
}

/** AC76: members (read only) and Helping us. Editing members stays in Settings › Organization › Teams. */
export function TeamMembers({ members, helpers, manageHref }: { members: MemberRow[]; helpers: HelperRow[]; manageHref: string | null }) {
  const t = useT();
  const columns: Column<MemberRow>[] = [
    { key: "person", header: t("team.col.person"), sort: (r) => r.person.name, cell: (r) => <span className="flex items-center gap-2 py-1 text-sm text-fg" data-member={r.person.name}><PersonAvatar initials={r.person.initials} color={r.person.color} size={28} />
      <span className="flex flex-col">{r.person.name}<span className="text-xs text-fg-muted">{r.title}</span></span></span> },
    { key: "role", header: t("team.members.role"), cell: (r) => <span className="text-sm text-fg-2">{t(r.lead ? "team.role.lead" : "team.role.member")}</span> },
    { key: "krs", header: t("team.members.krs"), align: "right", sort: (r) => r.krs, cell: (r) => <span className="text-sm text-fg-2">{r.krs}</span> },
    { key: "open", header: t("team.members.open"), sort: (r) => r.open, cell: (r) => <span className="text-sm text-fg-2" data-open>{r.blocked ? t("team.members.openBlocked", { n: r.open, b: r.blocked }) : r.open}</span> },
    { key: "last", header: t("team.members.last"), cell: (r) => <span className="text-sm text-fg-2">{r.last ?? "—"}</span> },
  ];
  const hcols: Column<HelperRow>[] = [
    { key: "person", header: t("team.col.person"), cell: (r) => <span className="flex items-center gap-2 text-sm text-fg"><PersonAvatar initials={r.person.initials} color={r.person.color} size={24} />{r.person.name}</span> },
    { key: "team", header: t("team.col.team"), cell: (r) => <span className="text-sm text-fg-2">{r.team}</span> },
    { key: "on", header: t("team.members.on"), cell: (r) => <span className="text-sm text-fg-2">{r.on.join(", ")}</span> },
  ];
  return <>
    <ListBox<MemberRow> boxKey="teams.members" title={t("team.members")} sub={String(members.length)} rows={members} rowKey={(r) => r.person.id} columns={columns} opens={() => false} pageBar
      action={manageHref ? <LinkButton href={manageHref}>{t("team.members.manage")}</LinkButton> : undefined}
      search={{ placeholder: t("team.members.search"), text: (r) => `${r.person.name} ${r.title}` }} />
    <ListBox<HelperRow> boxKey="teams.helpers" title={t("team.helping")} sub={t("team.helping.sub", { n: helpers.length })} rows={helpers} rowKey={(r) => r.person.id} columns={hcols} opens={() => false} bare
      search={{ placeholder: t("team.members.search"), text: (r) => `${r.person.name} ${r.team}` }} />
  </>;
}
