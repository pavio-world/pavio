import { createElement, type ReactNode } from "react";
import type { CardProfile } from "@/features/profiles/card-profiles";
import { flags } from "@/config/flags";
import { isStoryActive } from "@/features/stories/active";
import { StoryCard } from "@/features/stories/story-card";
import { PostCard } from "@/features/content/post-card";
import { PhotoTile } from "@/features/content/photo-tile";
import { UpdateCard } from "@/features/content/update-card";
import { toPhotoTile, toPostCard, toUpdateCard } from "@/features/content/view-models";
import { EndorsementCard } from "@/features/vouches/endorsement-card";
import { Top8Card } from "@/features/vouches/top8-card";
import { toEndorsementCard, toTop8Card } from "@/features/vouches/view-models";
import type { Lang } from "@/lib/i18n";
import { GenericCard } from "./generic-card";
import type { ViewAsRow } from "./types";

// Additive (decision 011): author and subject are optional, so existing callers and renderers are unaffected.
export type RendererProps = {
  row: ViewAsRow;
  lang: Lang;
  authorName: string | null;
  subjectName: string | null;
  author?: CardProfile | null;
  subject?: CardProfile | null;
  imageUrl?: string | null; // signed url for a gallery or status row
  now?: string; // ISO time for the Update's time left
};
export type SectionRenderer = (props: RendererProps) => ReactNode;

export type RegistryKey = "writing" | "gallery" | "status" | "story" | "top8" | "received";
export type Registry = Partial<Record<RegistryKey, SectionRenderer>>;

// Story: with the flag off the row stays on the Generic_Card (req 28.3). With it on, only an active
// row is drawn, as a plain card: no viewer link, no add, delete or viewer list (req 23, 24).
const storyRenderer: SectionRenderer = (props) => {
  if (!flags.stories) return GenericCard(props);
  if (!isStoryActive(props.row.expires_at, props.now ?? new Date().toISOString())) return null;
  return createElement(StoryCard, {
    row: props.row,
    lang: props.lang,
    ownerName: props.authorName ?? "",
    imageUrl: props.imageUrl ?? null,
  });
};

export const RENDERERS: Registry = {
  writing: ({ row, lang }) => createElement(PostCard, { model: toPostCard(row), lang }),
  gallery: ({ row, lang, imageUrl }) => createElement(PhotoTile, { model: toPhotoTile(row, imageUrl ?? null), lang }),
  status: ({ row, lang, imageUrl, now }) =>
    createElement(UpdateCard, { model: toUpdateCard(row, imageUrl ?? null, now ?? new Date().toISOString()), lang }),
  story: storyRenderer,
  top8: ({ row, lang, subject }) => createElement(Top8Card, { model: toTop8Card(row, subject ?? null), lang }),
  received: ({ row, lang, author }) =>
    createElement(EndorsementCard, { model: toEndorsementCard(row, author ?? null), lang }),
};

const CONTENT_KEYS: readonly string[] = ["writing", "gallery", "status", "story"];

export function lookupRenderer(
  section: string,
  contentType: ViewAsRow["content_type"],
  registry: Registry = RENDERERS,
): SectionRenderer {
  let key: RegistryKey | null = null;
  if (section === "top8" || section === "received") key = section;
  else if (section === "content" && contentType && CONTENT_KEYS.includes(contentType))
    key = contentType as RegistryKey;
  return (key && registry[key]) || GenericCard;
}
