import type { RelationshipRow } from "./queries";
import type { ProfileType } from "./button-state";

export type Grouped = {
  incoming: RelationshipRow[];
  sent: RelationshipRow[];
  connections: RelationshipRow[];
  followers: RelationshipRow[];
  following: RelationshipRow[];
};

// actingType is kept for the design signature; the database already allows
// follow rows only business-incoming and person-outgoing, so rows decide the group.
export function groupRelationships(
  rows: RelationshipRow[],
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _actingType: ProfileType,
): Grouped {
  const g: Grouped = {
    incoming: [],
    sent: [],
    connections: [],
    followers: [],
    following: [],
  };
  for (const r of rows) {
    const incoming = r.direction === "incoming";
    if (r.type === "follow") {
      (incoming ? g.followers : g.following).push(r);
    } else if (r.status === "accepted") {
      g.connections.push(r);
    } else if (!incoming) {
      // an outgoing declined request reads as pending to the sender
      g.sent.push(r);
    } else if (r.status === "pending") {
      g.incoming.push(r);
    } // incoming declined: dropped
  }
  return g;
}
