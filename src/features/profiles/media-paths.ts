import type { ViewAsRow } from "@/features/view-as/types";

// Paths to sign: `image_path` of the given gallery and status rows only, and only three part strings.
export function pathsToSign(rows: readonly ViewAsRow[]): string[] {
  const out: string[] = [];
  for (const r of rows) {
    if (r.content_type !== "gallery" && r.content_type !== "status") continue;
    const d = r.details;
    if (typeof d !== "object" || d === null) continue;
    const p = (d as Record<string, unknown>).image_path;
    if (typeof p === "string" && p.split("/").length === 3 && p.split("/").every(Boolean)) out.push(p);
  }
  return out;
}
