import "server-only";
import type { CheckinStatus } from "@/lib/domain/enums";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { objectives, keyResults, krContributors, checkIns, strategies, pillars, comments, changeRequests, suggestions, krInitiatives, follows, accessRequests, events, annotations } from "@/db/schema";
import { threads, reactionCounts, canKudos } from "@/lib/domain/discussion";
import { krHints, objectiveHints, grade } from "@/lib/domain/quality";
import { sendBlockers, canReview, reviewerUnits } from "@/lib/domain/approval";
import { rulesOf } from "@/lib/domain/orgRules";
import { canApproveChange } from "@/lib/domain/changes";
import { canSeeObjective } from "@/lib/domain/visibility";
import { addedLate } from "@/lib/domain/cycle";
import { weekCompletion, nudgeTargets, annotationsFor } from "@/lib/domain/reports";
import { limitsOf } from "@/lib/domain/limits";
import { canSuggest, canDecide } from "@/lib/domain/suggestions";
import type { Ctx } from "./context";
import { followUpItems } from "./followUpSource";
import { updateFeed } from "./initiativeUpdates";
import { getPeople, getUnits, getMembers, getMemberships } from "./queries";
import { getPeriods } from "./periods";
import { pickPeriod, evalWeek, isOpen, takesCheckIns, countdown } from "@/lib/domain/periods";
import { carryChain, carriedTimes } from "@/lib/domain/cycleOverview";
import { canCarry } from "@/lib/domain/carryOver";
import { calcScore, effectiveScore, objectiveScore, canGrade } from "@/lib/domain/grading";
import { trend, periodWeek, idealAt, krPeriod, krExpectedPct, type Period } from "@/lib/domain/strategy";
import { canCheckIn, canEditUnit } from "@/lib/domain/permissions";
import { periodEnd } from "@/lib/domain/timeline";
import { canEditObjective, canEditKr, canShareObjective, creatableUnits } from "@/lib/domain/okrEdit";
import { treeOrder, descendantIds } from "@/lib/domain/units";
import { canAcceptHelp, canDeclineHelp, canFinishHelp, canWithdrawHelp } from "@/lib/domain/helpRequests";
import { canAddFollowUp, canFinish, riskFlag, isOverdue, followUpSummary, whyMine, followOrder } from "@/lib/domain/followUps";
import { fill } from "@/lib/domain/format";
import {
  type Kr, type CheckIn, weekOf, lastWeeks, isoWeek, krState, health, confidenceOf, avgProgress, confidenceSeries,
  dueFor, liveStatus, biggestMove, worst, formatValue, history, confidenceTone, statusTone, addWeeks, confidenceDrop, confidenceBand,
} from "@/lib/domain/okr";
import type { ThreadRow, Reaction, FollowUpRow, Trend, P, KrRow, ObjectiveRow, OkrOptions, FeedRow, MemberLine, UnitLine, Tile, CheckInRow, SuggestionRow } from "@/components/betelos/home/types";

const day = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Picker choices for the periods: "Q2 FY27 · current". */
export const periodOptions = (ps: { id: string; label: string; state: string }[], t: (k: string) => string) => ps.map((p) => ({ value: p.id, label: `${p.label} · ${t(`period.state.${p.state}`)}` }));

/**
 * All OKR data of one period (`periodId`, else the current one), plus lookups. Small orgs only: everything is loaded once per request.
 * A closed period is judged at its last week and is read-only: no check-ins, follow-ups or edits.
 */
