// The demo seed, shared by `npm run db:seed` and the weekly re-seed job (app/api/cron/reseed-demo).
import { and, eq, inArray } from "drizzle-orm";
import { db } from "../client";
import { orgs, roles, people, units, members, objectives, keyResults, krContributors, checkIns, strategies, pillars, helpRequests, periods, notifications, comments, events, changeRequests, retros, healthMetrics, healthCheckIns, sessionIdeas, sessionVotes, confidenceVotes, krSources, initiatives, krInitiatives, krShares, shareCheckIns, savedReports, follows, periodSnapshots, tasks, initiativeUpdates, initiativeTeams } from "../schema";
import { DEMO_STRATEGY, DEMO_PILLARS } from "./demo-strategy";
import { DEMO_ORG, DEMO_ROLES, DEMO_PEOPLE, DEMO_UNITS, DEMO_HOME_UNIT } from "./demo";
import { DEMO_OKRS, DEMO_FOLLOW_UPS, DEMO_HISTORY, type DemoObjective } from "./demo-okr";
import { weekOf, addWeeks } from "../../lib/domain/okr";

const DAY = 86_400_000;

/** Rebuild the demo organisation (Northwind Group): roles, people, units, OKRs and 8 weeks of check-ins ending this week. Deletes the old demo first. */import { seedTemplates } from "./demo-templates";

