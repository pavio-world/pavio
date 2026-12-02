import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ViewerOption } from "../types";
import type { CircleFilterEntry } from "./circle-filter";
import { ViewerPicker } from "./viewer-picker";

const bri: ViewerOption = { profileId: "11111111-1111-4111-8111-111111111111", kind: "connection", displayName: "Brian", handle: "brian" };
const kah: ViewerOption = { profileId: "22222222-2222-4222-8222-222222222222", kind: "follower", displayName: "Kahawa", handle: "kahawa" };
const circles: CircleFilterEntry[] = [
  { key: "c0", label: "the cabal", memberIds: [bri.profileId] },
  { key: "c1", label: "Secret Family", memberIds: [] },
];
const render = (p: { options?: ViewerOption[]; circles?: CircleFilterEntry[]; selectedId?: string | null; lang?: "en" | "sw" }) =>
  renderToStaticMarkup(
    createElement(ViewerPicker, { options: p.options ?? [bri, kah], circles: p.circles ?? [], selectedId: p.selectedId ?? null, lang: p.lang ?? "en" }),
  );

describe("ViewerPicker", () => {
  it("is a GET form with exactly one named control, the viewer (Property 4)", () => {
    const html = render({ circles });
    expect(html).toContain('method="get"');
    expect(html).toContain('action="/view-as"');
    expect([...html.matchAll(/ name="([^"]*)"/g)].map((m) => m[1])).toEqual(["viewer"]);
  });
  it("gives the circle filter no name attribute", () => {
    expect(render({ circles })).toMatch(/<select id="circle-filter"(?![^>]*name=)/);
  });
  it("shows private names only as option text and no circle id (Property 3)", () => {
    const html = render({ circles });
    expect(html).toContain(">the cabal</option>");
    expect(html).toContain(">Secret Family</option>");
    expect(html).not.toContain("c0-uuid");
    expect(html.match(/the cabal/g)).toHaveLength(1);
  });
  it("marks the selected viewer and lists A stranger first", () => {
    const html = render({ selectedId: kah.profileId });
    expect(html).toMatch(/<option value="" ?>A stranger<\/option>/);
    expect(html).toMatch(new RegExp(`value="${kah.profileId}" selected=""`));
    expect(html).toContain("Brian (@brian) · Connection");
    expect(html).toContain("Kahawa (@kahawa) · Follower");
  });
  it("hides the filter without circles", () => {
    expect(render({})).not.toContain("circle-filter");
  });
  it("shows the noViewers line with only A stranger", () => {
    const html = render({ options: [] });
    expect(html).toContain("You have no one to preview as yet.");
    expect(html.match(/<option/g)).toHaveLength(1);
  });
  it("always shows the stranger note, in Swahili too", () => {
    expect(render({})).toContain("sees what a signed out visitor sees.");
    expect(render({ lang: "sw" })).toContain("Mgeni");
  });
});
