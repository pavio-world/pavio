import { t, type Lang } from "@/lib/i18n";
import { excerptOf, formatCardDate } from "./excerpt";
import { storyLabelText } from "./story-label";
import type { ViewAsRow } from "./types";

type Props = { row: ViewAsRow; lang: Lang; authorName: string | null; subjectName: string | null };

function typeKey(row: ViewAsRow) {
  if (row.section === "top8") return "viewAs.type.top8" as const;
  if (row.section === "received") return "viewAs.type.received" as const;
  switch (row.section === "content" ? row.content_type : null) {
    case "writing": return "viewAs.type.writing" as const;
    case "gallery": return "viewAs.type.gallery" as const;
    case "status": return "viewAs.type.status" as const;
    case "story": return "viewAs.type.story" as const;
    default: return "viewAs.type.other" as const;
  }
}

// Fallback renderer for every row: plain text only, never a storage path, raw details or audience.
export function GenericCard({ row, lang, authorName, subjectName }: Props) {
  const unknown = t("viewAs.card.unknownName", lang);
  const who =
    row.section === "top8"
      ? `${t("viewAs.card.about", lang)} ${subjectName ?? unknown}`
      : row.section === "received"
        ? `${t("viewAs.card.from", lang)} ${authorName ?? unknown}`
        : null;
  const excerpt = excerptOf(row);
  const label = storyLabelText(row, lang);
  return (
    <article className="rounded-lg border p-4">
      <header className="flex items-center justify-between gap-2 text-sm">
        <span className="font-medium">{t(typeKey(row), lang)}</span>
        <time dateTime={row.created_at}>{formatCardDate(row.created_at, lang)}</time>
      </header>
      {who ? <p className="mt-1 text-sm">{who}</p> : null}
      {excerpt ? <p className="mt-2 whitespace-pre-line break-words">{excerpt}</p> : null}
      {label ? <p className="mt-2 text-sm">{label}</p> : null}
    </article>
  );
}
