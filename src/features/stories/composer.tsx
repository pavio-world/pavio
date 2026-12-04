"use client";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { UploadForm } from "@/features/content/upload-form";
import { AudienceFields, type AudienceCircle } from "@/features/content/audience-fields";
import { t, type Lang } from "@/lib/i18n";
import { createStory } from "./actions";
import { BACKGROUND_NAMES, DEFAULT_BACKGROUND, backgroundClassOf } from "./background";

const MAX = 280;

export function StoryComposer({ lang, circles }: { lang: Lang; circles: AudienceCircle[] }) {
  const [text, setText] = useState("");
  const [bg, setBg] = useState<string>(DEFAULT_BACKGROUND);
  const left = MAX - [...text].length;

  return (
    <UploadForm action={createStory} kind="story" lang={lang} fileField="photo" fileLabel={t("story.composer.photo", lang)} submitLabel={t("story.composer.post", lang)}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="story-text">{t("story.composer.text", lang)}</Label>
        <textarea
          id="story-text"
          name="text"
          maxLength={MAX}
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-describedby="story-left"
          className={`min-h-24 w-full min-w-0 rounded-xl border border-input p-3 text-base ${backgroundClassOf(bg)}`}
        />
        <p id="story-left" className="text-sm text-text-secondary">
          {t("story.composer.left", lang).replace("{n}", String(left))}
        </p>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium">{t("story.composer.background", lang)}</legend>
        <div className="flex flex-wrap gap-2">
          {BACKGROUND_NAMES.map((n) => (
            <label key={n} className="relative flex size-11 cursor-pointer items-center justify-center">
              <input
                type="radio"
                name="background"
                value={n}
                checked={bg === n}
                onChange={() => setBg(n)}
                className="peer sr-only"
              />
              <span className="sr-only">{t(`story.bg.${n}`, lang)}</span>
              <span
                aria-hidden
                className={`size-9 rounded-full border border-border-input peer-checked:ring-2 peer-checked:ring-brand-blue peer-checked:ring-offset-2 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-blue ${backgroundClassOf(n)}`}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <AudienceFields circles={circles} lang={lang} />
    </UploadForm>
  );
}
