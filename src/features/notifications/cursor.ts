import { uuidSchema } from "@/lib/validation";

export type Cursor = { createdAt: string; id: string };

// Strict on purpose: this text is placed into a PostgREST filter string.
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

export function parseCursor(raw: string | string[] | undefined): Cursor | null {
  if (typeof raw !== "string") return null;
  const parts = raw.split(",");
  if (parts.length !== 2) return null;
  const [createdAt, id] = parts;
  if (!TIMESTAMP.test(createdAt) || !uuidSchema.safeParse(id).success) return null;
  return { createdAt, id };
}

// Keeps the raw microsecond string; a Date would cut it to milliseconds.
export function cursorOf(row: { created_at: string; id: string }): string {
  return `${row.created_at},${row.id}`;
}

export function cursorFilter(c: Cursor): string {
  return `created_at.lt.${c.createdAt},and(created_at.eq.${c.createdAt},id.lt.${c.id})`;
}
