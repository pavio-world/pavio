import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";

const NOW = "2026-01-02T12:00:00.000Z";
const hours = (h: number) => new Date(Date.parse(NOW) + h * 3600_000).toISOString();
const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const U3 = "33333333-3333-4333-8333-333333333333";
const OWNER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const VIEWER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function story(id: string, createdH: number, expiresH = 5): ViewAsRow {
  return {
    section: "content", item_id: id, content_type: "story", author_profile_id: OWNER, subject_profile_id: null,
    audience: null, details: null, body: null, top8_position: null, created_at: hours(createdH),
    expires_at: hours(expiresH), story_label_kind: null, story_label_text: null,
  };
}

type Call = { op: string; args: unknown[] };
let calls: Call[];
let rows: ViewAsRow[];
let rowsOk: boolean;
let seenData: { story_id: string }[];
let seenError: { code: string } | null;
let mine: { data: unknown; error: unknown };
let pageFn: ((owner: string) => unknown) | null;
let rels: unknown[] | Error;
let cardIds: string[][];
const flagsMock = vi.hoisted(() => ({ flags: { stories: true } }));

vi.mock("server-only", () => ({}));
vi.mock("@/features/profiles/page-rows", () => ({
  getPageRows: async (...args: unknown[]) => (calls.push({ op: "page", args }), pageFn ? pageFn(args[0] as string) : rowsOk ? { ok: true, rows } : { ok: false }),
}));
vi.mock("@/config/flags", () => flagsMock);
vi.mock("@/features/relationships/queries", () => ({
  getMyRelationships: async (...args: unknown[]) => {
    calls.push({ op: "rels", args });
    if (rels instanceof Error) throw rels;
    return rels;
  },
}));
vi.mock("@/features/profiles/card-profiles", () => ({
  getCardProfiles: async (ids: string[]) => {
    calls.push({ op: "cards", args: [ids] });
    cardIds.push(ids);
    return new Map(ids.map((id) => [id, { id, handle: `h-${id.slice(0, 4)}`, displayName: `N-${id.slice(0, 4)}`, dotColour: "blue" }]));
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      q.select = (...a: unknown[]) => (calls.push({ op: `${table}.select`, args: a }), q);
      q.eq = (...a: unknown[]) => (calls.push({ op: `${table}.eq`, args: a }), q);
      q.in = async (...a: unknown[]) => (calls.push({ op: `${table}.in`, args: a }), { data: seenData, error: seenError });
      q.maybeSingle = async () => mine;
      return q;
    },
  }),
}));

import { getHomeStoryRowData, getMyStoryForEdit, getMySeenStoryIds, getStoryViewerData } from "./queries";

beforeEach(() => {
  calls = [];
  rows = [story(U2, 2), story(U1, 1), story(U3, 3)]; // oldest first: U1, U2, U3
  rowsOk = true;
  seenData = [];
  seenError = null;
  mine = { data: null, error: null };
  pageFn = null;
  rels = [];
  cardIds = [];
  flagsMock.flags.stories = true;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getStoryViewerData", () => {
  it("prefetch reads nothing", async () => {
    expect(await getStoryViewerData(OWNER, VIEWER, null, NOW, true)).toEqual({ ok: false });
    expect(calls).toEqual([]);
  });

  it("passes the viewer explicitly and starts at the oldest when none is seen", async () => {
    const r = await getStoryViewerData(OWNER, VIEWER, null, NOW, false);
    expect(calls[0]).toEqual({ op: "page", args: [OWNER, VIEWER] });
    expect(r.ok && r.current.row.item_id).toBe(U1);
    expect(r.ok && r.items.map((i) => i.row.item_id)).toEqual([U1, U2, U3]);
  });

  it("starts at the first unseen", async () => {
    seenData = [{ story_id: U1 }];
    const r = await getStoryViewerData(OWNER, VIEWER, undefined, NOW, false);
    expect(r.ok && r.current.row.item_id).toBe(U2);
  });

  it("passes null for a signed out viewer and reads no seen set", async () => {
    await getStoryViewerData(OWNER, null, null, NOW, false);
    expect(calls).toEqual([{ op: "page", args: [OWNER, null] }]);
  });

  it("resolves a given id inside the list", async () => {
    const r = await getStoryViewerData(OWNER, VIEWER, U3, NOW, false);
    expect(r.ok && r.current.row.item_id).toBe(U3);
    expect(r.ok && r.current.prevId).toBe(U2);
  });

  it("returns the same { ok: false } for every failure", async () => {
    const cases: Array<() => Promise<unknown>> = [
      async () => ((rowsOk = false), getStoryViewerData(OWNER, VIEWER, null, NOW, false)),
      async () => ((rows = []), getStoryViewerData(OWNER, VIEWER, null, NOW, false)),
      async () => ((rows = [story(U1, 1, -1)]), getStoryViewerData(OWNER, VIEWER, null, NOW, false)),
      async () => getStoryViewerData(OWNER, VIEWER, "not-a-uuid", NOW, false),
      async () => getStoryViewerData(OWNER, VIEWER, "44444444-4444-4444-8444-444444444444", NOW, false),
      async () => getStoryViewerData(OWNER, VIEWER, null, NOW, true),
    ];
    for (const c of cases) {
      expect(await c()).toStrictEqual({ ok: false });
      rowsOk = true;
      rows = [story(U1, 1)];
    }
  });
});

