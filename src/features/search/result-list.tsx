import type { Lang } from "@/lib/i18n";
import { ResultCard } from "./result-card";
import { toResultCard } from "./result-view-model";
import type { SearchRow } from "./types";

// Rows are shown exactly as the database returned them: no reordering, no dedupe.
export function ResultList({ rows, lang }: { rows: SearchRow[]; lang: Lang }) {
  return (
    <ul className="grid gap-6 lg:grid-cols-2">
      {rows.map((row, i) => (
        <li key={`${row.profile_id}-${i}`} className="relative">
          <ResultCard lang={lang} {...toResultCard(row)} />
        </li>
      ))}
    </ul>
  );
}
