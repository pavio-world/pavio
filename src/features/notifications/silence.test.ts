import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
const FEATURE = "src/features/notifications";
const ROOTS = [FEATURE, "src/app/(app)/notifications"];
const PAGE = "src/app/(public)/[handle]/page.tsx";
function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
const names = (s: string, call: string) => [...s.matchAll(new RegExp(`\\.${call}\\(\\s*["'\`]([^"'\`]*)["'\`]`, "g"))].map((m) => m[1]);
const words = (list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`);
const rules: Array<[string, (src: string) => boolean]> = [
  ["from other than notifications or profiles", (s) => names(s, "from").some((n) => !["notifications", "profiles"].includes(n))],
  ["rpc other than record_profile_view", (s) => names(s, "rpc").some((n) => n !== "record_profile_view")],
  [
    "forbidden table or column words",
    (s) =>
      words([
        "content_items",
        "item_circles",
        "circle_members",
        "private_name",
        "member_label",
        "show_member_label",
        "story_views",
        "profile_views",
        "reference_id",
        "circle_id",
      ]).test(s),
  ],
  ["admin client or secret", (s) => /supabase\/admin/.test(s) || /\badmin\b/i.test(s) || /SUPABASE_SECRET|service_role/.test(s)],
  ["console prints .message", (s) => (s.match(/console\.\w+\([^;]*\)/g) ?? []).some((c) => /\.message\b/.test(c))],
  ["Link without prefetch false", (s) => (s.match(/<Link\b[\s\S]*?>/g) ?? []).some((t) => !/prefetch=\{false\}/.test(t))],
  ["dangerouslySetInnerHTML", (s) => /dangerouslySetInnerHTML/.test(s)],
  ["fetch(", (s) => /\bfetch\(/.test(s)],
  ["localStorage", (s) => /localStorage/.test(s)],
];
// Comments may name the forbidden words; only code counts.
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const scan = (src: string) => rules.filter(([, bad]) => bad(stripComments(src))).map(([n]) => n);
describe("notifications silence: rules fire on bad input", () => {
  it.each([
    ["from other than notifications or profiles", 'db.from("content_items")'],
    ["from other than notifications or profiles", "db.from('vouches')"],
    ["rpc other than record_profile_view", "db.rpc('can_view')"],
    ["forbidden table or column words", "row.reference_id"],
    ["forbidden table or column words", "select circle_members"],
    ["forbidden table or column words", "row.private_name"],
    ["forbidden table or column words", "profile_views"],
    ["admin client or secret", 'import { c } from "@/lib/supabase/admin";'],
    ["admin client or secret", "const admin = 1;"],
    ["admin client or secret", "process.env.SUPABASE_SECRET_KEY"],
    ["admin client or secret", "service_role"],
    ["console prints .message", "console.error(error.message);"],
    ["Link without prefetch false", '<Link href="/x">a</Link>'],
    ["dangerouslySetInnerHTML", "<p dangerouslySetInnerHTML={a} />"],
    ["fetch(", 'await fetch("/x")'],
    ["localStorage", "localStorage.setItem(a, b)"],
  ])("%s: %s", (rule, src) => {
    expect(scan(src)).toContain(rule);
  });
  it("allows the legitimate uses", () => {
    expect(scan('db.from("notifications").select("id")')).toEqual([]);
    expect(scan("db.from('profiles')")).toEqual([]);
    expect(scan('db.rpc("record_profile_view", { a })')).toEqual([]);
    expect(scan("console.error(error.code);")).toEqual([]);
    expect(scan('<Link href="/x" prefetch={false}>a</Link>')).toEqual([]);
    expect(scan("// content_items admin fetch(\nconst a = 1;")).toEqual([]);
  });
});
describe("notifications silence: real files", () => {
  const cwd = process.cwd();
  const files = ROOTS.flatMap((d) => sourceFiles(join(cwd, d)));
  it("scans the source tree", () => {
    expect(files.length).toBeGreaterThan(5);
  });
  it.each(files.map((f) => [relative(cwd, f), f]))("%s is silent", (_rel, f) => {
    expect(scan(readFileSync(f, "utf8"))).toEqual([]);
  });
  it("record_profile_view appears in exactly one non test source file under src", () => {
    const users = sourceFiles(join(cwd, "src")).filter(
      // The generated types list every function; they are not a caller.
      (f) => !f.endsWith("src/lib/supabase/types.ts") && /record_profile_view/.test(readFileSync(f, "utf8")),
    );
    expect(users.map((f) => relative(cwd, f))).toEqual([`${FEATURE}/record-view.ts`]);
  });
  it("the public page calls recordView once, inside after(", () => {
    const src = stripComments(readFileSync(join(cwd, PAGE), "utf8"));
    expect(src.match(/\brecordView\(/g)).toHaveLength(1);
    expect(src).toMatch(/\bafter\(\s*\(\)\s*=>\s*recordView\(/);
  });
});
