import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("./actions", () => ({ deleteStory: vi.fn() }));

import { hrefForKey } from "./story-keys";
import { StoryViewer } from "./viewer";

const row = {
  section: "content", item_id: "s2", content_type: "story", author_profile_id: "a",
  subject_profile_id: null, audience: null, details: { text: "Hi", background: "ink" }, body: null,
  top8_position: null, created_at: "2026-01-01T00:00:00Z", expires_at: null,
  story_label_kind: null, story_label_text: null,
} as ViewAsRow;
const render = (isOwner: boolean) =>
  renderToStaticMarkup(
    createElement(StoryViewer, {
      owner: { handle: "amina", displayName: "Amina", dotColour: "terracotta" },
      item: { row, prevId: "s1", nextId: "s3" },
      imageUrl: null, now: "2026-01-01T01:00:00Z", lang: "en", isOwner,
    } as never),
  );

describe("story keys", () => {
  const hrefs = { prev: "/amina/stories?id=s1", next: "/amina/stories?id=s3", close: "/amina" };
  it("maps keys to the neighbour hrefs", () => {
    expect(hrefForKey("ArrowLeft", hrefs)).toBe(hrefs.prev);
    expect(hrefForKey("ArrowRight", hrefs)).toBe(hrefs.next);
    expect(hrefForKey("Escape", hrefs)).toBe(hrefs.close);
    expect(hrefForKey("a", hrefs)).toBeNull();
    expect(hrefForKey("ArrowLeft", { ...hrefs, prev: null })).toBeNull();
  });
});

describe("StoryViewer owner controls", () => {
  it("shows delete to the Owner only", () => {
    expect(render(true)).toContain("Delete story");
    expect(render(false)).not.toContain("Delete story");
  });
  it("works with no script: prev, next and close are plain links", () => {
    const html = render(false);
    for (const h of ["/amina/stories?id=s1", "/amina/stories?id=s3", 'href="/amina"']) expect(html).toContain(h);
  });
});
