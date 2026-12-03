import { describe, expect, it } from "vitest";
import { buildRow, type Raw } from "./view-model";

const ACTOR = "11111111-1111-4111-8111-111111111111";
const card = { handle: "brian", displayName: "Brian", dotColour: "jade" as const };
const cards = new Map([[ACTOR, card]]);
const none = new Map<string, typeof card>();
const snap = { actor_handle: "brian_old", actor_display_name: "Brian Old", actor_type: "person" };

const raw = (type: string, ...rest: [data?: unknown, over?: Partial<Raw>]): Raw => ({
  id: "n1",
  type,
  actor_profile_id: ACTOR,
  data: rest.length ? rest[0] : snap,
  read_at: null,
  created_at: "2026-12-01T10:00:00.123456+00:00",
  ...rest[1],
});

const ALLOWED = ["avatar", "id", "name", "sentence", "target", "unread", "weekRange", "when"];

const ACTOR_TYPES = [
  ["connection_request", "/connections"],
  ["connection_accepted", "/brian"],
  ["new_follower", "/brian"],
  ["vouch_received", "/vouches?tab=received"],
  ["profile_viewed", "/brian"],
] as const;

describe("buildRow actor types", () => {
  it.each(ACTOR_TYPES)("%s with a current card", (type, target) => {
    const r = buildRow(raw(type), cards, "amina")!;
    expect(r.name).toBe("Brian");
    expect(r.avatar).toEqual({ name: "Brian", colour: "jade" });
    expect(r.sentence.key).toBe(`notifications.${type}`);
    expect(r.target).toBe(target);
    expect(r.unread).toBe(true);
  });

  it.each(ACTOR_TYPES)("%s with the snapshot only", (type, target) => {
    const r = buildRow(raw(type), none, "amina")!;
    expect(r.name).toBe("Brian Old");
    expect(r.avatar?.name).toBe("Brian Old");
    expect(r.target).toBe(target === "/brian" ? "/brian_old" : target);
  });

  it("current card wins over a stale snapshot", () => {
    expect(buildRow(raw("profile_viewed"), cards, null)!.target).toBe("/brian");
  });

  it("marks a read row", () => {
    expect(buildRow(raw("profile_viewed", snap, { read_at: "2026-12-02T00:00:00Z" }), cards, null)!.unread).toBe(false);
  });
});

describe("neutral row and unknown type", () => {
  it("is neutral when neither card nor snapshot has a name", () => {
    const r = buildRow(raw("profile_viewed", {}), none, null)!;
    expect(r).toMatchObject({ name: null, avatar: null, target: null });
  });
  it("is neutral without an actor id", () => {
    expect(buildRow(raw("new_follower", snap, { actor_profile_id: null }), cards, null)).toMatchObject({
      name: null,
      avatar: null,
      target: null,
    });
  });
  it("leaves out an unknown type", () => {
    expect(buildRow(raw("message_received"), cards, null)).toBeNull();
  });
});

describe("guarded data", () => {
  it.each([null, undefined, "text", 5, [], {}, { actor_handle: 7, actor_display_name: {} }])(
    "never throws on %j",
    (data) => {
      for (const t of ["connection_request", "profile_viewed", "weekly_search_appearances", "vouch_received"]) {
        expect(() => buildRow(raw(t, data), none, null)).not.toThrow();
      }
      expect(buildRow(raw("profile_viewed", data), none, null)!.name).toBeNull();
    },
  );
  it("partial data: name without handle gives no link", () => {
    const r = buildRow(raw("new_follower", { actor_display_name: "Zed" }), none, null)!;
    expect(r).toMatchObject({ name: "Zed", target: null });
  });
});

describe("weekly row", () => {
  const week = { week_start: "2026-11-23", week_end: "2026-11-29" };
  const w = (count: unknown, extra: object = week) =>
    buildRow(raw("weekly_search_appearances", { count, ...extra }, { actor_profile_id: null }), none, "amina");

  it("count 1 uses weeklyOne", () => {
    expect(w(1)).toMatchObject({
      name: null,
      avatar: null,
      sentence: { key: "notifications.weeklyOne", n: 1 },
      weekRange: { start: "2026-11-23", end: "2026-11-29" },
      target: "/amina",
    });
  });
  it("count 2 and a large count use weeklyOther", () => {
    expect(w(2)!.sentence).toEqual({ key: "notifications.weeklyOther", n: 2 });
    expect(w(1_000_000)!.sentence).toEqual({ key: "notifications.weeklyOther", n: 1_000_000 });
  });
  it.each([0, -1, "3", 1.5, null, NaN, Infinity, undefined])("leaves out count %j", (c) => {
    expect(w(c)).toBeNull();
  });
  it("drops weekRange for bad dates but keeps the row", () => {
    for (const bad of [
      { week_start: "2026-13-40", week_end: "2026-11-29" },
      { week_start: "2026-11-23", week_end: "soon" },
      { week_start: 20261123, week_end: "2026-11-29" },
      {},
    ]) {
      expect(w(3, bad)).toMatchObject({ weekRange: null, sentence: { n: 3 } });
    }
  });
  it("falls back to /search without a usable own handle", () => {
    expect(buildRow(raw("weekly_search_appearances", { count: 2 }), none, null)!.target).toBe("/search");
    expect(buildRow(raw("weekly_search_appearances", { count: 2 }), none, "Bad Handle")!.target).toBe("/search");
  });
});

describe("targets and output fields", () => {
  it.each(["Bad", "ab", "1abc", "a/b", "../x", "a?b=1", "x".repeat(31), ""])("bad snapshot handle %j gives no target", (h) => {
    const r = buildRow(raw("profile_viewed", { ...snap, actor_handle: h }), none, null)!;
    expect(r.name).toBe("Brian Old");
    expect(r.target).toBeNull();
  });

  it("carries no vouch text, circle word or other data field", () => {
    const data = { ...snap, body: "SECRET VOUCH", circle: "the cabal", private_name: "x", count: 4 };
    for (const [type] of ACTOR_TYPES) {
      const r = buildRow(raw(type, data), cards, "amina")!;
      expect(Object.keys(r).sort()).toEqual(ALLOWED);
      expect(JSON.stringify(r)).not.toMatch(/SECRET|cabal|private_name/);
    }
    const wk = buildRow(raw("weekly_search_appearances", { ...data, week_start: "2026-11-23", week_end: "2026-11-29" }), none, "amina")!;
    expect(Object.keys(wk).sort()).toEqual(ALLOWED);
    expect(JSON.stringify(wk)).not.toMatch(/SECRET|cabal|private_name/);
  });
});
