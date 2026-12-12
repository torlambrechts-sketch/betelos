"use client";
import { useState } from "react";
import { ContentBox } from "../ContentBox";
import { Button, LinkButton } from "../Button";
import { IconButton } from "../IconButton";
import { Field, Select, TextArea, TextInput } from "../Field";
import { StatusPill, type PillTone } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { UnitTag } from "../UnitTag";
import { EmptyState } from "../EmptyState";
import { ConfirmDelete, Modal } from "../Modal";
import { Stepper } from "../Stepper";
import { TreeChecklist } from "../TreeChecklist";
import { ViewSwitch } from "../ViewSwitch";
import { DisplayMenu, DisplaySection, MoreMenu } from "../PageToolbar";
import { SectionTabs } from "../SectionTabs";
import { SummaryStrip } from "../SummaryStrip";
import { CardKicker, CardTitle, CardText } from "../CardGrid";
import { useToast } from "../Toast";
import { useT } from "../Strings";
import { ListBox } from "../templates/ListBox";
import { Logo } from "../Logo";
import { APP_NAME } from "@/lib/config";
import { DetailDrawer } from "../templates/DetailDrawer";
import { DataTable, type Column } from "../DataTable";
import { STATUSES, UNIT_TYPES, type Status } from "@/lib/domain/enums";
import { WeekBars, HealthDonut, ConfidenceRing, TrendLine, HeatMap, AccuracyScatter, SpreadBand } from "../overview/Charts";
import { PillarCard } from "../strategy/Foundation";
import { AnswerTile, FeedItem, MemberRow } from "../home/Okr";
import type { Tile } from "../home/types";

/** Sample data for the overview components (catalogue only). */
const P1 = { id: "p1", name: "Marta O.", initials: "MO", color: "var(--accent)" };
const TILES: Tile[] = [
  { id: "t1", question: "Are we on track?", answer: "+38", detail: "13 of 22 key results on track", tone: "on" },
  { id: "t2", question: "What needs me?", answer: "2 check-ins due", detail: "Partner pipeline", tone: "risk" },
  { id: "t3", question: "What moved?", answer: "−12 pts", detail: "German revenue", tone: "off" },
  { id: "t4", question: "What needs a look?", answer: "No check-in", detail: "Nothing yet", tone: "ns" },
];
const TREND = Array.from({ length: 13 }, (_, i) => {
  const actual = i < 10 ? Math.round(((i + 1) * 290) / 10) / 100 : null;
  const ideal = ((i + 1) * 4.2) / 13;
  return { n: i + 1, label: `W${41 + i}`, actual, ideal, actualText: actual === null ? null : `€${actual.toFixed(1)}m`, idealText: `€${ideal.toFixed(1)}m` };
});
const WEEKS = [12, 20, 31, 25, -8, 14, 30, 38].map((v, i) => ({ label: `W${43 + i}`, value: v }));

/** Semantic colour tokens shown as swatches (names only; values live in app/tokens.css). */
const COLOURS = ["page", "surface", "soft", "selected", "fg", "fg-2", "fg-muted", "line", "line-subtle", "line-input", "accent", "accent-hover", "on-accent-muted", "danger", "danger-fg", "danger-bg", "track", "chart-bar", "chart-bar-now", "chart-axis", "chart-ideal", "pillar-1", "pillar-2", "pillar-3", "pillar-4"];
const TYPE = [["text-2xl", "40 / 48"], ["text-xl", "28 / 36"], ["text-lg", "20 / 28"], ["text-base", "16 / 24"], ["text-sm", "14 / 20"], ["text-xs", "12 / 16"]] as const;
const SPACE = [["w-1", 4], ["w-2", 8], ["w-3", 12], ["w-4", 16], ["w-6", 24], ["w-8", 32], ["w-12", 48]] as const;
const RADIUS = ["rounded-control", "rounded-box", "rounded-panel", "rounded-full"] as const;
const TONES: PillTone[] = ["on_track", "at_risk", "off_track", "completed", "not_started"];

