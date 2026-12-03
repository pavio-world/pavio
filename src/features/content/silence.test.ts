import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
const FEATURE = "src/features/content";
const PROFILES = "src/features/profiles";
const PAGE_ROWS = `${PROFILES}/page-rows.ts`;
const ROOTS = [FEATURE, "src/app/(app)/write", "src/app/(app)/gallery", "src/app/(public)/p"];
const PROFILE_FILES = ["tabs", "profile-tabs", "profile-sections", "about-panel", "media-paths", "page-media"].flatMap((n) =>
  [`${PROFILES}/${n}.ts`, `${PROFILES}/${n}.tsx`],
);
function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
const words = (list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`);
const base = (rel: string) => rel.split("/").pop() ?? rel;
const inFeature = (rel: string) => rel.startsWith(`${FEATURE}/`);
const isDataFile = (rel: string) => inFeature(rel) && ["queries.ts", "actions.ts"].includes(base(rel));
const rules: Array<[string, (src: string, rel: string) => boolean]> = [
  ["content_items outside queries and actions", (s, rel) => /\bcontent_items\b/.test(s) && !isDataFile(rel)],
  ["can_view", (s) => /\bcan_view\b/.test(s)],
  ["page_items outside page-rows", (s, rel) => /\bpage_items\b/.test(s) && rel !== PAGE_ROWS],
  ["item_circles", (s) => /\bitem_circles\b/.test(s)],
  ["private_name", (s) => /\bprivate_name\b/.test(s)],
  ["member label words", (s) => words(["member_label", "show_member_label", "story_views"]).test(s)],
  ["notifications", (s) => /\bnotifications\b/.test(s)],
  ["admin", (s) => /supabase\/admin/.test(s) || /\badmin\b/i.test(s)],
  ["NEXT_PUBLIC", (s) => /NEXT_PUBLIC_/.test(s)],
  ["circles import under content", (s, rel) => inFeature(rel) && /features\/circles/.test(s)],
  ["dangerouslySetInnerHTML", (s) => /dangerouslySetInnerHTML/.test(s)],
  ["createSignedUrl outside storage", (s, rel) => /createSignedUrl/.test(s) && rel !== `${FEATURE}/storage.ts`],
  [
    "Image without unoptimized",
    (s, rel) => inFeature(rel) && (s.match(/<Image\b[\s\S]*?\/>/g) ?? []).some((t) => !/\bunoptimized\b/.test(t)),
  ],
  ["_next/image next to a private path", (s) => /_next\/image/.test(s) && /private|object\/sign|signed/i.test(s)],
  [
    "console prints a value",
    (s) =>
      (s.match(/console\.\w+\([^;]*\)/g) ?? []).some((c) =>
        /\b(?:message|text|caption|title|body|name|id|\w+Id|\w+\.id)\b/.test(c.replace(/\b(?:error|err|e)\.(?:name|code)\b/g, "").replace(/"[^"]*"/g, "")),
      ),
  ],
  ["Link without prefetch false", (s) => (s.match(/<Link\b[\s\S]*?>/g) ?? []).some((t) => !/prefetch=\{false\}/.test(t))],
];
// Comments may name the forbidden words; only code counts.
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const scan = (src: string, rel: string) => rules.filter(([, bad]) => bad(stripComments(src), rel)).map(([n]) => n);
const F = `${FEATURE}/x.ts`;
describe("content silence: rules fire on bad input", () => {
  it.each([
    ["content_items outside queries and actions", 'db.from("content_items")', `${FEATURE}/x.tsx`],
    ["can_view", "x.rpc('can_view')", F],
    ["page_items outside page-rows", "x.rpc('page_items')", F],
    ["item_circles", "item_circles", F],
    ["private_name", "row.private_name", F],
    ["member label words", "row.member_label", F],
    ["notifications", "from('notifications')", F],
    ["admin", 'import { c } from "@/lib/supabase/admin";', F],
    ["NEXT_PUBLIC", "process.env.NEXT_PUBLIC_X", F],
    ["circles import under content", 'import { l } from "@/features/circles/queries";', F],
    ["dangerouslySetInnerHTML", "<p dangerouslySetInnerHTML={a} />", F],
    ["createSignedUrl outside storage", "s.createSignedUrl(p, 300)", F],
    ["Image without unoptimized", '<Image src={u} alt="" />', `${FEATURE}/x.tsx`],
    ["_next/image next to a private path", "/_next/image?url=private-media", F],
    ["console prints a value", "console.error(row.body);", F],
    ["console prints a value", "console.error(itemId);", F],
    ["Link without prefetch false", '<Link href="/x">a</Link>', F],
  ])("%s: %s", (rule, src, rel) => {
    expect(scan(src, rel)).toContain(rule);
  });
  it("allows the legitimate uses", () => {
    expect(scan('db.from("content_items")', `${FEATURE}/queries.ts`)).toEqual([]);
    expect(scan("x.rpc('page_items')", PAGE_ROWS)).toEqual([]);
    expect(scan("s.createSignedUrl(p, 300)", `${FEATURE}/storage.ts`)).toEqual([]);
    expect(scan('<Image src={u} alt="" unoptimized />', `${FEATURE}/x.tsx`)).toEqual([]);
    expect(scan("console.error(error.code);", F)).toEqual([]);
    expect(scan('<Link href="/x" prefetch={false}>a</Link>', F)).toEqual([]);
    expect(scan('import { l } from "@/features/circles/queries";', "src/app/(app)/write/page.tsx")).toEqual([]);
  });
});
describe("content silence: real files", () => {
  const cwd = process.cwd();
  const files = [...ROOTS.flatMap((d) => sourceFiles(join(cwd, d))), ...PROFILE_FILES.map((f) => join(cwd, f)).filter(existsSync)];
  it("scans the source tree", () => {
    expect(files.length).toBeGreaterThan(20);
  });
  it.each(files.map((f) => [relative(cwd, f), f]))("%s is silent", (rel, f) => {
    expect(scan(readFileSync(f, "utf8"), rel)).toEqual([]);
  });
});
