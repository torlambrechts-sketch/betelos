"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./Button";
import { useT } from "./Strings";

/**
 * The one modal. `side` opens it as a side-window form (spec v17: 600 px, 12 px from the edges, the page dimmed):
 * a context line over the title, a body that scrolls and the actions pinned at the bottom.
 */
export function Modal({ open, onOpenChange, title, children, actions, side, context, footerStart, wide, size, headerEnd }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children?: React.ReactNode; actions?: React.ReactNode; /** Open as a side-window form. */ side?: boolean; /** Side form: the line above the title, e.g. "New key result · Grow in DACH". */ context?: string; /** Side form: left of the footer (e.g. "Skip one with a reason"). */ footerStart?: React.ReactNode; /** Centred form at the side-window width (600 px), e.g. Ask for help (w-form-help). */ wide?: boolean;
  /** "large": the 1120 px modal (F23 From template): context line over the title, footerStart at the left of the footer. */ size?: "large";
  /** Side form: buttons left of the close button (e.g. Guided's back and next). */ headerEnd?: React.ReactNode }) {
  const t = useT();
  if (side) return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-60 bg-scrim" />
        <Dialog.Content className="fixed inset-y-3 right-3 z-61 flex w-(--size-drawer) flex-col rounded-panel bg-surface shadow-pop" aria-describedby={undefined} data-side-form>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-6">
            <div className="flex min-w-0 flex-col gap-1">
              {context && <span className="kicker" data-side-form-context>{context}</span>}
              <Dialog.Title className="m-0 text-xl font-bold text-fg">{title}</Dialog.Title>
            </div>
            <span className="flex shrink-0 gap-2">{headerEnd}<Dialog.Close className="grid h-9 w-9 shrink-0 place-items-center rounded-control border border-line text-fg-2 outline-none hover:bg-soft" aria-label={t("common.close")}>×</Dialog.Close></span>
          </div>
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5 text-base text-fg-2">{children}</div>
          {(actions || footerStart) && <div className="flex items-center gap-2 border-t border-line px-6 py-4"><span className="mr-auto flex gap-2">{footerStart}</span>{actions}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
  if (size === "large") return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-60 bg-scrim" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-61 flex h-(--size-modal-max) w-(--size-modal-lg) -translate-x-1/2 -translate-y-1/2 flex-col rounded-panel bg-surface shadow-pop" aria-describedby={undefined} data-modal-large>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 pb-4 pt-6">
            <div className="flex min-w-0 flex-col gap-1">
              {context && <span className="kicker">{context}</span>}
              <Dialog.Title className="m-0 text-xl font-bold text-fg">{title}</Dialog.Title>
            </div>
            <Dialog.Close className="grid h-9 w-9 shrink-0 place-items-center rounded-control border border-line text-fg-2 outline-none hover:bg-soft" aria-label={t("common.close")}>×</Dialog.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-4 px-6 py-5 text-base text-fg-2">{children}</div>
          {(actions || footerStart) && <div className="flex items-center gap-2 border-t border-line px-6 py-4"><span className="mr-auto text-sm text-fg-2">{footerStart}</span>{actions}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-60 bg-scrim" />
        <Dialog.Content className={`fixed left-1/2 top-1/2 z-61 flex max-h-(--size-modal-max) ${wide ? "w-(--size-drawer)" : "w-(--size-modal)"} -translate-x-1/2 -translate-y-1/2 flex-col rounded-panel bg-surface shadow-pop`} aria-describedby={undefined}>
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <Dialog.Title className="text-lg font-bold text-fg">{title}</Dialog.Title>
            <Dialog.Close className="grid h-8 w-8 place-items-center rounded-control text-fg-muted hover:bg-soft" aria-label={t("common.close")}>×</Dialog.Close>
          </div>
          {children && <div className="flex flex-col gap-4 overflow-y-auto px-6 py-5 text-base text-fg-2">{children}</div>}
          {actions && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{actions}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Confirm before deleting anything (or, with `confirmLabel`, before another big step such as closing a period). */
export function ConfirmDelete({ open, onOpenChange, title, body, onConfirm, confirmLabel }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; body: string; onConfirm: () => void; confirmLabel?: string }) {
  const t = useT();
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      actions={
        <>
          <Button onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button variant={confirmLabel ? "primary" : "danger"} onClick={() => { onConfirm(); onOpenChange(false); }}>{confirmLabel ?? t("common.delete")}</Button>
        </>
      }
    >
      <p className="m-0">{body}</p>
    </Modal>
  );
}
