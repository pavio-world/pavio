import "server-only";
import { flags } from "@/config/flags";
import { getCardProfiles } from "@/features/profiles/card-profiles";
import { getPageRows } from "@/features/profiles/page-rows";
import { getMyRelationships } from "@/features/relationships/queries";
import type { ViewAsRow } from "@/features/view-as/types";
import { logDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation";
import { activeStoriesOf, buildStoryViewerList, type HomeCandidate, type StoryViewerItem } from "./view-model";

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

export const HOME_ROW_CANDIDATE_CAP = 20;

export type HomeStoryRowData =
  | { ok: true; own: ViewAsRow[]; candidates: Array<{ owner: HomeCandidate; rows: ViewAsRow[] }>; seenIds: Set<string> }
  | { ok: false };

// Null (and no query) while the flag is off. At most 1 + 21 + 1 round trips plus one batched card lookup.
// A failed relationships or story_views read gives { ok: false }; a failed owner read drops that owner.
export async function getHomeStoryRowData(
  actingId: string,
  now: string = new Date().toISOString(),
): Promise<HomeStoryRowData | null> {
  if (!flags.stories) return null;
  let rels;
  try {
    rels = await getMyRelationships(actingId);
  } catch (e) {
    console.error("[db] stories.home.relationships", e instanceof Error ? e.name : "error");
    return { ok: false };
  }
  const ids = [
    ...new Set(
      rels
        .filter((r) => r.status === "accepted" && (r.type === "connection" || (r.type === "follow" && r.direction === "outgoing")))
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        .map((r) => r.other_profile_id),
    ),
  ]
    .filter((id) => id !== actingId)
    .slice(0, HOME_ROW_CANDIDATE_CAP);

  const [own, ...theirs] = await Promise.all([
    getPageRows(actingId, actingId),
    ...ids.map((id) => getPageRows(id, actingId)),
  ]);
  const withRows = ids
    .map((id, i) => ({ id, page: theirs[i] }))
    .flatMap(({ id, page }) => (page.ok ? [{ id, rows: activeStoriesOf(page.rows, now) }] : []))
    .filter((c) => c.rows.length > 0);
  const ownRows = own.ok ? activeStoriesOf(own.rows, now) : [];

  const storyIds = [...ownRows, ...withRows.flatMap((c) => c.rows)].map((r) => r.item_id);
  let seenIds = new Set<string>();
  if (storyIds.length > 0) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("story_views")
      .select("story_id")
      .eq("viewer_profile_id", actingId)
      .in("story_id", storyIds);
    if (error) {
      logDbError("stories.home.seen", error);
      return { ok: false };
    }
    seenIds = new Set((data ?? []).map((r) => r.story_id));
  }

  const cards = await getCardProfiles(withRows.map((c) => c.id));
  const candidates = withRows.flatMap((c) => {
    const card = cards.get(c.id);
    return card ? [{ owner: { ownerId: c.id, displayName: card.displayName, handle: card.handle, dotColour: card.dotColour }, rows: c.rows }] : [];
  });
  return { ok: true, own: ownRows, candidates, seenIds };
}
