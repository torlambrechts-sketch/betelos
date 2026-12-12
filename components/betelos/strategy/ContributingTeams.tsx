"use client";
// Initiative side window · Overview with contributing teams (w-side-initiative-teams, F20, AC74, AC75):
// the owning team (accountable) and owner; contributing teams with contact, what they deliver and their tasks done / open; Add and Remove.
import { useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { Button } from "../Button";
import { IconButton } from "../IconButton";
import { Modal, ConfirmDelete } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { PersonAvatar } from "../PersonAvatar";
import { DataTable } from "../DataTable";
import type { ContribTeam, InitiativeRow, TeamChoices } from "@/lib/db/initiatives";
import { addContributingTeam, removeContributingTeam, contributingChoices } from "@/lib/db/initiativeTeamActions";
import { teamList } from "@/lib/domain/tasks";

export function ContributingTeams({ r }: { r: InitiativeRow }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ContribTeam | null>(null);
  const names = [r.unitName, ...r.teams.map((x) => x.name)];
  return (
    <section className="flex flex-col gap-4" data-init-teams>
      <div className="flex flex-col gap-1" data-owning-team>
        <h3 className="m-0 text-base font-bold text-fg">{t("initTeam.owning")}</h3>
        <p className="m-0 text-sm text-fg"><span className="font-semibold">{r.unitName}</span> <span className="text-fg-muted">· {r.owner ? t("initTeam.accountable", { name: r.owner.name }) : t("initTeam.accountableOnly")}</span></p>
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-bold text-fg">{t("initTeam.title", { n: r.teams.length })}</h3>
        {r.teams.length ? (
          <DataTable<ContribTeam> label={t("initTeam.title", { n: r.teams.length })} rows={r.teams} rowKey={(x) => x.id} columns={[
            { key: "team", header: t("initTeam.col.team"), cell: (x) => <span className="font-semibold text-fg" data-contrib-team={x.name}>{x.name}</span> },
            { key: "contact", header: t("initTeam.col.contact"), cell: (x) => x.contact ? <span title={x.contact.name} className="flex items-center gap-2"><PersonAvatar initials={x.contact.initials} color={x.contact.color} size={24} /><span className="sr-only">{x.contact.name}</span></span> : "—" },
            { key: "delivers", header: t("initTeam.col.delivers"), cell: (x) => <span className="text-sm text-fg-2" data-delivers>{x.delivers}</span> },
            { key: "tasks", header: t("initTeam.col.tasks"), cell: (x) => <span className="text-sm text-fg-muted" data-team-tasks>{t("initTeam.tasks", { done: x.done, open: x.open })}</span> },
            ...(r.canManageTeams ? [{ key: "remove", header: "", align: "right" as const, cell: (x: ContribTeam) => <IconButton icon="trash" label={t("initTeam.remove", { team: x.name })} onClick={() => setRemoving(x)} /> }] : []),
          ]} />
        ) : <p className="m-0 text-sm text-fg-muted">{t("initTeam.none")}</p>}
        {r.canManageTeams && <span><Button size="sm" onClick={() => setAdding(true)}>{t("initTeam.add")}</Button></span>}
      </div>
      {r.teams.length > 0 && <p className="m-0 text-sm text-fg-muted" data-shows-on>{t("initTeam.showsOn", { teams: teamList(names, t("word.and")) })}</p>}
      {adding && <AddTeam r={r} onClose={() => setAdding(false)} />}
      {removing && <ConfirmDelete open onOpenChange={(o) => !o && setRemoving(null)} title={t("initTeam.removeTitle", { team: removing.name })} body={t("initTeam.removeBody")}
        onConfirm={async () => { const x = await run(() => removeContributingTeam(slug, removing.id)); if (x.ok) setRemoving(null); }} />}
    </section>
  );
}

function AddTeam({ r, onClose }: { r: InitiativeRow; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [choices, setChoices] = useState<TeamChoices | null>(null);
  const [unitId, setUnitId] = useState("");
  const [contactId, setContactId] = useState("");
  const [delivers, setDelivers] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void contributingChoices(slug, r.id).then(setChoices); }, [slug, r.id]);
  const taken = new Set(r.teams.map((x) => x.unitId));
  const teams = (choices?.teams ?? []).filter((x) => !taken.has(x.value));
  const people = (choices?.people ?? []).filter((p) => !unitId || p.unitId === unitId);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const x = await run(() => addContributingTeam(slug, r.id, { unitId, contactId: contactId || null, delivers }));
    if (x.ok) onClose(); else setError(x.message);
  };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("initTeam.add")} wide>
      <form className="flex flex-col gap-4" onSubmit={save} data-add-team>
        <Field label={t("initTeam.team")}><Select required value={unitId} placeholder="—" onChange={(v) => { setUnitId(v); setContactId(""); setError(null); }} options={teams} /></Field>
        <Field label={t("initTeam.contact")}><Select value={contactId} placeholder={t("initTeam.noContact")} onChange={setContactId} options={people} /></Field>
        <Field label={t("initTeam.delivers")}><TextInput required maxLength={200} value={delivers} onChange={(e) => { setDelivers(e.target.value); setError(null); }} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("initTeam.save")}</Button></div>
      </form>
    </Modal>
  );
}
