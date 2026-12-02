import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VouchButton } from "./vouch-button";

const r = (state: "none" | "sign_in" | "vouch" | "edit", vouchId: string | null = "v1") =>
  renderToStaticMarkup(createElement(VouchButton, { state, handle: "amina", vouchId, lang: "en" }));

describe("VouchButton", () => {
  it("renders null for none", () => expect(r("none")).toBe(""));
  it("links per state with 44px height", () => {
    expect(r("sign_in")).toContain('href="/sign-in?next=/amina"');
    expect(r("vouch")).toContain('href="/vouches/new?to=amina"');
    expect(r("edit")).toContain('href="/vouches/v1/edit"');
    expect(r("vouch")).toContain("h-11");
  });
  it("renders nothing for edit without an id", () => expect(r("edit", null)).toBe(""));
});
