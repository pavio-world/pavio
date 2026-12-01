"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { setLanguage } from "@/features/i18n/actions";
import { t, type Lang } from "@/lib/i18n";

const LANGS: Lang[] = ["en", "sw"];
// Each language is named in itself so a visitor can find theirs.
export const LANGUAGE_NAMES: Record<Lang, string> = { en: "English", sw: "Kiswahili" };

export function LanguageSwitcher({ lang }: { lang: Lang }) {
  const [state, action] = useActionState(setLanguage, null);
  return (
    <form action={action} role="group" aria-label={t("language.label", lang)} className="inline-flex gap-1">
      {LANGS.map((l) => (
        <Button
          key={l}
          type="submit"
          name="lang"
          value={l}
          size="sm"
          lang={l}
          variant={lang === l ? "default" : "outline"}
          aria-pressed={lang === l}
          className="min-h-11 min-w-11"
        >
          {LANGUAGE_NAMES[l]}
        </Button>
      ))}
      {state && !state.ok && <p role="alert">{state.message}</p>}
    </form>
  );
}
