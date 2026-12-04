import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";

// `pill` is the landing page's header search: its value is the placeholder.
type Props = { lang: Lang; defaultValue?: string; compact?: boolean; pill?: string; children?: ReactNode };

// A plain GET form: nothing is sent until the visitor submits.
export function SearchBox({ lang, defaultValue, compact, pill, children }: Props) {
  if (pill) {
    return (
      <form method="get" action="/search" role="search" className="pvl-search">
        <button type="submit" aria-label={t("search.submit", lang)}>
          <Icon name="search" />
        </button>
        <input type="search" name="q" aria-label={t("search.q.label", lang)} placeholder={pill} enterKeyHint="search" autoComplete="off" maxLength={100} />
      </form>
    );
  }
  return (
    <form method="get" action="/search" role="search" className="flex flex-col gap-3">
      <Label htmlFor="search-q" className={compact ? "sr-only" : undefined}>{t("search.q.label", lang)}</Label>
      <div className="flex gap-2">
        <Input
          id="search-q"
          type="search"
          name="q"
          defaultValue={defaultValue}
          placeholder={compact ? t("search.q.label", lang) : undefined}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={100}
        />
        <Button type="submit" variant={compact ? "outline" : "default"} className="min-h-11 min-w-11">
          {t("search.submit", lang)}
        </Button>
      </div>
      {children}
    </form>
  );
}
