import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DisabledRelationshipButton } from "./disabled-relationship-button";

const render = (pageType: "person" | "business", lang: "en" | "sw" = "en") =>
  renderToStaticMarkup(createElement(DisabledRelationshipButton, { pageType, lang }));

describe("DisabledRelationshipButton", () => {
  it("is disabled, described by the note, and labelled by page type", () => {
    const person = render("person");
    expect(person).toMatch(/<button[^>]*disabled/);
    expect(person).toContain('aria-describedby="preview-button-note"');
    expect(person).toContain(">Connect</button>");
    expect(person).toContain('id="preview-button-note"');
    expect(person).toContain("Turned off in a preview.");
    expect(render("business")).toContain(">Follow</button>");
    expect(render("person", "sw")).toContain(">Unganisha</button>");
  });
  it("has no link and no handler", () => {
    for (const html of [render("person"), render("business")]) {
      expect(html).not.toContain("<a");
      expect(html).not.toMatch(/onclick/i);
      expect(html).not.toContain('type="submit"');
    }
  });
});