export async function seedDemo() {
  await db.delete(orgs).where(eq(orgs.slug, DEMO_ORG.slug));
  const [org] = await db.insert(orgs).values({ ...DEMO_ORG, isDemo: true }).returning();
  if (!org) throw new Error("org insert failed");
  const orgId = org.id;

  const roleIds: Record<string, string> = {};
  for (const [i, r] of DEMO_ROLES.entries()) {
    const [row] = await db.insert(roles).values({ orgId, name: r.name, description: r.description, scope: r.scope, isAdmin: r.isAdmin ?? false, permissions: ("permissions" in r ? r.permissions : {}) as Record<string, string>, isSystem: true, sort: i }).returning();
    roleIds[r.key] = row!.id;
  }

  const personIds: Record<string, string> = {};
  for (const [key, name, title, color, role, days, status] of DEMO_PEOPLE) {
    const first = name.split(" ")[0]!.toLowerCase();
    const [row] = await db.insert(people).values({
      orgId, name, initials: key, title, color, status, roleId: roleIds[role] ?? null,
      email: `${first}@${DEMO_ORG.settings.domain}`,
      lastActiveAt: days === null ? null : new Date(Date.now() - days * DAY),
    }).returning();
    personIds[key] = row!.id;
  }

  const unitIds: Record<string, string> = {};
  for (const [i, [key, name, type, parent, lead, headcount, country]] of DEMO_UNITS.entries()) {
    const [row] = await db.insert(units).values({
      orgId, name, type, headcount, country, sort: i,
      parentId: parent ? unitIds[parent]! : null, leadId: personIds[lead]!,
    }).returning();
    unitIds[key] = row!.id;
  }

  for (const [key, , , , lead, , , mem] of DEMO_UNITS) {
    const all = new Set([...mem, ...Object.entries(DEMO_HOME_UNIT).filter(([, u]) => u === key).map(([p]) => p)]);
    for (const p of all) {
      const isAdmin = DEMO_PEOPLE.find((x) => x[0] === p)?.[4] === "admin";
      await db.insert(members).values({
        orgId, personId: personIds[p]!, unitId: unitIds[key]!,
        role: isAdmin && key === "u1" ? "admin" : p === lead ? "leader" : "member",
        isPrimary: DEMO_HOME_UNIT[p] === key,
        status: DEMO_PEOPLE.find((x) => x[0] === p)?.[6] ?? "active",
      });
    }
  }
  const { pillarIds, periodIds } = await seedStrategy(orgId, personIds);
  // Last quarter (closed) ends the week before this one started; the current quarter ends with this week's check-ins.
  await seedOkrs(orgId, personIds, unitIds, pillarIds, DEMO_HISTORY, periodIds.closed, addWeeks(periodIds.currentStart, -1), addWeeks(periodIds.currentStart, -DEMO_STRATEGY.periodWeeks));
  const krIds = await seedOkrs(orgId, personIds, unitIds, pillarIds, DEMO_OKRS, periodIds.current, weekOf(new Date()), periodIds.currentStart);
  await seedFollowUps(orgId, personIds, unitIds, krIds);
  await seedInbox(orgId, personIds, krIds);
  await seedDiscussion(orgId, personIds, krIds);
  await seedEvents(orgId, personIds, krIds);
  await seedInitiatives(orgId, personIds, krIds);
  // A shared key result (AC22): Partner-sourced pipeline split between the Partner channel and Northwind Germany; the KR's latest value is their sum.
  const shareRows = await db.insert(krShares).values([{ orgId, keyResultId: krIds["pipe"]!, unitId: unitIds["u11"]!, target: 2_000_000 }, { orgId, keyResultId: krIds["pipe"]!, unitId: unitIds["u7"]!, target: 1_000_000 }]).returning();
  await db.insert(shareCheckIns).values([{ orgId, shareId: shareRows[0]!.id, authorId: personIds["EB"]!, week: weekOf(new Date()), value: 1_200_000, confidence: 6, note: "Two partner deals moved to proposal." },
    { orgId, shareId: shareRows[1]!.id, authorId: personIds["PW"]!, week: weekOf(new Date()), value: 500_000, confidence: 5, note: "HanseNet waits for the MDR plan." }]);
  // A shared saved report and a followed objective (F11, F12).
  await db.insert(savedReports).values({ orgId, ownerId: personIds["TL"]!, name: "Sales & Marketing this quarter", query: `tab=overview&unit=${unitIds["u2"]}`, shared: true });
  const [dachObj] = await db.select({ id: objectives.id }).from(objectives).where(and(eq(objectives.orgId, orgId), eq(objectives.title, "Grow in DACH")));
  await db.insert(follows).values({ orgId, personId: personIds["SO"]!, objectiveId: dachObj!.id });
  // Objective details (F2): a co-owner and tags on the company's growth objective; a due date on one key result.
  await db.update(objectives).set({ coOwnerIds: [personIds["MO"]!], tags: ["DACH", "Growth"] }).where(and(eq(objectives.orgId, orgId), eq(objectives.title, "Grow in DACH")));
  await db.update(keyResults).set({ dueOn: addWeeks(weekOf(new Date()), 3) }).where(eq(keyResults.id, krIds["de-pipe"]!));
  await db.update(objectives).set({ description: "Customers notice when an alert sits for an hour.\nDone means P1 alerts are triaged in 15 minutes and half of all alerts never need a person." }).where(and(eq(objectives.orgId, orgId), eq(objectives.title, "A faster, calmer SOC")));
  await seedPlanning(orgId, personIds, unitIds, periodIds.next, krIds);
  // Last quarter's retrospective for Security Operations (F10).
  await db.insert(retros).values({ orgId, periodId: periodIds.closed, unitId: unitIds["u3"]!, authorId: personIds["SO"]!,
    worked: "Hiring from our own service desk filled the night shift in six weeks.", notWorked: "MFA for the last three legacy accounts slipped twice.", change: "Agree MFA dates with account owners in week 1." });
  // Team planning session for Q3 (F9, P14): Security Operations has four ideas with dot votes, and a confidence poll with a wide spread.
  const ideas = await db.insert(sessionIdeas).values([
    { title: "Cut false positives in half", author: "RA" }, { title: "MFA on every legacy account", author: "SO" },
    { title: "24/7 coverage without overtime", author: "ES" }, { title: "Self-service threat reports for customers", author: "ES" },
  ].map((x) => ({ orgId, periodId: periodIds.next, unitId: unitIds["u3"]!, title: x.title, authorId: personIds[x.author]! }))).returning();
  const dots: [number, string][] = [[0, "SO"], [0, "RA"], [0, "ES"], [1, "SO"], [1, "RA"], [2, "ES"], [3, "ES"]];
  await db.insert(sessionVotes).values(dots.map(([i, who]) => ({ orgId, ideaId: ideas[i]!.id, personId: personIds[who]! })));
  const [triage] = await db.select({ id: keyResults.id }).from(keyResults).where(and(eq(keyResults.orgId, orgId), eq(keyResults.title, "Alerts closed without a person")));
  if (triage) await db.insert(confidenceVotes).values([["SO", 8], ["ES", 3], ["RA", 6]].map(([who, v]) => ({ orgId, keyResultId: triage.id, personId: personIds[who as string]!, value: v as number })));
  // Health metrics (F16): Security Operations (false positives red for two weeks) and Germany (no value yet this week).
  const thisWeek = weekOf(new Date());
  const metrics = [
    { unit: "u3", title: "SOC platform uptime", owner: "ES", better: "above" as const, green: 99.9, red: 99.5, suffix: "%", values: [99.95, 99.92, 99.97, 99.96] },
    { unit: "u3", title: "False positive rate", owner: "RA", better: "below" as const, green: 10, red: 20, suffix: "%", values: [14, 18, 22, 24] },
    { unit: "u7", title: "Partner NPS", owner: "PW", better: "above" as const, green: 40, red: 20, suffix: "", values: [38, 41, 45, null] },
  ];
  for (const [i, m] of metrics.entries()) {
    const [row] = await db.insert(healthMetrics).values({ orgId, unitId: unitIds[m.unit]!, title: m.title, ownerId: personIds[m.owner]!, better: m.better, green: m.green, red: m.red, suffix: m.suffix, sort: i }).returning();
    const vals = m.values.map((v, j) => ({ v, week: addWeeks(thisWeek, j - 3) })).filter((x): x is { v: number; week: string } => x.v !== null);
    await db.insert(healthCheckIns).values(vals.map((x) => ({ orgId, metricId: row!.id, week: x.week, value: x.v, authorId: personIds[m.owner]! })));
  }
  await seedCycle(orgId, periodIds.closed, periodIds.current, periodIds.next, periodIds.currentStart);
  await seedTemplates(orgId, personIds, dachObj ? { objectiveId: dachObj.id } : undefined);
  console.log("demo org", DEMO_ORG.slug, orgId);
}

