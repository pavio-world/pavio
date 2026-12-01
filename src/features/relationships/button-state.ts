export type ProfileType = "person" | "business";

export type ButtonViewer =
  | { kind: "signed_out" }
  | { kind: "needs_setup" }
  | {
      kind: "onboarded";
      actingId: string;
      actingType: ProfileType;
      managedIds: readonly string[];
    };

export type ButtonPage = { id: string; type: ProfileType };

// One row of my_relationships for this pair, or null. Status is as the database returns it.
export type ButtonRelationship = {
  type: "connection" | "follow";
  direction: "outgoing" | "incoming";
  status: "pending" | "accepted" | "declined";
} | null;

export type ButtonState =
  | "none"
  | "sign_in"
  | "finish_setup"
  | "connect"
  | "request_sent"
  | "respond"
  | "connected"
  | "follow"
  | "following";

// First match wins (design section 2, rows 1 to 12).
export function decideButton(
  v: ButtonViewer,
  page: ButtonPage,
  rel: ButtonRelationship,
): ButtonState {
  if (v.kind === "signed_out") return "sign_in";
  if (v.kind === "needs_setup") return "finish_setup";
  if (v.managedIds.includes(page.id)) return "none";
  if (v.actingType === "business" && page.type === "person") return "none";

  if (v.actingType === "person" && page.type === "business") {
    return rel?.type === "follow" && rel.direction === "outgoing"
      ? "following"
      : "follow";
  }

  // Same type from here on. A follow row cannot exist for this shape.
  if (rel?.type !== "connection") return "connect";
  if (rel.status === "accepted") return "connected";
  if (rel.direction === "outgoing") return "request_sent"; // pending or declined
  return rel.status === "pending" ? "respond" : "connect";
}
