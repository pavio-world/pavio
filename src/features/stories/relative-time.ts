import { t, type Lang } from "@/lib/i18n";
// shortcut: stories live 24 h, so only minutes and hours are needed; the title carries the Nairobi date and time.
export function relativeStoryTime(iso: string, now: string, lang: Lang): string {
  const mins = Math.floor((Date.parse(now) - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(mins) || mins < 1) return t("story.viewer.justNow", lang);
  const f = new Intl.RelativeTimeFormat(lang === "sw" ? "sw-KE" : "en-GB", { numeric: "always" });
  return mins < 60 ? f.format(-mins, "minute") : f.format(-Math.floor(mins / 60), "hour");
}