/**
 * Cycle wave 2 (AC53, AC56): the current quarter's start snapshot, taken on its first day with the targets before the
 * mid-cycle changes logged in seedEvents (two key results re-targeted since); and one objective carried over twice
 * (Security Operations: Stand up a 24/7 SOC → A faster, calmer SOC → Automate tier-1 triage).
 */
async function seedCycle(orgId: string, closedId: string, currentId: string, nextId: string, currentStart: string) {
  const objs = await db.select().from(objectives).where(and(eq(objectives.orgId, orgId), eq(objectives.periodId, currentId)));
  const krs = objs.length ? await db.select().from(keyResults).where(and(eq(keyResults.orgId, orgId), inArray(keyResults.objectiveId, objs.map((o) => o.id)))) : [];
  const before: Record<string, number> = { "Partner-sourced pipeline": 2_500_000, "Hamburg partners signed": 4, "Alerts handled automatically": 75 };
  // "Deliver bundles on time" was added in week 3, after the start: not in the snapshot, its key results show as added (by Lena, logged then).
  const late = objs.find((o) => o.title === "Deliver bundles on time");
  if (late) {
    const at = new Date(Date.parse(`${currentStart}T00:00:00Z`) + 3 * 7 * 86_400_000 + 10 * 3_600_000);
    await db.insert(events).values(krs.filter((k) => k.objectiveId === late.id).map((k) => ({ orgId, entityType: "key_result", entityId: k.id, unitId: k.unitId, actorId: late.ownerId, kind: "added" as const, section: "okr", field: null, before: null, after: { title: k.title }, note: k.title, createdAt: at })));
  }
  const items = objs.filter((o) => o.id !== late?.id).map((o) => ({ objectiveId: o.id, title: o.title, unitId: o.unitId, ownerId: o.ownerId, approval: o.approval, kind: o.kind,
    krs: krs.filter((k) => k.objectiveId === o.id).map((k) => ({ id: k.id, title: k.title, ownerId: k.ownerId, target: before[k.title] ?? k.target, startValue: k.startValue, weight: k.weight, direction: k.direction })) }));
  await db.insert(periodSnapshots).values({ orgId, periodId: currentId, kind: "start", items, createdAt: new Date(`${currentStart}T00:00:00Z`) });
  const find = async (periodId: string, title: string) => (await db.select({ id: objectives.id }).from(objectives).where(and(eq(objectives.orgId, orgId), eq(objectives.periodId, periodId), eq(objectives.title, title))))[0]?.id;
  const [q1, q2, q3] = await Promise.all([find(closedId, "Stand up a 24/7 SOC"), find(currentId, "A faster, calmer SOC"), find(nextId, "Automate tier-1 triage")]);
  if (q1 && q2) await db.update(objectives).set({ carriedFromId: q1 }).where(eq(objectives.id, q2));
  if (q2 && q3) await db.update(objectives).set({ carriedFromId: q2 }).where(eq(objectives.id, q3));
}

