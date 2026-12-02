import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ReceivedList } from "./received-list";
import type { ReceivedRowModel } from "./view-models";

vi.mock("./actions", () => ({ setVouchHidden: vi.fn() }));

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

  it("has one control per row: hide when shown, show again when hidden, named for the author", () => {
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Hide from my page the vouch from Amina"');
    expect(html).toContain('aria-label="Show again on my page the vouch from Brian"');
    expect(html.match(/>Hide from my page</g)).toHaveLength(1);
    expect(html.match(/>Show again</g)).toHaveLength(1);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('role="alert"');
  });

  it("has no other control, audience word or uuid other than ids", () => {
    expect(html).not.toMatch(/<form|<input|<select|audience|circle|\/edit/i);
    const uuids = html.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) ?? [];
    expect(uuids.every((u) => [ida, idb].includes(u))).toBe(true);
  });

  it("falls back to the unknown name", () => {
    const h = renderToStaticMarkup(createElement(ReceivedList, { rows: [row(ida, null, false)], lang: "en" }));
    expect(h).not.toContain("<a ");
  });
});
