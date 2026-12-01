import type { SectionGroups, ViewAsRow } from "./types";

// One pass; no row is dropped, changed or reordered (the database orders them).
export function groupRows(rows: readonly ViewAsRow[]): SectionGroups {
  const groups: SectionGroups = { content: [], top8: [], received: [], other: [] };
  for (const row of rows) {
    const key =
      row.section === "content" || row.section === "top8" || row.section === "received"
        ? row.section
        : "other";
    groups[key].push(row);
  }
  return groups;
}
