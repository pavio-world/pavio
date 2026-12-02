import { describe, expect, it } from "vitest";

import { fill } from "./fill";

describe("fill", () => {
  it("replaces the placeholder with the count", () => {
    expect(fill("{n} people", 3)).toBe("3 people");
  });

  it("returns text without a placeholder unchanged", () => {
    expect(fill("1 person", 5)).toBe("1 person");
  });

  it("fills zero", () => {
    expect(fill("{n} of 8 featured", 0)).toBe("0 of 8 featured");
  });
});
