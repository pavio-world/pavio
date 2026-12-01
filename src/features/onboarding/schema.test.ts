import { describe, expect, it } from "vitest";
import { displayNameSchema, handleSchema, onboardingSchema } from "./schema";

const valid = { handle: "amina", displayName: "Amina", language: "en", dotColour: "jade", terms: true };

describe("handleSchema", () => {
  it("accepts 3 and 30 characters", () => {
    expect(handleSchema.safeParse("abc").success).toBe(true);
    expect(handleSchema.safeParse("a" + "b".repeat(29)).success).toBe(true);
  });
  it.each(["ab", "a" + "b".repeat(30), "1abc", "Abc", "ab-c"])("rejects %s", (h) => {
    expect(handleSchema.safeParse(h).success).toBe(false);
  });
});

describe("displayNameSchema", () => {
  it("rejects blank and whitespace only", () => {
    expect(displayNameSchema.safeParse("").success).toBe(false);
    expect(displayNameSchema.safeParse("   ").success).toBe(false);
  });
  it("accepts 80 characters after trimming", () => {
    expect(displayNameSchema.safeParse(` ${"x".repeat(80)} `).success).toBe(true);
    expect(displayNameSchema.safeParse("x".repeat(81)).success).toBe(false);
  });
});

describe("onboardingSchema", () => {
  it("accepts a valid input", () => {
    expect(onboardingSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects terms false", () => {
    expect(onboardingSchema.safeParse({ ...valid, terms: false }).success).toBe(false);
  });
  it("rejects an unknown language or colour", () => {
    expect(onboardingSchema.safeParse({ ...valid, language: "fr" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ ...valid, dotColour: "pink" }).success).toBe(false);
  });
});
