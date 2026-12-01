import type { ProfileType } from "@/features/relationships/button-state";
import type { RelationshipRow } from "@/features/relationships/queries";

const hasText = (s: string | null): s is string => !!s && s.trim() !== "";

// Value shown in the label field when the owner turns the switch on.
export function prefillLabel(stored: string | null, fallbackName: string): string {
  return hasText(stored) ? stored : fallbackName;
}

// Label members could see; null whenever the switch is off.
export function shownLabel(show: boolean, stored: string | null): string | null {
  return show && hasText(stored) ? stored : null;
}

// Accepted connections, plus follow rows for a business, minus current members.
export function pickCandidates(
  rows: RelationshipRow[],
  actingType: ProfileType,
  memberIds: ReadonlySet<string>,
): RelationshipRow[] {
  return rows.filter(
    (r) =>
      !memberIds.has(r.other_profile_id) &&
      ((r.type === "connection" && r.status === "accepted") ||
        (r.type === "follow" && actingType === "business")),
  );
}
