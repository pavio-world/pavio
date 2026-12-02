import type { Lang } from "@/lib/i18n";
import type { ViewAsRow } from "./types";

const DETAIL_KEY = { writing: "title", gallery: "caption", status: "text", story: "text" } as const;

// Reads an allow list only, never the whole `details`, so no storage path or raw JSON reaches the page.
function source(row: ViewAsRow): unknown {
  if (row.section === "content" && row.content_type && row.content_type in DETAIL_KEY) {
    const d = row.details;
    const key = DETAIL_KEY[row.content_type as keyof typeof DETAIL_KEY];
    return d && typeof d === "object" ? (d as Record<string, unknown>)[key] : null;
  }
  return row.body;
}

export function excerptOf(row: ViewAsRow, max = 140): string | null {
  const v = source(row);
  if (typeof v !== "string" || !v.trim()) return null;
  const chars = Array.from(v);
  return chars.length > max ? chars.slice(0, max).join("") + "…" : v;
}

export function formatCardDate(iso: string, lang: Lang): string {
  // shortcut: one fixed zone because no per user time zone is stored; upgrade when profiles get a time zone.
  return new Intl.DateTimeFormat(lang === "sw" ? "sw-KE" : "en-GB", {
    dateStyle: "medium",
    timeZone: "Africa/Nairobi",
  }).format(new Date(iso));
}
