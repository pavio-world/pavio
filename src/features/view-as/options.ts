import type { RelationshipRow } from "@/features/relationships/queries";
import type { ViewerOption } from "./types";

type ActingType = "person" | "business";

function kindOf(
  r: RelationshipRow,
  actingType: ActingType,
): ViewerOption["kind"] | null {
  if (r.type === "connection" && r.status === "accepted") return "connection";
  if (
    actingType === "business" &&
    r.type === "follow" &&
    r.direction === "incoming"
  )
    return "follower";
  return null;
}

/** The people the owner may preview as: accepted connections and, for a business, incoming followers. */
export function buildViewerOptions(
  rows: readonly RelationshipRow[],
  actingType: ActingType,
): ViewerOption[] {
  const seen = new Map<string, ViewerOption>();
  for (const r of rows) {
    const kind = kindOf(r, actingType);
    if (!kind || seen.has(r.other_profile_id)) continue;
    seen.set(r.other_profile_id, {
      profileId: r.other_profile_id,
      kind,
      displayName: r.other_display_name,
      handle: r.other_handle,
    });
  }
  return [...seen.values()].sort(
    (a, b) =>
      a.displayName.localeCompare(b.displayName, "en") ||
      a.profileId.localeCompare(b.profileId, "en"),
  );
}
