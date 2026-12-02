import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
// The only file that names `content_items` for reads. Granted columns only (never `audience`).
// RLS and can_view decide what comes back. Reads throw on a database error; the route logs the code.
// No read of item_circles, circles.private_name or member labels.
export const PHOTOS_PER_PAGE = 24;
type Details = Record<string, unknown>;
const details = (d: unknown): Details => (typeof d === "object" && d !== null && !Array.isArray(d) ? (d as Details) : {});
const text = (d: Details, k: string): string | null => (typeof d[k] === "string" && d[k] !== "" ? (d[k] as string) : null);
export type PostRecord = {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  coverImagePath: string | null;
  createdAt: string;
};
type PostRow = { id: string; owner_profile_id: string; details: unknown; created_at: string };
const toPost = (r: PostRow): PostRecord => {
  const d = details(r.details);
  return {
    id: r.id,
    ownerId: r.owner_profile_id,
    title: text(d, "title") ?? "",
    body: text(d, "body") ?? "",
    coverImagePath: text(d, "cover_image_path"),
    createdAt: r.created_at,
  };
};
const POST_COLUMNS = "id, owner_profile_id, details, created_at";
// Null for a missing, non writing or hidden item alike.
export async function getPostById(id: string): Promise<PostRecord | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content_items")
    .select(POST_COLUMNS)
    .eq("id", id)
    .eq("content_type", "writing")
    .maybeSingle();
  if (error) throw error;
  return data ? toPost(data) : null;
}
export async function getMyPostForEdit(id: string, acting: string): Promise<PostRecord | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content_items")
    .select(POST_COLUMNS)
    .eq("id", id)
    .eq("content_type", "writing")
    .eq("owner_profile_id", acting)
    .maybeSingle();
  if (error) throw error;
  return data ? toPost(data) : null;
}
export type MyPhoto = { id: string; caption: string | null; imagePath: string | null; createdAt: string };
export async function getMyPhotos(acting: string, page = 1): Promise<MyPhoto[]> {
  const from = (Math.max(1, Math.floor(page)) - 1) * PHOTOS_PER_PAGE;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content_items")
    .select("id, details, created_at")
    .eq("owner_profile_id", acting)
    .eq("content_type", "gallery")
    .order("created_at", { ascending: false })
    .range(from, from + PHOTOS_PER_PAGE - 1);
  if (error) throw error;
  return (data ?? []).map((r) => {
    const d = details(r.details);
    return { id: r.id, caption: text(d, "caption"), imagePath: text(d, "image_path"), createdAt: r.created_at };
  });
}
// Null for a missing, non gallery or not owned item alike.
export async function getMyPhotoForEdit(id: string, acting: string): Promise<MyPhoto | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content_items")
    .select("id, details, created_at")
    .eq("id", id)
    .eq("content_type", "gallery")
    .eq("owner_profile_id", acting)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const d = details(data.details);
  return { id: data.id, caption: text(d, "caption"), imagePath: text(d, "image_path"), createdAt: data.created_at };
}
export type MyStatus = {
  id: string;
  text: string;
  emoji: string | null;
  place: string | null;
  imagePath: string | null;
  expiresAt: string | null;
  createdAt: string;
};
export async function getMyStatus(acting: string): Promise<MyStatus | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content_items")
    .select("id, details, expires_at, created_at")
    .eq("owner_profile_id", acting)
    .eq("content_type", "status")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const d = details(data.details);
  return {
    id: data.id,
    text: text(d, "text") ?? "",
    emoji: text(d, "emoji"),
    place: text(d, "place"),
    imagePath: text(d, "image_path"),
    expiresAt: data.expires_at,
    createdAt: data.created_at,
  };
}
export type PhotoAudience = { audience: Database["public"]["Enums"]["audience"]; circleIds: string[] };
// One item_audience call per id, in parallel. Items the caller does not own are absent from the map.
export async function getPhotoAudiences(ids: string[]): Promise<Map<string, PhotoAudience>> {
  const supabase = await createClient();
  const out = new Map<string, PhotoAudience>();
  const results = await Promise.all(ids.map((id) => supabase.rpc("item_audience", { p_item_id: id })));
  results.forEach(({ data, error }, i) => {
    if (error) throw error;
    const row = data?.[0];
    if (row) out.set(ids[i], { audience: row.audience, circleIds: row.circle_ids ?? [] });
  });
  return out;
}