/** Strategy foundation, pillars and three periods: last quarter (closed), this one (this week = week 10 of 13) and the next (empty). */
async function seedStrategy(orgId: string, person: Record<string, string>) {
  const s = DEMO_STRATEGY;
  const periodStart = addWeeks(weekOf(new Date()), -s.periodWeeksAgo);
  await db.insert(strategies).values({
    orgId, purpose: s.purpose, ambition: s.ambition, horizon: s.horizon, horizonStart: s.horizonStart, horizonEnd: s.horizonEnd,
    nextReview: s.nextReview, nextReviewOn: addWeeks(periodStart, s.periodWeeks - 1),
    ownerId: person[s.owner]!, ownerNote: s.ownerNote, publishedOn: s.publishedOn, howWeWork: s.howWeWork,
  });
  const w = s.periodWeeks;
  const [closed, current, next] = await db.insert(periods).values([
    { orgId, label: s.periods[0], startOn: addWeeks(periodStart, -w), weeks: w, state: "closed" as const },
    { orgId, label: s.periods[1], startOn: periodStart, weeks: w, state: "current" as const },
    { orgId, label: s.periods[2], startOn: addWeeks(periodStart, w), weeks: w, state: "next" as const },
  ]).returning();
  const ids: Record<string, string> = {};
  for (const [i, p] of DEMO_PILLARS.entries()) {
    const [row] = await db.insert(pillars).values({ orgId, title: p.title, ownerId: person[p.owner]!, tone: p.tone, sort: i }).returning();
    ids[p.key] = row!.id;
  }
  return { pillarIds: ids, periodIds: { closed: closed!.id, current: current!.id, next: next!.id, currentStart: periodStart } };
}

/** Objectives, key results and their check-ins in one period. The last letter of each key result's `weeks` is week `lastWeek`. */
async function seedOkrs(orgId: string, person: Record<string, string>, unit: Record<string, string>, pillar: Record<string, string>, list: DemoObjective[], periodId: string, lastWeek: string, periodStart: string) {
  const thisWeek = lastWeek;
  const krIds: Record<string, string> = {};
  const STATUS = { o: "on_track", r: "at_risk", x: "off_track" } as const;
  const CONF = { o: 8, r: 6, x: 3 } as const;
  // Company objectives first, so team objectives can point at the company key result they support.
  const ordered = [...list].sort((a, b) => (a.supports ? 1 : 0) - (b.supports ? 1 : 0));
  for (const [i, o] of ordered.entries()) {
    const [obj] = await db.insert(objectives).values({ orgId, unitId: unit[o.unit]!, title: o.title, ownerId: person[o.owner]!, supportsKrId: o.supports ? krIds[o.supports]! : null, pillarId: o.pillar ? pillar[o.pillar]! : null, periodId, decision: o.decision ?? null, learning: o.learning ?? "", sort: i,
      // Drafted in the planning week before the period, unless added later (F1 "added late").
      createdAt: new Date(Date.parse(`${addWeeks(periodStart, o.addedWeek ?? -1)}T09:00:00Z`)) }).returning();
    for (const [j, k] of o.krs.entries()) {
      const [kr] = await db.insert(keyResults).values({ orgId, objectiveId: obj!.id, unitId: unit[o.unit]!, title: k.title, ownerId: person[k.owner]!, format: k.format, startValue: k.start, target: k.target, direction: k.target < k.start ? "decrease" : "increase", score: k.score ?? null, scoreReason: k.scoreReason ?? "", sort: j }).returning();
      krIds[k.key] = kr!.id;
      if (k.contributors?.length) await db.insert(krContributors).values(k.contributors.map((p) => ({ orgId, keyResultId: kr!.id, personId: person[p]! })));
      const weeks = [...k.weeks];
      const lastIdx = weeks.map((c) => c !== "-").lastIndexOf(true);
      const rows = weeks.flatMap((c, w) => {
        if (c === "-") return [];
        const week = addWeeks(thisWeek, w - (weeks.length - 1));
        const raw = k.start + ((k.now - k.start) * (w + 1)) / weeks.length;
        // Counts are whole numbers; money is rounded to thousands.
        const value = k.format === "count" ? Math.round(raw) : k.format === "currency" ? Math.round(raw / 1000) * 1000 : Math.round(raw * 10) / 10;
        // Check-ins land on a weekday; this week's never later than now.
        const at = new Date(Math.min(Date.parse(`${week}T09:00:00Z`) + ((w * 3 + j) % 5) * 86_400_000, Date.now() - 60_000));
        return [{ orgId, keyResultId: kr!.id, authorId: person[k.owner]!, week, value, status: STATUS[c as keyof typeof STATUS], confidence: CONF[c as keyof typeof STATUS], note: w === lastIdx ? (k.note ?? "") : "", createdAt: at }];
      });
      if (rows.length) await db.insert(checkIns).values(rows);
    }
  }
  return krIds;
}

