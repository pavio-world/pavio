import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublicProfile } from "./public-profile";

const profile = {
  id: "00000000-0000-4000-8000-000000000001",
  type: "person",
  handle: "amina",
  display_name: "Amina",
  bio: null,
  city: null,
  country: null,
  business_details: null,
  dot_colour: "terracotta",
  what_i_do: [],
} as unknown as Parameters<typeof PublicProfile>[0]["profile"];

const render = (viewAsHref: string | null) =>
  renderToStaticMarkup(
    createElement(PublicProfile, {
      profile,
      counts: { connections: 0, followers: 0 },
      buttonState: "none",
      editHref: null,
      viewAsHref,
      lang: "en",
      relationshipId: null,
    }),
  );

describe("PublicProfile view as entry", () => {
  it("shows the link when viewAsHref is set", () => {
    expect(render("/view-as")).toContain('href="/view-as"');
  });
  it("shows no link when viewAsHref is null", () => {
    expect(render(null)).not.toContain("/view-as");
  });
});
