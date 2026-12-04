"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import { writeThemeCookie } from "@/features/theme/theme";

const OPTIONS: { mode: "light" | "dark"; label: StringKey; icon: "sun" | "moon" }[] = [
  { mode: "light", label: "theme.light", icon: "sun" },
  { mode: "dark", label: "theme.dark", icon: "moon" },
];

// What is on screen now. A first visit follows the device (THEME_SCRIPT), so this also reflects that.
const readShown = () => (document.documentElement.classList.contains("dark") ? "dark" : "light");

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};

// A quiet sun and moon switch. It takes its colour from its surroundings, like the language pill.
export function ThemeToggle({ lang }: { lang: Lang }) {
  // The server snapshot is "light", so hydration matches and the real value shows right after.
  const shown = useSyncExternalStore(subscribe, readShown, () => "light" as const);

  function choose(next: "light" | "dark") {
    writeThemeCookie(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    listeners.forEach((cb) => cb());
  }

  return (
    <div role="group" aria-label={t("theme.label", lang)} className="inline-flex self-start justify-self-start rounded-pill border border-current/25 bg-current/10">
      {OPTIONS.map((o) => (
        <button
          key={o.mode}
          type="button"
          aria-label={t(o.label, lang)}
          title={t(o.label, lang)}
          aria-pressed={shown === o.mode}
          onClick={() => choose(o.mode)}
          className="grid size-11 cursor-pointer place-items-center rounded-full opacity-80 aria-pressed:bg-black/20 aria-pressed:opacity-100"
        >
          <Icon name={o.icon} className="size-5" />
        </button>
      ))}
    </div>
  );
}
