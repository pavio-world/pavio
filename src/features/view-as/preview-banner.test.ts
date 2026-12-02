import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PreviewBanner } from "./preview-banner";
import type { SimulatedViewer } from "./types";

const render = (viewer: SimulatedViewer, lang: "en" | "sw" = "en") =>
  renderToStaticMarkup(createElement(PreviewBanner, { viewer, handle: "amina", lang }));
const brian = { kind: "connection", profileId: "p1", displayName: "Brian" } as SimulatedViewer;

describe("PreviewBanner", () => {
  it("is a labelled region with the prefix and the name", () => {
    const html = render(brian);
    expect(html).toContain('aria-label="Preview"');
    expect(html).toContain("Previewing as");
    expect(html).toContain("<strong>Brian</strong>");
    expect(html).toContain("This is a preview. Its buttons are turned off.");
  });
  it("names a stranger, in both languages", () => {
    expect(render({ kind: "stranger" } as SimulatedViewer)).toContain("<strong>a stranger</strong>");
    expect(render({ kind: "stranger" } as SimulatedViewer, "sw")).toContain("<strong>mgeni</strong>");
  });
  it("links to the picker and back to the page", () => {
    const html = render(brian);
    expect(html).toContain('href="#viewer-picker"');
    expect(html).toContain("Change viewer");
    expect(html).toContain('href="/amina"');
    expect(html).toContain("Leave preview");
  });
  it("has no dismiss button and no circle data", () => {
    const html = render(brian);
    expect(html).not.toContain("<button");
    expect(html.replace(/<svg.*<\/svg>/, "")).not.toMatch(/circle/i);
  });
});
