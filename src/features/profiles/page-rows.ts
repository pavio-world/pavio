import "server-only";
import { logDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type { ViewAsRow } from "@/features/view-as/types";

export type PageRowsResult = { ok: true; rows: ViewAsRow[] } | { ok: false };

// The only caller of page_items. The database decides which rows the viewer may see.
// With { prefetch: true } nothing is read, so a link prefetch never runs a query.
export async function getPageRows(
  ownerId: string,
  viewerId: string | null,
  options?: { prefetch?: boolean },
): Promise<PageRowsResult> {
  if (options?.prefetch) return { ok: true, rows: [] };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("page_items", {
    p_owner: ownerId,
    // shortcut: generated Args types the viewer as string; the function accepts null for a signed out visitor.
    p_viewer: viewerId as string,
  });
  if (error) {
    logDbError("profile.rows", error);
    return { ok: false };
  }
  return { ok: true, rows: (data ?? []) as ViewAsRow[] };
}
