import { describe, expect, it } from "vitest";
import { pathsToSign } from "./media-paths";
import type { ViewAsRow } from "@/features/view-as/types";

const row = (content_type: ViewAsRow["content_type"], image_path: unknown): ViewAsRow => ({
  section: "content",
  item_id: "i",
  content_type,
  author_profile_id: "a",
  subject_profile_id: null,
  audience: null,
  details: { image_path },
  body: null,
  top8_position: null,
  created_at: "2026-01-01T00:00:00Z",
  expires_at: null,
  story_label_kind: null,
  story_label_text: null,
});

describe("pathsToSign", () => {
  it("signs gallery, status and story paths whose middle part is the row kind", () => {
    const rows = [row("gallery", "p/gallery/a.webp"), row("status", "p/status/b.webp"), row("story", "p/story/c.webp")];
    expect(pathsToSign(rows)).toEqual(["p/gallery/a.webp", "p/status/b.webp", "p/story/c.webp"]);
  });

  it("signs nothing for another middle part, a wrong shape or another type", () => {
    const rows = [
      row("story", "p/gallery/a.webp"),
      row("gallery", "p/story/a.webp"),
      row("story", "p/story/x/a.webp"),
      row("story", "p//a.webp"),
      row("story", 5),
      row("writing", "p/writing/a.webp"),
    ];
    expect(pathsToSign(rows)).toEqual([]);
  });

  it("signs nothing for an empty list (expired rows are filtered by the caller, a prefetch passes none)", () => {
    expect(pathsToSign([])).toEqual([]);
  });
});