/** A few inbox items so the demo inbox is not empty (F12). Newest first; two unread. */
async function seedInbox(orgId: string, person: Record<string, string>, krIds: Record<string, string>) {
  const now = Date.now(), H = 3_600_000;
  const n = (who: string, kind: typeof notifications.$inferInsert.kind, title: string, body: string, link: string, ago: number, read: boolean) =>
    ({ orgId, personId: person[who]!, kind, title, body, link, createdAt: new Date(now - ago * H), readAt: read ? new Date(now - (ago - 1) * H) : null });
  await db.insert(notifications).values([
    n("TL", "status_change", "German revenue turned Off track", "Two of three German key results wait on the MDR partner offer.", `home?tab=company&open=kr:${krIds["rev-de"]}`, 3, false),
    n("TL", "checkin_due", "1 check-in due this week", "New logos in DACH", "home?tab=me", 20, false),
    n("TL", "confidence_drop", "Confidence dropped on Partner-sourced pipeline (8 → 6)", "", `home?tab=company&open=kr:${krIds["pipe"]}`, 50, true),
    n("PW", "ask", "Marta O. asked for help on German revenue", "MDR partner offer we can show HanseNet", "follow-up?tab=mine", 5, false),
    n("PW", "checkin_due", "1 check-in due this week", "Hamburg partners signed", "home?tab=me", 20, false),
  ]);
}

/** A short discussion on Hamburg partners signed: an open thread with a reply, and a resolved one (F18). */
async function seedDiscussion(orgId: string, person: Record<string, string>, krIds: Record<string, string>) {
  const now = Date.now(), H = 3_600_000, kr = krIds["hamburg"]!;
  const [a] = await db.insert(comments).values({ orgId, on: "kr", entityId: kr, authorId: person["MO"]!, body: "@Paul W. what would make HanseNet sign this month?", createdAt: new Date(now - 30 * H) }).returning();
  await db.insert(comments).values([
    { orgId, on: "kr", entityId: kr, authorId: person["PW"]!, parentId: a!.id, body: "The MDR partner offer. Security Operations has the ask.", createdAt: new Date(now - 28 * H) },
    { orgId, on: "kr", entityId: kr, authorId: person["EB"]!, body: "Partner deck in German is ready.", createdAt: new Date(now - 90 * H), resolvedAt: new Date(now - 80 * H) },
  ]);
  // Company key results get a word too, so Strategy › Foundation has a discussion.
  await db.insert(comments).values([
    { orgId, on: "kr", entityId: krIds["rev-de"]!, authorId: person["PW"]!, body: "Should Berlin be a pillar-level bet this year? Two of the three German deals came from there.", createdAt: new Date(now - 20 * H) },
    { orgId, on: "kr", entityId: krIds["hires"]!, authorId: person["IL"]!, body: "Career paths need a pilot team first. Security Operations volunteered.", createdAt: new Date(now - 44 * H) },
  ]);
}

