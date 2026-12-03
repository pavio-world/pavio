import { expect, test } from "@playwright/test";

test("a signed out /notifications visit ends at sign in with next and is not cacheable", async ({ page, request }) => {
  await page.goto("/notifications");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fnotifications$/);
  const res = await request.get("/notifications", { maxRedirects: 0 });
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["cache-control"]).toContain("private");
});

test("the service worker never stores /notifications", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  await page.goto("/notifications");
  await page.waitForTimeout(1000);
  const urls = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
    }
    return out;
  });
  expect(urls.filter((p) => /^\/notifications(\/|$)/.test(p))).toEqual([]);
});

test("robots.txt disallows the three notifications entries", async ({ request }) => {
  const body = await (await request.get("/robots.txt")).text();
  for (const entry of ["/notifications$", "/notifications?", "/notifications/"]) {
    expect(body).toContain(`Disallow: ${entry}`);
  }
});

// The signed in flow needs two seeded demo logins supplied through environment variables.
// No such login that exposes no secret exists in this repo, so it is skipped.
test.skip("signed in flow: Brian views and requests, Amina accepts, Brian sees the accepted row", () => {
  // skip reason: no seeded demo login is available through E2E environment variables.
});
