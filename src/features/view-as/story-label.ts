import { t, type Lang } from "@/lib/i18n";
import type { ViewAsRow } from "./types";

// The database decides the label kind; the app only turns it into text.
export function storyLabelText(row: ViewAsRow, lang: Lang): string | null {
  switch (row.story_label_kind) {
    case "member_label":
      return row.story_label_text?.trim() ? row.story_label_text : null;
    case "only_for_you":
      return t("viewAs.story.onlyForYou", lang);
    case "shared_with_you":
      return t("viewAs.story.sharedWithYou", lang);
    default:
      return null;
  }
}
