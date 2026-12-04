import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";

const m = vi.hoisted(() => ({
  prefetch: false,
  flag: true,
  profile: null as unknown,
  data: { ok: false } as unknown,
  signed: [] as unknown[][],
  reads: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, replace() {} }) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/features/search/decision", () => ({ isPrefetchRequest: () => m.prefetch }));
vi.mock("@/config/flags", () => ({ flags: { get stories() { return m.flag; } } }));
vi.mock("@/lib/i18n/server", () => ({ getInterfaceLanguage: async () => "en" }));
vi.mock("@/features/onboarding/queries", () => ({ getOnboardingInfo: async () => (m.reads.push("onboarding"), { userId: null, state: "none" }) }));
vi.mock("@/features/acting-as/helper", () => ({ getActingContext: async () => null }));
vi.mock("@/features/profiles/queries", () => ({ getPublicProfile: async () => (m.reads.push("profile"), m.profile) }));
vi.mock("@/features/stories/queries", () => ({ getStoryViewerData: async () => (m.reads.push("story"), m.data) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/features/content/storage", () => ({
  signRowMedia: async (_c: unknown, rows: ViewAsRow[]) => (m.signed.push(rows), new Map([[rows[0].item_id, "https://signed/x"]])),
}));
import StoriesPage from "./page";

const PROFILE = { id: "p1", handle: "amina", display_name: "Amina", dot_colour: "jade" };
const row = (id: string, kind: ViewAsRow["story_label_kind"], text: string | null): ViewAsRow => ({
  section: "content", item_id: id, content_type: "story", author_profile_id: "p1", subject_profile_id: null,
  audience: "circles", details: { text: "Hello", image_path: "p1/story/a.webp", circle_name: "SECRET" }, body: null,
  top8_position: null, created_at: new Date(Date.now() - 3 * 3600_000).toISOString(),
  expires_at: new Date(Date.now() + 3600_000).toISOString(), story_label_kind: kind, story_label_text: text,
});
const render = async (handle = "amina", id?: string | string[]) =>
  renderToStaticMarkup(await StoriesPage({ params: Promise.resolve({ handle }), searchParams: Promise.resolve({ id }) }));

beforeEach(() => {
  Object.assign(m, { prefetch: false, flag: true, profile: PROFILE, data: { ok: false }, signed: [], reads: [] });
});

describe("stories page", () => {
  it("every not available case renders identical output", async () => {
    const outs: string[] = [];
    m.flag = false; outs.push(await render()); m.flag = true;          // flag off
    m.profile = null; outs.push(await render("nobody")); m.profile = PROFILE; // unknown handle
    outs.push(await render("amina", ["a", "b"]));                       // bad id shape
    outs.push(await render("amina", "not-a-uuid"));                     // bad id, no/expired/deleted/hidden story: data not ok
    outs.push(await render("!!"));                                      // invalid handle
    expect(new Set(outs).size).toBe(1);
    expect(outs[0]).toContain('href="/home"');
  });

  it("a prefetch is an empty shell and reads and signs nothing", async () => {
    m.prefetch = true;
    expect(await render()).toBe("<main></main>");
    expect(m.reads).toEqual([]);
    expect(m.signed).toEqual([]);
  });

  it("shows the label from row fields, signs only the shown story and links neighbours", async () => {
    const cur = row("s2", "member_label", "Fam");
    m.data = { ok: true, items: [], current: { row: cur, prevId: "s1", nextId: null } };
    const html = await render("amina", "s2");
    expect(m.signed).toEqual([[cur]]);
    expect(html).toContain("Fam");
    expect(html).toContain("Amina");
    expect(html).toContain("3 hours ago");
    expect(html).toContain("https://signed/x");
    expect(html).not.toContain("SECRET");
    expect(html).toContain('href="/amina/stories?id=s1"');
    expect(html).toContain('aria-label="Previous story"');
    expect(html).toContain('aria-label="Close stories"');
    expect(html).not.toContain("stories?id=s3");
  });

  it("past the last story Next goes to the profile", async () => {
    m.data = { ok: true, items: [], current: { row: row("s2", null, null), prevId: null, nextId: null } };
    expect(await render()).toMatch(/aria-label="Next story" href="\/amina"/);
  });

  it("names no circle table", () => {
    const src = ["page.tsx", "../../../../features/stories/viewer.tsx"]
      .map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
    expect(src).not.toMatch(/circles|circle_members|item_circles/);
  });
});
