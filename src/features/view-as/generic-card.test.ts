import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GenericCard } from "./generic-card";
import type { ViewAsRow } from "./types";

const base: ViewAsRow = {
  section: "content", item_id: "i1", content_type: "writing", author_profile_id: "a1", subject_profile_id: null,
  audience: "circles", details: { title: "Hello world" }, body: null, top8_position: null,
  created_at: "2026-12-01T10:00:00Z", expires_at: null, story_label_kind: null, story_label_text: null,
};
const render = (row: Partial<ViewAsRow>, lang: "en" | "sw" = "en", authorName: string | null = null, subjectName: string | null = null) =>
  renderToStaticMarkup(createElement(GenericCard, { row: { ...base, ...row }, lang, authorName, subjectName }));

describe("GenericCard", () => {
  it("shows type, date and excerpt, and not the audience", () => {
    const html = render({});
    expect(html).toContain("Writing");
    expect(html).toContain('<time dateTime="2026-12-01T10:00:00Z">');
    expect(html).toContain("Hello world");
    expect(html).not.toContain("circles");
  });
  it("shows vouch name lines and the placeholder", () => {
    expect(render({ section: "top8", content_type: null, body: "Great", subject_profile_id: "s" }, "en", null, "Brian")).toContain("About Brian");
    expect(render({ section: "received", content_type: null, body: "Great" }, "en", "Amina")).toContain("From Amina");
    expect(render({ section: "top8", content_type: null, body: "x" })).toContain("About Someone");
    expect(render({ section: "received", content_type: null, body: "x" }, "sw")).toContain("Kutoka kwa Mtu");
  });
  it("shows the story label for each kind", () => {
    const story = { content_type: "story" as const, details: { text: "hi" } };
    expect(render({ ...story, story_label_kind: "member_label", story_label_text: "Family" })).toContain("Family");
    expect(render({ ...story, story_label_kind: "only_for_you" })).toContain("Only for you");
    expect(render({ ...story, story_label_kind: "shared_with_you" }, "sw")).toContain("Imeshirikiwa nawe");
  });
  it("never renders media paths or raw details", () => {
    const html = render({
      content_type: "gallery",
      details: { caption: "Pic", image_path: "secret/img.png", cover_image_path: "secret/cover.png", background: "#fff" },
    });
    expect(html).toContain("Pic");
    for (const v of ["secret", "image_path", "cover_image_path", "background", "{"]) expect(html).not.toContain(v);
    expect(html).not.toContain("style=");
  });
});
