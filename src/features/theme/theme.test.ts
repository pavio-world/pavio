import { describe, expect, it } from "vitest";
import { parseThemeMode } from "./theme";

describe("parseThemeMode", () => {
  it("keeps known values", () => {
    expect(parseThemeMode("light")).toBe("light");
    expect(parseThemeMode("dark")).toBe("dark");
    expect(parseThemeMode("system")).toBe("system");
  });

  it("maps unknown, empty and missing values to system", () => {
    for (const raw of ["blue", "", "DARK", undefined, null]) {
      expect(parseThemeMode(raw)).toBe("system");
    }
  });
});
