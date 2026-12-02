"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { deletePhoto, updatePhoto } from "./actions";
import { AudienceFields, type AudienceCircle } from "./audience-fields";

type Props = {
  lang: Lang;
  id: string;
  caption: string;
  circles: AudienceCircle[];
  initial: { audience: "public" | "connections" | "circles"; circleIds: string[] };
};

/** Caption and audience editing plus delete for one photo. */
export function PhotoControls({ lang, id, caption, circles, initial }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const run = (job: () => Promise<{ ok: true } | { ok: false; message: string }>) =>
    start(async () => {
      setError(null);
      const r = await job();
      if (r.ok) router.refresh();
      else setError(r.message);
    });

  return (
    <div className="flex flex-col gap-4 pt-3">
      <form
        className="flex min-w-0 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          const fd = new FormData(e.currentTarget);
          run(() => updatePhoto(fd));
        }}
      >
        <input type="hidden" name="id" value={id} />
        <div className="flex flex-col gap-2">
          <Label htmlFor={`caption-${id}`}>{t("gallery.caption", lang)}</Label>
          <Input id={`caption-${id}`} name="caption" maxLength={500} defaultValue={caption} className="min-h-11" />
        </div>
        <AudienceFields circles={circles} lang={lang} initial={initial} />
        <Button type="submit" disabled={pending} className="min-h-11 self-start">
          {t("post.save", lang)}
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="button" variant="outline" disabled={pending} className="min-h-11 self-start" onClick={() => setConfirming(true)}>
        {t("gallery.delete", lang)}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={t("gallery.delete", lang)}
        body={t("gallery.deleteConfirm", lang)}
        confirmText={t("gallery.delete", lang)}
        cancelText={t("common.cancel", lang)}
        onConfirm={() => {
          setConfirming(false);
          run(() => deletePhoto({ id }));
        }}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