export async function load(ctx: Ctx, periodId?: string | null) {
  const org = ctx.org.id;
  const linkedKrs = new Set((await db.select({ k: krInitiatives.keyResultId }).from(krInitiatives).where(eq(krInitiatives.orgId, org))).map((r) => r.k));
  const [allObjs, krRows, contribs, cis, people, units, [strategy], fus, mine, ps, cms, chs, sgs, ars, ownerEvs, anns] = await Promise.all([
    db.select().from(objectives).where(eq(objectives.orgId, org)).orderBy(asc(objectives.sort)),
    db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, org))).orderBy(asc(keyResults.sort)),
    db.select().from(krContributors).where(eq(krContributors.orgId, org)),
    db.select().from(checkIns).where(and(eq(checkIns.orgId, org))),
    getPeople(org), getUnits(org),
    db.select().from(strategies).where(eq(strategies.orgId, org)).limit(1),
    followUpItems(org),
    getMemberships(org, ctx.me.id),
    getPeriods(org),
    db.select().from(comments).where(eq(comments.orgId, org)),
    db.select().from(changeRequests).where(eq(changeRequests.orgId, org)),
    db.select().from(suggestions).where(eq(suggestions.orgId, org)),
    db.select().from(accessRequests).where(eq(accessRequests.orgId, org)),
    // F14: direct owner changes of key results show as chart markers.
    db.select({ entityId: events.entityId, before: events.before, after: events.after, createdAt: events.createdAt }).from(events).where(and(eq(events.orgId, org), eq(events.entityType, "key_result"), eq(events.field, "ownerId"))),
    db.select().from(annotations).where(eq(annotations.orgId, org)),
  ]);
  const per = pickPeriod(ps, periodId);
  const open = isOpen(per);
  // Visibility (F13): no trash, private only for those allowed, board viewers company OKRs only.
  const seen = allObjs.filter((o) => canSeeObjective(ctx.actor, o, units));
  const objs = per ? seen.filter((o) => o.periodId === per.id || (!o.periodId && per.state === "current")) : seen;
  const objIds = new Set(objs.map((o) => o.id));
  const krScore = new Map(krRows.map((k) => [k.id, { score: k.score, reason: k.scoreReason }]));
  // Carry-over: the next period, and which objectives were carried where (and from where).
  const next = ps.find((x) => x.state === "next") ?? null;
  const periodLabel = new Map(ps.map((x) => [x.id, x.label]));
  const carriedTo = new Map(allObjs.filter((o) => o.carriedFromId).map((o) => [o.carriedFromId!, periodLabel.get(o.periodId ?? "") ?? ""]));
  const fromPeriod = new Map(allObjs.map((o) => [o.id, periodLabel.get(o.periodId ?? "") ?? ""]));
  const chainSrc = new Map(allObjs.map((o) => [o.id, { carriedFromId: o.carriedFromId, periodLabel: periodLabel.get(o.periodId ?? "") ?? "" }]));
  const krs: Kr[] = krRows.filter((k) => objIds.has(k.objectiveId)).map((k) => ({ id: k.id, objectiveId: k.objectiveId, unitId: k.unitId, title: k.title, ownerId: k.ownerId, contributorIds: contribs.filter((c) => c.keyResultId === k.id).map((c) => c.personId), format: k.format, startValue: k.startValue, target: k.target, direction: k.direction, weight: k.weight, cadence: k.cadence, dueOn: k.dueOn }));
  const ci: CheckIn[] = cis.map((c) => ({ id: c.id, keyResultId: c.keyResultId, authorId: c.authorId, week: c.week, value: c.value, status: c.status, note: c.note, createdAt: c.createdAt, confidence: c.confidence, skipped: c.skipped }));
  const person = new Map(people.map((p) => [p.id, { id: p.id, name: p.name, initials: p.initials, color: p.color } satisfies P]));
  const p = (id: string | null) => (id ? person.get(id) ?? null : null);
  const week = per ? evalWeek(per, weekOf(new Date())) : weekOf(new Date());
  const t = (k: string, v?: Record<string, string | number>) => fill(ctx.t[k] ?? k, v);
  const objById = new Map(objs.map((o) => [o.id, o]));
  const unitById = new Map(units.map((u) => [u.id, u]));
  const krById = new Map(krs.map((k) => [k.id, k]));

  const period: Period | null = per ? { start: per.startOn, weeks: per.weeks } : null;
  /** Suggested titles on an item, newest first (AC21); editors decide pending ones. */
  const suggestionsOf = (id: string, canEdit: boolean, k?: Kr): SuggestionRow[] => sgs.filter((x) => x.entityId === id).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5)
    .map((x) => {
      const target = x.field === "target" && k;
      return { id: x.id, field: target ? "target" as const : "title" as const, value: target ? formatValue(Number(x.value), k.format) : x.value, before: target ? formatValue(k.target, k.format) : undefined,
        note: x.note, status: x.status, by: p(x.suggestedBy), atLabel: day(x.createdAt), canDecide: open && x.status === "pending" && canEdit };
    });
  const changesOf = (k: Kr) => chs.filter((c) => c.keyResultId === k.id).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const trendOf = (k: Kr): Trend | undefined => {
    if (!period) return undefined;
    const f = (v: number) => formatValue(Math.round(v * 10) / 10, k.format);
    return {
      // F14: overrides and owner changes are markers too.
      markers: [
        ...changesOf(k).filter((c) => c.status === "approved" && c.decidedAt).map((c) => ({ n: periodWeek(period, c.effectiveOn ? weekOf(new Date(`${c.effectiveOn}T00:00:00Z`)) : weekOf(c.decidedAt!)), label: (c.kind ?? "target") === "target" ? t("change.marker", { from: f(c.before), to: f(c.after) })
          : t("change.markerAny", { what: t(`change.what.${c.kind}`, { from: c.kind === "owner" ? p(c.beforeText)?.name ?? "—" : c.kind === "weight" ? String(c.before) : c.beforeText || "—", to: c.kind === "owner" ? p(c.afterText)?.name ?? "—" : c.kind === "weight" ? String(c.after) : c.afterText || "—" }) }) })),
        ...cis.filter((c) => c.keyResultId === k.id && c.overrideReason).map((c) => ({ n: periodWeek(period, c.week), label: t("change.markerOverride", { status: t(`okr.status.${c.status}`), reason: c.overrideReason }) })),
        ...ownerEvs.filter((e) => e.entityId === k.id).map((e) => ({ n: periodWeek(period, weekOf(e.createdAt)), label: t("change.markerOwner", { from: p(e.before as string | null)?.name ?? "—", to: p(e.after as string | null)?.name ?? "—" }) })),
        // F11: dated events for this scope.
        ...annotationsFor(anns, k.unitId, units).map((a) => ({ n: periodWeek(period, weekOf(new Date(`${a.on}T00:00:00Z`))), label: t("annotate.marker", { label: a.label }) })),
      ].filter((m) => m.n >= 0),
      week: periodWeek(period, week), startText: f(k.startValue), targetText: f(k.target),
      points: trend(k, ci, period, week).map((x) => ({ n: x.n, label: t("okr.week", { n: isoWeek(x.week) }), actual: x.actual, ideal: x.ideal, actualText: x.actual === null ? null : f(x.actual), idealText: f(x.ideal) })),
    };
  };
  const today = new Date().toISOString().slice(0, 10);
  const myUnits = [...new Set([...mine.map((m) => m.unitId), ...ctx.actor.leadOf])];
  const dueLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const help = (f: (typeof fus)[number]) => ({ status: f.status, fromPersonId: f.ownerId, toPersonId: f.toPersonId, toUnitId: f.toUnitId, acceptedById: f.acceptedById });
  const followRow = (f: (typeof fus)[number]): FollowUpRow => {
    const k = krById.get(f.keyResultId)!;
    return {
      id: f.id, kind: f.kind, text: f.text, owner: p(f.ownerId),
      dueLabel: dueLabel(f.dueOn), overdue: isOverdue(f, today), status: f.status, krId: k.id, krTitle: k.title,
      dueOn: f.dueOn, fromUnit: unitById.get(k.unitId)?.name ?? "", why: whyMine(f, ctx.me.id, myUnits),
      // F19: asks are help requests; their rules live in lib/domain/helpRequests.
      ...(f.kind === "ask"
        ? { canAccept: open && canAcceptHelp(ctx.actor, help(f), myUnits), canFinish: open && canFinishHelp(ctx.actor, help(f)), canDecline: open && canDeclineHelp(ctx.actor, help(f), myUnits), canWithdraw: open && canWithdrawHelp(ctx.actor, help(f)) }
        : { canAccept: false, canFinish: open && canFinish(ctx.actor, f, k, myUnits), canDecline: false }),
      declineReason: f.declineReason, toUnit: f.toUnitId ? unitById.get(f.toUnitId)?.name ?? null : f.toPersonId ? p(f.toPersonId)?.name ?? null : null,
    };
  };
  const followOf = (k: Kr) => fus.filter((f) => f.keyResultId === k.id);
  /** Open asks to these units, for "Asks to us". */
  const asksTo = (unitIds: string[]) => fus.filter((f) => f.kind === "ask" && f.status !== "done" && f.toUnitId && unitIds.includes(f.toUnitId) && krById.has(f.keyResultId)).map(followRow);
  /** Open asks these units sent (on their key results), for the team page's Help wanted (F20). */
  const asksFrom = (unitIds: string[]) => fus.filter((f) => f.kind === "ask" && f.status !== "done" && krById.has(f.keyResultId) && unitIds.includes(krById.get(f.keyResultId)!.unitId)).map(followRow);
  /** Every follow-up in the period, in list order (open, overdue first, by due day). */
  const followUpRows = () => fus.filter((f) => krById.has(f.keyResultId)).sort(followOrder(today)).map(followRow);
  /** Threads and reactions on one object (F18). */
  const on = (kind: "objective" | "kr" | "check_in", id: string) => cms.filter((c) => c.on === kind && c.entityId === id);
  const reply = (c: (typeof cms)[number]) => ({ id: c.id, author: p(c.authorId), body: c.body, atLabel: day(c.createdAt) });
  const discussion = (kind: "objective" | "kr" | "check_in", id: string): ThreadRow[] => threads(on(kind, id)).map((c) => ({ ...reply(c), kind: c.kind, resolved: !!c.resolvedAt, replies: c.replies.map(reply) }));
  const reactions = (ciId: string): Reaction[] => [...reactionCounts(on("check_in", ciId), ctx.me.id)].map(([emoji, r]) => ({ emoji, ...r }));
  const valueText = (k: Kr, v: number) => t("okr.valueOf", { value: formatValue(v, k.format), target: formatValue(k.target, k.format) });
  /** AC7: the status shown everywhere (rows, tiles, counts): an overdue check-in far behind expected reads Off track. */
  const liveOf = (k: Kr, s0: ReturnType<typeof krState>) => liveStatus({ stored: s0.status, progress: s0.progress, expected: period ? krExpectedPct(period, week, k.dueOn) : null, fresh: !!s0.lastCheckIn && s0.lastCheckIn.week >= week, overridden: !!cis.find((x) => x.id === s0.lastCheckIn?.id)?.overrideReason }, ctx.org.settings?.thresholds);
  // Check-ins with each key result's latest status made live, for the counts (health, worst, heat maps); history keeps `ci`.
  const ciLive: CheckIn[] = (() => {
    const swap = new Map<string, CheckinStatus | null>();
    // A key result with no check-in that is far behind gets a stand-in row (start value, Off track) so the counts agree with its row.
    const extra: CheckIn[] = [];
    for (const k of krs) {
      const s0 = krState(k, ci, week); const live = liveOf(k, s0);
      if (s0.lastCheckIn && live !== s0.status) swap.set(s0.lastCheckIn.id, live);
      if (!s0.lastCheckIn && live) extra.push({ id: `live:${k.id}`, keyResultId: k.id, authorId: null, week: period?.start ?? week, value: k.startValue, status: live, note: "", createdAt: new Date(0) });
    }
    const out = swap.size ? ci.map((c) => (swap.has(c.id) ? { ...c, status: swap.get(c.id) ?? c.status } : c)) : ci;
    return extra.length ? [...out, ...extra] : out;
  })();
  const row = (k: Kr): KrRow => {
    const s0 = krState(k, ci, week);
    const s = { ...s0, status: liveOf(k, s0) };
    const hist: CheckInRow[] = ci.filter((c) => c.keyResultId === k.id).sort((a, b) => (a.week === b.week ? b.createdAt.getTime() - a.createdAt.getTime() : a.week < b.week ? 1 : -1))
      .map((c) => ({ id: c.id, week: c.week, weekLabel: t("okr.week", { n: isoWeek(c.week) }), at: c.createdAt.toISOString(), atLabel: day(c.createdAt), valueText: valueText(k, c.value), status: c.status, note: c.note, author: p(c.authorId), confidence: c.confidence ?? null, skipped: !!c.skipped, overrideReason: cis.find((x) => x.id === c.id)?.overrideReason ?? "", effectiveLabel: (() => { const e = cis.find((x) => x.id === c.id)?.effectiveOn; return e ? day(new Date(`${e}T12:00:00Z`)) : undefined; })(), reactions: reactions(c.id), discussion: discussion("check_in", c.id) }));
    const conf = hist.find((c) => c.confidence !== null)?.confidence ?? null;
    const fmt = (v: number) => formatValue(Math.round(v * 10) / 10, k.format);
    return {
      confidence: conf, confidenceBand: confidenceBand(conf), confidenceDrop: confidenceDrop(k.id, ci, week),
      expectedText: period ? fmt(idealAt(k, krPeriod(period, k.dueOn), periodWeek(period, week))) : undefined,
      expectedPct: period ? krExpectedPct(period, week, k.dueOn) : undefined,
      override: hist[0]?.overrideReason || null,
      riskFlag: riskFlag(followOf(k)),
      changes: changesOf(k).map((c) => ({ id: c.id, kind: c.kind ?? "target",
        // F10: what changes, by kind (a person's name for owner, a date for due date).
        beforeText: c.kind === "owner" ? p(c.beforeText)?.name ?? "—" : c.kind === "due" ? c.beforeText || "—" : c.kind === "weight" ? String(c.before) : c.kind === "drop" || c.kind === "add" ? "" : formatValue(c.before, k.format),
        afterText: c.kind === "owner" ? p(c.afterText)?.name ?? "—" : c.kind === "due" ? c.afterText || "—" : c.kind === "weight" ? String(c.after) : c.kind === "drop" || c.kind === "add" ? "" : formatValue(c.after, k.format), reason: c.reason, status: c.status, by: p(c.requestedBy), atLabel: day(c.createdAt), canDecide: open && c.status === "pending" && canApproveChange(ctx.actor, k.unitId, units) })),
      pendingChange: changesOf(k).some((c) => c.status === "pending"),
      canRequestChange: takesCheckIns(per) && objById.has(k.objectiveId) && (k.ownerId === ctx.me.id || canEditObjective(ctx.actor, objById.get(k.objectiveId)!)), discussion: discussion("kr", k.id), canKudos: open && canKudos(s.progress),
      id: k.id, title: k.title, objective: objById.get(k.objectiveId)?.title ?? "", unitId: k.unitId, unitName: unitById.get(k.unitId)?.name ?? "",
      owner: p(k.ownerId), contributors: k.contributorIds.map(p).filter((x): x is P => !!x),
      status: s.status, tone: statusTone(s.status), valueText: valueText(k, s.value), progress: s.progress,
      score: effectiveScore({ score: krScore.get(k.id)?.score ?? null, progress: s.progress }), scoreCalc: calcScore(s.progress),
      scoreReason: krScore.get(k.id)?.reason ?? "", adjusted: krScore.get(k.id)?.score != null,
      lastCheckIn: s.lastCheckIn ? day(s.lastCheckIn.createdAt) : null, checkedInThisWeek: s.checkedInThisWeek, history: hist, trend: trendOf(k), canCheckIn: takesCheckIns(per) && canCheckIn(ctx.actor, { ...k, unitId: objById.get(k.objectiveId)?.unitId ?? k.unitId }), value: s.value, targetText: formatValue(k.target, k.format), valueShort: `${formatValue(s.value, k.format)} / ${formatValue(k.target, k.format)}`, valueNow: formatValue(s.value, k.format), followUps: followOf(k).map(followRow), follow: followUpSummary(followOf(k), today), canAddFollowUp: open && canAddFollowUp(ctx.actor, k),
      canEdit: open && objById.has(k.objectiveId) && canEditKr(ctx.actor, objById.get(k.objectiveId)!, k),
      suggestions: suggestionsOf(k.id, canDecide(objById.has(k.objectiveId) && canEditObjective(ctx.actor, objById.get(k.objectiveId)!), k.ownerId === ctx.me.id), k),
      canSuggest: open && objById.has(k.objectiveId) && canSuggest(ctx.actor, canEditObjective(ctx.actor, objById.get(k.objectiveId)!), k.ownerId === ctx.me.id),
      edit: { objectiveId: k.objectiveId, ownerId: k.ownerId, contributorIds: k.contributorIds, format: k.format, startValue: k.startValue, target: k.target, direction: k.direction ?? "increase", weight: k.weight ?? 1, dueOn: k.dueOn ?? null, cadence: k.cadence ?? "weekly", baselineLockedOn: hist.length ? hist[hist.length - 1]!.atLabel : null },
    };
  };
  /** An objective row with what the edit forms need. */
  const lim = limitsOf(ctx.org.settings);
  const objRow = (o: (typeof objs)[number], krIds: string[]): ObjectiveRow => {
    const sup = o.supportsKrId ? krById.get(o.supportsKrId) : undefined;
    const own = krs.filter((k) => k.objectiveId === o.id);
    const hints = [
      ...objectiveHints({ title: o.title, top: !unitById.get(o.unitId)?.parentId, supports: o.supportsKrId, krs: own.length, milestones: own.filter((k) => k.format === "milestone").length, siblings: objs.filter((x) => x.unitId === o.unitId).length }, limitsOf(ctx.org.settings)).map((h) => ({ key: h, on: null })),
      ...own.flatMap((k) => krHints(k).map((h) => ({ key: h, on: k.title }))),
    ];
    const top = !unitById.get(o.unitId)?.parentId;
    return {
      visibility: o.visibility, privateReason: o.privateReason, addedLate: addedLate(o.createdAt, ps.find((x) => x.id === o.periodId)), version: o.updatedAt.getTime(),
      approval: o.approval, reviewNote: o.reviewNote, peerFeedback: o.peerFeedback, coOwnerIds: o.coOwnerIds, tags: o.tags, level: unitById.get(o.unitId)?.type, blockers: sendBlockers({ top, supportsKrId: o.supportsKrId, pillarId: o.pillarId, krs: own.map((k) => ({ ...k, linked: linkedKrs.has(k.id) })), supportsRequired: rulesOf(ctx.org.settings).supportsRequired }),
      canSubmit: open && o.approval === "draft" && canEditObjective(ctx.actor, o), canReview: open && o.approval === "in_review" && canReview(ctx.actor, o, units, lim.reviewer) && !o.approvedBy.includes(ctx.me.id),
      // F9: the assigned reviewers (who has approved), the rule and the due date.
      reviewers: o.approval === "in_review" ? reviewerUnits(units, o.unitId, lim.reviewer).map((u) => unitById.get(u)?.leadId).filter((x): x is string => !!x).map((id) => ({ name: p(id)?.name ?? "", approved: o.approvedBy.includes(id) })) : undefined,
      // F13: who it is shared with, who may edit it this cycle, and access requests (only for those who may share it).
      sharedWith: o.sharedWith, delegates: o.delegates, canShare: open && canShareObjective(ctx.actor, o),
      accessRequests: canShareObjective(ctx.actor, o) ? ars.filter((r) => r.objectiveId === o.id).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 10)
        .map((r) => ({ id: r.id, name: p(r.personId)?.name ?? "", status: r.status, by: p(r.decidedBy)?.name ?? null })) : undefined,
      reviewRule: lim.reviewRule, reviewDue: o.approval === "in_review" ? o.reviewDue : null,
      quality: { grade: grade(hints.length), hints },
      ...(() => { const op = ps.find((x) => x.id === o.periodId) ?? per; if (!op) return {}; const end = periodEnd(op.startOn, op.weeks); return { startOn: op.startOn, endOn: end, dueOn: o.dueOn ?? end }; })(),
      description: o.description,
      id: o.id, title: o.title, owner: p(o.ownerId), unitId: o.unitId, unitName: unitById.get(o.unitId)?.name ?? "", krIds,
      supports: sup ? { krId: sup.id, title: sup.title, unitName: unitById.get(sup.unitId)?.name ?? "" } : null,
      alsoSupports: o.alsoSupports.map((id) => krById.get(id)).filter((k): k is NonNullable<typeof k> => !!k).map((k) => ({ krId: k.id, title: k.title, unitName: unitById.get(k.unitId)?.name ?? "" })),
      ownerId: o.ownerId, supportsKrId: o.supportsKrId, pillarId: o.pillarId, canEdit: open && canEditObjective(ctx.actor, o),
      suggestions: suggestionsOf(o.id, canDecide(canEditObjective(ctx.actor, o), o.ownerId === ctx.me.id)), canSuggest: open && canSuggest(ctx.actor, canEditObjective(ctx.actor, o), o.ownerId === ctx.me.id),
      carryTo: next && canCarry({ periodState: per?.state ?? "current", hasNext: true, carried: carriedTo.has(o.id), canEdit: canEditObjective(ctx.actor, o) }) ? next.label : null,
      decision: o.decision, learning: o.learning, worked: o.retroWorked, notWorked: o.retroNotWorked, kind: o.kind, discussion: discussion("objective", o.id), canGrade: canGrade(ctx.actor, o, per?.state ?? null),
      score: objectiveScore(krs.filter((k) => k.objectiveId === o.id).map((k) => effectiveScore({ score: krScore.get(k.id)?.score ?? null, progress: krState(k, ci, week).progress }))),
      carriedTo: carriedTo.get(o.id) ?? null, carriedFrom: o.carriedFromId ? fromPeriod.get(o.carriedFromId) ?? null : null,
      // AC56: the periods it was carried through, when carried over two or more times.
      carryChain: (() => { const c = carryChain(o.id, chainSrc); return carriedTimes(c) >= 2 ? c : undefined; })(),
      // AC55: graded = every key result has a final score.
      graded: krIds.length > 0 && krIds.every((id) => krScore.get(id)?.score != null),
    };
  };
  const under = (unitId: string) => { const ids = new Set(descendantIds(units, unitId)); return krs.filter((k) => ids.has(k.unitId)); };
  /** This week's check-ins and kudos on these key results, newest first. */
  const feedAt = (ks: Kr[]): { at: number; row: FeedRow }[] => {
    const ids = new Set(ks.map((k) => k.id));
    const wk = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
    const checks = ci.filter((c) => c.week === week && ids.has(c.keyResultId)).map((c) => {
      const k = krById.get(c.keyResultId)!;
      // F18: a check-in that moved the status (vs the previous one) shows as a status change.
      const prev = ci.filter((x) => x.keyResultId === c.keyResultId && x.week < c.week && !x.skipped).sort((a, b) => b.week.localeCompare(a.week))[0];
      const statusFrom = !c.skipped && prev && prev.status !== c.status ? prev.status : undefined;
      return { at: c.createdAt.getTime(), row: { id: c.id, krId: k.id, krTitle: k.title, author: p(c.authorId), atLabel: wk(c.createdAt), valueText: valueText(k, c.value), status: c.status, note: c.note, statusFrom } satisfies FeedRow };
    });
    const kudos = cms.filter((c) => c.kind === "kudos" && c.on === "kr" && ids.has(c.entityId) && weekOf(c.createdAt) === week).map((c) => {
      const k = krById.get(c.entityId)!;
      return { at: c.createdAt.getTime(), row: { id: c.id, krId: k.id, krTitle: k.title, author: p(c.authorId), atLabel: wk(c.createdAt), valueText: "", status: "on_track" as const, note: c.body, kudos: true } satisfies FeedRow };
    });
    return [...checks, ...kudos].sort((x, y) => y.at - x.at);
  };
  const feed = (ks: Kr[]): FeedRow[] => feedAt(ks).map((x) => x.row);
  return { krs, ci: ciLive, ciRaw: ci, objs, people, units, week, t, p, row, objRow, under, feed, feedAt, unitById, krById, strategy: strategy ?? null, period, asksTo, asksFrom, followUpRows, nextLabel: next?.label ?? null,
    /** The period shown, whether it is open, and the picker's choices. */
    per: per ? { id: per.id, label: per.label, state: per.state, open, options: periodOptions(ps, t), countdown: (() => { const c = countdown(per, today); return c ? t(`period.countdown.${c.key}`, { n: c.days }) : null; })() } : null };
}


