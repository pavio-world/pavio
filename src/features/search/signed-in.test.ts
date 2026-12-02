import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { isSignedIn } = await import("./signed-in");

describe("isSignedIn", () => {
  it("is false for null, undefined, {} and an empty sub", () => {
    expect(isSignedIn(null)).toBe(false);
    expect(isSignedIn(undefined)).toBe(false);
    expect(isSignedIn({})).toBe(false);
    expect(isSignedIn({ sub: "" })).toBe(false);
  });
  it("is true for a uuid sub", () => {
    expect(isSignedIn({ sub: "11111111-1111-4111-8111-111111111111" })).toBe(true);
  });
});
