import "server-only";
import { logDbError } from "@/lib/supabase/errors";
import { avatarUrl } from "@/lib/supabase/public-media-url";
import { createClient } from "@/lib/supabase/server";

// Photo URLs by profile id; a profile without one is absent. A failed read just means initials.
// Kept apart from getCardProfiles, whose column list is pinned by its test.
export async function getProfilePhotos(ids: readonly string[]): Promise<Map<string, string>> {
  const photos = new Map<string, string>();
  if (ids.length === 0) return photos;
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("id, avatar_path").in("id", [...ids]);
  if (error) {
    logDbError("profiles.photos", error);
    return photos;
  }
  for (const p of data ?? []) {
    const url = avatarUrl(p.avatar_path);
    if (url) photos.set(p.id, url);
  }
  return photos;
}
