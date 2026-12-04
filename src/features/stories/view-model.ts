import type { ViewAsRow } from "@/features/view-as/types";
import type { Database } from "@/lib/supabase/types";
import { isStoryActive } from "./active";

type DotColour = Database["public"]["Enums"]["dot_colour"];

export const MAX_ACTIVE_STORIES = 10; // shortcut: two simultaneous posts can both pass this check and the pair
// can land at 11; upgrade to a database check (unique partial index or
// trigger) if this is ever exploited or racing posts are observed.

export type RingState = "none" | "unseen" | "seen";
export type HomeCandidate = { ownerId: string; displayName: string; handle: string; dotColour: DotColour };
export type HomeEntry = {
  kind: "add" | "own" | "other";
  owner: HomeCandidate | null; // null for "add"
  ring: RingState;
  newestActiveAt: string | null;
};

const byNewest = (a: ViewAsRow, b: ViewAsRow) => Date.parse(b.created_at) - Date.parse(a.created_at);
const byOldest = (a: ViewAsRow, b: ViewAsRow) => Date.parse(a.created_at) - Date.parse(b.created_at);

/** Active stories only. Applies to the owner's own rows too. */
export function activeStoriesOf(rows: readonly ViewAsRow[], now: string): ViewAsRow[] {
  return rows.filter((r) => r.content_type === "story" && isStoryActive(r.expires_at, now));
}

export function buildRingState(args: {
  rows: readonly ViewAsRow[];
  now: string;
  isOwnerOrManaged: boolean;
  seenStoryIds?: ReadonlySet<string>; // ignored when isOwnerOrManaged
}): RingState {
  const active = activeStoriesOf(args.rows, args.now);
  if (active.length === 0) return "none";
  if (args.isOwnerOrManaged) return "seen";
  const seen = args.seenStoryIds ?? new Set<string>();
  return active.some((r) => !seen.has(r.item_id)) ? "unseen" : "seen";
}

const newestAt = (active: readonly ViewAsRow[]): string | null =>
  [...active].sort(byNewest)[0]?.created_at ?? null;

/** Add entry first, own ring next (if any), then others: unseen before seen, newest first inside each.
 *  Array.prototype.sort is stable, so ties keep input order. No other ranking signal is used. */
export function buildHomeStoryRow(args: {
  own: { rows: readonly ViewAsRow[] };
  others: ReadonlyArray<{ owner: HomeCandidate; rows: readonly ViewAsRow[] }>;
  now: string;
  seenStoryIds: ReadonlySet<string>;
}): HomeEntry[] {
  const out: HomeEntry[] = [{ kind: "add", owner: null, ring: "none", newestActiveAt: null }];
  const ownActive = activeStoriesOf(args.own.rows, args.now);
  if (ownActive.length > 0) {
    out.push({ kind: "own", owner: null, ring: "seen", newestActiveAt: newestAt(ownActive) });
  }
  const others: HomeEntry[] = [];
  for (const { owner, rows } of args.others) {
    const active = activeStoriesOf(rows, args.now);
    if (active.length === 0) continue;
    others.push({
      kind: "other",
      owner,
      ring: buildRingState({ rows, now: args.now, isOwnerOrManaged: false, seenStoryIds: args.seenStoryIds }),
      newestActiveAt: newestAt(active),
    });
  }
  const time = (e: HomeEntry) => Date.parse(e.newestActiveAt ?? "");
  const rank = (e: HomeEntry) => (e.ring === "unseen" ? 0 : 1);
  others.sort((a, b) => rank(a) - rank(b) || time(b) - time(a));
  return [...out, ...others];
}

export type StoryViewerItem = { row: ViewAsRow; prevId: string | null; nextId: string | null };

/** Active rows oldest first with neighbour ids; start at the first unseen, else the oldest. */
export function buildStoryViewerList(args: {
  rows: readonly ViewAsRow[];
  now: string;
  seenStoryIds?: ReadonlySet<string>;
}): { items: StoryViewerItem[]; startId: string | null } {
  const sorted = activeStoriesOf(args.rows, args.now).sort(byOldest);
  const items = sorted.map((row, i) => ({
    row,
    prevId: sorted[i - 1]?.item_id ?? null,
    nextId: sorted[i + 1]?.item_id ?? null,
  }));
  const seen = args.seenStoryIds ?? new Set<string>();
  const start = sorted.find((r) => !seen.has(r.item_id)) ?? sorted[0];
  return { items, startId: start?.item_id ?? null };
}
