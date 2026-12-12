import "server-only";
import { and, eq, gt, gte, inArray, lte, ne, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { events, checkIns, comments, keyResults, objectives, pillars, changeRequests } from "@/db/schema";
import type { Ctx } from "./context";
import { getPeople, getUnits } from "./queries";
import { load } from "./home";
import { getPeriods } from "./periods";
import { fill } from "@/lib/domain/format";
import { checkInDayOf } from "@/lib/domain/cycle";
import { formatValue, isoWeek } from "@/lib/domain/okr";
import { timeline, compareKr, compareRange, endOfDay } from "@/lib/domain/history";
import type { KrFormat } from "@/lib/domain/enums";
import type { P, TimelineRow, CompareRow } from "@/components/betelos/home/types";

const when = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) + ", " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
/** Fields that are bookkeeping, not worth a line in the history. */
const QUIET = new Set(["sort", "updatedAt", "createdAt", "createdBy", "readAt"]);

type Ev = typeof events.$inferSelect;

/** Turns events, check-ins and comments into timeline rows with readable values. */
async function rowsOf(ctx: Ctx) {
  const org = ctx.org.id;
  const [people, units, krs, objs, ps, srcs] = await Promise.all([
    getPeople(org), getUnits(org),
    db.select({ id: keyResults.id, title: keyResults.title, format: keyResults.format, objectiveId: keyResults.objectiveId }).from(keyResults).where(eq(keyResults.orgId, org)),
    db.select({ id: objectives.id, title: objectives.title }).from(objectives).where(eq(objectives.orgId, org)),
    db.select({ id: pillars.id, name: pillars.title }).from(pillars).where(eq(pillars.orgId, org)),
    // F14: check-ins that came from Slack, the API or a connected source.
    db.select({ id: events.entityId, source: events.source }).from(events).where(and(eq(events.orgId, org), eq(events.entityType, "check_in"), ne(events.source, "web"))),
  ]);
  const ciSource = new Map(srcs.map((x) => [x.id, x.source]));
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const person = new Map(people.map((x) => [x.id, { id: x.id, name: x.name, initials: x.initials, color: x.color } satisfies P]));
  const p = (id: string | null) => (id ? person.get(id) ?? null : null);
  const kr = new Map(krs.map((k) => [k.id, k]));
  const name = new Map<string, string>([...people.map((x) => [x.id, x.name] as const), ...units.map((u) => [u.id, u.name] as const), ...krs.map((k) => [k.id, k.title] as const), ...objs.map((o) => [o.id, o.title] as const), ...ps.map((x) => [x.id, x.name] as const)]);
  const show = (field: string | null, v: unknown, format?: KrFormat): string => {
    if (v === null || v === undefined || v === "") return "—";
    if (format && (field === "target" || field === "startValue") && typeof v === "number") return formatValue(v, format);
    if (field === "kind" || field === "direction" || field === "decision") return t(`history.value.${field}.${v}`);
    if (typeof v === "string" && name.has(v)) return name.get(v)!;
    if (v instanceof Date || (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v))) return when(new Date(v as string));
    return String(v);
  };
  const subjectOf = (e: Ev) => (e.entityType === "key_result" ? kr.get(e.entityId)?.title ?? e.note : e.entityType === "objective" ? null : e.note) ?? null;
  const change = (e: Ev, subject: boolean): TimelineRow | null => {
    if (e.field && QUIET.has(e.field)) return null;
    const format = e.entityType === "key_result" ? kr.get(e.entityId)?.format : undefined;
    const thing = t(`history.entity.${e.entityType}`).toLowerCase();
    const title = e.kind === "edited" ? t("history.changed", { field: t(`history.field.${e.field}`).toLowerCase() }) : t(`history.${e.kind}`, { thing });
    const detail = e.kind === "edited" ? `${show(e.field, e.before, format)} → ${show(e.field, e.after, format)}` : (e.note ?? "");
    return { id: e.id, type: "change", at: e.createdAt.getTime(), atLabel: when(e.createdAt), actor: p(e.actorId), title, detail, subject: subject ? subjectOf(e) : null, note: e.section === "undo" ? t("history.undo") : undefined, source: e.source && e.source !== "web" ? t(`history.source.${e.source}`) : undefined };
  };
  const checkIn = (c: typeof checkIns.$inferSelect, subject: boolean): TimelineRow => {
    const k = kr.get(c.keyResultId);
    const fmt = (v: number) => (k ? formatValue(v, k.format) : String(v));
    return { id: c.id, type: "checkin", at: c.createdAt.getTime(), atLabel: when(c.createdAt), actor: p(c.authorId), status: c.skipped ? null : c.status,
      title: c.skipped ? t("history.skipped", { n: isoWeek(c.week) }) : t("history.checkedIn", { n: isoWeek(c.week) }),
      detail: [fmt(c.value), c.confidence ? t("history.confidence", { n: c.confidence }) : ""].filter(Boolean).join(" · "), note: c.note || undefined, subject: subject ? k?.title ?? null : null, source: ciSource.has(c.id) ? t(`history.source.${ciSource.get(c.id)}`) : undefined };
  };
  const comment = (c: typeof comments.$inferSelect, subject: boolean): TimelineRow => ({
    id: c.id, type: "comment", at: c.createdAt.getTime(), atLabel: when(c.createdAt), actor: p(c.authorId), title: t(c.kind === "kudos" ? "history.kudos" : c.parentId ? "history.reply" : "history.comment"),
    detail: c.body, subject: subject && c.on === "kr" ? kr.get(c.entityId)?.title ?? null : null,
  });
  return { t, krs, change, checkIn, comment, p, show };
}

