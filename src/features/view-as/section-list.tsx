import { t, type Lang } from "@/lib/i18n";
import { lookupRenderer } from "./registry";
import type { SectionGroups, ViewAsRow } from "./types";

type Props = { groups: SectionGroups; names: ReadonlyMap<string, string>; lang: Lang };

const SECTIONS = [
  ["content", "viewAs.section.content"],
  ["top8", "viewAs.section.top8"],
  ["received", "viewAs.section.received"],
  ["other", "viewAs.section.other"],
] as const;

// Renders exactly the rows given: no count, hint or placeholder for rows the database did not return.
export function SectionList({ groups, names, lang }: Props) {
  return (
    <>
      {SECTIONS.map(([key, title]) => {
        const rows: readonly ViewAsRow[] = groups[key];
        if (key === "other" && rows.length === 0) return null;
        const id = `view-as-section-${key}`;
        return (
          <section key={key} aria-labelledby={id} className="mt-6">
            <h2 id={id} className="font-heading text-xl">{t(title, lang)}</h2>
            {rows.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">{t("viewAs.empty", lang)}</p>
            ) : (
              <ul className="mt-2 space-y-3">
                {rows.map((row) => {
                  const render = lookupRenderer(key === "other" ? "other" : row.section, row.content_type);
                  return (
                    <li key={`${row.section}:${row.item_id}`}>
                      {render({
                        row,
                        lang,
                        authorName: row.author_profile_id ? (names.get(row.author_profile_id) ?? null) : null,
                        subjectName: row.subject_profile_id ? (names.get(row.subject_profile_id) ?? null) : null,
                      })}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
