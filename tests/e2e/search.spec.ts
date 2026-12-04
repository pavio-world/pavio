import { expect, test, type Page } from "@playwright/test";

async function toSwahili(page: Page) {
  await page.waitForLoadState("networkidle"); // let the switcher hydrate before clicking
  await page.locator("[data-lang-menu]").click();
  await page.getByRole("button", { name: "Kiswahili" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "sw");
}

test("search renders signed out in English and in Swahili", async ({ page }) => {
  await page.goto("/search");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("search").getByRole("button", { name: "Search" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search people and businesses" })).toBeVisible();
  await toSwahili(page);
  await expect(page.getByRole("searchbox", { name: "Tafuta watu na biashara" })).toBeVisible();
});

test("typing never searches and Enter does", async ({ page }) => {
  const queryRequests: string[] = [];
  page.on("request", (r) => {
    if (/[?&]q=/.test(r.url())) queryRequests.push(r.url());
  });
  await page.goto("/search");
  await page.waitForLoadState("networkidle");
  const box = page.getByRole("searchbox");
  await box.click();
  await box.pressSequentially("nutritionist", { delay: 50 });
  await page.waitForTimeout(1500);
  expect(page.url()).not.toContain("q=");
  expect(queryRequests).toEqual([]);
  await box.press("Enter");
  await page.waitForURL(/\/search\?q=nutritionist/);
  expect(queryRequests.length).toBeGreaterThan(0);
});

test("a one character query shows the hint and no results", async ({ page }) => {
  await page.goto("/search?q=a");
  await expect(page.getByText("Type at least 2 characters to search.")).toBeVisible();
  await expect(page.getByRole("list")).toHaveCount(0);
});

test("an English suggestion link carries q= and the English word", async ({ page }) => {
  await page.goto("/search");
  const link = page.getByRole("link", { name: "nutritionist", exact: true });
  await expect(link).toHaveAttribute("href", "/search?q=nutritionist");
});

test("search responses are private, no-store and noindex", async ({ page }) => {
  const res = await page.goto("/search?q=a");
  const cc = res?.headers()["cache-control"] ?? "";
  expect(cc).toContain("private");
  expect(cc).toContain("no-store");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("robots disallows search and the sitemap omits it", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /search$");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).not.toContain("/search");
});

test("no cache entry holds the search path", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  await page.goto("/search?q=a");
  await page.waitForTimeout(1000);
  const urls = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
    }
    return out;
  });
  expect(urls.filter((p) => p.startsWith("/search"))).toEqual([]);
});

test("a signed out visitor sees no back to home link", async ({ page }) => {
  await page.goto("/search");
  await expect(page.locator('a[href="/home"]')).toHaveCount(0);
  await expect(page.getByText("Back to home")).toHaveCount(0);
  await toSwahili(page);
  await expect(page.locator('a[href="/home"]')).toHaveCount(0);
  await expect(page.getByText("Rudi nyumbani")).toHaveCount(0);
});

const SUGGESTIONS = [
  ["mtaalamu wa lishe", "nutritionist"],
  ["fundi bomba", "plumber"],
  ["mwekezaji", "investor"],
  ["mwanzilishi", "founder"],
  ["mkahawa", "cafe"],
] as const;

const NO_DEMO = "demo cast absent from the hosted database (run npm run seed to enable)";

test("a misspelt query returns cards that link to a profile handle", async ({ page }) => {
  await page.goto("/search?q=nutritonist");
  const cards = page.getByRole("list").locator("li a");
  test.skip((await cards.count()) === 0, NO_DEMO);
  for (const href of await cards.evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
    expect(href).toMatch(/^\/[^/?#]+$/);
  }
});

test("Swahili suggestions show Swahili labels and English hrefs", async ({ page }) => {
  await page.goto("/search");
  await toSwahili(page);
  for (const [label, word] of SUGGESTIONS) {
    await expect(page.getByRole("link", { name: label, exact: true })).toHaveAttribute(
      "href",
      `/search?q=${encodeURIComponent(word)}`,
    );
  }
});

test("pressing the mwekezaji suggestion searches investor", async ({ page }) => {
  await page.goto("/search");
  await toSwahili(page);
  await page.getByRole("link", { name: "mwekezaji", exact: true }).click();
  await page.waitForURL(/\/search\?q=investor/);
  await expect(page.getByRole("searchbox")).toHaveValue("investor");
  test.skip((await page.getByRole("list").locator("li a").count()) === 0, NO_DEMO);
});
