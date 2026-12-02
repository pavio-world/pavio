import "server-only";
import type { StringKey } from "@/lib/i18n";
import { logDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { viewAsErrorKey } from "./error-key";
import type { ViewAsRow } from "./types";

export type ViewAsResult =
  | { ok: true; rows: ViewAsRow[] }
  | { ok: false; messageKey: StringKey };

// The one read of the preview. The database decides what the stand-in viewer may see.
export async function getViewAsRows(
  ownerId: string,
  viewerId: string | null,
): Promise<ViewAsResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("view_as", {
    p_owner_profile_id: ownerId,
    // shortcut: generated Args types the stand-in viewer as string; the function accepts null for a stranger.
    p_simulated_viewer: viewerId as string,
  });
  if (error) {
    logDbError("view-as.rows", error);
    return { ok: false, messageKey: viewAsErrorKey(error) };
  }
  return { ok: true, rows: data ?? [] };
}
