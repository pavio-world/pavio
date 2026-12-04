import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const getPageRows = vi.fn();
vi.mock("@/features/profiles/page-rows", () => ({ getPageRows: (...a: unknown[]) => getPageRows(...a) }));

import { removeUnreferenced, signRowMedia } from "./storage";
import type { ViewAsRow } from "@/features/view-as/types";

const storyRow = (id: string, path: string): ViewAsRow => ({
  section: "content",
  item_id: id,
  content_type: "story",
  author_profile_id: "p",
  subject_profile_id: null,
  audience: null,
  details: { image_path: path },
  body: null,
  top8_position: null,
  created_at: "2026-01-01T00:00:00Z",
  expires_at: null,
  story_label_kind: null,
  story_label_text: null,
});
const galleryRow = (id: string, path: string): ViewAsRow => ({
  ...storyRow(id, path),
  content_type: "gallery",
});

const createSignedUrls = vi.fn();
const list = vi.fn();
const remove = vi.fn();
const from = vi.fn(() => ({ createSignedUrls, list, remove }));
const client = { storage: { from } } as never;

beforeEach(() => {
  vi.clearAllMocks();
  createSignedUrls.mockImplementation(async (paths: string[]) => ({
    data: paths.map((path) => ({ path, signedUrl: `url:${path}`, error: null })),
    error: null,
  }));
  remove.mockResolvedValue({ error: null });
});

describe("signRowMedia", () => {
  it("signs story paths for 120 seconds and others for 300", async () => {
    const out = await signRowMedia(client, [storyRow("s", "p/story/a.webp"), galleryRow("g", "p/gallery/b.webp")]);
    expect(createSignedUrls).toHaveBeenCalledWith(["p/story/a.webp"], 120);
    expect(createSignedUrls).toHaveBeenCalledWith(["p/gallery/b.webp"], 300);
    expect(out.get("s")).toBe("url:p/story/a.webp");
    expect(out.get("g")).toBe("url:p/gallery/b.webp");
  });

  it("does not sign a story path with another middle part", async () => {
    const out = await signRowMedia(client, [storyRow("s", "p/gallery/a.webp")]);
    expect(createSignedUrls).not.toHaveBeenCalled();
    expect(out.has("s")).toBe(false);
  });

  it("signs nothing when given no rows (expired rows filtered, prefetch)", async () => {
    expect((await signRowMedia(client, [])).size).toBe(0);
    expect(createSignedUrls).not.toHaveBeenCalled();
  });
});

describe("removeUnreferenced for stories", () => {
  const old = new Date(Date.now() - 2 * 3600_000).toISOString();
  const fresh = new Date(Date.now() - 60_000).toISOString();

  it("keeps a referenced file and a file under an hour old, removes the rest", async () => {
    list.mockResolvedValue({
      data: [
        { name: "kept.webp", created_at: old },
        { name: "new.webp", created_at: fresh },
        { name: "orphan.webp", created_at: old },
      ],
      error: null,
    });
    getPageRows.mockResolvedValue({ ok: true, rows: [storyRow("s", "p/story/kept.webp")] });
    await removeUnreferenced(client, "p", "story");
    expect(from).toHaveBeenCalledWith("private-media");
    expect(remove).toHaveBeenCalledWith(["p/story/orphan.webp"]);
  });
});