/** The history of one objective (with its key results) or key result, newest first. */
export async function timelineFor(ctx: Ctx, on: "objective" | "kr", id: string): Promise<TimelineRow[]> {
  const org = ctx.org.id;
  const r = await rowsOf(ctx);
  const krIds = on === "kr" ? [id] : r.krs.filter((k) => k.objectiveId === id).map((k) => k.id);
  if (on === "kr" && !r.krs.some((k) => k.id === id)) return [];
  const ids = on === "kr" ? [id] : [id, ...krIds];
  const [evs, cis, cms] = await Promise.all([
    db.select().from(events).where(and(eq(events.orgId, org), on === "objective" && krIds.length
      // AC33: a team objective linked to one of this objective's key results (e.g. from the map) shows here too.
      ? or(inArray(events.entityId, ids), and(eq(events.field, "supportsKrId"), sql`${events.after} in (${sql.join(krIds.map((k) => sql`${JSON.stringify(k)}`), sql`, `)})`))
      : inArray(events.entityId, ids))),
    krIds.length ? db.select().from(checkIns).where(and(eq(checkIns.orgId, org), inArray(checkIns.keyResultId, krIds))) : [],
    db.select().from(comments).where(and(eq(comments.orgId, org), inArray(comments.entityId, ids))),
  ]);
  const many = on === "objective";
  // Spec v17 History tab: a check-in shows the value (and confidence) before → after; a change of status between
  // check-ins shows as its own line by Altely; a target change made through a request names who asked and who approved.
  const order = (a: typeof cis[number], b: typeof cis[number]) => (a.week === b.week ? a.createdAt.getTime() - b.createdAt.getTime() : a.week.localeCompare(b.week));
  const sorted = [...cis].sort(order);
  const krStart = new Map((krIds.length ? await db.select({ id: keyResults.id, startValue: keyResults.startValue, format: keyResults.format }).from(keyResults).where(and(eq(keyResults.orgId, org), inArray(keyResults.id, krIds))) : []).map((k) => [k.id, k]));
  const crs = krIds.length ? await db.select().from(changeRequests).where(and(eq(changeRequests.orgId, org), inArray(changeRequests.keyResultId, krIds), eq(changeRequests.status, "approved"))) : [];
  const ciRows: TimelineRow[] = [];
  for (const c of sorted) {
    const row = r.checkIn(c, many);
    const prev = sorted.filter((x) => x.keyResultId === c.keyResultId && x !== c && order(x, c) < 0 && !x.skipped).at(-1);
    const k = krStart.get(c.keyResultId);
    if (!c.skipped && k) {
      const conf = prev?.confidence && c.confidence && prev.confidence !== c.confidence ? r.t("history.confidenceFromTo", { from: prev.confidence, to: c.confidence }) : c.confidence ? r.t("history.confidence", { n: c.confidence }) : "";
      ciRows.push({ ...row, detail: [`${formatValue(prev?.value ?? k.startValue, k.format)} → ${formatValue(c.value, k.format)}`, conf].filter(Boolean).join(" · ") });
      if (prev && prev.status !== c.status) ciRows.push({ id: `${c.id}-status`, type: "change", at: row.at + 1, atLabel: row.atLabel, actor: null, title: r.t("history.setStatus"), subject: row.subject,
        detail: `${r.t(`okr.status.${prev.status}`)} → ${r.t(`okr.status.${c.status}`)}` });
    } else ciRows.push(row);
  }
  const changeRows = evs.map((e) => {
    const row = r.change(e, many);
    if (!row || e.entityType !== "key_result" || e.field !== "target") return row;
    const cr = crs.find((x) => x.keyResultId === e.entityId && x.kind === "target" && x.after === e.after && x.decidedBy === e.actorId);
    if (!cr || !cr.requestedBy || cr.requestedBy === cr.decidedBy) return row;
    return { ...row, actor: r.p(cr.requestedBy), detail: `${row.detail} · ${r.t("history.approvedBy", { name: r.p(cr.decidedBy)?.name ?? "—" })}` };
  }).filter((x): x is TimelineRow => !!x);
  return timeline([
    ...changeRows,
    ...ciRows,
    ...cms.filter((c) => c.kind !== "reaction").map((c) => r.comment(c, many)),
  ]);
}

