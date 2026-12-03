import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { pathsToSign } from "@/features/profiles/media-paths";
import { getPageRows } from "@/features/profiles/page-rows";
import type { ViewAsRow } from "@/features/view-as/types";

// Always the request's own client (RLS applies); there is no admin fallback.
type Client = SupabaseClient<Database>;
type Bucket = "public-media" | "private-media";

// Stories are short lived, so their links are too.
const SIGNED_URL_SECONDS = { default: 300, story: 120 };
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
    cacheControl: "60",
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
export async function signUrls(
  supabase: Client,
  paths: string[],
  seconds: number = SIGNED_URL_SECONDS.default,
): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  const unique = [...new Set(paths)];
  if (unique.length === 0) return out;
  const { data, error } = await supabase.storage
    .from("private-media")
    .createSignedUrls(unique, seconds);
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
  const isStory = (r: ViewAsRow) => r.content_type === "story";
  const urls = new Map([
    ...(await signUrls(supabase, pathsToSign(rows.filter((r) => !isStory(r))))),
    ...(await signUrls(supabase, pathsToSign(rows.filter(isStory)), SIGNED_URL_SECONDS.story)),
  ]);
  const byItem = new Map<string, string | null>();
  for (const r of rows) {
    const [path] = pathsToSign([r]);
    if (path) byItem.set(r.item_id, urls.get(path) ?? null);
  }
  return byItem;
}

const PAGE = 100;
const MAX_PAGES = 20; // shortcut: sweeps at most 2000 files per call, raise if one owner holds more

async function listAll(supabase: Client, bucket: Bucket, folder: string) {
  const all: { name: string; created_at?: string | null }[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase.storage
      .from(bucket)
      .list(folder, { limit: PAGE, offset: page * PAGE, sortBy: { column: "name", order: "asc" } });
    if (error) return null; // unknown listing: remove nothing
    all.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) break;
  }
  return all;
}

const coverPathOf = (d: unknown): string | null => {
  const p = typeof d === "object" && d !== null ? (d as Record<string, unknown>).cover_image_path : null;
  return typeof p === "string" ? p : null;
};

/**
 * Removes the owner's files in `<profile>/<kind>/` that no row references and that are older than
 * one hour. Gallery, status and story files are in private-media; writing covers are in public-media.
 * Best effort; never throws. Rows are read through getPageRows as the owner, so no table is named here.
 */
export async function removeUnreferenced(
  supabase: Client,
  profileId: string,
  kind: "gallery" | "status" | "story" | "writing",
): Promise<void> {
  try {
    const bucket: Bucket = kind === "writing" ? "public-media" : "private-media";
    const files = await listAll(supabase, bucket, `${profileId}/${kind}`);
    if (!files?.length) return;
    const result = await getPageRows(profileId, profileId);
    if (!result.ok) return; // unknown references: remove nothing
    const referenced = new Set(
      kind === "writing"
        ? result.rows.flatMap((r) => (r.content_type === "writing" ? [coverPathOf(r.details)] : [])).filter(Boolean)
        : pathsToSign(result.rows),
    );
    const cutoff = Date.now() - ORPHAN_MIN_AGE_MS;
    const stale = files
      .filter((f) => f.name && f.created_at && Date.parse(f.created_at) < cutoff)
      .map((f) => `${profileId}/${kind}/${f.name}`)
      .filter((p) => !referenced.has(p));
    await removeFiles(supabase, bucket, stale);
  } catch (e) {
    console.error("removeUnreferenced failed:", e instanceof Error ? e.name : "unknown");
  }
}
