import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { ViewAsRow } from "@/features/view-as/types";

const FEATURE = "src/features/stories";
const VIEWER_PAGE = "src/app/(public)/[handle]/stories/page.tsx";
const ROOTS = [FEATURE, "src/app/(app)/home/story", "src/app/(public)/[handle]/stories"];

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
const base = (rel: string) => rel.split("/").pop() ?? rel;
// story_views is read only by the seen reads (queries.ts) and written only by record-view.ts.
const mayTouchViews = (rel: string) => [`${FEATURE}/queries.ts`, `${FEATURE}/record-view.ts`].includes(rel);
const rules: Array<[string, (src: string, rel: string) => boolean]> = [
  ["circles, circle_members or item_circles read", (s) => /\b(?:circle_members|item_circles)\b/.test(s) || /\.from\(\s*["'`]circles["'`]/.test(s)],
  ["admin client or SUPABASE_SECRET", (s) => /supabase\/admin|SUPABASE_SECRET|createAdminClient/.test(s)],
  [
    "console prints .message",
    (s) => (s.match(/console\.\w+\([^;]*\)/g) ?? []).some((c) => /\.message\b/.test(c)),
  ],
  ["Link without prefetch false", (s) => (s.match(/<Link\b[\s\S]*?>/g) ?? []).some((t) => !/prefetch=\{false\}/.test(t))],
  ["dangerouslySetInnerHTML", (s) => /dangerouslySetInnerHTML/.test(s)],
  ["story_views outside record-view and the seen reads", (s, rel) => /\bstory_views\b/.test(s) && !mayTouchViews(rel)],
  ["createSignedUrl outside storage.ts", (s, rel) => /createSignedUrls?\b/.test(s) && base(rel) !== "storage.ts"],
  [
    "notifications table or record_profile_view",
    (s) => /\.from\(\s*["'`]notifications["'`]/.test(s) || /\brecord_profile_view\b/.test(s),
  ],
  ["record-view imported outside the viewer page", (s, rel) => /record-view["']/.test(s) && rel !== VIEWER_PAGE],
];
// Comments may name the forbidden words; only code counts.
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const scan = (src: string, rel: string) => rules.filter(([, bad]) => bad(stripComments(src), rel)).map(([n]) => n);
const F = `${FEATURE}/x.ts`;

describe("stories silence: rules fire on bad input", () => {
  it.each([
    ["circles, circle_members or item_circles read", 'db.from("circles").select()', F],
    ["circles, circle_members or item_circles read", "from('circle_members')", F],
    ["circles, circle_members or item_circles read", "x.item_circles", F],
    ["admin client or SUPABASE_SECRET", 'import { c } from "@/lib/supabase/admin";', F],
    ["admin client or SUPABASE_SECRET", "process.env.SUPABASE_SECRET_KEY", F],
    ["console prints .message", "console.error(e.message);", F],
    ["Link without prefetch false", '<Link href="/x">a</Link>', F],
    ["dangerouslySetInnerHTML", "<p dangerouslySetInnerHTML={a} />", F],
    ["story_views outside record-view and the seen reads", 'db.from("story_views")', `${FEATURE}/actions.ts`],
    ["createSignedUrl outside storage.ts", "s.createSignedUrl(p, 300)", F],
    ["createSignedUrl outside storage.ts", "s.createSignedUrls(p, 300)", F],
    ["notifications table or record_profile_view", 'db.from("notifications")', F],
    ["notifications table or record_profile_view", "x.rpc('record_profile_view')", F],
    ["record-view imported outside the viewer page", 'import { r } from "./record-view";', `${FEATURE}/viewer.tsx`],
  ])("%s: %s", (rule, src, rel) => {
    expect(scan(src, rel)).toContain(rule);
  });

  it("allows the legitimate uses", () => {
    expect(scan('db.from("story_views")', `${FEATURE}/queries.ts`)).toEqual([]);
    expect(scan('db.from("story_views")', `${FEATURE}/record-view.ts`)).toEqual([]);
    expect(scan('import { r } from "@/features/stories/record-view";', VIEWER_PAGE)).toEqual([]);
    expect(scan("s.createSignedUrl(p, 300)", `${FEATURE}/storage.ts`)).toEqual([]);
    expect(scan("console.error(e instanceof Error ? e.name : 'x');", F)).toEqual([]);
    expect(scan('<Link href="/x" prefetch={false}>a</Link>', F)).toEqual([]);
    expect(scan('import { f } from "@/features/notifications/format"; // story_views', F)).toEqual([]);
  });
});

describe("stories silence: real files", () => {
  const cwd = process.cwd();
  const files = ROOTS.flatMap((d) => sourceFiles(join(cwd, d)));
  it("scans the source tree", () => {
    expect(files.length).toBeGreaterThan(10);
  });
  it.each(files.map((f) => [relative(cwd, f), f]))("%s is silent", (rel, f) => {
    expect(scan(readFileSync(f, "utf8"), rel)).toEqual([]);
  });
});

// Two managed profiles under one login: a story only B may see never shows up while acting as A.
const NOW = "2026-01-02T12:00:00.000Z";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const X = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SECRET = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const secretRow = {
  section: "content", item_id: SECRET, content_type: "story", author_profile_id: X, subject_profile_id: null,
  audience: null, details: null, body: null, top8_position: null, created_at: "2026-01-02T10:00:00.000Z",
  expires_at: "2026-01-03T10:00:00.000Z", story_label_kind: null, story_label_text: null,
} as ViewAsRow;
// Stands in for the database: only the viewing profile B is allowed to see X's story.
const pageFor = (owner: string, viewer: string | null) => ({ ok: true, rows: owner === X && viewer === B ? [secretRow] : [] });
const seenReads: Array<unknown[]> = [];

vi.mock("server-only", () => ({}));
vi.mock("@/config/flags", () => ({ flags: { stories: true } }));
vi.mock("@/features/profiles/page-rows", () => ({ getPageRows: async (o: string, v: string | null) => pageFor(o, v) }));
vi.mock("@/features/relationships/queries", () => ({
  getMyRelationships: async () => [
    { other_profile_id: X, type: "connection", direction: "outgoing", status: "accepted", created_at: "2026-01-01T00:00:00.000Z" },
  ],
}));
vi.mock("@/features/profiles/card-profiles", () => ({
  getCardProfiles: async (ids: string[]) => new Map(ids.map((id) => [id, { id, handle: "x", displayName: "X", dotColour: "blue" }])),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = (...a: unknown[]) => (seenReads.push(a), q);
      q.in = async () => ({ data: [], error: null });
      return q;
    },
  }),
}));

describe("stories silence: acting as one managed profile", () => {
  it("shows A no ring, no row entry and no viewer result for a story only B may see", async () => {
    const { resolveProfileRing } = await import("./profile-ring");
    const { getHomeStoryRowData, getStoryViewerData } = await import("./queries");
    const readSeen = async () => new Set<string>();
    const ring = (viewer: string) =>
      resolveProfileRing({ rows: pageFor(X, viewer).rows as ViewAsRow[], now: NOW, pageId: X, viewerId: viewer, managedIds: [A, B], readSeen });

    expect(await ring(A)).toBe("none");
    expect(await getStoryViewerData(X, A, SECRET, NOW, false)).toEqual({ ok: false });
    expect(await getStoryViewerData(X, A, null, NOW, false)).toEqual({ ok: false });
    const rowA = await getHomeStoryRowData(A, NOW);
    expect(rowA && rowA.ok && rowA.candidates).toEqual([]);
    expect(rowA && rowA.ok && JSON.stringify(rowA)).not.toContain(SECRET);

    // Control: the same code does show it when acting as B, so the checks above can fail.
    expect(await ring(B)).toBe("unseen");
    const viewerB = await getStoryViewerData(X, B, SECRET, NOW, false);
    expect(viewerB.ok && viewerB.current.row.item_id).toBe(SECRET);
    const rowB = await getHomeStoryRowData(B, NOW);
    expect(rowB && rowB.ok && rowB.candidates.map((c) => c.owner.ownerId)).toEqual([X]);
  });
});
