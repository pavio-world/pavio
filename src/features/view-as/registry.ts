import type { ReactNode } from "react";
import type { Lang } from "@/lib/i18n";
import { GenericCard } from "./generic-card";
import type { ViewAsRow } from "./types";

// shortcut: RendererProps carries only row, language and two names; extend it additively when the first image renderer arrives.
export type RendererProps = {
  row: ViewAsRow;
  lang: Lang;
  authorName: string | null;
  subjectName: string | null;
};
export type SectionRenderer = (props: RendererProps) => ReactNode;

export type RegistryKey = "writing" | "gallery" | "status" | "story" | "top8" | "received";
export type Registry = Partial<Record<RegistryKey, SectionRenderer>>;

// Spec 03 registers nothing; the Generic_Card covers every key.
export const RENDERERS: Registry = {};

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
