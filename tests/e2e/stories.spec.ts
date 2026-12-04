import { expect, test } from "@playwright/test";

const readCaches = async () => {
  const out: string[] = [];
  for (const name of await caches.keys()) {
    const cache = await caches.open(name);
    for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
  }
  return out;
};

for (const path of ["/amina/stories", "/home/story"]) {
  test(`signed out ${path} ends at sign in and is not cacheable`, async ({ page, request }) => {
    await page.goto(path);
    expect(new URL(page.url()).pathname).toBe("/sign-in");
    const res = await request.get(path, { maxRedirects: 0 });
    const cc = res.headers()["cache-control"] ?? "";
    expect(cc).toContain("private");
    expect(cc).toContain("no-store");
  });
}

test("the service worker never stores story routes", async ({ page }) => {
  // The worker may reload or abort a navigation on first load, so retry the whole visit.
  await expect(async () => {
    await page.goto("/");
    await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
    for (const path of ["/amina/stories", "/home/story"]) await page.goto(path);
    await page.waitForTimeout(1000);
    const urls = await page.evaluate(readCaches);
    expect(urls.filter((p) => /\/stories$|^\/home\/story(\/|$)/.test(p))).toEqual([]);
  }).toPass({ timeout: 20000 });
});

test("robots.txt disallows story viewer paths", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /*/stories");
});

test("a profile with a circle-only story renders like one with none", async ({ request }) => {
  // Signed out, /amina (circles story) must expose no ring or story link, same as a profile with no story.
  for (const handle of ["amina", "kahawacorner"]) {
    const res = await request.get(`/${handle}`);
    expect(res.status()).toBe(200);
    expect(await res.text()).not.toMatch(/href="\/[^"]*\/stories/);
  }
});

// Skipped: no seeded profile has a public Active_Story (Zawadi's is expired, Amina's is circles).
test.skip("the ring shows signed out on a public profile with a public active story", () => {});

// Skipped: no seeded demo login exposed through E2E environment variables exists.
test.skip("signed in flow: post a story to a circle and view it", () => {});
