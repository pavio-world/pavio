import { createElement, type ReactNode } from "react";
import type { CardProfile } from "@/features/profiles/card-profiles";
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
};
export type SectionRenderer = (props: RendererProps) => ReactNode;

export type RegistryKey = "writing" | "gallery" | "status" | "story" | "top8" | "received";
export type Registry = Partial<Record<RegistryKey, SectionRenderer>>;

// Only the two vouch sections have renderers; the Generic_Card covers every other key.
export const RENDERERS: Registry = {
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
