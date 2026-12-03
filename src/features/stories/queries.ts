import "server-only";
import { getPageRows } from "@/features/profiles/page-rows";
import { logDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";
import { buildStoryViewerList, type StoryViewerItem } from "./view-model";

export type MyStory = { id: string; imagePath: string | null };

// The only direct content_items read in this feature. Null for a missing, non story or not owned item alike.
export async function getMyStoryForEdit(id: string, acting: string): Promise<MyStory | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content_items")
    .select("id, details")
    .eq("id", id)
    .eq("content_type", "story")
    .eq("owner_profile_id", acting)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const d = data.details;
  const path = typeof d === "object" && d !== null && !Array.isArray(d) ? (d as Record<string, unknown>).image_path : null;
  return { id: data.id, imagePath: typeof path === "string" && path !== "" ? path : null };
}

// One story_views select for the Acting_Profile. Empty set on error.
export async function getMySeenStoryIds(actingId: string, storyIds: readonly string[]): Promise<Set<string>> {
  if (storyIds.length === 0) return new Set();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("story_views")
    .select("story_id")
    .eq("viewer_profile_id", actingId)
    .in("story_id", [...storyIds]);
  if (error) {
    logDbError("stories.seen", error);
    return new Set();
  }
  return new Set((data ?? []).map((r) => r.story_id));
}

export type StoryViewerData = { ok: true; items: StoryViewerItem[]; current: StoryViewerItem } | { ok: false };

// Every failure (prefetch, no rows, bad id, id not in the list) is the same { ok: false }.
export async function getStoryViewerData(
  ownerId: string,
  viewerId: string | null,
  storyId: string | null | undefined,
  now: string,
  prefetch: boolean,
): Promise<StoryViewerData> {
  if (prefetch) return { ok: false };
  const page = await getPageRows(ownerId, viewerId);
  if (!page.ok) return { ok: false };
  let wanted: string | null = null;
  if (storyId != null) {
    const parsed = uuidSchema.safeParse(storyId);
    if (!parsed.success) return { ok: false };
    wanted = parsed.data;
  }
  const first = buildStoryViewerList({ rows: page.rows, now });
  if (first.items.length === 0) return { ok: false };
  let list = first;
  if (wanted === null && viewerId && viewerId !== ownerId) {
    const seen = await getMySeenStoryIds(viewerId, first.items.map((i) => i.row.item_id));
    list = buildStoryViewerList({ rows: page.rows, now, seenStoryIds: seen });
  }
  const id = wanted ?? list.startId;
  const current = list.items.find((i) => i.row.item_id === id);
  return current ? { ok: true, items: list.items, current } : { ok: false };
}
