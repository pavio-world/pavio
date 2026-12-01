import { describe, expect, it } from "vitest";
import { en } from "@/config/strings/en";
import { sw } from "@/config/strings/sw";
import { parseLanguage, t, type StringKey } from "./index";

describe("t", () => {
  it("returns the string for each language", () => {
    expect(t("landing.tagline", "en")).toBe("Your place in the world.");
    expect(t("landing.tagline", "sw")).toBe("Nafasi yako duniani.");
  });

  it("returns the key itself for an unknown key", () => {
    expect(t("no.such.key" as StringKey, "en")).toBe("no.such.key");
    expect(t("no.such.key" as StringKey, "sw")).toBe("no.such.key");
  });
});

describe("catalogues", () => {
  it("has the same keys in English and Swahili", () => {
    expect(Object.keys(sw).sort()).toEqual(Object.keys(en).sort());
  });

  it("has a non-empty string for every key in both languages", () => {
    for (const cat of [en, sw] as Record<string, string>[]) {
      for (const [key, value] of Object.entries(cat)) {
        expect(typeof value, key).toBe("string");
        expect(value.trim().length, key).toBeGreaterThan(0);
      }
    }
  });
});

describe("parseLanguage", () => {
  it("keeps en and sw", () => {
    expect(parseLanguage("en")).toBe("en");
    expect(parseLanguage("sw")).toBe("sw");
  });

  it("falls back to en for anything else", () => {
    for (const v of ["fr", "SW", "", null, undefined]) expect(parseLanguage(v)).toBe("en");
  });
});
