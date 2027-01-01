import { test, expect } from "@playwright/test";

test("desktop opens", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "'95 OS" })).toBeVisible();
});
