import { t, type Lang } from "@/lib/i18n";
import { storyLabelText } from "@/features/view-as/story-label";
import type { ViewAsRow } from "@/features/view-as/types";
import { backgroundClassOf } from "./background";

type Props = { row: ViewAsRow; lang: Lang; ownerName: string; imageUrl: string | null };

// Pure: reads only text, background and the signed image URL from the row. Text goes in as a plain node.
export function StoryCard({ row, lang, ownerName, imageUrl }: Props) {
  const d = (row.details && typeof row.details === "object" ? row.details : {}) as Record<string, unknown>;
  const text = typeof d.text === "string" && d.text.trim() ? d.text : null;
  const label = storyLabelText(row, lang);
  return (
    <article className={`rounded-xl p-4 ${backgroundClassOf(d.background)}`}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed, short lived URL; no optimiser request
        <img
          src={imageUrl}
          alt={t("story.card.imageAlt", lang).replace("{name}", ownerName)}
          className="mb-3 max-h-[70vh] w-full rounded-lg object-contain"
        />
      ) : null}
      {text ? <p className="whitespace-pre-line break-words">{text}</p> : null}
      {label ? <p className="mt-3 text-sm">{label}</p> : null}
    </article>
  );
}