/** What the period picker and the "closed" note need. */
export const periodPick = (d: Awaited<ReturnType<typeof load>>) => (d.per ? { value: d.per.id, options: d.per.options, open: d.per.open, label: d.per.label, countdown: d.per.countdown } : null);

/** Kicker for Home: who is looking, today and the week number ("Paul W. · Tue 8 Dec · Week 50"). */
export function homeKicker(ctx: Ctx) {
  const now = new Date();
  return fill(ctx.t["home.kicker"] ?? "", { name: ctx.me.name, date: day(now), week: isoWeek(weekOf(now)) });
}

/** Company tab: the top unit's key results (answer tiles, confidence over 8 weeks, health), every department and company on one line. */
export async function companyHome(ctx: Ctx, periodId?: string) {
  const d = await load(ctx, periodId);
  const { ci, week, t } = d;
  const root = d.units.find((u) => !u.parentId) ?? null;
  const krs = root ? d.krs.filter((k) => k.unitId === root.id) : [];
  const conf = confidenceOf(krs, ci, week);
  const prev = confidenceOf(krs, ci, addWeeks(week, -1));
  const h = health(krs, ci, week);
  const due = dueFor(ctx.me.id, d.krs, ci, week);
  const move = biggestMove(krs, ci, week);
  const bad = worst(krs, ci, week);
  const badRow = bad ? d.row(bad) : null;
  const moveRow = move ? d.row(move.kr) : null;
  // The move in the key result's own unit: "−3 min", "+€200k".
  const moveText = (() => {
    if (!move) return "";
    const [now, before] = history(move.kr.id, ci, week);
    const diff = (now?.value ?? 0) - (before?.value ?? move.kr.startValue);
    return `${diff < 0 ? "−" : "+"}${formatValue(Math.abs(diff), move.kr.format)}`;
  })();
  const updated = krs.filter((k) => ci.some((c) => c.keyResultId === k.id && c.week === week)).length;

  const lines: UnitLine[] = d.units.filter((u) => u.type === "department" || u.type === "company").map((u) => {
    const ids = new Set(descendantIds(d.units, u.id)); const ks = d.krs.filter((k) => ids.has(k.unitId)); const c = confidenceOf(ks, ci, week);
    const folks = d.people.filter((p) => p.homeUnitId && ids.has(p.homeUnitId));
    return { id: u.id, name: u.name, lead: d.p(u.leadId), people: folks.slice(0, 3).map((p) => d.p(p.id)!), members: folks.length, confidence: c, tone: confidenceTone(c), progress: avgProgress(ks, ci, week), krs: ks.length };
  }).filter((l) => l.krs > 0);
  // The unit with the lowest confidence "carries the risk" (only said when it is below zero).
  const risk = [...lines].filter((l) => l.confidence !== null).sort((a, b) => a.confidence! - b.confidence!)[0];
  const trend = prev === null || conf === null || conf === prev ? t("home.a.unchanged") : conf > prev ? t("home.a.up", { n: conf - prev }) : t("home.a.down", { n: prev - conf });

  const tiles: Tile[] = [
    { id: "on-track", question: t("home.q.onTrack"), answer: t("home.a.onOf", { on: h.on, all: h.total }), tone: confidenceTone(conf),
      detail: [t("home.a.onTrackDetail", { c: conf === null ? "—" : conf, trend }), risk && risk.confidence! < 0 ? t("home.a.carries", { unit: risk.name }) : ""].filter(Boolean).join(" "),
      action: t("home.a.seeAll"), href: "home?tab=company#home-krs" },
    { id: "needs-me", question: t("home.q.needsMe"), answer: due.length === 1 ? t("home.a.due1") : due.length ? t("home.a.due", { n: due.length }) : t("home.a.nothingDue"), tone: due.length ? "risk" : "on",
      detail: due.length ? due.map((k) => k.title).join(", ") : t("home.a.allDone"), action: t("home.a.openMe"), href: "home?tab=me" },
    { id: "moved", question: t("home.q.moved"), answer: moveRow ? `${moveRow.title} ${moveText}` : "—", tone: !move ? "ns" : move.delta >= 0 ? "on" : "off",
      detail: t("home.a.movedDetail", { n: updated, m: krs.length - updated }), action: move ? t("home.a.openKr") : undefined, openKr: move?.kr.id },
    { id: "look", question: t("home.q.look"), answer: badRow?.title ?? "—", tone: badRow?.tone ?? "ns",
      detail: badRow ? `${t(`okr.status.${badRow.status ?? "none"}`)}: ${badRow.valueText}.` : "", action: bad ? t("home.a.openDetail") : undefined, openKr: bad?.id },
  ];
  const series = confidenceSeries(krs, ci, lastWeeks(week, 8)).map((x) => ({ label: t("okr.week", { n: isoWeek(x.week) }), value: x.value }));
  return { tiles, series, health: h, lines, krs: krs.map(d.row), confidence: conf, period: periodPick(d) };
}

