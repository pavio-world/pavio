"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import { parseThemeMode, THEME_COOKIE, type ThemeMode, writeThemeCookie } from "@/features/theme/theme";

const OPTIONS: { mode: ThemeMode; label: StringKey }[] = [
  { mode: "light", label: "theme.light" },
  { mode: "dark", label: "theme.dark" },
  { mode: "system", label: "theme.system" },
];

function readMode(): ThemeMode {
  const m = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`));
  return parseThemeMode(m?.[1]);
}

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

export function ThemeToggle({ lang }: { lang: Lang }) {
  // The server snapshot is "system", so hydration matches and the cookie value shows right after.
  const mode = useSyncExternalStore(subscribe, readMode, () => "system" as ThemeMode);

  function choose(next: ThemeMode) {
    writeThemeCookie(next);
    const dark = next === "dark" || (next === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    listeners.forEach((cb) => cb());
  }

  return (
    <div role="group" aria-label={t("theme.label", lang)} className="inline-flex gap-1">
      {OPTIONS.map((o) => (
        <Button
          key={o.mode}
          type="button"
          size="sm"
          variant={mode === o.mode ? "default" : "outline"}
          aria-pressed={mode === o.mode}
          className="min-h-11 min-w-11"
          onClick={() => choose(o.mode)}
        >
          {t(o.label, lang)}
        </Button>
      ))}
    </div>
  );
}
