import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackHomeLink } from "./back-home-link";
const html = (signedIn: boolean, lang: "en" | "sw") =>
  renderToStaticMarkup(createElement(BackHomeLink, { signedIn, lang }));
describe("BackHomeLink", () => {
  it("renders one link to /home with a 44 px target", () => {
    for (const [lang, text] of [["en", "Back to home"], ["sw", "Rudi nyumbani"]] as const) {
      const h = html(true, lang);
      expect(h.match(/<a /g)).toHaveLength(1);
      expect(h).toContain('href="/home"');
      expect(h).toContain("min-h-11");
      expect(h).toContain(`>${text}<`);
    }
  });
  it("renders nothing when signed out", () => {
    expect(html(false, "en")).toBe("");
    expect(html(false, "sw")).toBe("");
  });
});
