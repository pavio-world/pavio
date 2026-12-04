import { logDbError } from "@/lib/supabase/errors";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Fire and forget, no retry. Never throws; logs the error code or the error name only.
// The unique pair keeps the first view: a repeat is ignored and viewed_at is never sent.
export async function recordStoryView(supabase: Supabase, viewerId: string, storyId: string): Promise<void> {
  try {
    const { error } = await supabase
      .from("story_views")
      .upsert(
        { story_id: storyId, viewer_profile_id: viewerId },
        { onConflict: "story_id,viewer_profile_id", ignoreDuplicates: true },
      );
    if (error) logDbError("stories.record_view", error);
  } catch (e) {
    console.error("[db] stories.record_view", e instanceof Error ? e.name : "unknown");
  }
}
