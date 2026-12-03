import { BADGE_CAP } from "./constants";

type Lang = "en" | "sw";

const locale = (lang: Lang) => (lang === "sw" ? "sw-KE" : "en-GB");

// shortcut: fixed Nairobi zone, no per user time zone is stored; upgrade when one is.
export function formatWhen(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  }).format(new Date(iso));
}

// A calendar date, not an instant: UTC keeps it from shifting.
export function formatWeekDate(date: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export function badgeOf(n: number | null): string | null {
  if (!n || n < 1) return null;
  return n > BADGE_CAP ? `${BADGE_CAP}+` : String(n);
}

export function fillVars(text: string, vars: { n?: number; start?: string; end?: string }): string {
  return text
    .replaceAll("{n}", vars.n === undefined ? "{n}" : String(vars.n))
    .replaceAll("{start}", vars.start ?? "{start}")
    .replaceAll("{end}", vars.end ?? "{end}");
}
