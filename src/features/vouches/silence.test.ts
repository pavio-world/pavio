import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const FEATURE = "src/features/vouches";
const APP_DIR = "src/app/(app)/vouches";
const PROFILE_PAGE = "src/app/(public)/[handle]/page.tsx";
const PAGE_ROWS = "src/features/profiles/page-rows.ts";
const CARD_PROFILES = "src/features/profiles/card-profiles.ts";
const SECTION_LIST = "src/features/view-as/section-list.tsx";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const words = (list: string[]) => new RegExp(`\\b(?:${list.join("|")})\\b`);
const base = (rel: string) => rel.split("/").pop() ?? rel;
const isDataFile = (rel: string) => ["queries.ts", "actions.ts"].includes(base(rel)) && rel.startsWith(FEATURE);
const isPageOrComponent = (rel: string) => /\.tsx$/.test(rel) || /\/page\.tsx$/.test(rel);
// The only files that may name circle fields: the form and its two route files.
const isFormFile = (rel: string) =>
  rel === `${FEATURE}/vouch-form.tsx` || rel === `${APP_DIR}/new/page.tsx` || rel === `${APP_DIR}/[id]/edit/page.tsx`;

const everywhere: Array<[string, (src: string, rel: string) => boolean]> = [
  [
    "vouches table named outside queries and actions",
    (s, rel) => /from\("vouches"/.test(s) && !isDataFile(rel),
  ],
  [
    "table read in a page or component",
    (s, rel) => isPageOrComponent(rel) && /from\("(?:vouches|content_items)"/.test(s),
  ],
  [
    "forbidden column in select",
    (s) => (s.match(/\.select\(\s*["'`][^"'`]*["'`]/g) ?? []).some((c) => /audience|hidden_by_subject|updated_at/.test(c)),
  ],
  ["hidden_by_subject outside queries and actions", (s, rel) => /hidden_by_subject/.test(s) && !isDataFile(rel)],
  [
    "hidden in a view model or component",
    (s, rel) =>
      rel.startsWith(FEATURE) &&
      (/\.tsx$/.test(rel) || base(rel) === "view-models.ts") &&
      base(rel) !== "received-list.tsx" &&
      // Comments, input type="hidden" and the received row's own lines (ReceivedVouch and its models) are allowed.
      s
        .replace(/\/\/.*$/gm, "")
        .replace(/function toReceivedRow[\s\S]*?\n}/, "")
        .replace(/type="hidden"/g, "")
        .split("\n")
        .filter((l) => !/Received/.test(l))
        .some((l) => /\bhidden\b/i.test(l)),
  ],
  ["can_view or story_label", (s) => words(["can_view", "story_label"]).test(s)],
  ["page_items outside page-rows", (s, rel) => /\bpage_items\b/.test(s) && rel !== PAGE_ROWS],
  ["admin import", (s) => /supabase\/admin/.test(s)],
  ["NEXT_PUBLIC", (s) => /NEXT_PUBLIC_/.test(s)],
  ["dangerouslySetInnerHTML", (s) => /dangerouslySetInnerHTML/.test(s)],
  [
    "console mentions a value",
    (s) => (s.match(/console\.\w+\([^;]*\)/g) ?? []).some((c) => /\b(?:body|audience|circle|text)\b|\.message/.test(c)),
  ],
  [
    "circles import under vouches",
    (s, rel) => rel.startsWith(`${FEATURE}/`) && /features\/circles/.test(s),
  ],
  [
    "circle field outside the form",
    (s, rel) => words(["private_name", "member_label"]).test(s) && !isFormFile(rel),
  ],
  [
    "renderer imports an action, supabase, relationship button or admin",
    (s, rel) =>
      [`${FEATURE}/top8-card.tsx`, `${FEATURE}/endorsement-card.tsx`, SECTION_LIST].includes(rel) &&
      /from\s+["'][^"']*(?:\/actions|supabase|relationship-button|admin)/.test(s),
  ],
  [
    "Link without prefetch false",
    (s, rel) =>
      rel.startsWith(FEATURE) &&
      /\.tsx$/.test(rel) &&
      (s.match(/<Link\b[\s\S]*?>/g) ?? []).some((tag) => !/prefetch=\{false\}/.test(tag)),
  ],
];

function scan(src: string, rel: string): string[] {
  return everywhere.filter(([, bad]) => bad(src, rel)).map(([name]) => name);
}

describe("vouches silence: rules fire on bad input", () => {
  it.each([
    ["vouches table named outside queries and actions", 'db.from("vouches").select("id")', `${FEATURE}/x.ts`],
    ["table read in a page or component", 'db.from("vouches").select("id")', `${FEATURE}/x.tsx`],
    ["table read in a page or component", 'db.from("content_items")', `${APP_DIR}/page.tsx`],
    ["table read in a page or component", 'db.from("content_items")', SECTION_LIST],
    ["forbidden column in select", 'db.from("t").select("id, audience")', `${FEATURE}/queries.ts`],
    ["forbidden column in select", 'q.select("hidden_by_subject")', `${FEATURE}/queries.ts`],
    ["forbidden column in select", 'q.select("id, updated_at")', `${FEATURE}/queries.ts`],
    ["hidden_by_subject outside queries and actions", "row.hidden_by_subject", `${FEATURE}/view-models.ts`],
    ["hidden in a view model or component", "const hidden = true;", `${FEATURE}/view-models.ts`],
    ["hidden in a view model or component", "<p>hidden</p>", `${FEATURE}/top8-card.tsx`],
    ["can_view or story_label", "x.rpc('can_view')", `${FEATURE}/x.ts`],
    ["can_view or story_label", "row.story_label", `${FEATURE}/x.ts`],
    ["page_items outside page-rows", "x.rpc('page_items')", `${FEATURE}/x.ts`],
    ["admin import", 'import { c } from "@/lib/supabase/admin";', `${FEATURE}/x.ts`],
    ["NEXT_PUBLIC", "process.env.NEXT_PUBLIC_X", `${FEATURE}/x.ts`],
    ["dangerouslySetInnerHTML", "<p dangerouslySetInnerHTML={a} />", `${FEATURE}/x.tsx`],
    ["console mentions a value", "console.error(row.body);", `${FEATURE}/x.ts`],
    ["console mentions a value", "console.error(audience);", `${FEATURE}/x.ts`],
    ["console mentions a value", "console.error(error.message);", `${FEATURE}/x.ts`],
    ["circles import under vouches", 'import { l } from "@/features/circles/queries";', `${FEATURE}/x.ts`],
    ["circle field outside the form", "row.private_name", `${FEATURE}/x.ts`],
    ["circle field outside the form", "row.member_label", PROFILE_PAGE],
    ["renderer imports an action, supabase, relationship button or admin", 'import { a } from "./actions";', `${FEATURE}/top8-card.tsx`],
    ["renderer imports an action, supabase, relationship button or admin", 'import { c } from "@/lib/supabase/server";', `${FEATURE}/endorsement-card.tsx`],
    ["renderer imports an action, supabase, relationship button or admin", 'import { B } from "@/features/relationships/relationship-button";', SECTION_LIST],
    ["Link without prefetch false", '<Link href="/x">a</Link>', `${FEATURE}/x.tsx`],
    ["Link without prefetch false", '<Link\n  href="/x"\n  className="a"\n>a</Link>', `${FEATURE}/x.tsx`],
  ])("%s: %s", (rule, src, rel) => {
    expect(scan(src, rel)).toContain(rule);
  });

  it("allows the legitimate uses", () => {
    expect(scan('db.from("vouches").select("id, body")', `${FEATURE}/queries.ts`)).toEqual([]);
    expect(scan("update({ hidden_by_subject: true })", `${FEATURE}/actions.ts`)).toEqual([]);
    expect(scan("const hidden = true;", `${FEATURE}/received-list.tsx`)).toEqual([]);
    expect(scan("type R = ReceivedVouch & { hidden: boolean };", `${FEATURE}/view-models.ts`)).toEqual([]);
    expect(scan('<input type="hidden" name="a" />', `${FEATURE}/vouch-form.tsx`)).toEqual([]);
    expect(scan("x.rpc('page_items')", PAGE_ROWS)).toEqual([]);
    expect(scan("row.private_name", `${APP_DIR}/new/page.tsx`)).toEqual([]);
    expect(scan('import { l } from "@/features/circles/queries";', `${APP_DIR}/new/page.tsx`)).toEqual([]);
    expect(scan("console.error(code);", `${FEATURE}/x.ts`)).toEqual([]);
    expect(scan('<Link href="/x" prefetch={false}>a</Link>', `${FEATURE}/x.tsx`)).toEqual([]);
    expect(scan('<Link\n  href="/x"\n  prefetch={false}\n>a</Link>', `${FEATURE}/x.tsx`)).toEqual([]);
    expect(scan('import { a } from "./view-models";', `${FEATURE}/top8-card.tsx`)).toEqual([]);
  });
});

describe("vouches silence: real files", () => {
  const cwd = process.cwd();
  const files = [
    ...[FEATURE, APP_DIR].flatMap((d) => sourceFiles(join(cwd, d))),
    ...[PROFILE_PAGE, PAGE_ROWS, CARD_PROFILES].map((f) => join(cwd, f)),
  ];

  it("scans the source tree", () => {
    expect(files.length).toBeGreaterThan(15);
  });

  it.each(files.map((f) => [relative(cwd, f), f]))("%s is silent", (rel, f) => {
    expect(scan(readFileSync(f, "utf8"), rel)).toEqual([]);
  });

  it("the shared section list is silent too", () => {
    expect(scan(readFileSync(join(cwd, SECTION_LIST), "utf8"), SECTION_LIST)).toEqual([]);
  });
});
