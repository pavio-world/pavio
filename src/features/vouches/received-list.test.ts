import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ReceivedList } from "./received-list";
import type { ReceivedRowModel } from "./view-models";

const row = (id: string, name: string | null, hidden: boolean): ReceivedRowModel => ({
  id,
  name,
  handle: name ? name.toLowerCase() : null,
  href: name ? `/${name.toLowerCase()}` : null,
  dotColour: name ? "lagoon" : null,
  body: "Reliable and kind",
  createdAt: "2026-12-01T10:00:00Z",
  hidden,
});
const ida = "11111111-1111-4111-8111-111111111111";
const idb = "22222222-2222-4222-8222-222222222222";
const html = renderToStaticMarkup(
  createElement(ReceivedList, { rows: [row(ida, "Amina", false), row(idb, "Brian", true)], lang: "en" }),
);

describe("ReceivedList", () => {
  it("shows author, handle, text, date and the hidden state only on hidden rows", () => {
    expect(html).toContain("Amina");
    expect(html).toContain("@brian");
    expect(html).toContain("Reliable and kind");
    expect(html).toContain("2026-12-01");
    expect(html.match(/Hidden from your page/g)).toHaveLength(1);
  });

  it("has no control, audience word or uuid other than ids", () => {
    expect(html).not.toMatch(/<button|<form|<input|<select|audience|circle|\/edit/i);
    const uuids = html.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) ?? [];
    expect(uuids.every((u) => [ida, idb].includes(u))).toBe(true);
  });

  it("falls back to the unknown name", () => {
    const h = renderToStaticMarkup(createElement(ReceivedList, { rows: [row(ida, null, false)], lang: "en" }));
    expect(h).not.toContain("<a ");
  });
});