describe("getMySeenStoryIds", () => {
  it("filters by viewer and the given ids only", async () => {
    seenData = [{ story_id: U1 }];
    const set = await getMySeenStoryIds(VIEWER, [U1, U2]);
    expect([...set]).toEqual([U1]);
    expect(calls).toEqual([
      { op: "story_views.select", args: ["story_id"] },
      { op: "story_views.eq", args: ["viewer_profile_id", VIEWER] },
      { op: "story_views.in", args: ["story_id", [U1, U2]] },
    ]);
  });

  it("returns an empty set on error and logs the code only", async () => {
    seenError = { code: "XX000" };
    expect((await getMySeenStoryIds(VIEWER, [U1])).size).toBe(0);
    expect(console.error).toHaveBeenCalledWith("[db] stories.seen", "XX000");
  });

  it("reads nothing for no ids", async () => {
    expect((await getMySeenStoryIds(VIEWER, [])).size).toBe(0);
    expect(calls).toEqual([]);
  });
});

describe("getMyStoryForEdit", () => {
  it("filters by id, story type and owner", async () => {
    mine = { data: { id: U1, details: { image_path: "a/story/b.webp" } }, error: null };
    expect(await getMyStoryForEdit(U1, OWNER)).toEqual({ id: U1, imagePath: "a/story/b.webp" });
    expect(calls.filter((c) => c.op === "content_items.eq").map((c) => c.args)).toEqual([
      ["id", U1], ["content_type", "story"], ["owner_profile_id", OWNER],
    ]);
  });
  it("returns null when missing and a null path for a text story", async () => {
    expect(await getMyStoryForEdit(U1, OWNER)).toBeNull();
    mine = { data: { id: U1, details: null }, error: null };
    expect(await getMyStoryForEdit(U1, OWNER)).toEqual({ id: U1, imagePath: null });
  });
  it("throws on a database error", async () => {
    mine = { data: null, error: new Error("x") };
    await expect(getMyStoryForEdit(U1, OWNER)).rejects.toThrow();
  });
});

describe("getHomeStoryRowData", () => {
  const ACT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const pid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const rel = (n: number, o: Record<string, unknown> = {}) => ({
    other_profile_id: pid(n), type: "connection", direction: "outgoing", status: "accepted",
    created_at: hours(-n), ...o,
  });
  const withStory = (n: number): ViewAsRow => ({ ...story(`s-${n}`, n), author_profile_id: pid(n) });
  const pages = (owners: number[]) => (o: string) =>
    ({ ok: true, rows: owners.map((n) => pid(n)).includes(o) ? [withStory(Number(o.slice(-12)))] : [] });

  it("returns null and runs nothing while the flag is off", async () => {
    flagsMock.flags.stories = false;
    expect(await getHomeStoryRowData(ACT, NOW)).toBeNull();
    expect(calls).toEqual([]);
  });

  it("uses exact query count, dedupes, filters and passes the Acting_Profile as viewer", async () => {
    rels = [
      rel(1), rel(1, { type: "follow" }), rel(2, { type: "follow" }),
      rel(3, { type: "follow", direction: "incoming" }), rel(4, { status: "pending" }),
    ];
    pageFn = pages([1, 2, 3, 4]);
    const r = await getHomeStoryRowData(ACT, NOW);
    expect(calls.filter((c) => c.op === "rels")).toEqual([{ op: "rels", args: [ACT] }]);
    expect(calls.filter((c) => c.op === "page").map((c) => c.args)).toEqual([[ACT, ACT], [pid(1), ACT], [pid(2), ACT]]);
    expect(calls.filter((c) => c.op === "story_views.in")).toHaveLength(1);
    expect(cardIds).toEqual([[pid(1), pid(2)]]);
    expect(r && r.ok && r.candidates.map((c) => c.owner.ownerId)).toEqual([pid(1), pid(2)]);
  });

  it("caps candidates at 20, newest first", async () => {
    rels = Array.from({ length: 30 }, (_, i) => rel(i + 1)); // 1 is newest
    pageFn = pages([]);
    await getHomeStoryRowData(ACT, NOW);
    const owners = calls.filter((c) => c.op === "page").map((c) => c.args[0]);
    expect(owners).toHaveLength(21);
    expect(owners[1]).toBe(pid(1));
    expect(owners[20]).toBe(pid(20));
    expect(calls.every((c) => c.op !== "page" || c.args[1] === ACT)).toBe(true);
  });

  it("drops a failed owner and keeps the rest", async () => {
    rels = [rel(1), rel(2)];
    pageFn = (o) => (o === pid(1) ? { ok: false } : pages([2])(o));
    const r = await getHomeStoryRowData(ACT, NOW);
    expect(r && r.ok && r.candidates.map((c) => c.owner.ownerId)).toEqual([pid(2)]);
  });

  it("drops expired stories and reads no story_views when none are active", async () => {
    rels = [rel(1)];
    pageFn = () => ({ ok: true, rows: [story("old", 1, -1)] });
    const r = await getHomeStoryRowData(ACT, NOW);
    expect(r && r.ok && r.candidates).toEqual([]);
    expect(calls.some((c) => c.op.startsWith("story_views"))).toBe(false);
  });

  it("returns { ok: false } when relationships fail", async () => {
    rels = new Error("x");
    expect(await getHomeStoryRowData(ACT, NOW)).toEqual({ ok: false });
    expect(calls.some((c) => c.op === "page")).toBe(false);
  });

  it("returns { ok: false } when story_views fails, filtered by the Acting_Profile", async () => {
    rels = [rel(1)];
    pageFn = pages([1]);
    seenError = { code: "XX000" };
    expect(await getHomeStoryRowData(ACT, NOW)).toEqual({ ok: false });
    expect(calls).toContainEqual({ op: "story_views.eq", args: ["viewer_profile_id", ACT] });
  });
});