/** A few past edits so History and Reports › Compare have changes to show (F14). */
async function seedEvents(orgId: string, person: Record<string, string>, krIds: Record<string, string>) {
  const now = Date.now(), D = 86_400_000;
  const e = (kr: string, who: string, field: string, before: unknown, after: unknown, ago: number, note: string) =>
    ({ orgId, entityType: "key_result", entityId: krIds[kr]!, actorId: person[who]!, kind: "edited" as const, section: "okr", field, before, after, note, createdAt: new Date(now - ago * D) });
  await db.insert(events).values([
    e("pipe", "EB", "target", 2_500_000, 3_000_000, 40, "Partner-sourced pipeline"),
    e("hamburg", "PW", "target", 4, 3, 20, "Hamburg partners signed"),
    e("hamburg", "TL", "ownerId", person["EB"], person["PW"], 12, "Hamburg partners signed"),
  ]);
  // Mid-cycle target changes (F10): one approved (a marker on the chart), one waiting for Samuel (lead of Security Operations).
  await db.insert(changeRequests).values([
    { orgId, keyResultId: krIds["auto"]!, before: 75, after: 70, reason: "Two alert sources cannot be automated until the SIEM upgrade in Q3.", requestedBy: person["ES"]!, status: "approved" as const, decidedBy: person["TL"]!, decidedAt: new Date(now - 25 * D), createdAt: new Date(now - 26 * D) },
    { orgId, keyResultId: krIds["playbooks"]!, before: 20, after: 18, reason: "Two playbooks moved to the vendor's managed rules.", requestedBy: person["ES"]!, status: "pending" as const, createdAt: new Date(now - 2 * D) },
  ]);
  // Data connectors (F15): playbooks live are counted from Jira (simulated in the demo org: no call goes out).
  await db.insert(krSources).values({ orgId, keyResultId: krIds["playbooks"]!, kind: "jira", query: "project = SOC AND labels = playbook", measure: "done", lastAt: new Date(now - D) });
}

