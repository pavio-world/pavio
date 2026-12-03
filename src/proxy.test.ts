import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config, isAppRoute, isAssetPath, isPostPath, isProfilePath, isSearchPath, isStoryViewerPath, proxy } from "./proxy";

// Lets a test choose between a signed out and a signed in request without a network call.
const session = vi.hoisted(() => ({ claims: null as { sub: string } | null }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({ data: { claims: session.claims } }) } }),
}));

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

describe("app route gate", () => {
  beforeAll(() => {
    // Placeholder values: with no cookies, getClaims finds no session and makes no network call.
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  });

  it("redirects a signed out request for /home to sign in", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/home"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname + location.search).toBe("/sign-in?next=%2Fhome");
  });

  it.each(["/", "/sign-in", "/terms", "/privacy", "/offline"])("passes %s through", async (p) => {
    const res = await proxy(new NextRequest(`http://localhost:3000${p}`));
    expect(res.headers.get("location")).toBeNull();
  });
});
describe("pathname header", () => {
  it("passes the real path to server components and ignores a forged one", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/sign-in", { headers: { "x-pathname": "/onboarding" } }));
    expect(res.headers.get("x-middleware-request-x-pathname")).toBe("/sign-in");
  });
});

describe("csp nonce", () => {
  it("gives each request a fresh nonce that appears in the response CSP", async () => {
    const nonces = [];
    for (let i = 0; i < 2; i++) {
      const res = await proxy(new NextRequest("http://localhost:3000/sign-in"));
      const nonce = res.headers.get("x-middleware-request-x-nonce")!;
      expect(nonce).toBeTruthy();
      expect(res.headers.get("content-security-policy")).toContain(`'nonce-${nonce}'`);
      nonces.push(nonce);
    }
    expect(nonces[0]).not.toBe(nonces[1]);
  });

  it("also puts the CSP and static headers on a redirect", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/home"));
    expect(res.status).toBe(307);
    expect(res.headers.get("content-security-policy")).toContain("'nonce-");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("profile page caching", () => {
  it.each(["/amina", "/Amina_K", "/abc"])("treats %s as a profile path", (p) =>
    expect(isProfilePath(p)).toBe(true),
  );
  it.each(["/", "/ab", "/1abc", "/a-b", "/amina/edit", `/a${"b".repeat(30)}`])(
    "does not treat %s as a profile path",
    (p) => expect(isProfilePath(p)).toBe(false),
  );
  it.each(["/amina", "/nosuchhandle", "/admin"])("sends private, no-store for a signed out %s", async (p) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
    const res = await proxy(new NextRequest(`http://localhost:3000${p}`));
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("sends private, no-store for a signed in profile", async () => {
    session.claims = { sub: "u1" };
    const res = await proxy(new NextRequest("http://localhost:3000/amina"));
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    session.claims = null;
  });
  it("leaves a non profile path such as /sign-in without the header", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/sign-in"));
    expect(res.headers.get("cache-control")).toBeNull();
  });
});

describe("proxy matcher", () => {
  const matches = (url: string, headers: Record<string, string> = {}) =>
    unstable_doesMiddlewareMatch({ config, url, headers });
  it("matches /amina with no headers", () => expect(matches("/amina")).toBe(true));
  it("skips a next-router-prefetch request", () =>
    expect(matches("/amina", { "next-router-prefetch": "1" })).toBe(false));
  it("skips a purpose: prefetch request", () => expect(matches("/amina", { purpose: "prefetch" })).toBe(false));
  it("skips /_next/static/x", () => expect(matches("/_next/static/x")).toBe(false));
});
describe("spec 02 app routes", () => {
  const prefixes = ["/connections", "/circles", "/business", "/edit"];
  const id = "3f2c9a1e-8b7d-4c55-9e0a-1d2b3c4d5e6f";
  // The no-store header is set for every path isAppRoute accepts, so the predicate covers it.
  it.each(prefixes.flatMap((p) => [p, `${p}/x`]))("treats %s as an app route", (p) =>
    expect(isAppRoute(p)).toBe(true),
  );
  it.each(["/editor", "/circlesx", "/businesses"])("does not treat %s as an app route", (p) =>
    expect(isAppRoute(p)).toBe(false),
  );
  it.each(prefixes)("redirects a signed out request for %s to sign in", async (p) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
    const res = await proxy(new NextRequest(`http://localhost:3000${p}`));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).search).toBe(`?next=${encodeURIComponent(p)}`);
  });
  it("keeps the exact sub path in next", async () => {
    const res = await proxy(new NextRequest(`http://localhost:3000/circles/${id}`));
    expect(new URL(res.headers.get("location")!).search).toBe(`?next=${encodeURIComponent(`/circles/${id}`)}`);
  });
});
describe("spec 03 view-as route", () => {
  const id = "3f2c9a1e-8b7d-4c55-9e0a-1d2b3c4d5e6f";
  // The no-store header is set for every path isAppRoute accepts, so the predicate covers it.
  it.each(["/view-as", "/view-as/x"])("treats %s as an app route", (p) => expect(isAppRoute(p)).toBe(true));
  it("does not treat /view-asx as an app route", () => expect(isAppRoute("/view-asx")).toBe(false));
  it("redirects a signed out request with the exact path and query in next", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
    const target = `/view-as?viewer=${id}`;
    const res = await proxy(new NextRequest(`http://localhost:3000${target}`));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/sign-in");
    expect(location.search).toBe(`?next=${encodeURIComponent(target)}`);
  });
});

