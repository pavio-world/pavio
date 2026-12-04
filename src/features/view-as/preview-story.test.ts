import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { groupRows } from "./group-rows";
import { SectionList } from "./section-list";
import type { ViewAsRow } from "./types";

const flagState = vi.hoisted(() => ({ stories: true }));
vi.mock("@/config/flags", () => ({
  flags: {
    get stories() {
      return flagState.stories;
    },
  },
}));

const NOW = "2026-12-04T10:00:00Z";
const story = (o: Partial<ViewAsRow>): ViewAsRow => ({
  section: "content", item_id: "s1", content_type: "story", author_profile_id: "amina", subject_profile_id: null,
  audience: "circles", details: { text: "hello story" }, body: null, top8_position: null,
  created_at: "2026-12-04T08:00:00Z", expires_at: "2026-12-05T08:00:00Z", story_label_kind: null, story_label_text: null, ...o,
});
const render = (rows: ViewAsRow[]) =>
  renderToStaticMarkup(
    createElement(SectionList, {
      groups: groupRows(rows), profiles: new Map(), lang: "en", sections: ["content"], showEmpty: false, now: NOW,
    }),
  );

describe("Preview story rows", () => {
  beforeEach(() => {
    flagState.stories = true;
  });
  it("draws a returned active story", () => {
    expect(render([story({})])).toContain("hello story");
  });
  it("draws nothing for an expired story", () => {
    expect(render([story({ expires_at: "2026-12-04T09:59:59Z" })])).not.toContain("hello story");
    expect(render([story({ expires_at: null })])).not.toContain("hello story");
  });
  it("shows the simulated viewer's label for each label kind", () => {
    expect(render([story({ story_label_kind: "member_label", story_label_text: "Fam" })])).toContain("Fam");
    expect(render([story({ story_label_kind: "only_for_you" })])).toContain("Only for you");
    expect(render([story({ story_label_kind: "shared_with_you" })])).toContain("Shared with you");
  });
  it("renders only the rows given: a story view_as did not return leaves no trace", () => {
    const html = render([story({ item_id: "seen", details: { text: "visible one" } })]);
    expect(html).toContain("visible one");
    expect(html).not.toContain("hidden one");
    expect(html.match(/<li/g)).toHaveLength(1);
  });
  it("has no viewer link, add, delete or viewer list control", () => {
    const html = render([story({})]);
    expect(html).not.toMatch(/<a |<button|<form|\/stories/);
  });
  it("falls back to the generic card while flags.stories is off", () => {
    flagState.stories = false;
    const html = render([story({ expires_at: "2026-12-04T09:00:00Z", story_label_kind: "only_for_you" })]);
    expect(html).toContain("Only for you");
    expect(html).toContain('class="rounded-lg border p-4"'); // GenericCard markup, not the StoryCard
  });
  it("records no view: preview code never touches story_views or record-view", () => {
    for (const f of ["registry.ts", "section-list.tsx", "../stories/story-card.tsx"]) {
      const src = readFileSync(new URL(f, import.meta.url), "utf8");
      expect(src).not.toMatch(/story_views|record-view|recordStoryView/);
    }
  });
});
