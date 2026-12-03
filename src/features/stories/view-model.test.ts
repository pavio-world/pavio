import { describe, expect, it } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";
import {
  MAX_ACTIVE_STORIES,
  activeStoriesOf,
  buildHomeStoryRow,
  buildRingState,
  buildStoryViewerList,
  type HomeCandidate,
} from "./view-model";

const NOW = "2026-01-02T12:00:00.000Z";
const hours = (h: number) => new Date(Date.parse(NOW) + h * 3600_000).toISOString();

function story(id: string, createdH: number, expiresH = 5): ViewAsRow {
  return {
    section: "content",
    item_id: id,
    content_type: "story",
    author_profile_id: "a",
    subject_profile_id: null,
    audience: null,
    details: null,
    body: null,
    top8_position: null,
    created_at: hours(createdH),
    expires_at: hours(expiresH),
    story_label_kind: null,
    story_label_text: null,
  };
}
const owner = (id: string): HomeCandidate => ({
  ownerId: id,
  displayName: id,
  handle: id,
  dotColour: "lagoon",
});

describe("activeStoriesOf", () => {
  it("drops expired and non story rows", () => {
    const writing = { ...story("w", -1), content_type: "writing" as const };
    const rows = [story("a", -2), story("old", -30, -1), writing];
    expect(activeStoriesOf(rows, NOW).map((r) => r.item_id)).toEqual(["a"]);
  });
  it("caps at 10", () => expect(MAX_ACTIVE_STORIES).toBe(10));
});

describe("buildRingState", () => {
  const rows = [story("a", -2), story("b", -1)];
  it("is none with no active story, even for the owner", () => {
    const expired = [story("x", -30, -1)];
    expect(buildRingState({ rows: expired, now: NOW, isOwnerOrManaged: true })).toBe("none");
    expect(buildRingState({ rows: [], now: NOW, isOwnerOrManaged: false })).toBe("none");
  });
  it("is always seen for the owner and ignores the seen set", () => {
    expect(buildRingState({ rows, now: NOW, isOwnerOrManaged: true, seenStoryIds: new Set() })).toBe("seen");
  });
  it("is unseen when any active story is unseen", () => {
    expect(buildRingState({ rows, now: NOW, isOwnerOrManaged: false, seenStoryIds: new Set(["a"]) })).toBe("unseen");
  });
  it("is seen when all are seen", () => {
    expect(buildRingState({ rows, now: NOW, isOwnerOrManaged: false, seenStoryIds: new Set(["a", "b"]) })).toBe("seen");
  });
});

describe("buildHomeStoryRow", () => {
  it("orders add, own, unseen newest first, then seen newest first, ties in input order", () => {
    const out = buildHomeStoryRow({
      own: { rows: [story("o", -1)] },
      others: [
        { owner: owner("seenOld"), rows: [story("s1", -5)] },
        { owner: owner("unseenOld"), rows: [story("u1", -4)] },
        { owner: owner("seenNew"), rows: [story("s2", -2)] },
        { owner: owner("unseenNewA"), rows: [story("u2", -1)] },
        { owner: owner("unseenNewB"), rows: [story("u3", -1)] },
        { owner: owner("none"), rows: [story("e", -30, -1)] },
      ],
      now: NOW,
      seenStoryIds: new Set(["s1", "s2"]),
    });
    expect(out.map((e) => e.kind)).toEqual(["add", "own", "other", "other", "other", "other", "other"]);
    expect(out.slice(2).map((e) => e.owner?.ownerId)).toEqual([
      "unseenNewA",
      "unseenNewB",
      "unseenOld",
      "seenNew",
      "seenOld",
    ]);
  });
  it("has no own entry when the owner has no active story", () => {
    const out = buildHomeStoryRow({
      own: { rows: [story("x", -30, -1)] },
      others: [],
      now: NOW,
      seenStoryIds: new Set(),
    });
    expect(out.map((e) => e.kind)).toEqual(["add"]);
  });
  it("carries no count of hidden stories", () => {
    const out = buildHomeStoryRow({
      own: { rows: [] },
      others: [{ owner: owner("p"), rows: [story("a", -1), story("b", -2)] }],
      now: NOW,
      seenStoryIds: new Set(),
    });
    expect(Object.keys(out[1]).sort()).toEqual(["kind", "newestActiveAt", "owner", "ring"]);
    expect(JSON.stringify(out)).not.toMatch(/count|total|hidden/i);
  });
});

describe("buildStoryViewerList", () => {
  const rows = [story("c", -1), story("a", -3), story("b", -2), story("x", -30, -1)];
  it("orders oldest first with neighbour ids null at both ends", () => {
    const { items } = buildStoryViewerList({ rows, now: NOW });
    expect(items.map((i) => [i.row.item_id, i.prevId, i.nextId])).toEqual([
      ["a", null, "b"],
      ["b", "a", "c"],
      ["c", "b", null],
    ]);
  });
  it("starts at the first unseen, else the oldest", () => {
    expect(buildStoryViewerList({ rows, now: NOW, seenStoryIds: new Set(["a"]) }).startId).toBe("b");
    expect(buildStoryViewerList({ rows, now: NOW, seenStoryIds: new Set(["a", "b", "c"]) }).startId).toBe("a");
  });
  it("is empty with no active story", () => {
    expect(buildStoryViewerList({ rows: [], now: NOW })).toEqual({ items: [], startId: null });
  });
});
