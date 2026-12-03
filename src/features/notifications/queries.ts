import "server-only";
import { createClient } from "@/lib/supabase/server";
import { logDbError } from "@/lib/supabase/errors";
import { BADGE_CAP, KNOWN_TYPES, PAGE_SIZE } from "./constants";
import { cursorFilter, type Cursor } from "./cursor";

// Only the `notifications` table, only the Acting_Profile's rows, only the Known_Types.
// reference_id is never selected: it points at private items.
export type NotificationRow = {
  id: string;
  type: string;
  actor_profile_id: string | null;
  data: unknown;
  read_at: string | null;
  created_at: string;
};

export type ListResult = { ok: true; rows: NotificationRow[]; hasMore: boolean } | { ok: false };

export async function listNotifications(actingId: string, cursor: Cursor | null): Promise<ListResult> {
  const supabase = await createClient();
  let q = supabase
    .from("notifications")
    .select("id, type, actor_profile_id, data, read_at, created_at")
    .eq("recipient_profile_id", actingId)
    .in("type", [...KNOWN_TYPES])
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (cursor) q = q.or(cursorFilter(cursor));
  const { data, error } = await q;
  if (error) {
    logDbError("notifications.list", error);
    return { ok: false };
  }
  const all = (data ?? []) as NotificationRow[];
  return { ok: true, rows: all.slice(0, PAGE_SIZE), hasMore: all.length > PAGE_SIZE };
}

// A bounded read of BADGE_CAP + 1 rows: a result of 10 means "more than 9".
export async function getUnreadCount(actingId: string): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select("id")
    .eq("recipient_profile_id", actingId)
    .in("type", [...KNOWN_TYPES])
    .is("read_at", null)
    .limit(BADGE_CAP + 1);
  if (error) {
    logDbError("notifications.unread", error);
    return null;
  }
  return (data ?? []).length;
}
