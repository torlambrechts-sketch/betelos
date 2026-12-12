"use client";
import { useEffect, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import type { NewMenuData } from "@/lib/db/templates";
import { levelChoices, type LevelChoice } from "@/lib/domain/templates";
import type { TemplateLevel } from "@/lib/domain/enums";
import { useT } from "../Strings";
import { cn } from "../cn";
import { Icon } from "../Icon";
import { useItem } from "../drawer/useItem";
import { ObjectiveForm, KrForm } from "../home/OkrEdit";
import { InitiativeForm } from "../strategy/Initiatives";
import type { OkrOptions } from "../home/types";
import { setNewContext, useNewContext } from "./selection";
import { Guided } from "./Guided";
import { FromTemplate, type UseTemplate } from "./FromTemplate";

type Way = "blank" | "guided" | "template";
type Win = { way: Way; choice: LevelChoice; templateId?: string } | { way: "review"; choice: LevelChoice; use: UseTemplate };
const WAYS: { way: Way; key: string }[] = [{ way: "blank", key: "B" }, { way: "guided", key: "G" }, { way: "template", key: "T" }];
const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/**
 * The New button (F23, AC102–AC104): one primary dropdown that creates an objective, key result, initiative or task in three ways.
 * It starts on the level below the selected row or card (Rows and Cards select through the side window, Overview and Columns
 * through setNewContext); N opens it, arrows move, B, G and T pick the way, Escape closes. Greyed levels say why.
 */
export function NewButton({ data, options, page }: { data: NewMenuData; options: OkrOptions; page: string }) {
  const t = useT();
  const { selected } = useItem();
  const picked = useNewContext();
  const [open, setOpen] = useState(false);
  const [win, setWin] = useState<Win | null>(null);
  const { start, levels } = levelChoices(data.rights, data.items, selected ?? picked);
  const [level, setLevel] = useState<TemplateLevel>(start);
  const [col, setCol] = useState<"level" | "way">("level");
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => () => setNewContext(null), []);
  // N opens the menu anywhere on the page, except while typing or with a window open.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.key === "n" || e.key === "N") && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(e.target) && !document.querySelector("[role=dialog]")) { e.preventDefault(); setOpen(true); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const onOpenChange = (o: boolean) => { if (o) { setLevel(start); setCol("level"); } setOpen(o); };
  useEffect(() => { if (open) { setLevel(start); setCol("level"); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const choice = levels.find((l) => l.level === level)!;
  const count = data.library.filter((x) => x.level === level && x.status !== "retired").length;
  const recent = data.recent.map((id) => data.library.find((x) => x.id === id)).filter((x) => x && x.level === level).slice(0, 3);
  const go = (way: Way, templateId?: string) => { if (choice.block) return; setOpen(false); setWin({ way, choice, templateId }); };
  const keys = (e: React.KeyboardEvent) => {
    const i = levels.findIndex((l) => l.level === level);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (col === "level") { const d = e.key === "ArrowDown" ? 1 : -1; setLevel(levels[(i + d + levels.length) % levels.length]!.level); }
      else { const ws = [...menu.current!.querySelectorAll<HTMLElement>("[data-way-item]")]; const at = ws.indexOf(document.activeElement as HTMLElement); ws[(at + (e.key === "ArrowDown" ? 1 : -1) + ws.length) % ws.length]?.focus(); }
    } else if (e.key === "ArrowRight" && col === "level") { e.preventDefault(); setCol("way"); menu.current?.querySelector<HTMLElement>("[data-way-item]")?.focus(); }
    else if (e.key === "ArrowLeft" && col === "way") { e.preventDefault(); setCol("level"); menu.current?.querySelector<HTMLElement>(`[data-level="${level}"]`)?.focus(); }
    else if (!e.metaKey && !e.ctrlKey && !e.altKey) { const w = WAYS.find((x) => x.key === e.key.toUpperCase()); if (w) { e.preventDefault(); go(w.way); } }
  };
  useEffect(() => { if (open && col === "level") menu.current?.querySelector<HTMLElement>(`[data-level="${level}"]`)?.focus(); }, [open, level, col]);

  const where = (l: LevelChoice) => l.where.kind === "company" ? t("new.where.company", { unit: data.rootName }) : l.where.kind === "under" ? t("new.where.under", { title: l.where.title }) : t("new.where.pick");
  const close = () => setWin(null);
  return <>
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger className="flex h-10 items-center gap-2 rounded-control bg-accent px-4 text-sm font-semibold text-on-accent outline-none hover:bg-accent-hover" data-new-button aria-keyshortcuts="N">
        <Icon name="plus" size={16} />{t("new.button")}<Icon name="chevron-down" size={16} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content ref={menu} align="end" sideOffset={6} onKeyDown={keys} aria-label={t("new.menu")} data-new-menu
          className="z-50 grid w-(--size-drawer) grid-cols-2 overflow-hidden rounded-box border border-line bg-surface shadow-pop">
          <div className="flex flex-col gap-1 border-r border-line p-2" role="radiogroup" aria-label={t("new.level")}>
            <p className="kicker m-0 px-2 pb-1 pt-2">{t("new.menu")}</p>
            {levels.map((l) => (
              <button key={l.level} type="button" role="radio" aria-checked={l.level === level} aria-disabled={!!l.block || undefined} data-level={l.level} tabIndex={l.level === level ? 0 : -1}
                onClick={() => { setLevel(l.level); setCol("level"); }} onDoubleClick={() => go("guided")}
                className={cn("flex flex-col items-start gap-1 rounded-control px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent", l.level === level ? "bg-selected" : "hover:bg-soft")}>
                <span className="flex items-center gap-2"><span className="rounded-control bg-soft px-1 text-xs font-bold text-fg-2">{t(`new.tag.${l.level}`)}</span>
                  <b className={cn("text-sm", l.block ? "text-fg-muted" : "text-fg")}>{t(`new.level.${l.level}`)}</b></span>
                <span className="text-xs text-fg-muted" data-why={l.block ? l.level : undefined}>{l.block ? t(l.block) : where(l)}</span>
              </button>
            ))}
            <p className="m-0 mt-auto px-2 pb-1 pt-2 text-xs text-fg-muted">{t("new.keys")}</p>
          </div>
          <div className="flex flex-col gap-1 p-2">
            <p className="kicker m-0 px-2 pb-1 pt-2">{t(`guided.title.${level}`)}</p>
            {WAYS.map((w) => (
              <button key={w.way} type="button" data-way-item data-way={w.way} disabled={!!choice.block} onClick={() => go(w.way)} aria-keyshortcuts={w.key}
                className="flex items-start gap-3 rounded-control px-3 py-2 text-left outline-none hover:bg-soft focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50">
                <span className="flex flex-1 flex-col gap-1"><b className="text-sm text-fg">{t(`new.way.${w.way}`)}</b>
                  <span className="text-xs text-fg-2">{w.way === "template" ? t("new.way.templateHint", { n: count }) : t(`new.way.${w.way}Hint`)}</span></span>
                <kbd className="rounded-control border border-line px-1 text-xs text-fg-muted">{w.key}</kbd>
              </button>
            ))}
            {recent.length > 0 && <p className="kicker m-0 px-2 pb-1 pt-3">{t("new.recent")}</p>}
            {recent.map((x) => <button key={x!.id} type="button" data-way-item data-recent={x!.name} disabled={!!choice.block} onClick={() => go("template", x!.id)}
              className="flex flex-col items-start rounded-control px-3 py-1 text-left outline-none hover:bg-soft focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50">
              <span className="text-sm text-fg">{x!.name}</span><span className="text-xs text-fg-muted">{t(`library.fn.${x!.fn}`)} · {t("tplPick.uses", { n: x!.uses })}</span></button>)}
            <button type="button" data-way-item data-browse disabled={!!choice.block} onClick={() => go("template")}
              className="rounded-control px-3 py-2 text-left text-sm font-semibold text-accent outline-none hover:bg-soft focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50">{t("new.browse")} →</button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    {win?.way === "blank" && win.choice.level === "objective" && <ObjectiveForm open onOpenChange={(o) => !o && close()} options={options} defaultUnitId={data.rights.root.unitId ?? undefined} />}
    {win?.way === "blank" && win.choice.level === "kr" && win.choice.parent && <KrForm open onOpenChange={(o) => !o && close()} objectiveId={win.choice.parent.id} />}
    {win?.way === "blank" && win.choice.level === "initiative" && <InitiativeForm units={options.units} krId={win.choice.parent?.id} onClose={close} />}
    {(win?.way === "guided" || (win?.way === "blank" && (win.choice.level === "task" || (win.choice.level === "kr" && !win.choice.parent))))
      && <Guided level={win.choice.level} parent={win.choice.parent} data={data} options={options} page={page} onClose={close} />}
    {win?.way === "template" && <FromTemplate level={win.choice.level} data={data} where={where(win.choice)} page={page} initialId={win.templateId} onClose={close}
      onUse={(use) => setWin({ way: "review", choice: levels.find((l) => l.level === use.level) ?? win.choice, use })} />}
    {win?.way === "review" && <Guided level={win.use.level} parent={win.choice.parent} data={data} options={options} page={page} initial={win.use.draft} atReview template={win.use.template} onClose={close} />}
  </>;
}
