import type { ReactNode } from "react";
import type { CardProfile } from "@/features/profiles/card-profiles";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import { lookupRenderer } from "./registry";
import type { SectionGroups, ViewAsRow } from "./types";

type SectionKey = "content" | "top8" | "received" | "other";

type Props = {
  groups: SectionGroups;
  profiles: ReadonlyMap<string, CardProfile>;
  lang: Lang;
  sections: readonly SectionKey[];
  showEmpty: boolean;
  headings?: Partial<Record<"top8" | "received", StringKey>>;
  top8Prompt?: ReactNode;
};

export const ENDORSEMENTS_VISIBLE = 6;

const TITLES: Record<SectionKey, StringKey> = {
  content: "viewAs.section.content",
  top8: "viewAs.section.top8",
  received: "viewAs.section.received",
  other: "viewAs.section.other",
};

// Renders exactly the rows given: no count, hint or placeholder for rows the database did not return.
export function SectionList({ groups, profiles, lang, sections, showEmpty, headings, top8Prompt }: Props) {
  const item = (key: SectionKey, row: ViewAsRow) => {
    const render = lookupRenderer(key === "other" ? "other" : row.section, row.content_type);
    const author = row.author_profile_id ? (profiles.get(row.author_profile_id) ?? null) : null;
    const subject = row.subject_profile_id ? (profiles.get(row.subject_profile_id) ?? null) : null;
    return (
      <li key={`${row.section}:${row.item_id}`}>
        {render({
          row,
          lang,
          authorName: author?.displayName ?? null,
          subjectName: subject?.displayName ?? null,
          author,
          subject,
        })}
      </li>
    );
  };

  return (
    <>
      {sections.map((key) => {
        const rows: readonly ViewAsRow[] = groups[key];
        const prompt = key === "top8" && rows.length === 0 ? top8Prompt : null;
        if (rows.length === 0 && !prompt && (!showEmpty || key === "other")) return null;
        const id = `view-as-section-${key}`;
        const title = (key === "top8" || key === "received" ? headings?.[key] : undefined) ?? TITLES[key];
        const capped = key === "received" && rows.length > ENDORSEMENTS_VISIBLE;
        const shown = capped ? rows.slice(0, ENDORSEMENTS_VISIBLE) : rows;
        const rest = capped ? rows.slice(ENDORSEMENTS_VISIBLE) : [];
        return (
          <section key={key} aria-labelledby={id} className="mt-6">
            <h2 id={id} className="font-heading text-xl">{t(title, lang)}</h2>
            {rows.length === 0 ? (
              prompt ?? <p className="mt-2 text-sm text-muted-foreground">{t("viewAs.empty", lang)}</p>
            ) : (
              <>
                <ul className="mt-2 space-y-3">{shown.map((row) => item(key, row))}</ul>
                {rest.length > 0 && (
                  <details className="mt-3">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center text-brand-blue underline underline-offset-4 dark:text-link-on-dark">
                      {t("vouch.showAll", lang)}
                    </summary>
                    <ul className="mt-2 space-y-3">{rest.map((row) => item(key, row))}</ul>
                  </details>
                )}
              </>
            )}
          </section>
        );
      })}
    </>
  );
}
