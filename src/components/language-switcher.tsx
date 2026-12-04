"use client";

import { useActionState } from "react";
import { Icon } from "@/components/icons";
import { setLanguage } from "@/features/i18n/actions";
import { t, type Lang } from "@/lib/i18n";

const LANGS: Lang[] = ["en", "sw"];
// Each language is named in itself so a visitor can find theirs.
export const LANGUAGE_NAMES: Record<Lang, string> = { en: "English", sw: "Kiswahili" };

// A quiet pill (globe, code, chevron) that opens the two choices. It takes its colour from its surroundings.
export function LanguageSwitcher({ lang }: { lang: Lang }) {
  const [state, action] = useActionState(setLanguage, null);
  return (
    // Keyed by language so the menu closes once the choice is applied.
    <details key={lang} className="relative inline-block self-start justify-self-start">
      <summary
        data-lang-menu
        aria-label={`${t("language.label", lang)}: ${LANGUAGE_NAMES[lang]}`}
        className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-pill border border-current/25 bg-current/10 px-3 text-sm font-medium [&::-webkit-details-marker]:hidden"
      >
        <Icon name="globe" className="size-4" />
        {lang.toUpperCase()}
        <Icon name="chevron" className="size-3.5" />
      </summary>
      <form action={action} role="group" aria-label={t("language.label", lang)} className="lang-menu absolute end-0 top-full z-30 mt-1 grid w-36 gap-1 rounded-2xl border bg-surface p-1 text-text shadow-lg [text-shadow:none]">
        {LANGS.map((l) => (
          <button
            key={l}
            type="submit"
            name="lang"
            value={l}
            lang={l}
            aria-pressed={lang === l}
            className="min-h-11 rounded-xl px-3 text-start text-sm aria-pressed:bg-surface-subtle aria-pressed:font-semibold"
          >
            {LANGUAGE_NAMES[l]}
          </button>
        ))}
        {state && !state.ok && <p role="alert">{state.message}</p>}
      </form>
    </details>
  );
}
