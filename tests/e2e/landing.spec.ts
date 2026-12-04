import { expect, test } from "@playwright/test";

test("landing loads in English and switches to Swahili", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // let the switcher hydrate before clicking
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Your place in the world." })).toBeVisible();
  await page.locator("[data-lang-menu]:visible").first().click();
  await page.getByRole("button", { name: "Kiswahili" }).click();
  await expect(page.getByRole("heading", { name: "Nafasi yako duniani." })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "sw");
});