/** The units the viewer is a member of, home unit first. */
export async function myTeams(ctx: Ctx) {
  const [units, ms] = await Promise.all([getUnits(ctx.org.id), getMemberships(ctx.org.id, ctx.me.id)]);
  const homeUnitId = (await getPeople(ctx.org.id)).find((x) => x.id === ctx.me.id)?.homeUnitId ?? null;
  const ids = [...new Set([homeUnitId, ...ms.map((m) => m.unitId), ...ctx.actor.leadOf].filter((x): x is string => !!x))];
  return ids.map((id) => units.find((u) => u.id === id)).filter((u): u is (typeof units)[number] => !!u).map((u) => ({ id: u.id, name: u.name }));
}

/** Home › My team (AC70): the team page to open: the team asked for when it exists, else my first team. */
export async function myTeamTarget(ctx: Ctx, teamId?: string): Promise<string | null> {
  if (teamId && (await getUnits(ctx.org.id)).some((u) => u.id === teamId)) return teamId;
  return (await myTeams(ctx))[0]?.id ?? null;
}

/** My team tab: one of the viewer's teams (`teamId`, else the home unit) with its OKRs, members and this week's check-ins. */
export async function teamHome(ctx: Ctx, teamId?: string, periodId?: string) {
  const d = await load(ctx, periodId);
  const { ci, week } = d;
  const mine = await myTeams(ctx);
  // F20: the team page opens any team; with no team asked for, my first team.
  const pick = teamId && !ctx.actor.viewer && d.unitById.has(teamId) ? { id: teamId } : mine.find((u) => u.id === teamId) ?? mine[0];
  const unit = pick ? d.unitById.get(pick.id) ?? null : null;
  if (!unit) return null;
  const ks = d.under(unit.id);
  const own = d.krs.filter((k) => k.unitId === unit.id);
  const conf = confidenceOf(ks, ci, week);
  const objs: ObjectiveRow[] = d.objs.filter((o) => o.unitId === unit.id).map((o) => d.objRow(o, own.filter((k) => k.objectiveId === o.id).map((k) => k.id)));
  // Members of the unit and the units under it, each person once.
  const memberRows = [...new Map((await getMembers(ctx.org.id, descendantIds(d.units, unit.id))).map((m) => [m.personId, m])).values()];
  const members: MemberLine[] = memberRows.map((m) => {
    const pp = d.people.find((x) => x.id === m.personId)!;
    return { person: d.p(m.personId)!, title: pp.title, lead: unit.leadId === m.personId, owns: ks.filter((k) => k.ownerId === m.personId).length,
      contributes: ks.filter((k) => k.contributorIds.includes(m.personId)).length, due: dueFor(m.personId, ks, ci, week).length };
  }).sort((a, b) => Number(b.lead) - Number(a.lead) || b.owns - a.owns);
  const lead = d.p(unit.leadId);
  // Key results shown on the tab: the team's own plus the ones they support (for the drawer).
  const asks = d.asksTo([unit.id]);
  // AC66: the team feed holds this week's check-ins and kudos, and updates on the team's initiatives.
  const feed = [...d.feedAt(ks), ...(await updateFeed(ctx, descendantIds(d.units, unit.id), week, d.p))].sort((a, b) => b.at - a.at).map((x) => x.row);
  const shown = new Set([...asks.map((a) => a.krId), ...own.map((k) => k.id), ...objs.flatMap((o) => (o.supports ? [o.supports.krId] : [])), ...ks.map((k) => k.id)]);
  return {
    teams: mine, period: periodPick(d),
    unit: { id: unit.id, name: unit.name, type: unit.type, people: memberRows.length, lead, confidence: conf, tone: confidenceTone(conf), progress: avgProgress(ks, ci, week), krCount: ks.length },
    asks,
    edit: await okrOptions(ctx, d),
    objectives: objs, teamKrIds: ks.map((k) => k.id), completion: weekCompletion(ks, ci, week), members,
    // P4: the lead can nudge the people who still have key results due this week.
    canNudge: canEditUnit(ctx.actor, unit.id) && nudgeTargets(members.map((m) => ({ id: m.person.id, due: m.due })), ctx.me.id).length > 0, feed: feed.slice(0, 8), feedTotal: feed.length, krs: d.krs.filter((k) => shown.has(k.id)).map(d.row),
  };
}

