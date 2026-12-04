import { cache } from "react";
import { PUBLIC_PROFILE_COLUMNS } from "@/lib/supabase/columns";
import { createClient } from "@/lib/supabase/server";

export const getPublicProfile = cache(async (handle: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(`${PUBLIC_PROFILE_COLUMNS}, business_details(category)`)
    .eq("handle", handle)
    .maybeSingle();
  if (error) throw error;
  return data;
});

export async function getRelationshipCounts(profileId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("relationship_counts", {
    p_profile_id: profileId,
  });
  if (error) throw error;
  return data?.[0] ?? { connections: 0, followers: 0 };
}
