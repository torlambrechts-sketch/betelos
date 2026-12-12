"use client";
// Help requests (F19, w-form-help): one Ask for help form for a task, initiative or key result (also opened by Blocked, AC60),
// and the request cards with Accept · Decline · Withdraw · Done (AC10, AC61). Every write shows a toast with Undo.
import { useId, useState } from "react";
import { useApp, useT } from "./Strings";
import { useWrite } from "./useWrite";
import { Field, Select, TextArea, TextInput } from "./Field";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { StatusPill, type PillTone } from "./StatusPill";
import { askForHelp, acceptHelp, declineHelp, withdrawHelp, finishHelp, offerHelp, acceptOffer, remindHelp } from "@/lib/db/helpActions";
import type { HelpRow } from "@/lib/db/helpRequests";

const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
export type HelpAbout = { kind: "kr" | "initiative" | "task"; id: string; title: string; /** e.g. "task in DACH partner programme" */ where?: string };

/** Ask a person or a team for help. From Blocked (`blocked`), "Mark the task Blocked until someone helps" starts ticked. */
export function HelpForm({ about, blocked = false, canBlock = false, onDone }: { about: HelpAbout; blocked?: boolean; canBlock?: boolean; onDone: () => void }) {
  const t = useT();
  const { slug, units = [], people = [] } = useApp();
  const { run } = useWrite();
  const formId = useId();
  const [kind, setKind] = useState<"person" | "unit">("unit");
  const [to, setTo] = useState("");
  const [text, setText] = useState("");
  const [due, setDue] = useState(plusDays(7));
  const [block, setBlock] = useState(blocked && canBlock);
  const [error, setError] = useState<string | null>(null);
  const toName = (kind === "unit" ? units : people).find((x) => x.id === to)?.name ?? "";
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!to) { setError(t("help.err.to")); return; }
    if (!text.trim()) { setError(t("help.err.text")); return; }
    const r = await run(() => askForHelp(slug, { about: { kind: about.kind, id: about.id }, to: { kind, id: to }, text, dueOn: due || null, blockTask: block }));
    if (r.ok) onDone(); else setError(r.message);
  };
  return (
    <Modal wide open onOpenChange={(o) => { if (!o) onDone(); }} title={t("help.title")}
      actions={<><Button type="button" onClick={onDone}>{t("common.cancel")}</Button><Button type="submit" form={formId} variant="primary">{t("help.send")}</Button></>}>
      <form id={formId} onSubmit={save} className="flex flex-col gap-4" data-help-form>
        <dl className="m-0 flex flex-col gap-1"><dt className="text-sm font-semibold text-fg-muted">{t("help.on")}</dt>
          <dd className="m-0 text-base text-fg"><strong>{about.title}</strong>{about.where ? <span className="text-fg-muted"> · {about.where}</span> : null}</dd></dl>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 text-sm font-semibold text-fg-2">{t("help.ask")}</legend>
          <span className="flex gap-2" role="group" aria-label={t("help.ask")}>
            {(["person", "unit"] as const).map((k) => (
              <Button key={k} type="button" size="sm" variant={kind === k ? "primary" : "outline"} aria-pressed={kind === k} onClick={() => { setKind(k); setTo(""); setError(null); }}>{t(`help.kind.${k}`)}</Button>
            ))}
          </span>
          <Select aria-label={t(kind === "unit" ? "help.pickTeam" : "help.pickPerson")} value={to} onChange={(v) => { setTo(v); setError(null); }} placeholder={t(kind === "unit" ? "help.pickTeam" : "help.pickPerson")}
            options={(kind === "unit" ? units : people).map((x) => ({ value: x.id, label: x.name }))} />
        </fieldset>
        <Field label={t("help.need")}><TextArea maxLength={500} value={text} onChange={(e) => { setText(e.target.value); setError(null); }} /></Field>
        <Field label={t("help.byWhen")}><TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        {about.kind === "task" && canBlock && (
          <label className="flex items-center gap-2 text-sm text-fg">
            <input type="checkbox" className="h-4 w-4 accent-accent" checked={block} onChange={(e) => setBlock(e.target.checked)} data-help-block />{t("help.block")}
          </label>
        )}
        <div className="flex flex-col gap-1 rounded-box bg-soft p-4 text-sm" data-help-next>
          <span className="kicker">{t("help.next")}</span>
          <span className="text-fg-2">{t(kind === "unit" ? "help.nextTeam" : "help.nextPerson", { to: toName || t(kind === "unit" ? "help.theTeam" : "help.thePerson") })}</span>
        </div>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
      </form>
    </Modal>
  );
}

