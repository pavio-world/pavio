import { expect, test } from "@playwright/test";

const UUID = "00000000-0000-4000-8000-000000000000";

for (const handle of ["amina", "kahawacorner"]) {
  test(`/${handle} renders and offers sign in to connect`, async ({ page }) => {
    const res = await page.goto(`/${handle}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const link = page.getByRole("link", { name: "Sign in to connect" });
    await expect(link).toHaveAttribute("href", `/sign-in?next=/${handle}`);
  });
}

test("missing, too short and reserved handles give the same 404 page", async ({ page }) => {
  const bodies: string[] = [];
  for (const path of ["/missinghandle", "/ab", "/admin"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(page.getByText("Page not found")).toBeVisible();
    bodies.push(await page.locator("main").innerText());
  }
  expect(new Set(bodies).size).toBe(1);
});

for (const path of [
  "/connections",
  "/circles",
  `/circles/${UUID}`,
  "/business/new",
  "/business/edit",
  "/edit",
]) {
  test(`signed out ${path} redirects to sign in`, async ({ page }) => {
    await page.goto(path);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/sign-in");
    expect(url.searchParams.get("next")).toBe(path);
  });
}
