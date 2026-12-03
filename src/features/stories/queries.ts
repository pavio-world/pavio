import "server-only";
import { createClient } from "@/lib/supabase/server";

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
