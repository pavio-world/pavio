import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { WrittenList } from "./written-list";
import type { WrittenRowModel } from "./view-models";

vi.mock("./actions", () => ({ saveTop8: vi.fn() }));

const row = (id: string, name: string, position: number | null): WrittenRowModel => ({
  id,
  name,
  handle: name.toLowerCase(),
  href: `/${name.toLowerCase()}`,
  dotColour: "lagoon",
  body: "Great",
  position,
  createdAt: "2026-12-01T00:00:00Z",
  narrowed: false,
});
const rows = [row("a", "Amina", 1), row("b", "Brian", 2), row("c", "Carol", null)];
const html = renderToStaticMarkup(createElement(WrittenList, { rows, lang: "en" }));
const button = (label: string) => new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`);

describe("WrittenList", () => {
  it("disables Move up on the first featured row and Move down on the last", () => {
    expect(html.match(button("Move up the vouch for Amina"))![0]).toContain("disabled");
    expect(html.match(button("Move down the vouch for Amina"))![0]).not.toContain("disabled=");
    expect(html.match(button("Move up the vouch for Brian"))![0]).not.toContain("disabled=");
    expect(html.match(button("Move down the vouch for Brian"))![0]).toContain("disabled");
  });

  it("names every control with the subject's name", () => {
    expect(html).toContain('aria-label="Remove from Top 8 the vouch for Brian"');
    expect(html).toContain('aria-label="Feature vouch for Carol"');
    expect(html).not.toContain("Feature vouch for Amina");
  });

  it("shows no hidden, audience or circle text", () => {
    expect(html).not.toMatch(/hidden|audience|circle/i);
  });
});
