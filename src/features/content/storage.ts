import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { pathsToSign } from "@/features/profiles/media-paths";
import type { ViewAsRow } from "@/features/view-as/types";

// Always the request's own client (RLS applies); there is no admin fallback.
type Client = SupabaseClient<Database>;
type Bucket = "public-media" | "private-media";

const SIGNED_URL_SECONDS = 300;
const ORPHAN_MIN_AGE_MS = 60 * 60 * 1000;

export async function uploadImage(
  supabase: Client,
  bucket: Bucket,
  path: string,
  data: Buffer,
): Promise<boolean> {
  const { error } = await supabase.storage.from(bucket).upload(path, data, {
    upsert: false,
    contentType: "image/webp",
    cacheControl: "300",
  });
  if (error) {
    console.error("storage upload failed:", error.name);
    return false;
  }
  return true;
}

/** Best effort: a failed removal is logged by name and left for removeUnreferenced. */
export async function removeFiles(supabase: Client, bucket: Bucket, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) console.error("storage remove failed:", error.name);
}

/** public-media only. */
export function publicUrl(supabase: Client, path: string): string {
  return supabase.storage.from("public-media").getPublicUrl(path).data.publicUrl;
}

/** One call, private-media. A path the viewer cannot read maps to null. */
export async function signUrls(supabase: Client, paths: string[]): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  const unique = [...new Set(paths)];
  if (unique.length === 0) return out;
  const { data, error } = await supabase.storage
    .from("private-media")
    .createSignedUrls(unique, SIGNED_URL_SECONDS);
  if (error || !data) {
    if (error) console.error("storage sign failed:", error.name);
    for (const p of unique) out.set(p, null);
    return out;
  }
  for (const item of data) {
    if (item.path) out.set(item.path, item.error ? null : item.signedUrl);
  }
  for (const p of unique) if (!out.has(p)) out.set(p, null);
  return out;
}

/** Signed URLs for exactly the rows given, keyed by item id. Used by the page and the preview. */
export async function signRowMedia(
  supabase: Client,
  rows: readonly ViewAsRow[],
): Promise<Map<string, string | null>> {
  const urls = await signUrls(supabase, pathsToSign(rows));
  const byItem = new Map<string, string | null>();
  for (const r of rows) {
    const [path] = pathsToSign([r]);
    if (path) byItem.set(r.item_id, urls.get(path) ?? null);
  }
  return byItem;
}

/**
 * Removes the owner's files in `<profile>/<kind>/` that no row references and that are older than
 * one hour. Best effort; never throws. Rows are read through page_items as the owner, so no
 * table is named here.
 */
export async function removeUnreferenced(
  supabase: Client,
  profileId: string,
  kind: "gallery" | "status",
): Promise<void> {
  try {
    const { data: files, error } = await supabase.storage
      .from("private-media")
      .list(`${profileId}/${kind}`, { limit: 100 });
    if (error || !files?.length) return;
    const { data: rows, error: rowsError } = await supabase.rpc("page_items", {
      p_owner: profileId,
      p_viewer: profileId,
    });
    if (rowsError) return; // unknown references: remove nothing
    const referenced = new Set(pathsToSign((rows ?? []) as ViewAsRow[]));
    const cutoff = Date.now() - ORPHAN_MIN_AGE_MS;
    const stale = files
      .filter((f) => f.name && f.created_at && Date.parse(f.created_at) < cutoff)
      .map((f) => `${profileId}/${kind}/${f.name}`)
      .filter((p) => !referenced.has(p));
    await removeFiles(supabase, "private-media", stale);
  } catch (e) {
    console.error("removeUnreferenced failed:", e instanceof Error ? e.name : "unknown");
  }
}
