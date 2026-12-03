import { expect, test } from "@playwright/test";

test("signed out /vouches redirects to sign in and is never cached", async ({ request, page }) => {
  const res = await request.get("/vouches", { maxRedirects: 0 });
  expect([302, 303, 307, 308]).toContain(res.status());
  const location = new URL(res.headers()["location"], "http://localhost");
  expect(location.pathname).toBe("/sign-in");
  expect(location.searchParams.get("next")).toBe("/vouches");
  expect(location.search).toContain("next=%2Fvouches");
  const cc = res.headers()["cache-control"] ?? "";
  expect(cc).toContain("private");
  expect(cc).toContain("no-store");

  await page.goto("/vouches");
  const url = new URL(page.url());
  expect(url.pathname).toBe("/sign-in");
  expect(url.searchParams.get("next")).toBe("/vouches");
});

test("a signed out profile response is private and no-store", async ({ request }) => {
  const res = await request.get("/amina");
  expect(res.status()).toBe(200);
  const cc = res.headers()["cache-control"] ?? "";
  expect(cc).toContain("private");
  expect(cc).toContain("no-store");
});

test("no Cache Storage entry holds /vouches or /amina", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  for (const path of ["/vouches", "/amina"]) await page.goto(path);
  await page.waitForTimeout(1000);

  const urls = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
    }
    return out;
  });
  expect(urls.filter((p) => /^\/(vouches|amina)(\/|$)/.test(p))).toEqual([]);
});

test("a missing handle and a reserved handle look identical", async ({ page }) => {
  const seen: { status: number; headers: Record<string, string>; text: string }[] = [];
  for (const path of ["/missinghandle", "/admin"]) {
    const res = await page.goto(path);
    const headers = { ...res!.headers() };
    // Per request values that legitimately differ.
    for (const k of ["date", "etag", "content-length", "x-request-id", "x-vercel-id", "x-nextjs-prerender"]) delete headers[k];
    // The CSP nonce is random on every response.
    for (const k of Object.keys(headers)) headers[k] = headers[k].replace(/nonce[-=]"?[A-Za-z0-9+/=_-]+"?/g, "nonce");
    seen.push({
      status: res!.status(),
      headers,
      text: await page.locator("main").innerText(),
    });
  }
  expect(seen[1].status).toBe(seen[0].status);
  expect(seen[1].headers).toEqual(seen[0].headers);
  expect(seen[1].text).toBe(seen[0].text);
});

test("signed out /otieno renders no vouch heading", async ({ page }) => {
  const res = await page.goto("/otieno");
  // Skip when the demo cast is absent from the hosted database.
  test.skip(res?.status() === 404, "demo account otieno is not seeded");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const name of ["Top 8", "Endorsements", "Trusted partners"]) {
    await expect(page.getByRole("heading", { name })).toHaveCount(0);
  }
});

const PUBLIC_TEXT = "Amina rebuilt my eating habits";
const PRIVATE_TEXTS = ["Brian explains money clearly", "Zawadi makes everyone look like themselves"];

test("signed out /amina shows only public vouch data", async ({ page }) => {
  const res = await page.goto("/amina?tab=vouches");
  test.skip(res?.status() === 404, "demo account amina is not seeded");
  await expect(page.getByRole("heading", { name: "Endorsements" })).toBeVisible();
  await expect(page.getByText(PUBLIC_TEXT)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Top 8" })).toBeVisible();
  await expect(page.getByText("Kahawa Corner").first()).toBeVisible();
  for (const text of PRIVATE_TEXTS) await expect(page.getByText(text)).toHaveCount(0);
});

test("prefetch requests for a profile carry no vouch rows", async ({ request }) => {
  const control = await request.get("/amina?tab=vouches");
  test.skip(control.status() === 404, "demo account amina is not seeded");
  expect(await control.text()).toContain(PUBLIC_TEXT);

  const allTexts = [PUBLIC_TEXT, "The meal plan Amina made", ...PRIVATE_TEXTS];
  const variants: Record<string, string>[] = [
    { "next-router-prefetch": "1" },
    { purpose: "prefetch" },
    { rsc: "1", "next-router-prefetch": "1" },
  ];
  for (const headers of variants) {
    const res = await request.get("/amina?tab=vouches", { headers });
    console.log("prefetch status", JSON.stringify(headers), res.status());
    const body = await res.text();
    // Next.js drops `next-router-prefetch` from a request that has no `rsc` header and serves a
    // normal document, so only the private texts are checked for that one variant.
    const lone = Object.keys(headers).length === 1 && "next-router-prefetch" in headers;
    for (const text of lone ? PRIVATE_TEXTS : allTexts) expect(body, JSON.stringify(headers)).not.toContain(text);
  }
});
