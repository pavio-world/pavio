import { describe, expect, it } from "vitest";
import { excerptOf, toResultCard } from "./result-view-model";
import type { SearchRow } from "./types";

const row = (over: Partial<SearchRow> = {}): SearchRow => ({
  profile_id: "11111111-1111-1111-1111-111111111111",
  handle: "amina",
  display_name: "Amina Otieno",
  type: "person",
  dot_colour: "red" as SearchRow["dot_colour"],
  what_i_do: ["nutritionist"],
  bio: "Helps people eat well.",
  avatar_path: "a/b.png",
  category: null,
  city: "Nairobi",
  country: "Kenya",
  rank: 0.42,
  search_trust: 3,
  ...over,
});

describe("toResultCard", () => {
  it("maps a person", () => {
    expect(toResultCard(row())).toEqual({
      href: "/amina",
      displayName: "Amina Otieno",
      handle: "amina",
      dotColour: "red",
      typeKey: "search.card.person",
      tags: ["nutritionist"],
      moreTags: 0,
      meta: "Nairobi",
      bio: "Helps people eat well.",
      searchTrust: 3,
    });
  });

  it("maps a business with a category", () => {
    const m = toResultCard(row({ type: "business", category: "Cafe" }));
    expect(m.typeKey).toBe("search.card.business");
    expect(m.meta).toBe("Cafe · Nairobi");
  });

  it("handles no tags, no city and no bio", () => {
    const m = toResultCard(row({ what_i_do: [], city: null, bio: null }));
    expect(m).toMatchObject({ tags: [], moreTags: 0, meta: null, bio: null });
  });

  it("shows the first 5 tags and counts the rest", () => {
    const m = toResultCard(row({ what_i_do: ["a", "b", "c", "d", "e", "f", "g"] }));
    expect(m.tags).toEqual(["a", "b", "c", "d", "e"]);
    expect(m.moreTags).toBe(2);
  });

  it("encodes the handle in the href", () => {
    expect(toResultCard(row({ handle: "a b/é" })).href).toBe("/a%20b%2F%C3%A9");
  });

  it("leaves out avatar_path, country and rank, and carries the trust as a number", () => {
    const m = toResultCard(row());
    expect(Object.keys(m)).not.toContain("avatar_path");
    expect(Object.keys(m)).not.toContain("country");
    expect(Object.keys(m)).not.toContain("rank");
    expect(Object.keys(m)).not.toContain("search_trust");
    expect(typeof m.searchTrust).toBe("number");
  });
});

describe("excerptOf", () => {
  it("returns null for blank input", () => {
    expect(excerptOf(null)).toBeNull();
    expect(excerptOf(" \n\t ")).toBeNull();
  });

  it("collapses whitespace", () => {
    expect(excerptOf("  a \n  b ")).toBe("a b");
  });

  it("keeps exactly 120 code points", () => {
    const s = "x".repeat(120);
    expect(excerptOf(s)).toBe(s);
  });

  it("cuts 121 code points at 120 with an ellipsis, without splitting an emoji", () => {
    const s = "x".repeat(119) + "😀" + "y";
    const out = excerptOf(s)!;
    expect(out).toBe("x".repeat(119) + "😀…");
    expect(Array.from(out)).toHaveLength(121);
  });
});
