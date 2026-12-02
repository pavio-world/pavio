import type {
  ButtonPage,
  ButtonRelationship,
  ButtonViewer,
} from "@/features/relationships/button-state";

export type VouchState = "none" | "sign_in" | "vouch" | "edit";

// First match wins (requirements 1.2, rows 1 to 9). Only picks the button;
// the database guard vouches_guard_insert stays the rule.
export function decideVouchButton(
  viewer: ButtonViewer,
  page: ButtonPage,
  rel: ButtonRelationship,
  existingVouchId: string | null,
): VouchState {
  if (viewer.kind === "signed_out") return "sign_in";
  if (viewer.kind === "needs_setup") return "none";
  if (viewer.managedIds.includes(page.id)) return "none";
  if (viewer.actingType === "business" && page.type === "person") return "none";
  if (existingVouchId) return "edit";

  const accepted = rel?.type === "connection" && rel.status === "accepted";
  if (viewer.actingType === page.type && accepted) return "vouch";
  if (
    viewer.actingType === "person" &&
    page.type === "business" &&
    rel?.type === "follow" &&
    rel.direction === "outgoing"
  ) {
    return "vouch";
  }
  return "none";
}
