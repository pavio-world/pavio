import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { circleHref } from "./href";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("circle silence", () => {
  it.each(["src/app/(public)", "src/features/profiles", "src/features/relationships"])(
    "%s never imports features/circles",
    (dir) => {
      const files = sourceFiles(join(process.cwd(), dir));
      expect(files.length).toBeGreaterThan(0);
      for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/features\/circles/);
    },
  );

  it("builds circle hrefs from a uuid only", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    expect(circleHref(id)).toBe(`/circles/${id}`);
    expect(() => circleHref("the cabal")).toThrow();
  });

  it("no console call in features/circles prints error.message", () => {
    for (const f of sourceFiles(join(process.cwd(), "src/features/circles"))) {
      const src = readFileSync(f, "utf8");
      for (const call of src.match(/console\.\w+\([^;]*\)/g) ?? []) expect(call, f).not.toMatch(/\.message/);
    }
  });
});
