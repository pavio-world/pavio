import { describe, expect, it } from "vitest";
import { en } from "@/config/strings/en";
import { sw } from "@/config/strings/sw";
import { SUGGESTION_WORDS, suggestionHref } from "./suggestions";

describe("suggestions", () => {
  it("holds the five words in order", () => {
    expect([...SUGGESTION_WORDS]).toEqual(["nutritionist", "plumber", "investor", "founder", "cafe"]);
  });
  it("builds the search href", () => {
    for (const w of SUGGESTION_WORDS) expect(suggestionHref(w)).toBe(`/search?q=${w}`);
  });
  it("uses no word as a string catalogue key", () => {
    for (const w of SUGGESTION_WORDS) {
      expect(Object.keys(en)).not.toContain(w);
      expect(Object.keys(sw)).not.toContain(w);
    }
  });
});
