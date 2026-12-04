import { avatarUrl } from "@/lib/supabase/public-media-url";
import type { SearchRow } from "./types";

const MAX_TAGS = 5;
const EXCERPT_LENGTH = 120;

export type ResultCardModel = {
  href: string;
  displayName: string;
  handle: string;
  dotColour: SearchRow["dot_colour"];
  typeKey: "search.card.person" | "search.card.business";
  tags: string[];
  moreTags: number;
  meta: string | null;
  bio: string | null;
  searchTrust: number;
  photo?: string; // public URL; absent when the profile has no photo
  online?: boolean; // shows the green dot. Nothing sets it yet: Pavio has no presence tracking.
};

export function excerptOf(bio: string | null): string | null {
  const text = (bio ?? "").replace(/\s+/g, " ").trim();
  if (text === "") return null;
  const points = Array.from(text);
  return points.length > EXCERPT_LENGTH ? `${points.slice(0, EXCERPT_LENGTH).join("")}…` : text;
}

export function toResultCard(row: SearchRow): ResultCardModel {
  const tags = row.what_i_do ?? [];
  const photo = avatarUrl(row.avatar_path);
  return {
    ...(photo && { photo }),
    href: `/${encodeURIComponent(row.handle)}`,
    displayName: row.display_name,
    handle: row.handle,
    dotColour: row.dot_colour,
    typeKey: row.type === "business" ? "search.card.business" : "search.card.person",
    tags: tags.slice(0, MAX_TAGS),
    moreTags: Math.max(0, tags.length - MAX_TAGS),
    meta: [row.category, row.city].filter((p) => p && p.trim() !== "").join(" · ") || null,
    bio: excerptOf(row.bio),
    searchTrust: row.search_trust,
  };
}
