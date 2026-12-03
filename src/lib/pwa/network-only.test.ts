import { describe, expect, it } from "vitest";
import { isNetworkOnly } from "./network-only";

const u = (s: string) => new URL(s, "https://pavio.world");

describe("isNetworkOnly", () => {
  it.each([
    "/api/x",
    "/auth/callback",
    "/sign-in",
    "/onboarding",
    "/home",
    "/connections",
    "/circles/3f2c9a1e",
    "/business/new",
    "/edit",
    "/view-as",
    "/view-as/x",
    "/search",
    "/search?q=a",
    "/search/x",
    "/vouches",
    "/vouches/x",
    "/vouches/3f2c9a1e/edit",
    "/write",
    "/write/x",
    "/gallery",
    "/gallery/x",
    "/notifications",
    "/notifications/x",
    "/p/3f2c9a1e",
    "/terms?token=abc",
    "/storage/v1/object/sign/bucket/file",
  ])("is network only for %s", (path) => expect(isNetworkOnly(u(path))).toBe(true));

  it("is network only for the Supabase host", () =>
    expect(isNetworkOnly(new URL("https://abc.supabase.co/rest/v1/x"), "abc.supabase.co")).toBe(true));

  it.each(["/", "/terms", "/offline", "/homepage", "/searcher", "/searchlight", "/vouchesx", "/writer", "/galleryx", "/notificationsx", "/pavio", "/_next/static/a.js"])(
    "is not network only for %s",
    (path) => expect(isNetworkOnly(u(path))).toBe(false),
  );
  it("is network only for story viewer paths and /home/story, not look-alikes", () => {
    for (const p of ["/amina/stories", "/amina/stories/x", "/home/story"]) expect(isNetworkOnly(u(p))).toBe(true);
    for (const p of ["/amina/storiesx", "/amina"]) expect(isNetworkOnly(u(p))).toBe(false);
  });
});
