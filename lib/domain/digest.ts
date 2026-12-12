// The weekly digest (F12): a person's own key results by status and the objectives they follow, as plain lines.
import { latest, progress as krProgress, type Kr, type CheckIn } from "./okr";

export type DigestObjective = { id: string; title: string };
export type Digest = { on: number; risk: number; off: number; none: number; followed: { title: string; progress: number }[] };

/** What goes into one person's digest; null when there is nothing to say (no key results, follows nothing). */
export function digestFor(personId: string, krs: Kr[], cis: CheckIn[], week: string, followed: DigestObjective[]): Digest | null {
  const mine = krs.filter((k) => k.ownerId === personId);
  if (!mine.length && !followed.length) return null;
  const d: Digest = { on: 0, risk: 0, off: 0, none: 0, followed: [] };
  for (const k of mine) {
    const c = latest(k.id, cis, week);
    if (!c) d.none++; else if (c.status === "on_track") d.on++; else if (c.status === "at_risk") d.risk++; else d.off++;
  }
  for (const o of followed) {
    const ks = krs.filter((k) => k.objectiveId === o.id);
    const p = ks.length ? Math.round(ks.reduce((n, k) => { const c = latest(k.id, cis, week); return n + (c ? krProgress(k, c.value) : 0); }, 0) / ks.length) : 0;
    d.followed.push({ title: o.title, progress: p });
  }
  return d;
}

/** "Q: 3 on track, 1 at risk" and "Grow in DACH 57%, …" for the email and the inbox. */
export const digestLines = (d: Digest) => ({
  mine: `${d.on} on track, ${d.risk} at risk, ${d.off} off track, ${d.none} without a check-in`,
  followed: d.followed.length ? d.followed.map((f) => `${f.title} ${f.progress}%`).join(", ") : "nothing yet",
});

/** Kudos lines for the digest (F18): "Hamburg partners signed (kudos from Emma B.)", for key results in my teams. */
/** AC66: last week's initiative updates for the digest: "Title: text (help needed: …)". */
export const updateLines = (ups: { title: string; text: string; helpNeeded: string }[]) =>
  ups.map((u) => `${u.title}: ${u.text}${u.helpNeeded ? ` (help needed: ${u.helpNeeded})` : ""}`).join("; ");
export const kudosLines = (kudos: { krTitle: string; from: string }[]) => (kudos.length ? kudos.map((k) => `${k.krTitle} (${k.from})`).join(", ") : "");

/** Leadership digest (F12, Monday): the whole period's key results by status, this week's check-in rate and the three furthest behind. */
export function leadershipDigest(krs: Kr[], cis: CheckIn[], week: string): { on: number; risk: number; off: number; none: number; rate: number; worst: string[] } | null {
  if (!krs.length) return null;
  const d = { on: 0, risk: 0, off: 0, none: 0, rate: 0, worst: [] as string[] };
  const behind: { title: string; rank: number; p: number }[] = [];
  for (const k of krs) {
    const c = latest(k.id, cis, week);
    if (!c) d.none++; else if (c.status === "on_track") d.on++; else if (c.status === "at_risk") d.risk++; else d.off++;
    if (c && c.status !== "on_track") behind.push({ title: k.title, rank: c.status === "off_track" ? 0 : 1, p: krProgress(k, c.value) });
  }
  d.rate = Math.round((new Set(cis.filter((c) => c.week === week).map((c) => c.keyResultId)).size / krs.length) * 100);
  d.worst = behind.sort((a, b) => a.rank - b.rank || a.p - b.p).slice(0, 3).map((x) => x.title);
  return d;
}
