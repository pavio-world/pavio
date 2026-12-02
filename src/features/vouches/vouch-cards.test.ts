import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EndorsementCard } from "./endorsement-card";
import { Top8Card } from "./top8-card";
import type { EndorsementCardModel, Top8CardModel } from "./view-models";

const DOTS = ["terracotta", "cherry", "mustard", "jade", "lagoon", "violet"] as const;
const person = { href: "/amina", name: "Amina", handle: "amina", dotColour: "lagoon" } as const;
const none = { href: null, name: null, handle: null, dotColour: null } as const;

const top8 = (m: Partial<Top8CardModel> = {}) =>
  renderToStaticMarkup(createElement(Top8Card, { model: { ...person, excerpt: "Kind", ...m }, lang: "en" }));
const endorse = (m: Partial<EndorsementCardModel> = {}) =>
  renderToStaticMarkup(createElement(EndorsementCard, { model: { ...person, text: "Kind and reliable", ...m }, lang: "en" }));
const links = (html: string) => html.match(/<a[\s>]/g)?.length ?? 0;

describe.each([
  ["Top8Card", top8, "excerpt"],
  ["EndorsementCard", endorse, "text"],
] as const)("%s", (_n, render, key) => {
  it("renders a full card with one link to the handle", () => {
    const html = render();
    expect(html).toContain("Amina");
    expect(html).toContain('href="/amina"');
    expect(links(html)).toBe(1);
    expect(html).toContain("whitespace-pre-line break-words");
    expect(html).toContain("min-h-11");
  });

  it("shows the placeholder and no link when name and handle are missing", () => {
    const html = render(none);
    expect(html).toContain("Someone");
    expect(links(html)).toBe(0);
  });

  it("keeps a long word in the markup for wrapping", () => {
    const long = "x".repeat(300);
    expect(render({ [key]: long })).toContain(long);
  });

  it("escapes text that looks like a link or HTML", () => {
    const html = render({ [key]: '<a href="https://evil.test">hi</a> <script>1</script>' });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;a href=");
    expect(links(html)).toBe(1);
  });

  it.each(DOTS)("renders dot colour %s", (dot) => {
    const html = render({ dotColour: dot });
    expect(html).toContain("Amina");
    expect(links(html)).toBe(1);
  });
});