/** Reports › Compare: every key result of the period the first date falls in (AC14) on two dates, and what changed in between. */
export async function compare(ctx: Ctx, from: unknown, to: unknown) {
  const today = new Date().toISOString().slice(0, 10);
  const ps = await getPeriods(ctx.org.id);
  const cur = ps.find((p) => p.state === "current") ?? ps[0];
  const range = compareRange(from, to, { from: cur?.startOn ?? today, to: today });
  // The period holding the "from" date, so an earlier quarter lists its own OKRs; else the current one.
  const periodEnd = (p: { startOn: string; weeks: number }) => new Date(Date.parse(`${p.startOn}T00:00:00Z`) + p.weeks * 7 * 86_400_000).toISOString().slice(0, 10);
  const holding = ps.find((p) => p.startOn <= range.from && range.from < periodEnd(p));
  const d = await load(ctx, holding?.id ?? cur?.id);
  const objTitle = new Map(d.objs.map((o) => [o.id, o.title]));
  const rows: CompareRow[] = d.krs.map((k) => {
    const c = compareKr(k, d.ciRaw, range.from, range.to);
    return { id: k.id, title: k.title, unitName: d.unitById.get(k.unitId)?.name ?? "", objective: objTitle.get(k.objectiveId) ?? "",
      fromText: formatValue(c.from.value, k.format), toText: formatValue(c.to.value, k.format), fromStatus: c.from.status, toStatus: c.to.status, delta: c.delta, checkIns: c.checkIns };
  });
  const ids = [...d.objs.map((o) => o.id), ...d.krs.map((k) => k.id)];
  const r = await rowsOf(ctx);
  const start = new Date(Date.parse(`${range.from}T00:00:00Z`)), end = new Date(endOfDay(range.to));
  // AC14: every changed value (check-ins), status and OKR, with actor and time; deleted objectives too.
  const [evs, cis] = await Promise.all([
    db.select().from(events).where(and(eq(events.orgId, ctx.org.id), gte(events.createdAt, start), lte(events.createdAt, end),
      ids.length ? or(inArray(events.entityId, ids), and(eq(events.entityType, "objective"), eq(events.kind, "removed"))) : and(eq(events.entityType, "objective"), eq(events.kind, "removed")))),
    d.krs.length ? db.select().from(checkIns).where(and(eq(checkIns.orgId, ctx.org.id), inArray(checkIns.keyResultId, d.krs.map((k) => k.id)), gte(checkIns.createdAt, start), lte(checkIns.createdAt, end))) : [],
  ]);
  const changes = timeline([
    ...evs.map((e) => {
      const row = r.change(e, true);
      return row && { ...row, subject: row.subject ?? objTitle.get(e.entityId) ?? e.note ?? null };
    }).filter((x): x is TimelineRow => !!x),
    // Each check-in shows the value before it (the previous check-in, or the start) and after (AC14).
    ...cis.map((c) => {
      const row = r.checkIn(c, true);
      const k = d.krs.find((x) => x.id === c.keyResultId);
      const prev = d.ciRaw.filter((x) => x.keyResultId === c.keyResultId && (x.week < c.week || (x.week === c.week && x.createdAt < c.createdAt))).sort((a, b) => (a.week === b.week ? a.createdAt.getTime() - b.createdAt.getTime() : a.week.localeCompare(b.week))).at(-1);
      return k && !c.skipped ? { ...row, detail: `${formatValue(prev?.value ?? k.startValue, k.format)} → ${row.detail}` } : row;
    }),
  ]);
  const lastBy = new Map<string, TimelineRow>();
  for (const c of cis) { const row = r.checkIn(c, false); const was = lastBy.get(c.keyResultId); if (!was || was.at < row.at) lastBy.set(c.keyResultId, row); }
  for (const row of rows) { const l = lastBy.get(row.id); if (l) row.changedBy = [l.actor?.name, l.atLabel, l.source].filter(Boolean).join(" · "); }
  return { ...range, rows, changes, krs: d.krs.map(d.row), period: d.per?.label ?? "" };
}

