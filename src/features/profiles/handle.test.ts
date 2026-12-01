import { describe, expect, it } from "vitest";
import { normaliseHandle } from "./handle";

describe("normaliseHandle", () => {
  it("lowercases a valid handle", () => {
    expect(normaliseHandle("Amina")).toBe("amina");
  });
  it.each(["ab", "1abc", "a-b", "", "a".repeat(31)])("rejects %j", (raw) => {
    expect(normaliseHandle(raw)).toBeNull();
  });
  it("accepts 3 and 30 characters", () => {
    expect(normaliseHandle("abc")).toBe("abc");
    expect(normaliseHandle("a".repeat(30))).toBe("a".repeat(30));
  });
});
