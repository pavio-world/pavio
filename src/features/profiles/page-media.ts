import "server-only";
import { signRowMedia } from "@/features/content/storage";
import { createClient } from "@/lib/supabase/server";
import type { ViewAsRow } from "@/features/view-as/types";

// Signed URLs (300 s) for the gallery and status rows given, signed with the viewer's own session.
// Only rows page_items or view_as returned are passed in, so nothing else can be signed.
export async function signPageMedia(rows: readonly ViewAsRow[]): Promise<Map<string, string | null>> {
  if (rows.length === 0) return new Map();
  return signRowMedia(await createClient(), rows);
}