/** Initiatives (F4): the work behind a few key results. German references show "work done, outcome not moving"; one playbook task is blocked. */
async function seedInitiatives(orgId: string, person: Record<string, string>, krIds: Record<string, string>) {
  const unitOf = async (kr: string) => (await db.select({ unitId: keyResults.unitId }).from(keyResults).where(eq(keyResults.id, krIds[kr]!)))[0]!.unitId;
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const list = [
    { kr: ["playbooks", "auto"], title: "SOAR playbook rollout", owner: "ES", status: "in_progress" as const, plannedHours: 160, spentHours: 118, milestone: "Phishing playbook live", milestoneDate: day(9), brief: "Move the top 20 alert types to automated playbooks in the SOAR platform." },
    { kr: ["p1"], title: "Night shift triage rota", owner: "RA", status: "done" as const, plannedHours: 40, spentHours: 44, milestone: "", milestoneDate: null, brief: "" },
    { kr: ["refs"], title: "German reference programme", owner: "EB", status: "in_progress" as const, plannedHours: 60, spentHours: 52, milestone: "Case study with HanseNet", milestoneDate: day(20), brief: "Case studies, reference calls and a customer quote for the German bundle." },
    { kr: ["hamburg", "de-pipe"], title: "MDR partner offer", owner: "PW", status: "blocked" as const, plannedHours: 80, spentHours: 20, milestone: "Offer approved by Security Operations", milestoneDate: day(5), brief: "A white-label MDR bundle partners can resell. Waits for pricing from Security Operations." },
  ];
  // F19: each initiative's tasks (its counts are calculated from these). [title, owner, status, due in days, blocked reason]
  type T = [string, string, "todo" | "doing" | "blocked" | "done", number, string?];
  const work: Record<string, T[]> = {
    "SOAR playbook rollout": [
      ["Phishing playbook in production", "ES", "doing", 3], ["Malware triage playbook", "ES", "done", -10], ["Account lockout playbook", "RA", "done", -6],
      ["Connect the EDR to the SOAR platform", "ES", "blocked", -1, "Waiting for the EDR vendor's API key"], ["Runbook for failed playbooks", "RA", "todo", 8],
      ["Train the night shift on playbooks", "RA", "todo", 12], ["Suspicious login playbook", "ES", "done", -3],
    ],
    "Night shift triage rota": [["Draft the rota", "RA", "done", -40], ["Agree on-call pay", "RA", "done", -30], ["First month review", "RA", "done", -5]],
    "German reference programme": [
      ["Case study with HanseNet", "EB", "doing", 6], ["Reference call list", "EB", "done", -12], ["Customer quote for the bundle page", "MO", "done", -4], ["Reference webinar with two customers", "EB", "done", -2],
    ],
    "MDR partner offer": [
      ["MDR price list from Security Operations", "SO", "blocked", -2, "Pricing not agreed with finance"], ["Partner terms draft", "PW", "done", -9],
      ["Partner kick-off deck", "PW", "todo", 7], ["White-label portal mock-up", "EB", "blocked", 2, "Needs the price list first"], ["Shortlist 10 MSP partners", "PW", "doing", 4],
    ],
  };
  for (const x of list) {
    const [i] = await db.insert(initiatives).values({ orgId, unitId: await unitOf(x.kr[0]!), title: x.title, brief: x.brief, ownerId: person[x.owner]!, status: x.status,
      plannedHours: x.plannedHours, spentHours: x.spentHours, milestone: x.milestone, milestoneDate: x.milestoneDate }).returning();
    await db.insert(krInitiatives).values(x.kr.map((k) => ({ orgId, keyResultId: krIds[k]!, initiativeId: i!.id })));
    const ts = work[x.title] ?? [];
    if (ts.length) await db.insert(tasks).values(ts.map(([title, owner, status, due, reason], n) => ({ orgId, initiativeId: i!.id, title, ownerId: person[owner]!, status, dueOn: day(due), blockedReason: reason ?? "", sort: n + 1 })));
  }
  // Small actions straight on a key result.
  await db.insert(tasks).values([
    { orgId, keyResultId: krIds["de-pipe"]!, title: "Call the three biggest resellers", ownerId: person["EB"]!, status: "doing" as const, dueOn: day(3), sort: 1 },
    { orgId, keyResultId: krIds["de-pipe"]!, title: "Update the partner pipeline sheet", ownerId: person["MO"]!, status: "todo" as const, dueOn: day(-1), sort: 2 },
  ]);
  const [mdr] = await db.select({ id: initiatives.id }).from(initiatives).where(and(eq(initiatives.orgId, orgId), eq(initiatives.title, "MDR partner offer")));
  // AC60 / AC92: the blocked price list asks Finance for help; it has been open for a week.
  const [price] = await db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.orgId, orgId), eq(tasks.title, "MDR price list from Security Operations")));
  const [fin] = await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, orgId), eq(units.name, "Finance")));
  if (price && fin) await db.insert(helpRequests).values({ orgId, taskId: price.id, fromPersonId: person["SO"]!, toUnitId: fin.id, text: "Agree the MDR partner pricing with us", dueOn: day(3), status: "open", createdBy: person["SO"]!, createdAt: new Date(Date.now() - 7 * DAY) });
  // AC66: initiative updates, one asking for help.
  await db.insert(initiativeUpdates).values([
    { orgId, initiativeId: mdr!.id, authorId: person["PW"]!, text: "Ten MSP partners shortlisted; the kick-off deck is in review.", createdBy: person["PW"]!, createdAt: new Date(Date.now() - 3 * DAY) },
    { orgId, initiativeId: mdr!.id, authorId: person["PW"]!, text: "Two partners want to sign before Christmas; pricing is the open point.", helpNeeded: "Finance to agree the MDR partner pricing", createdBy: person["PW"]!, createdAt: new Date(Date.now() - 2 * 3_600_000) },
  ]);
  // F20 (AC74): Security Operations and Finance contribute to the MDR partner offer, owned by Northwind Germany.
  const [secops] = await db.select({ id: units.id }).from(units).where(and(eq(units.orgId, orgId), eq(units.name, "Security Operations")));
  if (secops && fin) await db.insert(initiativeTeams).values([
    { orgId, initiativeId: mdr!.id, unitId: secops.id, contactId: person["SO"]!, delivers: "MDR price list and service levels", createdBy: person["PW"]! },
    { orgId, initiativeId: mdr!.id, unitId: fin.id, contactId: person["JH"]!, delivers: "Partner pricing approval", createdBy: person["PW"]! },
  ]);
  await db.insert(comments).values({ orgId, on: "initiative", entityId: mdr!.id, authorId: person["PW"]!, body: "@Samuel O. can we have the MDR price list by Friday?", createdAt: new Date(Date.now() - 6 * 3_600_000) });
}

