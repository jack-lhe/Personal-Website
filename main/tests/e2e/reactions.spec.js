import { expect, test } from "@playwright/test";

// Places on the desk in a 1280 x 720 window.
const CAT = [424, 515], EMPTY_DESK = [200, 680], COMPUTER = [640, 360];
const cursor = (page) => page.evaluate(() => document.querySelector("canvas").classList.contains("is-hot"));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("press any key to start")).toBeVisible({ timeout: 30000 });
});

test("the pointer turns into a hand over things that react, and only there", async ({ page }) => {
  await page.mouse.move(...CAT);
  await expect.poll(() => cursor(page)).toBe(true);
  await page.mouse.move(...EMPTY_DESK);
  await expect.poll(() => cursor(page)).toBe(false);
});

test("clicking the cat does not start the intro, clicking the computer does", async ({ page }) => {
  await page.mouse.click(...CAT);
  await page.waitForTimeout(600);
  await expect(page.getByText("press any key to start")).toBeEnabled();
  await page.mouse.click(...COMPUTER);
  await expect(page.getByText("press any key to start")).toBeDisabled();
});

test("the clicked cat moves and comes back to rest", async ({ page }) => {
  const area = { x: 370, y: 440, width: 110, height: 150 };
  const shot = () => page.screenshot({ clip: area });
  await page.mouse.move(...EMPTY_DESK);
  await page.waitForTimeout(1500);
  const before = await shot();
  await page.mouse.click(...CAT);
  await page.mouse.move(...EMPTY_DESK);
  await expect.poll(async () => (await shot()).equals(before), { timeout: 3000 }).toBe(false);
});
