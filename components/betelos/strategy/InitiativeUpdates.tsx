"use client";
// Initiative updates (F19, AC66): the side window's Updates tab. Post (F13 rights), edit and delete by the author, with Undo; delete asks first.
import { useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { ConfirmDelete } from "../Modal";
import { Field, TextArea, TextInput } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { EmptyState } from "../EmptyState";
import type { UpdateRow } from "@/lib/db/initiatives";
import { postInitiativeUpdate, editInitiativeUpdate, deleteInitiativeUpdate } from "@/lib/db/initiativeUpdateActions";

function UpdateForm({ init, onSubmit, onCancel, label }: { init?: { text: string; helpNeeded: string }; onSubmit: (v: { text: string; helpNeeded: string }) => Promise<boolean>; onCancel?: () => void; label: string }) {
  const t = useT();
  const [v, setV] = useState(init ?? { text: "", helpNeeded: "" });
  return (
    <form className="flex flex-col gap-3" data-update-form onSubmit={async (e) => { e.preventDefault(); if (await onSubmit(v)) setV({ text: "", helpNeeded: "" }); }}>
      <Field label={t("initUpdate.text")}><TextArea rows={3} maxLength={2000} value={v.text} onChange={(e) => setV({ ...v, text: e.target.value })} /></Field>
      <Field label={t("initUpdate.help")}><TextInput maxLength={500} value={v.helpNeeded} onChange={(e) => setV({ ...v, helpNeeded: e.target.value })} /></Field>
      <div className="flex justify-end gap-2">
        {onCancel && <Button type="button" onClick={onCancel}>{t("initUpdate.cancel")}</Button>}
        <Button type="submit" variant="primary" disabled={!v.text.trim()}>{label}</Button>
      </div>
    </form>
  );
}

export function InitiativeUpdates({ initiativeId, updates, canPost }: { initiativeId: string; updates: UpdateRow[]; canPost: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-6" data-updates>
      {canPost && <section className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-bold text-fg">{t("initUpdate.new")}</h3>
        <UpdateForm label={t("initUpdate.post")} onSubmit={async (v) => (await run(() => postInitiativeUpdate(slug, initiativeId, v))).ok} />
      </section>}
      {updates.length ? <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {updates.map((u) => <li key={u.id} className="flex gap-3 border-b border-line-subtle pb-4" data-update={u.id}>
          {u.author && <PersonAvatar initials={u.author.initials} color={u.author.color} size={24} />}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex items-center gap-2 text-sm"><b className="text-fg">{u.author?.name ?? "—"}</b><span className="text-fg-muted">{u.atLabel}</span>
              {u.canEdit && editing !== u.id && <span className="ml-auto flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditing(u.id)}>{t("initUpdate.edit")}</Button>
                <Button size="sm" variant="ghost" onClick={() => setDeleting(u.id)}>{t("initUpdate.delete")}</Button>
              </span>}
            </span>
            {editing === u.id
              ? <UpdateForm init={u} label={t("initUpdate.save")} onCancel={() => setEditing(null)} onSubmit={async (v) => { const x = await run(() => editInitiativeUpdate(slug, u.id, v)); if (x.ok) setEditing(null); return x.ok; }} />
              : <>
                <p className="m-0 whitespace-pre-line text-sm text-fg-2" data-update-text>{u.text}</p>
                {u.helpNeeded && <p className="m-0 text-sm font-semibold text-fg" data-update-help>{t("initUpdate.helpNeeded", { text: u.helpNeeded })}</p>}
              </>}
          </div>
        </li>)}
      </ul> : <EmptyState title={t("initUpdate.empty")} sub={canPost ? t("initUpdate.emptySub") : undefined} />}
      {deleting && <ConfirmDelete open onOpenChange={(o) => !o && setDeleting(null)} title={t("initUpdate.confirm")} body={t("initUpdate.confirmSub")}
        onConfirm={async () => { const id = deleting; setDeleting(null); await run(() => deleteInitiativeUpdate(slug, id)); }} />}
    </div>
  );
}
