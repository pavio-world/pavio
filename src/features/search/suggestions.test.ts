import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { en } from "@/config/strings/en";
import { sw } from "@/config/strings/sw";
import { SUGGESTION_WORDS, suggestionHref } from "./suggestions";
import { SuggestionsRow } from "./suggestions-row";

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

describe("SuggestionsRow", () => {
  const labels = {
    nutritionist: "mtaalamu wa lishe",
    plumber: "fundi bomba",
    investor: "mwekezaji",
    founder: "mwanzilishi",
    cafe: "mkahawa",
  };
  const links = (lang: "en" | "sw") =>
    [...renderToStaticMarkup(createElement(SuggestionsRow, { lang })).matchAll(/<a [^>]*?href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(
      (m) => ({ href: m[1], text: m[2] }),
    );
  it("translates the text and never the href", () => {
    const e = links("en");
    const s = links("sw");
    expect(e).toHaveLength(5);
    expect(s).toHaveLength(5);
    SUGGESTION_WORDS.forEach((w, i) => {
      expect(e[i].href).toBe(`/search?q=${w}`);
      expect(s[i].href).toBe(e[i].href);
      expect(e[i].text).toBe(w);
      expect(s[i].text).toBe(labels[w]);
      expect(s[i].text).not.toBe(e[i].text);
      expect(s[i].href).not.toContain(encodeURIComponent(labels[w]));
      expect(s[i].href).not.toContain(labels[w]);
    });
  });
});
