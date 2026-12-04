import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("vouches nav link", () => {
  const layout = read("src/components/app-nav.tsx");

  it("adds the Vouches item to the app shell nav", () => {
    expect(layout).toMatch(/\{\s*key:\s*"nav\.vouches",\s*href:\s*"\/vouches"\s*\}/);
  });

  it("renders nav links without prefetch and with a 44 px target", () => {
    expect(layout).toContain("prefetch={false}");
    expect(layout).toContain("min-h-11");
  });

  it("keeps the profile page free of other /vouches links", () => {
    for (const f of ["src/app/(public)/[handle]/page.tsx", "src/features/profiles/public-profile.tsx"]) {
      expect(read(f)).not.toMatch(/["'`]\/vouches/);
    }
  });
});
