"use client";
import { cn } from "./cn";
import { useT } from "./Strings";

/** The steps of a guided form (F23): done steps show ✓, the current one is marked; a click on a step jumps to it. */
export function Stepper({ steps, current, onStep }: { steps: string[]; current: number; onStep?: (i: number) => void }) {
  const t = useT();
  return (
    <ol className="m-0 flex list-none items-center gap-2 p-0" aria-label={t("guided.stepOf", { i: current + 1, n: steps.length, name: steps[current] ?? "" })} data-stepper>
      {steps.map((s, i) => (
        <li key={s} className="flex min-w-0 flex-1 items-center gap-2">
          <button type="button" onClick={() => onStep?.(i)} disabled={!onStep} aria-current={i === current ? "step" : undefined} data-step={s}
            className={cn("flex min-w-0 items-center gap-2 rounded-control text-sm outline-none", i === current ? "font-bold text-fg" : "text-fg-muted")}>
            <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold",
              i < current ? "bg-accent text-on-accent" : i === current ? "border-2 border-accent text-accent" : "border border-line-input text-fg-muted")}>{i < current ? "✓" : i + 1}</span>
            <span className="truncate">{s}</span>
          </button>
          {i < steps.length - 1 && <span className="h-px flex-1 bg-line" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}
