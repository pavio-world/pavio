import { getCardProfiles } from "@/features/profiles/card-profiles";
import { cursorOf, parseCursor } from "./cursor";
import { listNotifications } from "./queries";
import { buildRow, type Row } from "./view-model";

export type PageData = { ok: false } | { ok: true; shown: Row[]; olderHref: string | null };

// The page logic without React: rows for the Acting_Profile, Unknown_Types left out.
export async function loadNotificationsPage(
  actingId: string,
  actingHandle: string | null,
  before: string | string[] | undefined,
): Promise<PageData> {
  const result = await listNotifications(actingId, parseCursor(before));
  if (!result.ok) return { ok: false };
  const actorIds = [...new Set(result.rows.flatMap((r) => (r.actor_profile_id ? [r.actor_profile_id] : [])))];
  const cards = await getCardProfiles(actorIds);
  const shown = result.rows.flatMap((raw) => {
    const row = buildRow(raw, cards, actingHandle);
    return row ? [row] : [];
  });
  const last = result.rows[result.rows.length - 1];
  const olderHref =
    result.hasMore && last ? `/notifications?before=${encodeURIComponent(cursorOf(last))}` : null;
  return { ok: true, shown, olderHref };
}
