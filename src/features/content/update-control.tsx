"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { clearUpdate, saveUpdate } from "./actions";
import { AudienceFields, type AudienceCircle } from "./audience-fields";
import type { TimeLeft } from "./expiry";
import { UpdateCard } from "./update-card";
import { UploadForm } from "./upload-form";

export type CurrentUpdate = {
  id: string;
  text: string;
  emoji: string | null;
  place: string | null;
  left: TimeLeft;
};

const PRESETS = [
  ["24h", "update.preset.24h"],
  ["3d", "update.preset.3d"],
  ["1w", "update.preset.1w"],
  ["2w", "update.preset.2w"],
  ["none", "update.preset.none"],
] as const;

type Props = { lang: Lang; circles: AudienceCircle[]; current: CurrentUpdate | null };

export function UpdateControl({ lang, circles, current }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const form = (
    <UploadForm action={saveUpdate} kind="status" lang={lang} fileField="photo" fileLabel={t("update.photo", lang)} submitLabel={t("common.save", lang)}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="update-text">{t("update.text", lang)}</Label>
        <Input id="update-text" name="text" required maxLength={100} className="min-h-11" />
      </div>
      <div className="flex gap-3">
        <div className="flex w-24 flex-col gap-2">
          <Label htmlFor="update-emoji">{t("update.emoji", lang)}</Label>
          <Input id="update-emoji" name="emoji" maxLength={16} className="min-h-11" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Label htmlFor="update-place">{t("update.place", lang)}</Label>
          <Input id="update-place" name="place" maxLength={80} className="min-h-11" />
        </div>
      </div>
      <AudienceFields circles={circles} lang={lang} />
      <p className="text-sm text-text-secondary">{t("update.audienceNote", lang)}</p>
      <fieldset className="flex flex-col">
        <legend className="mb-1 font-medium">{t("update.expiry", lang)}</legend>
        {PRESETS.map(([v, key]) => (
          <label key={v} className="flex min-h-11 items-center gap-3">
            <input type="radio" name="expiresIn" value={v} defaultChecked={v === "24h"} className="size-5" />
            {t(key, lang)}
          </label>
        ))}
      </fieldset>
    </UploadForm>
  );

  return (
    <section id="update" className="flex flex-col gap-3 scroll-mt-4">
      <h2 className="font-heading text-xl">{t("update.title", lang)}</h2>
      {current ? (
        <>
          <UpdateCard
            lang={lang}
            model={{ text: current.text, emoji: current.emoji, place: current.place, url: null, left: current.left, isOwner: true }}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            className="min-h-11 self-start"
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await clearUpdate();
                if (!r.ok) setError(r.message);
              })
            }
          >
            {t("update.clear", lang)}
          </Button>
          {/* key remounts the closed details after each save */}
          <details key={current.id} className="flex flex-col gap-3">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium">{t("update.setNew", lang)}</summary>
            {form}
          </details>
        </>
      ) : (
        form
      )}
    </section>
  );
}
