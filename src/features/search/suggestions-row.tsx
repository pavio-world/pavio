import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { SUGGESTION_WORDS, suggestionHref } from "./suggestions";
// The label is translated; the target always carries the English word.
export function SuggestionsRow({ lang }: { lang: Lang }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{t("search.suggestions.title", lang)}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {SUGGESTION_WORDS.map((word) => (
          <li key={word}>
            <Link
              href={suggestionHref(word)}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-pill border border-border px-4 text-sm"
            >
              {t(`search.suggest.${word}`, lang)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
