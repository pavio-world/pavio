// The six values of the notification_type enum. One list for list, count, mark all and the view model.
export const KNOWN_TYPES = [
  "connection_request",
  "connection_accepted",
  "new_follower",
  "vouch_received",
  "profile_viewed",
  "weekly_search_appearances",
] as const;
export type KnownType = (typeof KNOWN_TYPES)[number];
export const PAGE_SIZE = 20;
export const BADGE_CAP = 9;
