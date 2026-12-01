import { expect, test } from "@playwright/test";

test("a signed out visit to /home ends at sign in with next", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fhome$/);
});
