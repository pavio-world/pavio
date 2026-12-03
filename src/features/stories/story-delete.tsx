"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { t, type Lang } from "@/lib/i18n";
import { deleteStory } from "./actions";

type Props = { id: string; returnHref: string; lang: Lang };

/** Owner only. The server action re-checks ownership; this only hides the button. */
export function StoryDelete({ id, returnHref, lang }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-11 items-center rounded-full px-3 text-white underline hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
      >
        {t("story.delete", lang)}
      </button>
      {error && <p role="alert" className="text-sm">{error}</p>}
      <ConfirmDialog
        open={confirming}
        title={t("story.delete", lang)}
        body={t("story.deleteConfirm", lang)}
        confirmText={t("story.delete", lang)}
        cancelText={t("common.cancel", lang)}
        onConfirm={() => {
          setConfirming(false);
          start(async () => {
            setError(null);
            const r = await deleteStory({ id });
            if (r.ok) router.push(returnHref);
            else setError(r.message);
          });
        }}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
