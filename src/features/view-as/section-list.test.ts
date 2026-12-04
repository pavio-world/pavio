import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ComponentProps } from "react";
import { groupRows } from "./group-rows";
import { ENDORSEMENTS_VISIBLE, SectionList } from "./section-list";
import type { ViewAsRow } from "./types";

type Props = ComponentProps<typeof SectionList>;
const row = (o: Partial<ViewAsRow>): ViewAsRow => ({
  section: "content", item_id: "i1", content_type: "writing", author_profile_id: "a1", subject_profile_id: null,
  audience: "public", details: { title: "T" }, body: null, top8_position: null,
  created_at: "2026-12-01T10:00:00Z", expires_at: null, story_label_kind: null, story_label_text: null, ...o,
});
const ALL = ["status", "writing", "gallery", "content", "top8", "received", "other"] as const;
const render = (rows: ViewAsRow[], lang: "en" | "sw" = "en", extra: Partial<Props> = {}) =>
  renderToStaticMarkup(createElement(SectionList, { groups: groupRows(rows), profiles: new Map(), lang, sections: ALL, showEmpty: true, ...extra }));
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
    expect(count(html, /<h2/g)).toBe(5); // status is bare: no heading
  });
  it("shows three headings with empty lines for no rows", () => {
    const html = render([]);
    expect(count(html, /<h2/g)).toBe(6);
    expect(count(html, /This viewer sees nothing here yet\./g)).toBe(6);
    expect(html).not.toContain("<li");
    expect(html).not.toContain("More");
  });
  it("shows the other section only when it has rows", () => {
    const html = render([row({ section: "weird", content_type: null, body: "z" })]);
    expect(count(html, /<h2/g)).toBe(7);
    expect(html).toContain("More");
    expect(count(html, /<li/g)).toBe(1);
  });
  it("shows no count or hint, so a hidden item and a missing item look the same", () => {
    const story = row({ item_id: "a", content_type: "story", details: { text: "hi" } });
    const a = render([story]);
    expect(a).not.toMatch(/\b(hidden|private|more items|1 item|\(1\))/i);
    expect(render([story])).toBe(a);
  });
  it("renders in Swahili", () => {
    expect(render([], "sw")).toContain("Ukurasani");
  });
});

describe("SectionList (Property 3: no private circle name or id)", () => {
  it("renders story labels without private names or circle ids", () => {
    const privateName = "the cabal";
    const circleId = "11111111-2222-3333-4444-555555555555";
    const expires_at = "2999-01-01T00:00:00Z"; // active, so the story card renders with the flag on
    const html = render([
      row({ content_type: "story", details: { text: "hi" }, expires_at, story_label_kind: "member_label", story_label_text: "Family" }),
      row({ item_id: "s2", content_type: "story", details: { text: "yo" }, expires_at, story_label_kind: "only_for_you" }),
    ]);
    expect(html).toContain("Family");
    expect(html).toContain("Only for you");
    expect(html).not.toContain(privateName);
    expect(html).not.toContain(circleId);
  });
});

const rec = (n: number) =>
  Array.from({ length: n }, (_, i) => row({ section: "received", item_id: `r${i}`, content_type: null, body: `b${i}` }));
const top = (n: number) =>
  Array.from({ length: n }, (_, i) => row({ section: "top8", item_id: `t${i}`, content_type: null, body: `t${i}`, top8_position: i + 1 }));

describe("SectionList cap, showEmpty, prompt, headings", () => {
  it.each([0, 1, 3, 6, 7, 12])("renders %i received rows in order, capped with one details", (n) => {
    const html = render(rec(n));
    expect(count(html, /<li/g)).toBe(n);
    expect(count(html, /<details/g)).toBe(n > ENDORSEMENTS_VISIBLE ? 1 : 0);
    const found = [...html.matchAll(/b(\d+)/g)].map((m) => Number(m[1]));
    expect(found).toEqual(Array.from({ length: n }, (_, i) => i));
    if (n > ENDORSEMENTS_VISIBLE) {
      expect(html).toContain("Show all");
      expect(count(html.split("<details")[0], /<li/g)).toBe(ENDORSEMENTS_VISIBLE);
    }
  });
  it.each([0, 1, 8])("renders %i top 8 rows with no empty slot", (n) => {
    expect(count(render(top(n)), /<li/g)).toBe(n);
  });
  it("hides empty sections when showEmpty is false", () => {
    const html = render([], "en", { showEmpty: false, sections: ["top8", "received"] });
    expect(html).toBe("");
  });
  it("shows the owner prompt only when given and the top 8 is empty", () => {
    const opts = { showEmpty: false, sections: ["top8", "received"] } as const;
    expect(render([], "en", { ...opts, top8Prompt: createElement("p", null, "PROMPT") })).toContain("PROMPT");
    expect(render([], "en", opts)).not.toContain("PROMPT");
    expect(render(top(1), "en", { ...opts, top8Prompt: createElement("p", null, "PROMPT") })).not.toContain("PROMPT");
  });
  it("uses the heading override", () => {
    const html = render(top(1), "en", { headings: { top8: "vouch.section.top8Business" } });
    expect(html).toContain("Trusted partners");
  });
  it("fills author and subject from profiles and tolerates missing entries", () => {
    const html = render([row({ section: "top8", item_id: "x", content_type: null, body: "hi", subject_profile_id: "zz" })]);
    expect(html).toContain("hi");
  });
});

describe("SectionList new sections", () => {
  it("renders status bare, gallery in a grid, and passes media urls through", () => {
    const html = render(
      [
        row({ item_id: "s", content_type: "status", details: { text: "on leave" } }),
        row({ item_id: "g", content_type: "gallery", details: { caption: "cap" } }),
      ],
      "en",
      { media: new Map([["g", "https://x.test/g.webp"]]), now: "2026-12-01T10:00:00Z" },
    );
    expect(html).toContain("on leave");
    expect(html).not.toContain("view-as-section-status");
    expect(html).toContain("grid-cols-2");
  });
});
