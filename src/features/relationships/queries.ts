import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type RelationshipRow =
  Database["public"]["Functions"]["my_relationships"]["Returns"][number];

export async function getMyRelationships(
  actingId: string,
): Promise<RelationshipRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_relationships", {
    p_acting: actingId,
  });
  if (error) throw error;
  return data ?? [];
}
