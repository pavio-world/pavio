export const MIN_LENGTH = 2;
const MAX_CODE_POINTS = 100;

// No lowercasing: the database function lowercases.
export function normaliseQuery(raw: string): string {
  const collapsed = raw.replace(/\s+/gu, " ").replace(/\p{Cc}/gu, "").trim();
  return Array.from(collapsed).slice(0, MAX_CODE_POINTS).join("").trimEnd();
}

// Same rule as the SQL `length(replace(v_query, ' ', '')) < 2`, in code points.
export function hasMinLength(q: string): boolean {
  return Array.from(q.replaceAll(" ", "")).length >= MIN_LENGTH;
}
