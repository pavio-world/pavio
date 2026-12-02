import { expect, test } from "@playwright/test";

const VIEWER = "11111111-1111-4111-8111-111111111111";

for (const path of ["/view-as", `/view-as?viewer=${VIEWER}`, "/view-as/x"]) {
  test(`a signed out visit to ${path} ends at sign in with the exact next`, async ({ page }) => {
    await page.goto(path);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/sign-in");
    expect(url.searchParams.get("next")).toBe(path);
  });
}
