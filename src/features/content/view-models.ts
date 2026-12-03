import type { ViewAsRow } from "@/features/view-as/types";
import { coverUrl } from "@/lib/supabase/public-media-url";
import { timeLeft, type TimeLeft } from "./expiry";

// Only these `details` keys are ever read.
const str = (row: ViewAsRow, key: "title" | "caption" | "text" | "emoji" | "place" | "cover_image_path") => {
  const d = row.details;
  if (typeof d !== "object" || d === null) return null;
  const v = (d as Record<string, unknown>)[key];
  return typeof v === "string" && v !== "" ? v : null;
};

const EXCERPT_POINTS = 160;

export function excerptOf(body: string | null): string {
  const pts = Array.from(body ?? "");
  if (pts.length <= EXCERPT_POINTS) return pts.join("");
  return pts.slice(0, EXCERPT_POINTS).join("").trimEnd() + "…";
}

export type PostCardModel = {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  coverUrl: string | null;
  href: string;
};

export function toPostCard(row: ViewAsRow): PostCardModel {
  return {
    id: row.item_id,
    title: str(row, "title") ?? "",
    excerpt: excerptOf(row.body),
    date: row.created_at,
    coverUrl: coverUrl(str(row, "cover_image_path")),
    href: `/p/${row.item_id}`,
  };
}

export type PhotoTileModel = { id: string; caption: string | null; url: string | null };

export function toPhotoTile(row: ViewAsRow, url: string | null): PhotoTileModel {
  return { id: row.item_id, caption: str(row, "caption"), url };
}

export type UpdateCardModel = {
  text: string;
  emoji: string | null;
  place: string | null;
  url: string | null;
  left: TimeLeft;
  isOwner: boolean;
};

export function toUpdateCard(row: ViewAsRow, url: string | null, now: string): UpdateCardModel {
  const isOwner = row.audience !== null;
  return {
    text: str(row, "text") ?? "",
    emoji: str(row, "emoji"),
    place: str(row, "place"),
    url,
    left: isOwner ? timeLeft(row.expires_at, now) : { kind: "none" },
    isOwner,
  };
}
