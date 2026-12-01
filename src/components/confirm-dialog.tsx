"use client";

import { useEffect, useId, useRef } from "react";

type Props = {
  open: boolean;
  title: string;
  body: string;
  confirmText: string;
  cancelText: string;
  onConfirm: () => void;
  onCancel: () => void;
};

// Native modal dialog: the browser handles the focus trap, Escape and returning focus to the opener.
export function ConfirmDialog({ open, title, body, confirmText, cancelText, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-b`}
      onClose={() => {
        const d = ref.current;
        if (!d) return;
        const confirmed = d.returnValue === "confirm";
        d.returnValue = "";
        if (confirmed) onConfirm();
        else onCancel();
      }}
      className="m-auto w-[min(92vw,26rem)] rounded-card border bg-background p-5 text-foreground backdrop:bg-black/50 open:flex open:flex-col open:gap-3 [&:modal]:overscroll-contain"
    >
      <h1 id={`${id}-t`} className="text-lg font-semibold">{title}</h1>
      <p id={`${id}-b`} className="text-sm">{body}</p>
      <form method="dialog" className="flex justify-end gap-2">
        <button type="submit" value="cancel" autoFocus className="min-h-11 rounded-pill border px-4">{cancelText}</button>
        <button type="submit" value="confirm" className="min-h-11 rounded-pill bg-primary px-4 text-primary-foreground">{confirmText}</button>
      </form>
    </dialog>
  );
}
