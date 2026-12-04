import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";
import { BACKGROUND_CLASSES, DEFAULT_BACKGROUND } from "./background";
import { RING_CLASSES, StoryRing, ringLabel } from "./story-ring";
import { StoryCard } from "./story-card";

const row = (
  kind: ViewAsRow["story_label_kind"], text: string | null = null, details: unknown = { text: "Hi <b>x</b>", background: "ink" },
): ViewAsRow => ({
  section: "content", item_id: "i", content_type: "story", author_profile_id: "a",
  subject_profile_id: null, audience: null, details, body: null, top8_position: null,
  created_at: "2026-01-01T00:00:00Z", expires_at: null, story_label_kind: kind, story_label_text: text,
});
const card = (r: ViewAsRow, imageUrl: string | null = null) =>
  renderToStaticMarkup(createElement(StoryCard, { row: r, lang: "en", ownerName: "Amina", imageUrl }));

describe("StoryRing", () => {
  it("unseen is 2 px and seen is 1 px, with different labels", () => {
    expect(RING_CLASSES.unseen).toContain("ring-2");
    expect(RING_CLASSES.seen).toContain("ring-1");
    expect(ringLabel("unseen", "Amina", "en")).not.toBe(ringLabel("seen", "Amina", "en"));
    expect(ringLabel("unseen", "Amina", "sw")).toContain("Amina");
    // eslint-disable-next-line react/no-children-prop
    const html = renderToStaticMarkup(createElement(StoryRing, { state: "unseen", name: "Amina", lang: "en", children: "x" }));
    expect(html).toContain('aria-label="New story from Amina"');
  });
  it("none adds no markup", () => {
    // eslint-disable-next-line react/no-children-prop
    expect(renderToStaticMarkup(createElement(StoryRing, { state: "none", name: "A", lang: "en", children: "x" }))).toBe("x");
  });
});

describe("StoryCard", () => {
  it("shows a member label", () => expect(card(row("member_label", "Fam"))).toContain("Fam"));
  it("shows only_for_you and shared_with_you", () => {
    expect(card(row("only_for_you"))).toContain("Only for you");
    expect(card(row("shared_with_you"))).toContain("Shared with you");
  });
  it("shows no label for none", () => {
    expect(card(row(null))).not.toContain("text-sm");
  });
  it("escapes text and uses an img with alt", () => {
    const html = card(row(null), "https://x/y.webp");
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain('alt="Story photo by Amina"');
    expect(html).toContain("<img");
  });
  it("falls back to the default background class", () => {
    expect(card(row(null, null, { text: "a", background: "neon" }))).toContain(BACKGROUND_CLASSES[DEFAULT_BACKGROUND]);
  });
  it("makes no request", () => {
    const f = vi.spyOn(globalThis, "fetch");
    card(row(null));
    expect(f).not.toHaveBeenCalled();
    f.mockRestore();
  });
});
