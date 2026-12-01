import { expect, test } from "@playwright/test";

for (const path of ["/", "/sign-in", "/terms"]) {
  test(`${path} has a nonce on every inline script and no CSP violations`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (/content security policy/i.test(m.text())) problems.push(m.text());
    });
    const res = await page.goto(path);
    const csp = res!.headers()["content-security-policy"];
    const nonce = /'nonce-([^']+)'/.exec(csp)![1];
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    // Browsers hide the nonce attribute value from the DOM, so read it from the raw HTML.
    const html = await res!.text();
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)];
    expect(inline.length).toBeGreaterThan(0);
    for (const [, attrs] of inline) expect(attrs).toContain(`nonce="${nonce}"`);
    await page.waitForLoadState("networkidle");
    expect(problems).toEqual([]);
  });
}

test("the service worker source map carries the static security headers", async ({ request }) => {
  const res = await request.get("/serwist/sw.js.map");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
});
