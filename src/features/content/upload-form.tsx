"use client";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { downscaleImage } from "./client-resize";
import type { ImageKind } from "./image";

type ActionResult = { ok: true } | { ok: false; message: string } | void | undefined;

type Props = {
  action: (fd: FormData) => Promise<ActionResult>;
  kind: ImageKind;
  lang: Lang;
  submitLabel: string;
  /** Name of the file field the server action reads. */
  fileField?: string;
  fileLabel?: string;
  fileRequired?: boolean;
  /** Other fields of the same form (text, audience). */
  children?: ReactNode;
};

export function UploadForm({ action, kind, lang, submitLabel, fileField = "file", fileLabel, fileRequired = false, children }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={form}
      className="flex min-w-0 flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const fd = new FormData(e.currentTarget);
        start(async () => {
          setError(null);
          const picked = fd.get(fileField);
          if (picked instanceof File && picked.size > 0) {
            const r = await downscaleImage(picked, kind);
            if (!r.ok) return setError(t(`content.error.${r.reason}`, lang));
            fd.set(fileField, r.file, "image");
          } else {
            fd.delete(fileField);
          }
          const res = await action(fd);
          if (res && !res.ok) setError(res.message);
          else form.current?.reset();
        });
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`upload-${fileField}`}>{fileLabel ?? t("upload.choose", lang)}</Label>
        <input
          id={`upload-${fileField}`}
          type="file"
          name={fileField}
          accept="image/jpeg,image/png,image/webp"
          required={fileRequired}
          className="min-h-11 w-full min-w-0 text-base"
        />
      </div>
      {children}
      {pending && <progress aria-label={t("upload.uploading", lang)} className="w-full" />}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("upload.uploading", lang) : submitLabel}
      </Button>
    </form>
  );
}
