import { describe, expect, it } from "vitest";
import { excerptOf, formatCardDate } from "./excerpt";
import type { ViewAsRow } from "./types";

const row = (over: Partial<ViewAsRow>): ViewAsRow => ({
  section: "content", item_id: "i", content_type: "writing", author_profile_id: "a",
  subject_profile_id: null, audience: null, details: {}, body: null, top8_position: null,
  created_at: "2026-01-01T00:00:00Z", expires_at: null, story_label_kind: null, story_label_text: null, ...over,
});

describe("excerptOf", () => {
  it("reads the allow listed key per content type", () => {
    expect(excerptOf(row({ content_type: "writing", details: { title: "T", body: "x" } }))).toBe("T");
    expect(excerptOf(row({ content_type: "gallery", details: { caption: "C" } }))).toBe("C");
    expect(excerptOf(row({ content_type: "status", details: { text: "S" } }))).toBe("S");
    expect(excerptOf(row({ content_type: "story", details: { text: "St" } }))).toBe("St");
  });
  it("uses body for vouches and other rows", () => {
    expect(excerptOf(row({ section: "top8", content_type: null, body: "Great" }))).toBe("Great");
    expect(excerptOf(row({ section: "received", content_type: null, body: "Kind" }))).toBe("Kind");
    expect(excerptOf(row({ section: "x", content_type: null, body: "B" }))).toBe("B");
  });
  it("returns null for missing, blank or non string values", () => {
    expect(excerptOf(row({ details: null }))).toBeNull();
    expect(excerptOf(row({ details: { title: "  " } }))).toBeNull();
    expect(excerptOf(row({ details: { title: 5 } }))).toBeNull();
    expect(excerptOf(row({ section: "top8", content_type: null, body: null }))).toBeNull();
  });
  it("cuts at 140 code points without splitting an emoji", () => {
    const text = "a".repeat(139) + "😀" + "b";
    const out = excerptOf(row({ details: { title: text } }))!;
    expect(out).toBe("a".repeat(139) + "😀…");
    expect(Array.from(out)).toHaveLength(141);
    expect(excerptOf(row({ details: { title: "a".repeat(140) } }))).toBe("a".repeat(140));
  });
  it("never outputs image or background values", () => {
    const details = { image_path: "IMG", cover_image_path: "COV", background: "BG" };
    for (const content_type of ["writing", "gallery", "status", "story"] as const) {
      expect(excerptOf(row({ content_type, details }))).toBeNull();
    }
    expect(excerptOf(row({ details: { title: "Hi", ...details } }))).toBe("Hi");
  });
});

describe("formatCardDate", () => {
  it("formats in both languages in Nairobi time", () => {
    expect(formatCardDate("2026-03-05T22:30:00Z", "en")).toBe("6 Mar 2026");
    expect(formatCardDate("2026-03-05T22:30:00Z", "sw")).toMatch(/6.*2026/);
  });
});
