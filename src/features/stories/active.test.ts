import { describe, expect, it } from "vitest";
import { isStoryActive } from "./active";

const EXPIRES = "2026-01-02T00:00:00.000Z";
const at = (offsetMs: number) => new Date(Date.parse(EXPIRES) + offsetMs).toISOString();

describe("isStoryActive", () => {
  it("is active one ms before expiry", () => {
    expect(isStoryActive(EXPIRES, at(-1))).toBe(true);
  });
  it("is inactive exactly at expiry", () => {
    expect(isStoryActive(EXPIRES, at(0))).toBe(false);
  });
  it("is inactive one ms after expiry", () => {
    expect(isStoryActive(EXPIRES, at(1))).toBe(false);
  });
  it("accepts a Date for now", () => {
    expect(isStoryActive(EXPIRES, new Date(at(-1)))).toBe(true);
  });
  it.each([null, undefined, "", "garbage"])("is inactive for expiresAt %j", (v) => {
    expect(isStoryActive(v, at(-1))).toBe(false);
  });
  it("is inactive for an unparsable now", () => {
    expect(isStoryActive(EXPIRES, "garbage")).toBe(false);
    expect(isStoryActive(EXPIRES, new Date("garbage"))).toBe(false);
  });
});
