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

// Public columns only. A failure gives an empty map, so names fall back to a placeholder.
export async function getDisplayNames(
  ids: readonly string[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (ids.length === 0) return names;
  const supabase = await createClient();
  // shortcut: .in() puts the ids in the URL, which holds about 150 uuids; chunk the ids or use a function if one page can pass that.
  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name")
    .in("id", [...ids]);
  if (error) {
    logDbError("view-as.names", error);
    return names;
  }
  for (const p of data ?? []) names.set(p.id, p.display_name);
  return names;
}
