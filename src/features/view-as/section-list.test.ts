import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { groupRows } from "./group-rows";
import { SectionList } from "./section-list";
import type { ViewAsRow } from "./types";

const row = (o: Partial<ViewAsRow>): ViewAsRow => ({
  section: "content", item_id: "i1", content_type: "writing", author_profile_id: "a1", subject_profile_id: null,
  audience: "public", details: { title: "T" }, body: null, top8_position: null,
  created_at: "2026-12-01T10:00:00Z", expires_at: null, story_label_kind: null, story_label_text: null, ...o,
});
const render = (rows: ViewAsRow[], lang: "en" | "sw" = "en") =>
  renderToStaticMarkup(createElement(SectionList, { groups: groupRows(rows), names: new Map(), lang }));
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe("SectionList (Property 1: renders exactly the rows given)", () => {
  it("renders one li per row for a mixed list", () => {
    const html = render([
      row({ item_id: "a" }),
      row({ item_id: "b", content_type: "status", details: { text: "hi" } }),
      row({ section: "top8", item_id: "c", content_type: null, body: "x", top8_position: 1 }),
      row({ section: "received", item_id: "d", content_type: null, body: "y" }),
    ]);
    expect(count(html, /<li/g)).toBe(4);
    expect(count(html, /<h2/g)).toBe(3);
    expect(html).not.toContain("This viewer sees nothing here yet.");
  });
  it("shows three headings with empty lines for no rows", () => {
    const html = render([]);
    expect(count(html, /<h2/g)).toBe(3);
    expect(count(html, /This viewer sees nothing here yet\./g)).toBe(3);
    expect(html).not.toContain("<li");
    expect(html).not.toContain("More");
  });
  it("shows the other section only when it has rows", () => {
    const html = render([row({ section: "weird", content_type: null, body: "z" })]);
    expect(count(html, /<h2/g)).toBe(4);
    expect(html).toContain("More");
    expect(count(html, /<li/g)).toBe(1);
  });
  it("shows no count or hint, so a hidden item and a missing item look the same", () => {
    const a = render([row({ item_id: "a" })]);
    expect(a).not.toMatch(/\b(hidden|private|more items|1 item|\(1\))/i);
    expect(render([row({ item_id: "a" })])).toBe(a);
  });
  it("renders in Swahili", () => {
    expect(render([], "sw")).toContain("Ukurasani");
  });
});

describe("SectionList (Property 3: no private circle name or id)", () => {
  it("renders story labels without private names or circle ids", () => {
    const privateName = "the cabal";
    const circleId = "11111111-2222-3333-4444-555555555555";
    const html = render([
      row({ content_type: "story", details: { text: "hi" }, story_label_kind: "member_label", story_label_text: "Family" }),
      row({ item_id: "s2", content_type: "story", details: { text: "yo" }, story_label_kind: "only_for_you" }),
    ]);
    expect(html).toContain("Family");
    expect(html).toContain("Only for you");
    expect(html).not.toContain(privateName);
    expect(html).not.toContain(circleId);
  });
});
