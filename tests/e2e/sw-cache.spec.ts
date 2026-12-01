import { expect, test } from "@playwright/test";

test("the service worker registers and becomes ready", async ({ page, request }) => {
  const script = await request.get("/serwist/sw.js");
  expect(script.status()).toBe(200);
  expect(script.headers()["content-type"]).toContain("javascript");

  await page.goto("/");
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(`${new URL(page.url()).origin}/`);
});
