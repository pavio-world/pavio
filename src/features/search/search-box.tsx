import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";

type Props = { lang: Lang; defaultValue?: string; compact?: boolean; children?: ReactNode };

// A plain GET form: nothing is sent until the visitor submits.
export function SearchBox({ lang, defaultValue, compact, children }: Props) {
  return (
    <form method="get" action="/search" role="search" className="flex flex-col gap-3">
      <Label htmlFor="search-q" className={compact ? "sr-only" : undefined}>{t("search.q.label", lang)}</Label>
      <div className="flex gap-2">
        <Input
          id="search-q"
          type="search"
          name="q"
          defaultValue={defaultValue}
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
