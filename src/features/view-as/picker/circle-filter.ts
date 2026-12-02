import type { ViewerOption } from "../types";

export type CircleFilterEntry = { key: string; label: string; memberIds: string[] };

type CircleInput = { id: string; private_name: string; is_all_followers: boolean };
type MemberInput = { circle_id: string; member_profile_id: string };

/** One entry per circle for the picker filter. Keys are positional so no circle uuid reaches the browser. */
export function buildCircleFilter(
  circles: readonly CircleInput[],
  members: readonly MemberInput[],
  options: readonly ViewerOption[],
  allFollowersLabel: string,
): CircleFilterEntry[] {
  const eligible = new Set(options.map((o) => o.profileId));
  const followerIds = options.filter((o) => o.kind === "follower").map((o) => o.profileId);
  return circles.map((c, i) => ({
    key: `c${i}`,
    label: c.is_all_followers ? allFollowersLabel : c.private_name,
    memberIds: c.is_all_followers
      ? followerIds
      : [
          ...new Set(
            members
              .filter((m) => m.circle_id === c.id && eligible.has(m.member_profile_id))
              .map((m) => m.member_profile_id),
          ),
        ],
  }));
}
