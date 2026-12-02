import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CITIES } from "@/config/cities";
import { SearchForm } from "./search-form";

const html = (props: Partial<Parameters<typeof SearchForm>[0]> = {}) =>
  renderToStaticMarkup(createElement(SearchForm, { lang: "en", ...props }));

describe("SearchForm markup", () => {
  it("is a GET form to /search", () => {
    const h = html();
    expect(h).toContain('method="get"');
    expect(h).toContain('action="/search"');
    expect(h).toContain('role="search"');
  });

  it("gives the input its attributes", () => {
    const h = html();
    for (const a of ['type="search"', 'name="q"', 'enterKeyHint="search"', 'autoComplete="off"', 'maxLength="100"']) {
      expect(h).toContain(a);
    }
  });

  it("shows the searched value", () => {
    expect(html({ query: "plumber" })).toContain('value="plumber"');
  });

  it("lists the cities after an empty first option", () => {
    const h = html();
    const city = h.match(/<select[^>]*name="city"[^>]*>(.*?)<\/select>/)![1];
    const values = [...city.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
    expect(values).toEqual(["", ...CITIES]);
    const type = h.match(/<select[^>]*name="type"[^>]*>(.*?)<\/select>/)![1];
    expect([...type.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1])).toEqual(["", "person", "business"]);
  });

  it("keeps the chosen type and city selected", () => {
    const h = html({ type: "business", city: "Kisumu" });
    expect(h).toContain('<option value="business" selected="">');
    expect(h).toContain('<option value="Kisumu" selected="">');
  });

  it("has no handler and is not a client component", () => {
    expect(html()).not.toContain("onChange");
    for (const f of ["search-box.tsx", "search-form.tsx"]) {
      const src = readFileSync(new URL(f, import.meta.url), "utf8");
      expect(src).not.toContain("use client");
      expect(src).not.toContain("onChange");
    }
  });
});
