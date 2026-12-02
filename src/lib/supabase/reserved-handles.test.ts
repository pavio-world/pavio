import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Route coverage check (Property 3, Req 8.1, 8.2). Reads the real tree from disk, no database.
// Validates: Requirements 8.1, 8.2

const root = process.cwd();
const HANDLE_FORMAT = /^[a-z][a-z0-9_]{2,29}$/;
const NON_ROUTE_STEMS = new Set([
  "layout", "page", "template", "default", "loading", "error",
  "global-error", "not-found", "route", "globals",
]);

const stem = (name: string) => name.split(".")[0];

function readMigrations(): string[] {
  const dir = join(root, "supabase", "migrations");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    // Drop SQL line comments so words in comments are not counted.
    .map((f) => readFileSync(join(dir, f), "utf8").replace(/--.*$/gm, ""));
}

function reservedWords(migrations: string[]): Set<string> {
  const words = new Set<string>();
  const insert = /insert\s+into\s+public\.reserved_handles\s*\(\s*word\s*\)\s*values([^;]*);/gi;
  for (const sql of migrations) {
    for (const m of sql.matchAll(insert)) {
      for (const w of m[1].matchAll(/'([^']*)'/g)) words.add(w[1]);
    }
  }
  return words;
}

function appNames(dir: string): string[] {
  const names: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const { name } = entry;
    if (name.startsWith(".") || /\.test\./.test(name)) continue;
    if (entry.isDirectory()) {
      if (/^\(\.{1,3}\)/.test(name)) continue; // intercepting folder
      if (/^\(.+\)$/.test(name)) names.push(...appNames(join(dir, name))); // route group
      else if (/^\[/.test(name) || name.startsWith("_") || name.startsWith("@")) continue;
      else names.push(name);
    } else if (!NON_ROUTE_STEMS.has(stem(name))) {
      names.push(stem(name));
    }
  }
  return names;
}

function publicNames(): string[] {
  return readdirSync(join(root, "public"))
    .filter((n) => !n.startsWith("."))
    .map(stem);
}

describe("route coverage of reserved handles", () => {
  const migrations = readMigrations();
  const reserved = reservedWords(migrations);
  const discovered = [...new Set([...appNames(join(root, "src", "app")), ...publicNames()])];

  it("no migration deletes, updates or truncates reserved_handles", () => {
    const removes = /delete\s+from\s+public\.reserved_handles|update\s+public\.reserved_handles|truncate[^;]*reserved_handles/i;
    expect(migrations.filter((sql) => removes.test(sql))).toHaveLength(0);
  });

  it("finds the expected names and reserved words (not a vacuous pass)", () => {
    expect(discovered).toContain("auth");
    expect(discovered).toContain("onboarding");
    expect(reserved.has("api")).toBe(true);
  });

  it("covers the vouches route folder", () => {
    expect(discovered).toContain("vouches");
    expect(reserved.has("vouches")).toBe(true);
  });

  it("covers the write and gallery route folders", () => {
    for (const name of ["write", "gallery"]) {
      // The folders arrive in later tasks; once present they must be in `discovered`.
      expect(reserved.has(name)).toBe(true);
    }
  });
  it("reserves every top level route or public name that passes the handle format", () => {
    const missing = discovered.filter((n) => HANDLE_FORMAT.test(n) && !reserved.has(n));
    expect(missing, `not in reserved_handles: ${missing.join(", ")}`).toEqual([]);
  });
});