/** The next quarter's planning (F9): a draft without a supports link, one in review and one approved. */
async function seedPlanning(orgId: string, person: Record<string, string>, unit: Record<string, string>, periodId: string, krIds: Record<string, string>) {
  const plan = [
    { unit: "u7", owner: "PW", title: "Open our Hamburg office", approval: "draft" as const, supports: null, krs: [{ title: "Hamburg team in place", owner: "PW", start: 0, target: 6 }] },
    { unit: "u2", owner: "MO", title: "Make DACH our second home market", approval: "in_review" as const, supports: "rev-de", krs: [{ title: "German pipeline", owner: "MO", start: 0, target: 8_000_000, format: "currency" as const }, { title: "Reference customers in Germany", owner: "EB", start: 1, target: 5 }] },
    { unit: "u3", owner: "SO", title: "Automate tier-1 triage", approval: "approved" as const, supports: "mttr", krs: [{ title: "Alerts closed without a person", owner: "SO", start: 62, target: 80, format: "percent" as const }] },
  ];
  for (const [i, o] of plan.entries()) {
    const [obj] = await db.insert(objectives).values({ orgId, unitId: unit[o.unit]!, title: o.title, ownerId: person[o.owner]!, supportsKrId: o.supports ? krIds[o.supports]! : null, periodId, approval: o.approval, peerFeedback: o.approval === "draft", reviewDue: o.approval === "in_review" ? new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10) : null, sort: i }).returning();
    if (o.approval === "draft") await db.insert(comments).values({ orgId, on: "objective", entityId: obj!.id, authorId: person["EB"]!, body: "Peer feedback: can the Hamburg team also cover partner onboarding? Then it supports Partner-sourced pipeline.", createdAt: new Date(Date.now() - 3 * 3_600_000) });
    const ks = await db.insert(keyResults).values(o.krs.map((k, j) => ({ orgId, objectiveId: obj!.id, unitId: unit[o.unit]!, title: k.title, ownerId: person[k.owner]!, format: ("format" in k ? k.format : "count") as "count" | "currency" | "percent", startValue: k.start, target: k.target, sort: j }))).returning();
    // Each planned key result has linked work (AC3), so only the missing supports link holds the draft back (AC2).
    const [work] = await db.select({ id: initiatives.id }).from(initiatives).where(and(eq(initiatives.orgId, orgId), eq(initiatives.title, WORK[o.unit] ?? "MDR partner offer")));
    if (work) await db.insert(krInitiatives).values(ks.map((k) => ({ orgId, keyResultId: k.id, initiativeId: work.id })));
  }
}
const WORK: Record<string, string> = { u7: "MDR partner offer", u2: "German reference programme", u3: "SOAR playbook rollout" };

async function seedFollowUps(orgId: string, person: Record<string, string>, unit: Record<string, string>, krIds: Record<string, string>) {
  const today = Date.now();
  const due = (n: number) => new Date(today + n * DAY).toISOString().slice(0, 10);
  // F19: follow-up actions are tasks on the key result, asks are help requests to a team.
  const actions = DEMO_FOLLOW_UPS.filter((f) => f.kind === "action");
  await db.insert(tasks).values(actions.map((f, n) => ({
    orgId, keyResultId: krIds[f.kr]!, title: f.text, ownerId: person[f.owner]!, dueOn: due(f.dueIn), status: f.status === "done" ? "done" as const : "todo" as const, sort: 10 + n, createdBy: person[f.owner]!,
  })));
  await db.insert(helpRequests).values(DEMO_FOLLOW_UPS.filter((f) => f.kind === "ask").map((f) => ({
    orgId, keyResultId: krIds[f.kr]!, fromPersonId: person[f.owner]!, toUnitId: unit[f.to!]!, text: f.text, dueOn: due(f.dueIn), status: f.status,
    acceptedById: f.status === "accepted" ? person["MO"]! : null, createdBy: person[f.owner]!,
  })));
}