describe("spec 04 search route", () => {
  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  });
  it.each(["/search", "/search/x"])("treats %s as a search path", (p) => expect(isSearchPath(p)).toBe(true));
  it.each(["/searcher", "/searchlight"])("does not treat %s as a search path", (p) =>
    expect(isSearchPath(p)).toBe(false),
  );
  it.each([null, { sub: "u1" }])("sends private, no-store for /search with session %j", async (claims) => {
    session.claims = claims;
    const res = await proxy(new NextRequest("http://localhost:3000/search"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    session.claims = null;
  });
  // Property 3, header half: the query text and city never reach a response header.
  it("puts no query text or city in any response header", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/search?q=SECRETWORD&city=Nairobi"));
    res.headers.forEach((value) => {
      expect(value).not.toContain("SECRETWORD");
      expect(value).not.toContain("Nairobi");
    });
  });
});

describe("spec 05 vouches route", () => {
  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  });
  it.each(["/vouches", "/vouches/x"])("treats %s as an app route", (p) => expect(isAppRoute(p)).toBe(true));
  it("does not treat /vouchesx as an app route", () => expect(isAppRoute("/vouchesx")).toBe(false));
  it("redirects a signed out request with the exact path and query in next", async () => {
    const target = "/vouches?tab=received";
    const res = await proxy(new NextRequest(`http://localhost:3000${target}`));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/sign-in");
    expect(location.search).toBe(`?next=${encodeURIComponent(target)}`);
  });
  it.each(["/vouches", "/home"])("sends private, no-store on the signed out redirect for %s", async (p) => {
    const res = await proxy(new NextRequest(`http://localhost:3000${p}`));
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("sends private, no-store for a signed in /vouches", async () => {
    session.claims = { sub: "u1" };
    const res = await proxy(new NextRequest("http://localhost:3000/vouches"));
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    session.claims = null;
  });
});
describe("spec 06 write, gallery and post routes", () => {
  beforeAll(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-key");
  });
  it.each(["/write", "/write/x", "/gallery", "/gallery/x", "/notifications", "/notifications/x"])("treats %s as an app route", (p) =>
    expect(isAppRoute(p)).toBe(true),
  );
  it.each(["/writer", "/galleryx", "/notificationsx"])("does not treat %s as an app route", (p) => expect(isAppRoute(p)).toBe(false));
  it.each(["/write", "/gallery", "/notifications"])("redirects a signed out %s to sign in with no-store", async (p) => {
    const res = await proxy(new NextRequest(`http://localhost:3000${p}`));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).search).toBe(`?next=${encodeURIComponent(p)}`);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it.each(["/p/abc", "/p/3f2c9a1e"])("treats %s as a post path", (p) => expect(isPostPath(p)).toBe(true));
  it.each(["/p", "/p/", "/p/a/b", "/pabc"])("does not treat %s as a post path", (p) =>
    expect(isPostPath(p)).toBe(false),
  );
  it("sends private, no-store for a signed out /p/x without a redirect", async () => {
    const res = await proxy(new NextRequest("http://localhost:3000/p/abc"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("guards the story viewer and the composer: sign-in redirect and no-store", async () => {
    expect(isStoryViewerPath("/amina/stories")).toBe(true);
    expect(isStoryViewerPath("/amina/stories/x")).toBe(true);
    for (const p of ["/amina/storiesx", "/am/stories", "/amina"]) expect(isStoryViewerPath(p)).toBe(false);
    for (const p of ["/amina/stories", "/home/story"]) {
      const res = await proxy(new NextRequest(`http://localhost:3000${p}?id=1`));
      expect(res.status).toBe(307);
      expect(new URL(res.headers.get("location")!).search).toBe(`?next=${encodeURIComponent(`${p}?id=1`)}`);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
  });
});
