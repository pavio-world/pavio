import { createClient } from "@/lib/supabase/server";

const CIRCLE_COLUMNS = "id, private_name, show_member_label, member_label, is_all_followers, created_at";

// Owner only: RLS limits circles to the profile the signed in user acts as.
export async function listCircles(acting: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("circles")
    .select(CIRCLE_COLUMNS)
    .eq("owner_profile_id", acting)
    .order("created_at")
    .order("id");
  if (error) throw error;
  return data ?? [];
}

export async function getCircle(id: string, acting: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("circles")
    .select(CIRCLE_COLUMNS)
    .eq("id", id)
    .eq("owner_profile_id", acting)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// RLS is the guard: only the circle owner can read circle_members, so no owner filter here.
export async function getMembers(circleId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("circle_members")
    .select("member_profile_id, member:profiles!member_profile_id(handle, display_name)")
    .eq("circle_id", circleId);
  if (error) throw error;
  return data ?? [];
}

// Owner only: the id and private name for an audience picker on the owner's own screens.
export async function listCircleChoices(acting: string) {
  return (await listCircles(acting)).map((c) => ({ id: c.id, label: c.private_name }));
}
