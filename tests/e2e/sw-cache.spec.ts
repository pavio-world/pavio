import { expect, test } from "@playwright/test";

test("the service worker registers and becomes ready", async ({ page, request }) => {
  const script = await request.get("/serwist/sw.js");
  expect(script.status()).toBe(200);
  expect(script.headers()["content-type"]).toContain("javascript");

  await page.goto("/");
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(`${new URL(page.url()).origin}/`);
});

test("signed in routes are never stored in any cache", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  for (const path of ["/home", "/sign-in", "/onboarding"]) await page.goto(path);
  // Let the worker finish any cache writes started by the visits.
  await page.waitForTimeout(1000);

  const urls = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
    }
    return out;
  });
  const blocked = /^\/(home|auth|sign-in|onboarding)(\/|$)/;
  expect(urls.filter((p) => blocked.test(p))).toEqual([]);
});
