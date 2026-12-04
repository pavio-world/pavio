import { expect, test } from "@playwright/test";

const UUID = "00000000-0000-4000-8000-000000000000";
// Seeded public post by Amina (supabase/seed/cast.ts).
const SEEDED_POST = "00000000-0000-4000-8000-0000000000e6";
const SEEDED_TITLE = "Five Kenyan breakfasts under 300 calories";

for (const path of ["/write", `/write/${UUID}`, "/gallery"]) {
  test(`signed out ${path} redirects to sign in and is never cached`, async ({ request }) => {
    const res = await request.get(path, { maxRedirects: 0 });
    expect([302, 303, 307, 308]).toContain(res.status());
    const location = new URL(res.headers()["location"], "http://localhost");
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("next")).toBe(path);
    const cc = res.headers()["cache-control"] ?? "";
    expect(cc).toContain("private");
    expect(cc).toContain("no-store");
  });
}

test("a missing post, a non writing id and a bad id give the same 404", async ({ page }) => {
  // Amina's profile id is a real row that is not a writing item.
  const seen: { status: number; text: string }[] = [];
  for (const path of [`/p/${UUID}`, "/p/00000000-0000-4000-8000-000000000a01", "/p/not-an-id"]) {
    const res = await page.goto(path);
    seen.push({ status: res!.status(), text: await page.locator("main").innerText() });
  }
  expect(seen[0].status).toBe(404);
  for (const s of seen) expect(s).toEqual(seen[0]);
  expect(seen[0].text).toContain("Page not found");
});

test("a seeded public post opens signed out", async ({ page, request }) => {
  const res = await page.goto(`/p/${SEEDED_POST}`);
  test.skip(res?.status() === 404, "seeded post e6 is not on the hosted project yet");
  await expect(page.getByRole("heading", { level: 1, name: SEEDED_TITLE })).toBeVisible();
  const cc = (await request.get(`/p/${SEEDED_POST}`)).headers()["cache-control"] ?? "";
  expect(cc).toContain("no-store");
});

test("a signed out profile shows all four tabs and only public sections", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "desktop", "tabs are phone only; desktop shows three columns");
  const res = await page.goto("/amina");
  test.skip(res?.status() === 404, "demo account amina is not seeded");
  const nav = page.getByRole("navigation", { name: "Page sections" });
  for (const [label, key] of [
    ["About", "about"],
    ["Gallery", "gallery"],
    ["Vouches", "vouches"],
    ["Blog", "blog"],
  ] as const) {
    const link = nav.getByRole("link", { name: label });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", expect.stringContaining(`tab=${key}`));
  }
  await expect(nav.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
  // Owner-only prompts never reach a signed out visitor.
  await expect(page.getByText("Write your first post")).toHaveCount(0);
  await expect(page.getByText("Add your first photo")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Edit your page" })).toHaveCount(0);
});

test("the active tab follows ?tab= and an unknown value shows About", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "desktop", "tabs are phone only; desktop shows three columns");
  const res = await page.goto("/amina?tab=blog");
  test.skip(res?.status() === 404, "demo account amina is not seeded");
  const nav = page.getByRole("navigation", { name: "Page sections" });
  await expect(nav.getByRole("link", { name: "Blog" })).toHaveAttribute("aria-current", "page");
  await expect(nav.locator("[aria-current=page]")).toHaveCount(1);

  for (const bad of ["nonsense", "", "blog&tab=gallery"]) {
    await page.goto(`/amina?tab=${bad}`);
    await expect(nav.getByRole("link", { name: "About" }), bad).toHaveAttribute("aria-current", "page");
  }
});

test("the service worker caches no new route or signed media URL", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  for (const path of ["/write", "/gallery", `/p/${SEEDED_POST}`, "/amina", "/amina?tab=gallery"]) {
    await page.goto(path);
  }
  await page.waitForTimeout(1000);
  const urls = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
    }
    return out;
  });
  expect(urls.filter((p) => /^\/(write|gallery|p|amina)(\/|$)/.test(p) || p.includes("/object/sign/"))).toEqual([]);
});

// Signed in flow (write a post, upload a photo, set an Update) is skipped: there is no seeded demo
// login that can be used without a credential, and tests must not print or hardcode secrets.
test.skip("signed in write, gallery and Update flow", () => {});
