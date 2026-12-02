"use client";

import { useRef, useState } from "react";

// Native dialog: Escape closes it, focus is trapped by the browser. Labels come in as props so no catalogue ships to the client.
export function PhotoTileDialog({
  url,
  caption,
  alt,
  closeLabel,
  unavailableLabel,
}: {
  url: string;
  caption: string | null;
  alt: string;
  closeLabel: string;
  unavailableLabel: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-xl bg-surface-subtle p-2 text-center text-sm text-text-secondary">
        {unavailableLabel}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="block aspect-square w-full overflow-hidden rounded-xl bg-surface-subtle focus-visible:outline-2 focus-visible:outline-brand-blue"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- signed private URL must not go through the optimiser */}
        <img
          src={url}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      </button>
      <dialog
        ref={ref}
        // Click on the backdrop (the dialog element itself) closes it.
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close();
        }}
        className="m-auto max-h-[92dvh] max-w-[min(92vw,56rem)] rounded-xl bg-surface p-3 text-text backdrop:bg-black/60"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} decoding="async" className="max-h-[78dvh] w-auto max-w-full rounded-lg object-contain" />
        {caption ? <p className="mt-2 whitespace-pre-line break-words">{caption}</p> : null}
        <form method="dialog" className="mt-2 flex justify-end">
          <button
            type="submit"
            className="min-h-11 rounded-full border border-border-input px-5 focus-visible:outline-2 focus-visible:outline-brand-blue"
          >
            {closeLabel}
          </button>
        </form>
      </dialog>
    </>
  );
}
