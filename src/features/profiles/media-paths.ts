import type { ViewAsRow } from "@/features/view-as/types";

// Paths to sign: `image_path` of the given gallery, status and story rows only, and only three part strings whose middle part is the row's kind.
export function pathsToSign(rows: readonly ViewAsRow[]): string[] {
  const out: string[] = [];
  for (const r of rows) {
    if (r.content_type !== "gallery" && r.content_type !== "status" && r.content_type !== "story") continue;
    const d = r.details;
    if (typeof d !== "object" || d === null) continue;
    const p = (d as Record<string, unknown>).image_path;
    if (typeof p !== "string") continue;
    const parts = p.split("/");
    if (parts.length === 3 && parts.every(Boolean) && parts[1] === r.content_type) out.push(p);
  }
  return out;
}
