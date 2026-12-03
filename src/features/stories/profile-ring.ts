import { flags } from "@/config/flags";
import { getMySeenStoryIds } from "./queries";
import { activeStoriesOf, buildRingState, type RingState } from "./view-model";

type Rows = Parameters<typeof activeStoriesOf>[0];

// Built from rows the page already fetched. The seen read happens only for an onboarded,
// non-owner viewer and only when an active story exists; the owner never needs it.
export async function resolveProfileRing(args: {
  rows: Rows;
  now: string;
  pageId: string;
  viewerId: string | null; // the Acting_Profile; null for signed out or not onboarded
  managedIds?: readonly string[];
  readSeen?: typeof getMySeenStoryIds;
}): Promise<RingState> {
  if (!flags.stories) return "none";
  const active = activeStoriesOf(args.rows, args.now);
  if (active.length === 0) return "none";
  const isOwnerOrManaged =
    args.viewerId !== null && (args.viewerId === args.pageId || (args.managedIds ?? []).includes(args.pageId));
  const seen =
    args.viewerId && !isOwnerOrManaged
      ? await (args.readSeen ?? getMySeenStoryIds)(args.viewerId, active.map((r) => r.item_id))
      : undefined;
  return buildRingState({ rows: args.rows, now: args.now, isOwnerOrManaged, seenStoryIds: seen });
}