/** Sample rows for the template demos (catalogue only). */
type Sample = { id: string; name: string; owner: string; initials: string; status: Status; progress: number };
const SAMPLES: Sample[] = [
  { id: "s1", name: "Customer portal", owner: "Marta O.", initials: "MO", status: "on_track", progress: 72 },
  { id: "s2", name: "Data platform", owner: "Erik S.", initials: "ES", status: "at_risk", progress: 41 },
  { id: "s3", name: "Partner onboarding", owner: "Emma B.", initials: "EB", status: "off_track", progress: 18 },
  { id: "s4", name: "Service desk refresh", owner: "Kari N.", initials: "KN", status: "completed", progress: 100 },
  { id: "s5", name: "Pricing review", owner: "Hanna S.", initials: "HS", status: "not_started", progress: 0 },
];

/** The living catalogue of the UI system: tokens, components and templates with every state. */
export function Catalogue() {
  const t = useT();
  const toast = useToast();
  const [sel, setSel] = useState("a");
  const [view, setView] = useState("table");
  const [txt, setTxt] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [large, setLarge] = useState(false);
  const [step, setStep] = useState(1);
  const [ticked, setTicked] = useState(new Set(["o", "k1", "k2", "i1"]));
  const [sideForm, setSideForm] = useState(false);
  const [drawer, setDrawer] = useState<null | "loading" | "empty">(null);
  const status = (s: Status) => <StatusPill status={s} label={t(`dev.status.${s}`)} dot />;

  const columns: Column<Sample>[] = [
    { key: "name", header: t("dev.col.name"), sort: (r) => r.name, cell: (r) => <span className="font-semibold">{r.name}</span> },
    { key: "owner", header: t("dev.col.owner"), sort: (r) => r.owner, cell: (r) => <span className="flex items-center gap-2"><PersonAvatar initials={r.initials} color="var(--accent)" size={24} />{r.owner}</span> },
    { key: "status", header: t("dev.col.status"), sort: (r) => r.status, cell: (r) => status(r.status) },
    { key: "progress", header: t("dev.col.progress"), align: "right", sort: (r) => r.progress, cell: (r) => <span className="flex items-center justify-end gap-3"><ProgressBar value={r.progress} status={r.status} width={96} />{r.progress} %</span> },
  ];

  return (
    <div className="flex flex-col gap-6">
      <ContentBox boxKey="dev.logo" title={t("dev.logo")} sub="components/betelos/Logo.tsx">
        <div className="flex items-center gap-6 py-2">
          <span className="grid h-10 w-10 place-items-center rounded-box border border-line bg-surface"><Logo size={24} /></span>
          <span className="grid h-10 w-10 place-items-center rounded-box bg-accent"><Logo tone="navy" size={24} /></span>
          <span className="flex items-center gap-2 text-lg font-bold text-accent"><Logo size={28} />{APP_NAME}</span>
        </div>
      </ContentBox>

      <ContentBox boxKey="dev.colours" title={t("dev.colours")} sub="app/tokens.css">
        <div className="grid grid-cols-6 gap-4 py-2">
          {COLOURS.map((c) => (
            <div key={c} className="flex flex-col gap-2">
              <span className="h-12 rounded-control border border-line" style={{ background: `var(--${c})` }} />
              <code className="text-xs text-fg-2">{c}</code>
            </div>
          ))}
        </div>
      </ContentBox>

      <ContentBox boxKey="dev.type" title={t("dev.type")} sub={t("dev.typeSub")}>
        <div className="flex flex-col gap-3 py-2">
          {TYPE.map(([c, m]) => <div key={c} className="flex items-baseline gap-6"><code className="w-40 shrink-0 text-xs text-fg-muted">{c} · {m}</code><span className={c}>{t("dev.sample")}</span></div>)}
        </div>
      </ContentBox>

      <ContentBox boxKey="dev.space" title={t("dev.space")} sub={t("dev.spaceSub")}>
        <div className="flex items-end gap-8 py-2">
          {SPACE.map(([c, px]) => <div key={c} className="flex flex-col items-center gap-2"><span className={`${c} h-12 rounded-control bg-accent`} /><code className="text-xs text-fg-muted">{px}</code></div>)}
          <div className="ml-8 flex gap-6">
            {RADIUS.map((r) => <div key={r} className="flex flex-col items-center gap-2"><span className={`${r} h-12 w-20 border border-line-input bg-soft`} /><code className="text-xs text-fg-muted">{r}</code></div>)}
            <div className="flex flex-col items-center gap-2"><span className="h-12 w-20 rounded-box bg-surface shadow-box" /><code className="text-xs text-fg-muted">shadow-box</code></div>
            <div className="flex flex-col items-center gap-2"><span className="h-12 w-20 rounded-box bg-surface shadow-pop" /><code className="text-xs text-fg-muted">shadow-pop</code></div>
          </div>
        </div>
      </ContentBox>

      <ContentBox boxKey="dev.controls" title={t("dev.controls")}>
        <div className="flex flex-col gap-6 py-2">
          <Row label="Button">
            <Button variant="primary">{t("dev.primary")}</Button>
            <Button>{t("dev.outline")}</Button>
            <Button variant="ghost">{t("dev.ghost")}</Button>
            <Button variant="danger">{t("common.delete")}</Button>
            <Button variant="primary" disabled>{t("dev.disabled")}</Button>
            <Button variant="primary" size="lg">{t("dev.large")}</Button>
            <LinkButton href="#catalogue">{t("dev.link")}</LinkButton>
          </Row>
          <Row label="IconButton">
            <IconButton icon="pencil" label={t("dev.edit")} />
            <IconButton icon="trash" label={t("common.delete")} danger />
            <IconButton icon="plus" label={t("dev.add")} disabled />
          </Row>
          <div className="grid grid-cols-3 gap-6">
            <Field label={t("dev.text")}><TextInput value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={t("dev.placeholder")} /></Field>
            <Field label={t("dev.select")}><Select options={[{ value: "a", label: "Option A" }, { value: "b", label: "Option B" }]} value={sel} onChange={setSel} /></Field>
            <Field label={t("dev.disabled")}><TextInput value={t("dev.readOnly")} disabled readOnly /></Field>
            <div className="col-span-3"><Field label={t("dev.textarea")}><TextArea placeholder={t("dev.placeholder")} /></Field></div>
          </div>
          <Row label="ViewSwitch / SectionTabs">
            <ViewSwitch label={t("view.label")} options={[{ value: "table", label: t("view.table") }, { value: "board", label: t("view.board") }, { value: "cards", label: t("view.cards") }]} value={view} onChange={setView} />
            <ViewSwitch radio label={t("dev.radio")} options={[{ value: "a", label: "Option A" }, { value: "b", label: "Option B" }]} value={sel} onChange={setSel} />
            <SectionTabs label={t("dev.tabs")} tabs={[{ value: "table", label: t("view.table") }, { value: "board", label: t("view.board"), badge: "3" }]} value={view === "board" ? "board" : "table"} onChange={setView} />
          </Row>
          <Row label="SummaryStrip (replaces the navy overview box)">
            <div className="w-full"><SummaryStrip label={t("dev.summary")} items={[{ value: "61%", label: t("overview.progress"), sub: t("overview.expected", { n: 77 }), tone: "off" }, { value: "5 · 2 · 3", label: t("overview.split") }, { value: "6.9", label: t("overview.confidence") }, { value: "70%", label: t("overview.rate") }]} /></div>
          </Row>
          <Row label="Page toolbar: Display / ⋯ menu">
            <DisplayMenu><DisplaySection label={t("display.group")}><Select width="md" options={[{ value: "a", label: "Option A" }, { value: "b", label: "Option B" }]} value={sel} onChange={setSel} /></DisplaySection></DisplayMenu>
            <MoreMenu items={[{ label: t("export.csv"), href: "#" }]} />
          </Row>
        </div>
      </ContentBox>

      <ContentBox boxKey="dev.display" title={t("dev.display")}>
        <div className="flex flex-col gap-6 py-2">
          <Row label="StatusPill">{TONES.map((s) => <StatusPill key={s} status={s} label={t(`dev.status.${s}`)} dot />)}</Row>
          <Row label="ProgressBar">{STATUSES.map((s, i) => <ProgressBar key={s} value={20 + i * 18} status={s} width={120} />)}</Row>
          <Row label="PersonAvatar">{[24, 32, 40].map((n) => <PersonAvatar key={n} initials="TL" color="var(--accent)" size={n} />)}</Row>
          <Row label="UnitTag">{UNIT_TYPES.map((u) => <UnitTag key={u} type={u} typeLabel={t(`unitType.${u}`)} />)}</Row>
          <Row label="EmptyState"><div className="flex-1 rounded-box border border-dashed border-line-input"><EmptyState title={t("dev.emptyTitle")} sub={t("dev.emptySub")} /></div></Row>
        </div>
      </ContentBox>

      <ContentBox boxKey="dev.feedback" title={t("dev.feedback")}>
        <Row label="Toast / Confirm / Drawer">
          <Button onClick={() => toast({ text: t("dev.toastText"), undo: () => toast({ text: t("dev.undone") }) })}>{t("dev.showToast")}</Button>
          <Button onClick={() => setConfirm(true)}>{t("dev.showConfirm")}</Button>
          <Button onClick={() => setSideForm(true)}>{t("dev.showSideForm")}</Button>
          <Button onClick={() => setLarge(true)}>{t("dev.showLarge")}</Button>
          <Button onClick={() => setDrawer("loading")}>{t("dev.drawerLoading")}</Button>
          <Button onClick={() => setDrawer("empty")}>{t("dev.drawerEmpty")}</Button>
        </Row>
        <Modal side open={sideForm} onOpenChange={setSideForm} title={t("okrEdit.newKr")} context={t("form.newKr.ctx", { objective: "Grow in DACH" })}
          actions={<><Button onClick={() => setSideForm(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={() => setSideForm(false)}>{t("form.addKr")}</Button></>}>
          <Field label={t("dev.text")}><TextInput value={txt} onChange={(e) => setTxt(e.target.value)} /></Field>
          <ViewSwitch radio label={t("form.kr.metric")} options={[{ value: "a", label: "Option A" }, { value: "b", label: "Option B" }]} value={sel} onChange={setSel} />
        </Modal>
        <Modal size="large" open={large} onOpenChange={setLarge} title={t("tplPick.title")} context={t("tplPick.ctx", { level: t("new.level.objective"), page: t("dev.title") })}
          footerStart={t("dev.text")} actions={<><Button onClick={() => setLarge(false)}>{t("common.cancel")}</Button><Button variant="primary" onClick={() => setLarge(false)}>{t("tplPick.use")}</Button></>}>
          <p className="m-0">{t("dev.text")}</p>
        </Modal>
        <div className="flex flex-col gap-6 py-2">
          <Row label="Stepper"><div className="flex-1"><Stepper steps={["Supports", "Outcome", "Key results", "Work", "Review"]} current={step} onStep={setStep} /></div></Row>
          <Row label="TreeChecklist"><div className="flex-1"><TreeChecklist label={t("tplPick.willCreate")} ticked={ticked} onToggle={(k, on) => setTicked((x) => { const n = new Set(x); if (on) n.add(k); else n.delete(k); return n; })}
            nodes={[{ key: "o", level: "objective", title: "Grow in DACH", children: [{ key: "k1", level: "kr", title: "Revenue in DACH", meta: "Euro (€)", children: [{ key: "i1", level: "initiative", title: "Open a local sales office", children: [] }] }, { key: "k2", level: "kr", title: "New logos in DACH", children: [] }] }]} /></div></Row>
        </div>
        <ConfirmDelete open={confirm} onOpenChange={setConfirm} title={t("dev.confirmTitle")} body={t("dev.confirmBody")} onConfirm={() => toast({ text: t("dev.deleted") })} />
        <DetailDrawer open={!!drawer} onClose={() => setDrawer(null)} loading={drawer === "loading"} item={null} />
      </ContentBox>

      <ContentBox boxKey="dev.overview" title={t("dev.overview")} sub={t("dev.overviewSub")}>
        <div className="flex flex-col gap-6 py-2">
          <div className="grid grid-cols-4 gap-4">{TILES.map((x) => <AnswerTile key={x.id} tile={x} />)}</div>
          <div className="grid grid-cols-2 items-center gap-6">
            <WeekBars label={t("home.confidence")} points={WEEKS} />
            <HealthDonut label={t("home.health")} total={t("home.healthTotal")} slices={[{ key: "on", label: t("okr.status.on_track"), value: 13, tone: "on" }, { key: "risk", label: t("okr.status.at_risk"), value: 6, tone: "risk" }, { key: "off", label: t("okr.status.off_track"), value: 2, tone: "off" }, { key: "ns", label: t("okr.status.none"), value: 1, tone: "ns" }]} />
          </div>
          <Row label="SpreadBand"><SpreadBand label={t("share.history")} points={[{ label: "W46", low: 6, high: 7 }, { label: "W47", low: 5, high: 8 }, { label: "W48", low: 5, high: 6 }, { label: "W49", low: 4, high: 7 }]} /></Row>
          <Row label="ConfidenceRing"><ConfidenceRing value={100} tone="on" size="sm" label={t("home.confidence")} /><ConfidenceRing value={20} tone="risk" label={t("home.confidence")} /><ConfidenceRing value={-40} tone="off" size="lg" label={t("home.confidence")} /><ConfidenceRing value={null} tone="ns" label={t("home.confidence")} /></Row>
          <HeatMap label={t("reports.discipline")} cols={["W47", "W48", "W49", "W50"]} rows={[{ id: "a", label: "Sales & Marketing", cells: [100, 75, 50, 100] }, { id: "b", label: "Finance", cells: [40, null, 100, 80] }]} />
          <div className="grid grid-cols-2 items-start gap-6">
            <TrendLine label={t("okr.trend")} points={TREND} markers={[{ n: 6, label: "Target changed from 75% to 70%" }]} />
            <PillarCard pillar={{ id: "pl", title: "Win mid-market managed services", tone: 1, owner: P1, objectives: [{ id: "o", title: "Grow in DACH", krs: [] }] }} />
          </div>
          <div className="grid grid-cols-2 gap-6">
            <AccuracyScatter label={t("retro.accuracy")} points={[{ id: "a", label: "German revenue", confidence: 7, score: 0.6 }, { id: "b", label: "Median response time", confidence: 8, score: 0.9 }, { id: "c", label: "Regretted attrition", confidence: 6, score: 0.3 }]} />
          </div>
          <div className="grid grid-cols-2 gap-6">
            <MemberRow m={{ person: P1, title: "Sales lead", owns: 2, contributes: 1, due: 1, lead: true }} />
            <FeedItem item={{ id: "f1", krId: "sample", krTitle: "German revenue", author: P1, atLabel: "Wed 9 Dec", valueText: "€2.9m of €4.2m", status: "at_risk", note: "Two deals wait on the partner offer." }} />
          </div>
        </div>
      </ContentBox>

      <ContentBox boxKey="dev.tree" title={t("dev.tree")} sub={t("dev.treeSub")}>
        <DataTable<Sample> label={t("dev.tree")} rows={SAMPLES} rowKey={(r) => r.id} columns={columns}
          tree={{ parent: (r) => (r.id === "s1" || r.id === "s4" ? null : r.id === "s5" ? "s4" : "s1"), collapseLabel: t("common.collapse"), expandLabel: t("common.expand") }} />
      </ContentBox>

      <ListBox boxKey="dev.listbox" title={t("dev.listbox")} sub={t("dev.listboxSub")}
        rows={SAMPLES} columns={columns} rowKey={(r) => r.id} kind="sample"
        search={{ placeholder: t("dev.search"), text: (r) => `${r.name} ${r.owner}` }}
        filters={[{ key: "status", label: t("dev.col.status"), options: STATUSES.map((s) => ({ value: s, label: t(`dev.status.${s}`) })), test: (r, v) => r.status === v }]}
        board={{ columns: STATUSES.map((s) => ({ value: s, label: t(`dev.status.${s}`) })), column: (r) => r.status, card: (r) => <div className="flex flex-col gap-2"><b className="text-sm">{r.name}</b><span className="text-xs text-fg-muted">{r.owner}</span></div> }}
        cards={(r) => <><CardKicker right={status(r.status)}>{r.owner}</CardKicker><CardTitle>{r.name}</CardTitle><CardText>{t("dev.cardText")}</CardText><ProgressBar value={r.progress} status={r.status} width={200} /></>}
        detail={(r) => ({
          kicker: t("dev.sampleKind"), title: r.name, subtitle: r.owner,
          tabs: [
            { id: "details", label: t("dev.tabDetails"), fields: [{ label: t("dev.col.owner"), value: r.owner }, { label: t("dev.col.status"), value: status(r.status) }, { label: t("dev.col.progress"), value: `${r.progress} %` }] },
            { id: "notes", label: t("dev.tabNotes"), content: <EmptyState title={t("dev.emptyTitle")} /> },
          ],
          actions: <><Button>{t("dev.edit")}</Button><Button variant="primary">{t("dev.primary")}</Button></>,
        })} />
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <code className="w-48 shrink-0 text-xs text-fg-muted">{label}</code>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
