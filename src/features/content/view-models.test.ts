import { describe, expect, it } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";
import { pathsToSign } from "@/features/profiles/media-paths";
import { parseAll, parseTab } from "@/features/profiles/tabs";
import { excerptOf, toUpdateCard } from "./view-models";

const row = (over: Partial<ViewAsRow>): ViewAsRow => ({
  section: "content",
  item_id: "i1",
  content_type: "status",
  author_profile_id: "a",
  subject_profile_id: null,
  audience: null,
  details: { text: "Hi", emoji: "🎉", place: "Nairobi" },
  body: null,
  top8_position: null,
  created_at: "2026-01-01T00:00:00Z",
  expires_at: "2026-01-02T00:00:00Z",
  story_label_kind: null,
  story_label_text: null,
  ...over,
});

describe("view models", () => {
  it("cuts the excerpt at 160 code points", () => {
    expect(Array.from(excerptOf("😀".repeat(200)))).toHaveLength(161);
    expect(excerptOf("short")).toBe("short");
  });
  it("shows time left only to the owner", () => {
    const now = "2026-01-01T12:00:00Z";
    expect(toUpdateCard(row({}), null, now).left).toEqual({ kind: "none" });
    expect(toUpdateCard(row({ audience: "public" }), null, now).left).toEqual({ kind: "left", days: 0, hours: 12 });
  });
  it("signs only three part paths of gallery, status and story rows", () => {
    const d = (p: string) => ({ image_path: p });
    expect(
      pathsToSign([
        row({ details: d("a/status/x.webp") }),
        row({ content_type: "gallery", details: d("a/gallery/y.webp") }),
        row({ content_type: "story", details: d("a/story/z.webp") }),
        row({ details: d("a/b") }),
      ]),
    ).toEqual(["a/status/x.webp", "a/gallery/y.webp", "a/story/z.webp"]);
  });
  it("parses tabs", () => {
    expect(parseTab("blog")).toBe("blog");
    expect(parseTab(["blog"])).toBe("about");
    expect(parseTab("x")).toBe("about");
    expect(parseAll("1")).toBe(true);
    expect(parseAll("true")).toBe(false);
  });
});