/** "Ask for help" button that opens the form. */
export function AskHelpButton({ about, canBlock = false }: { about: HelpAbout; canBlock?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return <>
    <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={`${t("help.title")}: ${about.title}`}>{t("help.title")}</Button>
    {open && <HelpForm about={about} canBlock={canBlock} onDone={() => setOpen(false)} />}
  </>;
}

const PILL: Record<HelpRow["status"], PillTone> = { open: "not_started", accepted: "on_track", done: "completed", declined: "off_track", withdrawn: "inactive" };

/** Help request cards: what is asked, from whom to whom, status, and the actions the viewer may take. */
export function HelpList({ items }: { items: HelpRow[] }) {
  if (!items.length) return null;
  return <ul className="m-0 flex list-none flex-col gap-2 p-0" data-help-list>{items.map((h) => <HelpCard key={h.id} h={h} />)}</ul>;
}

function HelpCard({ h }: { h: HelpRow }) {
  const t = useT();
  const meta = [t("help.fromTo", { from: h.from, to: h.to }), h.dueLabel ? t("follow.due", { date: h.dueLabel }) : "", h.helper && h.status === "accepted" ? t("help.helper", { name: h.helper }) : ""].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-col gap-2 rounded-box border border-line bg-surface p-3" data-help={h.text}>
      <span className="flex items-start gap-2">
        <span className="min-w-0 flex-1 text-sm text-fg">{h.text}</span>
        {h.overdue ? <StatusPill status="at_risk" label={t("follow.status.overdue")} /> : <StatusPill status={PILL[h.status]} label={t(`help.status.${h.status}`)} />}
      </span>
      <span className="text-xs text-fg-muted">{meta}</span>
      {h.status === "declined" && h.declineReason && <span className="text-xs text-danger-fg" data-decline-reason>{t("follow.declined", { reason: h.declineReason })}</span>}
      <HelpActions h={h} />
    </li>
  );
}

export type HelpActionable = { id: string; text: string; canAccept: boolean; canDecline: boolean; canWithdraw: boolean; canFinish: boolean; canOffer?: boolean; canAcceptOffer?: boolean; canRemind?: boolean; offeredBy?: string | null };

/** F19 / F20: what I may do with a help request: Accept, Decline (with a reason), Offer help, Accept an offer, Remind, Mark done, Withdraw. Each shows a toast. */
export function HelpActions({ h, align = "start" }: { h: HelpActionable; align?: "start" | "end" }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const any = h.canAccept || h.canDecline || h.canWithdraw || h.canFinish || h.canOffer || h.canAcceptOffer || h.canRemind;
  if (!any) return null;
  const label = (k: string) => `${t(k)}: ${h.text}`;
  return <>
    <span className={`flex flex-wrap gap-2 ${align === "end" ? "justify-end" : ""}`} data-help-actions>
      {h.canAccept && <Button size="sm" variant="primary" onClick={() => void run(() => acceptHelp(slug, h.id))} aria-label={label("follow.accept")}>{t("follow.accept")}</Button>}
      {h.canAcceptOffer && <Button size="sm" variant="primary" onClick={() => void run(() => acceptOffer(slug, h.id))} aria-label={label("help.acceptOffer")}>{t("help.acceptOfferFrom", { name: h.offeredBy ?? "" })}</Button>}
      {h.canDecline && <Button size="sm" variant="ghost" onClick={() => setDeclining(true)} aria-label={label("follow.decline")}>{t("follow.decline")}</Button>}
      {h.canOffer && <Button size="sm" onClick={() => void run(() => offerHelp(slug, h.id))} aria-label={label("help.offer")}>{t("help.offer")}</Button>}
      {h.canRemind && <Button size="sm" onClick={() => void run(() => remindHelp(slug, h.id))} aria-label={label("help.remind")}>{t("help.remind")}</Button>}
      {h.canFinish && <Button size="sm" onClick={() => void run(() => finishHelp(slug, h.id))} aria-label={label("help.markDone")}>{t("help.markDone")}</Button>}
      {h.canWithdraw && <Button size="sm" variant="ghost" onClick={() => void run(() => withdrawHelp(slug, h.id))} aria-label={label("help.withdraw")}>{t("help.withdraw")}</Button>}
    </span>
    {declining && <Modal open onOpenChange={setDeclining} title={t("help.declineTitle")}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => declineHelp(slug, h.id, reason)); if (r.ok) setDeclining(false); }}>
        <p className="m-0 text-sm text-fg-2">{h.text}</p>
        <Field label={t("help.declineWhy")}><TextArea value={reason} onChange={(e) => setReason(e.target.value)} required maxLength={500} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" onClick={() => setDeclining(false)}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("follow.decline")}</Button></div>
      </form>
    </Modal>}
  </>;
}
