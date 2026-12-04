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

describe("PublicProfile vouch slot and children", () => {
  const renderWith = (vouchState: "none" | "sign_in" | "vouch" | "edit", children?: string) =>
    renderToStaticMarkup(
      createElement(
        PublicProfile,
        {
          profile,
          counts: { connections: 0, followers: 0 },
          buttonState: "none",
          editHref: null,
          viewAsHref: null,
          lang: "en",
          relationshipId: null,
          vouchState,
          vouchId: "v1",
        },
        children ? createElement("section", null, children) : undefined,
      ),
    );
  it("renders nothing for none", () => {
    expect(renderWith("none")).not.toContain("vouch");
  });
  it("renders the three links", () => {
    expect(renderWith("sign_in")).toContain('href="/sign-in?next=/amina"');
    expect(renderWith("vouch")).toContain('href="/vouches/new?to=amina"');
    expect(renderWith("edit")).toContain('href="/vouches/v1/edit"');
  });
  it("renders children after the links", () => {
    const html = renderWith("vouch", "SECTIONS");
    expect(html.indexOf("SECTIONS")).toBeGreaterThan(html.indexOf("/vouches/new"));
  });
});

describe("ProfileHeader", () => {
  it("shows the tags as the profession line and leaves the bio to the About tab", () => {
    const html = renderToStaticMarkup(
      createElement(PublicProfile, {
        profile: { ...profile, bio: "My bio", what_i_do: ["baker"] } as typeof profile,
        counts: { connections: 0, followers: 0 },
        buttonState: "none",
        editHref: null,
        viewAsHref: null,
        lang: "en",
        relationshipId: null,
      }),
    );
    expect(html).not.toContain("My bio");
    expect(html).toContain("baker");
  });
});
