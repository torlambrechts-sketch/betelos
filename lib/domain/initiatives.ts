// Initiatives and linked work (F4): the work that should move key results, its status and effort, the
// "work done, outcome not moving" signal, the "initiatives" progress source and team capacity in planning.
import type { Actor } from "./permissions";

export const INITIATIVE_STATUSES = ["not_started", "in_progress", "blocked", "done"] as const;
export type InitiativeStatus = (typeof INITIATIVE_STATUSES)[number];
/** Focus hours per person per week a team can give to OKR work when no capacity is set. */
export const FOCUS_HOURS = 8;

type Work = { status: InitiativeStatus; tasksOpen: number; tasksDone: number; weight?: number };

/** How far one initiative is: done = 1; otherwise its share of tasks done (0 without tasks). */
export const completion = (w: Work) => (w.status === "done" ? 1 : w.tasksOpen + w.tasksDone ? w.tasksDone / (w.tasksOpen + w.tasksDone) : 0);

/** Share (0–100) of linked work done, weighted; null without linked work. Used for the signal and the "initiatives" progress source. */
export function workDone(ws: Work[]): number | null {
  const total = ws.reduce((a, w) => a + (w.weight ?? 1), 0);
  return total ? Math.round((ws.reduce((a, w) => a + completion(w) * (w.weight ?? 1), 0) / total) * 100) : null;
}

/** "Work done, outcome not moving": more than half the linked work done while the key result is below 25% progress. */
export const workNotMoving = (done: number | null, progress: number) => done !== null && done > 50 && progress <= 25;

/** Team capacity for a period in hours: the set capacity, else headcount × weeks × focus hours. */
export const capacityOf = (u: { capacityHours: number; headcount: number }, weeks: number) => u.capacityHours || u.headcount * weeks * FOCUS_HOURS;
/** Planned hours against capacity: on (≤ 90%), risk (≤ 100%), off (over). */
export const capacityTone = (planned: number, capacity: number): "on" | "risk" | "off" | "ns" => (!capacity ? "ns" : planned <= capacity * 0.9 ? "on" : planned <= capacity ? "risk" : "off");

/** F13 "Edit, close or delete initiative": admins, the CEO, the lead of the owning unit and the initiative's owner; never read-only people. */
export const canManageInitiative = (a: Actor, i: { unitId: string; ownerId: string | null }) => !a.viewer && !a.commenter && (a.isAdmin || !!a.ceo || a.leadOf.includes(i.unitId) || (!!i.ownerId && i.ownerId === a.personId));

/** Workload: each person's open linked work across initiatives (planned hours left), most loaded first. */
export function workload(rows: { ownerId: string | null; status: InitiativeStatus; plannedHours: number; spentHours: number; krs: number }[]) {
  const by = new Map<string, { personId: string; initiatives: number; krs: number; hoursLeft: number }>();
  for (const r of rows) {
    if (!r.ownerId || r.status === "done") continue;
    const x = by.get(r.ownerId) ?? { personId: r.ownerId, initiatives: 0, krs: 0, hoursLeft: 0 };
    x.initiatives++; x.krs += r.krs; x.hoursLeft += Math.max(0, r.plannedHours - r.spentHours);
    by.set(r.ownerId, x);
  }
  return [...by.values()].sort((a, b) => b.hoursLeft - a.hoursLeft);
}

/** F13 "Post an initiative update": admin, CEO, a lead of the owning or a contributing unit, the initiative owner, a member of the owning or a contributing unit. */
export const canPostInitiativeUpdate = (a: Actor, i: { unitId: string; ownerId: string | null }, contributingUnitIds: string[] = []) => {
  if (a.viewer || a.commenter) return false;
  const units = [i.unitId, ...contributingUnitIds];
  return a.isAdmin || !!a.ceo || units.some((u) => a.leadOf.includes(u) || (a.memberOf ?? []).includes(u)) || (!!i.ownerId && i.ownerId === a.personId);
};
/** design.md initiative_updates: edited or deleted by the author. */
export const canEditInitiativeUpdate = (a: Actor, u: { authorId: string | null }) => !a.viewer && !a.commenter && !!u.authorId && u.authorId === a.personId;