/** Settings › OKRs › Cycle › History (F1, AC46–AC48): changes to the cycle's settings, period changes (by a person or the daily job) and trash purges, newest first. */
export async function cycleHistory(ctx: Ctx, limit = 50): Promise<TimelineRow[]> {
  const org = ctx.org.id;
  const [evs, people, ps] = await Promise.all([
    db.select().from(events).where(and(eq(events.orgId, org), or(eq(events.entityType, "org_settings"), eq(events.entityType, "period"), and(eq(events.entityType, "objective"), eq(events.field, "purged")))))
      .orderBy(sql`${events.createdAt} desc`).limit(limit),
    getPeople(org), getPeriods(org),
  ]);
  const periodLabel = (e: Ev) => ps.find((p) => p.id === e.entityId)?.label ?? e.note ?? "";
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const person = (id: string | null) => { const p = id ? people.find((x) => x.id === id) : null; return p ? { id: p.id, name: p.name, initials: p.initials, color: p.color } satisfies P : null; };
  const has = (k: string) => k in ctx.t;
  const show = (field: string | null, v: unknown): string => {
    if (field === "checkInDay") return t(`cycle.day.${checkInDayOf({ checkInDay: typeof v === "number" ? v : undefined })}`); // unset = the default day
    if (v === null || v === undefined || v === "") return "—";
    if (typeof v === "boolean") return t(v ? "cycleHistory.on" : "cycleHistory.off");
    if (Array.isArray(v)) return v.join(", ") || "—";
    if (field === "state" && typeof v === "string" && has(`period.state.${v}`)) return t(`period.state.${v}`);
    return String(v);
  };
  const setting = (f: string) => (has(`cycleHistory.setting.${f}`) ? t(`cycleHistory.setting.${f}`) : f);
  return evs.map((e) => {
    const base = { id: e.id, type: "change" as const, at: e.createdAt.getTime(), atLabel: when(e.createdAt), actor: person(e.actorId), subject: null,
      note: e.section === "undo" ? t("history.undo") : undefined, source: e.source && e.source !== "web" ? t(`history.source.${e.source}`) : undefined };
    if (e.entityType === "org_settings") return { ...base, title: t("cycleHistory.changed", { setting: setting(e.field ?? "") }), detail: `${show(e.field, e.before)} → ${show(e.field, e.after)}` };
    if (e.entityType === "objective") return { ...base, title: t("cycleHistory.purged", { title: e.note ?? "" }), detail: "" };
    if (e.kind === "added") return { ...base, title: t("cycleHistory.periodAdded", { label: periodLabel(e) }), detail: "" };
    return { ...base, title: t("cycleHistory.periodChanged", { label: periodLabel(e), field: setting(`period.${e.field ?? ""}`) }), detail: `${show(e.field, e.before)} → ${show(e.field, e.after)}` };
  });
}

/**
 * F21 What changed (AC85): history log events on these key results, initiatives and tasks, check-ins and comments on the key results, after `since` (ms), newest first.
 * Each row names its subject. `limit` cuts the list (Home shows 5; Strategy › History shows all).
 */
export async function changesSince(ctx: Ctx, ids: { krs: string[]; initiatives: string[]; tasks: string[] }, since: number, limit?: number): Promise<TimelineRow[]> {
  const org = ctx.org.id;
  const after = new Date(since);
  const none = [""];
  const krIds = ids.krs.length ? ids.krs : none;
  const [evs, cis, cms, r] = await Promise.all([
    db.select().from(events).where(and(eq(events.orgId, org), gt(events.createdAt, after), or(
      and(eq(events.entityType, "key_result"), inArray(events.entityId, krIds)),
      and(eq(events.entityType, "initiative"), inArray(events.entityId, ids.initiatives.length ? ids.initiatives : none)),
      and(eq(events.entityType, "task"), inArray(events.entityId, ids.tasks.length ? ids.tasks : none)),
    ))),
    db.select().from(checkIns).where(and(eq(checkIns.orgId, org), inArray(checkIns.keyResultId, krIds), gt(checkIns.createdAt, after))),
    db.select().from(comments).where(and(eq(comments.orgId, org), eq(comments.on, "kr"), inArray(comments.entityId, krIds), gt(comments.createdAt, after))),
    rowsOf(ctx),
  ]);
  const rows = [...evs.map((e) => r.change(e, true)).filter((x): x is TimelineRow => !!x), ...cis.map((c) => r.checkIn(c, true)), ...cms.map((c) => r.comment(c, true))]
    .sort((a, b) => b.at - a.at);
  return limit ? rows.slice(0, limit) : rows;
}
