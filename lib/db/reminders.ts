import "server-only";
import { rulesOf } from "@/lib/domain/orgRules";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { orgs, objectives, keyResults, checkIns, units, follows, people, members, comments, roles, userPrefs, savedReports, publishedReviews, initiatives, initiativeUpdates } from "@/db/schema";
import { getStrings, ctxForPerson } from "./context";
import { getPeriods } from "./periods";
import { notify, emailReminder, TZ_KEY } from "./notify";
import { dueReminders, missedReminders, isWeekday } from "@/lib/domain/notify";
import { checkInDayOf, missedDayOf, missedWeekOf, localClock, timeZoneOf, personTimeZone, REMINDER_HOUR } from "@/lib/domain/cycle";
import { weekOf, type Kr, type CheckIn } from "@/lib/domain/okr";
import { fill } from "@/lib/domain/format";
import { digestFor, digestLines, kudosLines, updateLines, leadershipDigest } from "@/lib/domain/digest";
import { reviewReminderDue } from "@/lib/domain/reviews";
import { reportSummary, toCsv } from "@/lib/domain/reports";
import { reportOverview, reportCsv } from "./reports";

/**
 * The daily reminder job (F12). On the org's check-in day (Friday unless set in Settings › OKRs › Cycle): "check-in due" to owners with key results not checked in this week.
 * The next working day: "check-in missed" to owners who missed last week; after two misses in a row, the unit's lead is told.
 * In-app always; email too, except in the demo organisation. Weekends: nothing. `day` (0–6) overrides today for tests.
 */
