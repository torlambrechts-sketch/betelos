"use client";
import { cn } from "./cn";
import { useItemProps } from "./drawer/useItem";

/** The one card grid (templates, board packs, committees). Cards share a frame; content comes from renderCard. */
export function CardGrid<C>({ cards, cardKey, renderCard, label, cols = 3, dataAttr, accent, itemKey, onPick, picked }: {
  cards: C[]; cardKey: (c: C) => string; renderCard: (c: C) => React.ReactNode; label: string; cols?: 2 | 3; dataAttr?: (c: C) => string;
  /** A colour (token) for a strip along the top of the card (prototype type / status colour). */
  accent?: (c: C) => string;
  /** When set, clicking a card opens that item in the drawer and highlights it. */
  itemKey?: (c: C) => string | null;
  /** Instead of the drawer: picking a card (click or Enter) calls onPick, and `picked` marks the chosen one (F23 template picker). */
  onPick?: (c: C) => void; picked?: (c: C) => boolean;
}) {
  const item = useItemProps();
  return (
    <div role="list" aria-label={label} className={cn("grid gap-3 pt-2", cols === 2 ? "grid-cols-2" : "grid-cols-3")}>
      {cards.map((c) => {
        const frame = accent ? { borderTopColor: accent(c) } : undefined;
        const key = itemKey?.(c);
        return (
          <article role="listitem" key={cardKey(c)} data-card={dataAttr?.(c)} {...(key ? item(key, frame) : { style: frame })}
            {...(onPick ? { tabIndex: 0, "aria-selected": picked?.(c) ?? false, onClick: () => onPick(c), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) onPick(c); } } : {})}
            className={cn("flex flex-col gap-2 rounded-box border bg-surface p-4 outline-none", accent && "border-t-4", onPick && "cursor-pointer hover:border-accent", picked?.(c) ? "border-accent bg-selected" : "border-line")}>
            {renderCard(c)}
          </article>
        );
      })}
    </div>
  );
}

/** Card parts: kicker line, title, body text, footer. */
export const CardKicker = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => <span className="flex items-center justify-between gap-2"><span className="kicker">{children}</span>{right}</span>;
export const CardTitle = ({ children }: { children: React.ReactNode }) => <b className="text-base font-semibold text-fg">{children}</b>;
export const CardText = ({ children }: { children: React.ReactNode }) => <p className="m-0 line-clamp-3 text-sm text-fg-2">{children}</p>;
export const CardFooter = ({ children }: { children: React.ReactNode }) => <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">{children}</div>;
