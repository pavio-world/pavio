import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResultList } from "./result-list";
import type { SearchRow } from "./types";

const row = (n: number, over: Partial<SearchRow> = {}): SearchRow => ({
  profile_id: `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`,
  handle: `user${n}`,
  display_name: `User ${n}`,
  type: "person",
  dot_colour: "terracotta",
  bio: null,
  avatar_path: null,
  category: null,
  city: null,
  country: null,
  what_i_do: null,
  rank: 0.987654,
  search_trust: 4242,
  ...over,
} as SearchRow);

const html = (rows: SearchRow[], lang: "en" | "sw" = "en") =>
  renderToStaticMarkup(createElement(ResultList, { rows, lang }));

describe("ResultList markup (Property 2)", () => {
  it("shows one li per row, hrefs in input order", () => {
    const rows = Array.from({ length: 20 }, (_, i) => row(20 - i));
    const h = html(rows);
    expect(h.match(/<li /g)).toHaveLength(20);
    expect([...new Set([...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))]).toEqual(rows.map((r) => `/${r.handle}`));
  });

  it("renders an empty list", () => {
    expect(html([])).not.toContain("<li");
  });

  it("copes with null fields and keeps repeated handles", () => {
    const h = html([row(1), row(1)]);
    expect(h.match(/<li /g)).toHaveLength(2);
    expect(h.match(/href="\/user1"/g)).toHaveLength(6);
  });

  it("shows different type labels as text, translated", () => {
    const rows = [row(1), row(2, { type: "business" })];
    const en = html(rows);
    expect(en).toContain("Person");
    expect(en).toContain("Business");
    expect(html(rows, "sw")).toContain("Mtu");
  });

  it("escapes a bio with a script tag", () => {
    const h = html([row(1, { bio: "<script>alert(1)</script>" })]);
    expect(h).not.toContain("<script>");
    expect(h).toContain("&lt;script&gt;");
  });

  it("never renders avatar_path, country or rank", () => {
    const h = html([row(1, { avatar_path: "secret/path.png", country: "Kenya", what_i_do: ["a"] })]);
    for (const s of ["secret/path.png", "Kenya", "0.987654"]) expect(h).not.toContain(s);
  });

  it("shows a profile photo only from a public avatar path", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
    const h = html([row(1, { avatar_path: "00000000-0000-0000-0000-000000000001/avatar/portrait.webp" })]);
    expect(h).toContain("/storage/v1/object/public/public-media/00000000-0000-0000-0000-000000000001/avatar/portrait.webp");
    expect(html([row(1, { avatar_path: "x/gallery/private.webp" })])).not.toContain("<img src=\"https");
  });

  it("shows the trust line only above 0, singular for 1, filled for more", () => {
    expect(html([row(1, { search_trust: 0 })])).not.toMatch(/Vouched for/);
    expect(html([row(1, { search_trust: 0 })], "sw")).not.toContain("Uthibitisho");
    expect(html([row(1, { search_trust: 1 })])).toContain("Vouched for by 1 person");
    expect(html([row(1, { search_trust: 1 })], "sw")).toContain("Uthibitisho kutoka kwa mtu 1");
    expect(html([row(1, { search_trust: 3 })])).toContain("Vouched for by 3 people");
    expect(html([row(1, { search_trust: 3 })], "sw")).toContain("Uthibitisho kutoka kwa watu 3");
    expect(html([row(1, { search_trust: 3 })])).not.toContain("{n}");
  });

  it("links only to the page (name, menu, Connect), with +N for extra tags", () => {
    const h = html([row(1, { what_i_do: ["a", "b", "c", "d", "e", "f", "g"] })]);
    expect(h.match(/<a /g)).toHaveLength(3);
    expect([...h.matchAll(/href="([^"]+)"/g)].every((m) => m[1] === "/user1")).toBe(true);
    expect(h).toContain("+2");
  });
});