export async function runReminders(now = new Date(), forceDay?: number) {
  const day = forceDay ?? now.getUTCDay();
  const t = await getStrings();
  const tr = (k: string, v?: Record<string, string | number>) => fill(t[k] ?? k, v);
  const week = weekOf(now);
  let sent = 0;
  for (const org of await db.select().from(orgs)) {
    // F10: the day before a scheduled review (once, at 08:00 UTC or when a test forces the day), leads and admins are reminded.
    if (forceDay !== undefined || now.getUTCHours() === 8) {
      const ppl = await db.select({ id: people.id, admin: roles.isAdmin }).from(people).leftJoin(roles, eq(roles.id, people.roleId)).where(eq(people.orgId, org.id));
      const leadIds = new Set((await db.select({ leadId: units.leadId }).from(units).where(eq(units.orgId, org.id))).map((u) => u.leadId).filter(Boolean) as string[]);
      const to = ppl.filter((p) => p.admin || leadIds.has(p.id)).map((p) => p.id);
      for (const r of (await db.select().from(publishedReviews).where(and(eq(publishedReviews.orgId, org.id), eq(publishedReviews.state, "scheduled")))).filter((r) => reviewReminderDue(r.scheduledOn, now))) {
        sent += (await notify(org.id, to, "review", { title: tr("review.n.tomorrow", { date: r.scheduledOn ?? "" }), link: "reports?tab=review" })).length;
      }
    }
    const due = checkInDayOf(org.settings);
    const rules = rulesOf(org.settings); // P13: which reminders the organisation sends
    // AC18, F12: the job runs at several UTC hours; each person gets reminders at 09:00 on a working day in their own time zone
    // (Inbox › Settings), else the organisation's. Tests force the day.
    const orgZone = timeZoneOf(org.settings);
    const zones = new Map((await db.select().from(userPrefs).where(and(eq(userPrefs.orgId, org.id), eq(userPrefs.key, TZ_KEY)))).map((r) => [r.personId, personTimeZone(r.value, orgZone)]));
    const everyone = (await db.select({ id: people.id }).from(people).where(eq(people.orgId, org.id))).map((p) => p.id);
    const at = (d: number) => new Set(everyone.filter((id) => {
      const l = forceDay === undefined ? localClock(now, zones.get(id) ?? orgZone) : { day: forceDay, hour: REMINDER_HOUR };
      return l.hour === REMINDER_HOUR && isWeekday(l.day) && l.day === d;
    }));
    const dueNow = at(due), missedNow = at(missedDayOf(due));
    if (!dueNow.size && !missedNow.size) continue;
    const cur = (await getPeriods(org.id)).find((p) => p.state === "current");
    if (!cur) continue;
    const objs = await db.select({ id: objectives.id, title: objectives.title }).from(objectives).where(and(eq(objectives.orgId, org.id), eq(objectives.periodId, cur.id), isNull(objectives.deletedAt)));
    if (!objs.length) continue;
    const krRows = await db.select().from(keyResults).where(and(isNull(keyResults.deletedAt), eq(keyResults.orgId, org.id), inArray(keyResults.objectiveId, objs.map((o) => o.id))));
    const cis: CheckIn[] = (await db.select().from(checkIns).where(and(eq(checkIns.orgId, org.id), inArray(checkIns.keyResultId, krRows.map((k) => k.id)))))
      .map((c) => ({ ...c, createdAt: c.createdAt }));
    const krs: (Kr & { createdWeek: string })[] = krRows.map((k) => ({ ...k, contributorIds: [], createdWeek: weekOf(k.createdAt) }));
    if (dueNow.size && rules.reminders) {
      for (const r of dueReminders(krs, cis, week).filter((r) => dueNow.has(r.personId))) {
        const titles = r.krs.map((k) => k.title).join(", ");
        const to = await notify(org.id, [r.personId], "checkin_due", { title: tr("notify.due", { n: r.krs.length }), body: titles, link: "home?tab=me" });
        sent += to.length + (await emailReminder(org.id, to, t, "checkinDue", { n: r.krs.length, krs: titles }, "home?tab=me"));
      }
    }
    if (missedNow.size) {
      const ms = missedReminders(krs, cis, missedWeekOf(week, due));
      const leads = new Map((await db.select({ id: units.id, leadId: units.leadId }).from(units).where(eq(units.orgId, org.id))).map((u) => [u.id, u.leadId]));
      for (const m of rules.missed ? ms : []) {
        const link = `home?tab=me&open=kr:${m.kr.id}`;
        const to = m.kr.ownerId && missedNow.has(m.kr.ownerId) ? await notify(org.id, [m.kr.ownerId], "checkin_missed", { title: tr("notify.missed", { kr: m.kr.title }), link }) : [];
        sent += to.length + (await emailReminder(org.id, to, t, "checkinMissed", { kr: m.kr.title }, link));
        if (m.twice) {
          const lead = leads.get(m.kr.unitId);
          const toLead = lead && lead !== m.kr.ownerId && missedNow.has(lead) ? await notify(org.id, [lead], "team_missed", { title: tr("notify.teamMissed", { kr: m.kr.title }), link: `home?tab=team&open=kr:${m.kr.id}` }) : [];
          sent += toLead.length + (await emailReminder(org.id, toLead, t, "teamMissed", { kr: m.kr.title }, `home?tab=team&open=kr:${m.kr.id}`));
        }
      }
      // The weekly digest (F12): own key results by status and followed objectives, to everyone who has either.
      const fs = await db.select().from(follows).where(eq(follows.orgId, org.id));
      const mems = await db.select({ personId: members.personId, unitId: members.unitId }).from(members).where(eq(members.orgId, org.id));
      const ps = await db.select({ id: people.id, name: people.name, admin: roles.isAdmin }).from(people).leftJoin(roles, eq(roles.id, people.roleId)).where(eq(people.orgId, org.id));
      const us = await db.select({ id: units.id, parentId: units.parentId, leadId: units.leadId }).from(units).where(eq(units.orgId, org.id));
      // F18: kudos given last week (the digest goes out the working day after the check-in day).
      const since = new Date(now.getTime() - 7 * 86400000);
      const kudos = (await db.select().from(comments).where(and(eq(comments.orgId, org.id), eq(comments.kind, "kudos")))).filter((c) => c.on === "kr" && c.createdAt >= since);
      const name = new Map(ps.map((p) => [p.id, p.name]));
      // AC66: initiative updates from last week, for the people in the initiative's team.
      const ups = await db.select({ text: initiativeUpdates.text, helpNeeded: initiativeUpdates.helpNeeded, title: initiatives.title, unitId: initiatives.unitId, at: initiativeUpdates.createdAt })
        .from(initiativeUpdates).innerJoin(initiatives, eq(initiatives.id, initiativeUpdates.initiativeId)).where(and(eq(initiativeUpdates.orgId, org.id), isNull(initiatives.deletedAt)));
      const recentUps = ups.filter((u) => u.at >= since);
      for (const p of ps.filter((p) => rules.digest && missedNow.has(p.id))) {
        const followed = objs.filter((o) => fs.some((f) => f.personId === p.id && f.objectiveId === o.id));
        const d = digestFor(p.id, krs, cis, week, followed);
        if (!d) continue;
        const l = digestLines(d);
        const mine = new Set(mems.filter((m) => m.personId === p.id).map((m) => m.unitId));
        const k = kudosLines(kudos.flatMap((c) => { const kr = krs.find((x) => x.id === c.entityId); return kr && mine.has(kr.unitId) ? [{ krTitle: kr.title, from: name.get(c.authorId ?? "") ?? "" }] : []; }));
        const u = updateLines(recentUps.filter((x) => mine.has(x.unitId)));
        const body = tr("notify.digestBody", { mine: l.mine, followed: l.followed }) + (k ? ` ${tr("notify.digestKudos", { kudos: k })}` : "") + (u ? ` ${tr("notify.digestUpdates", { updates: u })}` : "");
        const to = await notify(org.id, [p.id], "digest", { title: tr("notify.digest"), body, link: "home?tab=me" });
        sent += to.length + (await emailReminder(org.id, to, t, "digest", { mine: l.mine, followed: l.followed }, "home?tab=me"));
      }
      // F11: saved reports set to "Email me weekly" go to their owners with the digest.
      for (const r of (await db.select().from(savedReports).where(and(eq(savedReports.orgId, org.id), eq(savedReports.emailWeekly, true)))).filter((r) => r.ownerId && missedNow.has(r.ownerId))) {
        const link = `reports?${r.query}`;
        // The body carries the report's headline numbers; the email attaches its key results as CSV.
        const rc = await ctxForPerson(org.id, r.ownerId!);
        const q = new URLSearchParams(r.query);
        const rf = { q: q.get("q") ?? undefined, owner: q.get("f.owner") ?? undefined, priority: q.get("f.priority") ?? undefined, status: q.get("f.status") ?? undefined, type: q.get("f.type") ?? undefined };
        const summary = rc ? reportSummary((await reportOverview(rc, q.get("period") ?? undefined, q.get("unit"), rf)).tiles) : "";
        const csv = rc ? toCsv(await reportCsv(rc, "krs", q.get("period") ?? undefined)) : "";
        const to = await notify(org.id, [r.ownerId!], "digest", { title: tr("email.report.subject", { report: r.name }), body: summary || undefined, link });
        sent += to.length + (await emailReminder(org.id, to, t, "report", { report: r.name, summary }, link, csv ? [{ name: `${r.name.replace(/[^\w -]/g, "").trim() || "report"}.csv`, content: csv }] : undefined));
      }
      // Leadership digest (F12): admins and leads of top-level units get the whole period at a glance.
      const lead = leadershipDigest(krs, cis, week);
      const leaders = ps.filter((p) => p.admin || us.some((u) => !u.parentId && u.leadId === p.id)).map((p) => p.id).filter((id) => missedNow.has(id));
      if (lead && leaders.length) {
        const body = tr("notify.leadBody", { on: lead.on, risk: lead.risk, off: lead.off, none: lead.none, rate: lead.rate, worst: lead.worst.join(", ") || "—" });
        const to = await notify(org.id, leaders, "digest", { title: tr("notify.leadTitle"), body, link: "reports?tab=review" });
        sent += to.length;
      }
    }
  }
  return { day, sent };
}
