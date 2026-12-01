import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { isAssetPath, proxy } from "./proxy";

describe("isAssetPath", () => {
  it.each([
    "/_next/static/x",
    "/_next/image",
    "/brand/x.svg",
    "/icons/x.png",
    "/manifest.webmanifest",
    "/serwist/sw.js",
    "/favicon.ico",
    "/robots.txt",
    "/sitemap.xml",
  ])("is true for %s", (p) => expect(isAssetPath(p)).toBe(true));

  it.each(["/", "/home", "/sign-in", "/brandon"])("is false for %s", (p) =>
    expect(isAssetPath(p)).toBe(false),
  );
});

describe("proxy", () => {
  it("writes no cookies for an asset path", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/brand/x.svg"));
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
