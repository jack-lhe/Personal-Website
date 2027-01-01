import { test, expect } from "@playwright/test";

// The free models may only be used when their makers are named, with a link to the work and its license.
const MAKERS = [
  ["timblewee", "sketchfab.com"],
  ["Dolgov12", "sketchfab.com"],
  ["AleixoAlonso", "sketchfab.com"],
  ["Open Food Facts", "openfoodfacts.org"],
  ["Arduino", "github.com/arduino"],
];

test("the Update Log names everybody whose work is on the desk", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jh-skip-intro", "1"));
  await page.goto("/");
  const credits = page.getByTestId("desk-credits");
  await expect(credits).toBeVisible({ timeout: 20000 });
  for (const [name, site] of MAKERS) {
    const link = credits.getByRole("link", { name: new RegExp(name) });
    await expect(link).toHaveAttribute("href", new RegExp(site));
    await expect(link).toHaveAttribute("rel", /noopener/);
  }
  await expect(credits).toContainText("CC BY 4.0");
  await expect(credits).toContainText("CC BY-SA");
});
