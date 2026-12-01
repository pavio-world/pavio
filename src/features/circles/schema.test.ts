import { describe, expect, it } from "vitest";
import { memberLabelSchema, privateNameSchema, saveLabelSchema } from "./schema";

describe("circle schemas", () => {
  it.each([privateNameSchema, memberLabelSchema])("trims and bounds 1 to 50", (s) => {
    expect(s.safeParse("   ").success).toBe(false);
    expect(s.safeParse("").success).toBe(false);
    expect(s.safeParse("a".repeat(50)).success).toBe(true);
    expect(s.safeParse("a".repeat(51)).success).toBe(false);
    expect(s.parse("  the cabal ")).toBe("the cabal");
  });

  it("requires a label only when the switch is on", () => {
    expect(saveLabelSchema.safeParse({ show: true }).success).toBe(false);
    expect(saveLabelSchema.safeParse({ show: true, label: " " }).success).toBe(false);
    expect(saveLabelSchema.safeParse({ show: true, label: "Family" }).success).toBe(true);
    expect(saveLabelSchema.safeParse({ show: false }).success).toBe(true);
  });
});
