import "server-only";
import { listCircles } from "@/features/circles/queries";
import { logDbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type PickerCircle = Awaited<ReturnType<typeof listCircles>>[number];
export type PickerMember = { circle_id: string; member_profile_id: string };
export type PickerCircleData = { circles: PickerCircle[]; members: PickerMember[] };

// Owner only: RLS limits circles and circle_members to the acting profile.
// Any failure gives no circles, so the picker shows without the circle filter.
export async function getPickerCircleData(actingId: string): Promise<PickerCircleData> {
  try {
    const circles = await listCircles(actingId);
    // The all followers circle has no circle_members rows; its members are the follower options.
    const ids = circles.filter((c) => !c.is_all_followers).map((c) => c.id);
    if (ids.length === 0) return { circles, members: [] };
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("circle_members")
      .select("circle_id, member_profile_id")
      .in("circle_id", ids);
    if (error) throw error;
    return { circles, members: data ?? [] };
  } catch (e) {
    logDbError("view-as.circles", e as Parameters<typeof logDbError>[1]);
    return { circles: [], members: [] };
  }
}
