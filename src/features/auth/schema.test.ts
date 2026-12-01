import { describe, expect, it } from "vitest";
import { emailSchema, isSafeReturnPath } from "./schema";

describe("isSafeReturnPath", () => {
  it("accepts same-origin paths", () => {
    expect(isSafeReturnPath("/home")).toBe(true);
    expect(isSafeReturnPath("/home?x=1")).toBe(true);
  });

  it("rejects anything that could leave the site", () => {
    for (const p of [
      "//evil.com",
      "/\\evil.com",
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
