import { describe, expect, it } from "vitest";
import { storyLabelText } from "./story-label";
import type { ViewAsRow } from "./types";

const row = (kind: ViewAsRow["story_label_kind"], text: string | null = null): ViewAsRow => ({
  section: "content", item_id: "i", content_type: "story", author_profile_id: "a",
  subject_profile_id: null, audience: null, details: {}, body: null, top8_position: null,
  created_at: "2026-01-01T00:00:00Z", expires_at: null, story_label_kind: kind, story_label_text: text,
});

describe("storyLabelText", () => {
  it("returns the member label text", () => {
    expect(storyLabelText(row("member_label", "Family"), "en")).toBe("Family");
  });
  it("returns null for a blank or missing member label", () => {
    expect(storyLabelText(row("member_label", "  "), "en")).toBeNull();
    expect(storyLabelText(row("member_label"), "sw")).toBeNull();
  });
  it("translates only_for_you and shared_with_you", () => {
    expect(storyLabelText(row("only_for_you"), "en")).toBe("Only for you");
    expect(storyLabelText(row("only_for_you"), "sw")).toBe("Kwa ajili yako tu");
    expect(storyLabelText(row("shared_with_you"), "en")).toBe("Shared with you");
    expect(storyLabelText(row("shared_with_you"), "sw")).toBe("Imeshirikiwa nawe");
  });
  it("returns null for a null kind", () => {
    expect(storyLabelText(row(null, "ignored"), "en")).toBeNull();
  });
});