/** Me tab: key results I own or contribute to, and the check-ins I still owe this week. */
export async function meHome(ctx: Ctx, periodId?: string) {
  const d = await load(ctx, periodId);
  const mine = d.krs.filter((k) => k.ownerId === ctx.me.id || k.contributorIds.includes(ctx.me.id));
  const due = new Set(dueFor(ctx.me.id, d.krs, d.ci, d.week).map((k) => k.id));
  const rows = mine.map(d.row);
  // P10: what waits on me (target changes and title suggestions I decide, asks to my teams) and the objectives I follow.
  const all = d.krs.map(d.row);
  const teams = (await myTeams(ctx)).map((u) => u.id);
  const waiting: WaitingRow[] = [
    ...all.filter((r) => r.changes?.some((c) => c.canDecide)).map((r) => ({ id: `change:${r.id}`, open: `kr:${r.id}`, title: r.title, why: d.t("waiting.change") })),
    ...all.filter((r) => r.suggestions?.some((x) => x.canDecide)).map((r) => ({ id: `suggest:${r.id}`, open: `kr:${r.id}`, title: r.title, why: d.t("waiting.suggestion") })),
    ...d.objs.filter((o) => d.objRow(o, []).suggestions?.some((x) => x.canDecide)).map((o) => ({ id: `suggest:${o.id}`, href: `execution?scope=all&open=obj:${o.id}`, title: o.title, why: d.t("waiting.suggestion") })),
    ...d.asksTo(teams).map((f) => ({ id: `ask:${f.id}`, open: `kr:${f.krId}`, title: f.text, why: d.t("waiting.ask", { team: f.fromUnit ?? "", kr: f.krTitle }) })),
  ];
  const fs = await db.select({ objectiveId: follows.objectiveId }).from(follows).where(and(eq(follows.orgId, ctx.org.id), eq(follows.personId, ctx.me.id)));
  const following: WaitingRow[] = d.objs.filter((o) => fs.some((f) => f.objectiveId === o.id)).map((o) => {
    const ks = d.krs.filter((k) => k.objectiveId === o.id);
    return { id: o.id, href: `execution?scope=all&open=obj:${o.id}`, title: o.title, why: `${d.unitById.get(o.unitId)?.name ?? ""} · ${avgProgress(ks, d.ci, d.week)}%` };
  });
  return { krs: [...rows, ...all.filter((r) => !rows.some((x) => x.id === r.id) && waiting.some((w) => w.open === `kr:${r.id}`))], mine: rows, due: d.per && !d.per.open ? [] : rows.filter((r) => due.has(r.id)), waiting, following, period: periodPick(d) };
}
export type WaitingRow = { id: string; title: string; why: string; open?: string; href?: string };

/** Choices for the objective and key result forms: units the viewer may create objectives in, key results to support, pillars (company objectives). */
export async function okrOptions(ctx: Ctx, d: Awaited<ReturnType<typeof load>>): Promise<OkrOptions> {
  const ps = await db.select().from(pillars).where(eq(pillars.orgId, ctx.org.id)).orderBy(asc(pillars.sort));
  const ordered = treeOrder(d.units);
  return {
    units: d.per && !d.per.open ? [] : creatableUnits(ctx.actor, ordered).map((u) => ({ value: u.id, label: u.name })),
    periodId: d.per?.id ?? null,
    krs: ordered.flatMap((u) => d.krs.filter((k) => k.unitId === u.id).map((k) => ({ value: k.id, label: `${u.name} · ${k.title}` }))),
    pillars: ps.map((x) => ({ value: x.id, label: x.title })),
    rootUnitId: d.units.find((u) => !u.parentId)?.id ?? null,
  };
}
