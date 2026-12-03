import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { recordStoryView } from "./record-view";

const BRIAN = "22222222-2222-4222-8222-222222222222";
const STORY = "44444444-4444-4444-8444-444444444444";

describe("recordStoryView", () => {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  afterEach(() => spy.mockClear());

  const fake = (run: () => unknown) => {
    const upsert = vi.fn(async () => run());
    const from = vi.fn(() => ({ upsert }));
    return { client: { from } as unknown as Parameters<typeof recordStoryView>[0], from, upsert };
  };

  it("upserts only the two columns, ignoring duplicates, and logs nothing on success", async () => {
    const { client, from, upsert } = fake(() => ({ error: null }));
    await expect(recordStoryView(client, BRIAN, STORY)).resolves.toBeUndefined();
    expect(from).toHaveBeenCalledWith("story_views");
    expect(upsert).toHaveBeenCalledWith(
      { story_id: STORY, viewer_profile_id: BRIAN },
      { onConflict: "story_id,viewer_profile_id", ignoreDuplicates: true },
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("treats a repeat view as success (one call per story shown, no retry)", async () => {
    const { client, upsert } = fake(() => ({ error: null }));
    await recordStoryView(client, BRIAN, STORY);
    await recordStoryView(client, BRIAN, STORY);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(spy).not.toHaveBeenCalled();
  });

  it("logs a database error by code only, without retrying", async () => {
    const { client, upsert } = fake(() => ({ error: { code: "42501", message: "secret @amina Amina Wanjiru" } }));
    await recordStoryView(client, BRIAN, STORY);
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("[db] stories.record_view", "42501");
  });

  it("logs a thrown error by name only and never throws", async () => {
    const { client } = fake(() => {
      throw new TypeError("boom @amina Amina Wanjiru");
    });
    await expect(recordStoryView(client, BRIAN, STORY)).resolves.toBeUndefined();
    expect(spy).toHaveBeenCalledWith("[db] stories.record_view", "TypeError");
  });

  it("never prints a message, handle or name", async () => {
    await recordStoryView(fake(() => { throw new Error("amina Amina Wanjiru"); }).client, BRIAN, STORY);
    await recordStoryView(fake(() => ({ error: { code: "XX000", message: "amina Amina Wanjiru" } })).client, BRIAN, STORY);
    const printed = JSON.stringify(spy.mock.calls).toLowerCase();
    expect(printed).not.toContain("amina");
    expect(printed).not.toContain("wanjiru");
  });
});

describe("record-view import scope", () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !/\.test\./.test(n) ? [p] : [];
    });

  it("is imported only by the viewer page", () => {
    const cwd = process.cwd();
    const users = walk(join(cwd, "src"))
      .filter((f) => /stories\/record-view["']|from "\.\/record-view"/.test(readFileSync(f, "utf8")))
      .map((f) => relative(cwd, f));
    expect(users).toEqual([join("src", "app", "(public)", "[handle]", "stories", "page.tsx")]);
  });
});
