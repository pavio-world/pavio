import "server-only";
import { logDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type CardProfile = {
  id: string;
  handle: string;
  displayName: string;
  dotColour: Database["public"]["Enums"]["dot_colour"];
};

// Public columns only. A failed read gives an empty map, so cards show a placeholder name and still render.
export async function getCardProfiles(
  ids: readonly string[],
): Promise<Map<string, CardProfile>> {
  const profiles = new Map<string, CardProfile>();
  if (ids.length === 0) return profiles;
  const supabase = await createClient();
  // shortcut: .in() puts the ids in the URL (about 150 uuids); chunk the ids if one page can pass that.
  const { data, error } = await supabase
    .from("profiles")
    .select("id, handle, display_name, dot_colour")
    .in("id", [...ids]);
  if (error) {
    logDbError("profiles.cards", error);
    return profiles;
  }
  for (const p of data ?? []) {
    profiles.set(p.id, { id: p.id, handle: p.handle, displayName: p.display_name, dotColour: p.dot_colour });
  }
  return profiles;
}
