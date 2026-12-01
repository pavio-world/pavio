import { describe, expect, it } from "vitest";
import { emailSchema, isSafeReturnPath } from "./schema";

describe("isSafeReturnPath", () => {
  it("accepts same-origin paths", () => {
    expect(isSafeReturnPath("/home")).toBe(true);
    expect(isSafeReturnPath("/home?x=1")).toBe(true);
    expect(isSafeReturnPath("/%09")).toBe(true); // encoded, stays a path on this origin
  });

  it("rejects anything that could leave the site", () => {
    for (const p of [
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\r/evil.com",
      "/\t\\evil.com",
      "/a\\b",
      "/%09/evil.com".replace("%09", "\t"),
      "http://evil.com",
      "https://evil.com",
      "javascript:alert(1)",
      "",
      "home",
      undefined,
      null,
      42,
    ]) {
      expect(isSafeReturnPath(p)).toBe(false);
    }
  });
});

describe("emailSchema", () => {
  it("accepts a valid address and trims spaces", () => {
    expect(emailSchema.parse(" amina@example.com ")).toBe("amina@example.com");
  });

  it("rejects invalid or missing addresses", () => {
    for (const e of ["", "amina", "amina@", "@example.com", "a b@example.com", undefined]) {
      expect(emailSchema.safeParse(e).success).toBe(false);
    }
  });
});
