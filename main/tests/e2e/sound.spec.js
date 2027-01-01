import { test, expect } from "@playwright/test";

const intro = (p) => p.getByTestId("intro");
const phase = (p, name) => expect(intro(p)).toHaveAttribute("data-phase", name, { timeout: 20000 });
const desktop = (p) => expect(p.getByText("Developed by Jack He")).toBeVisible({ timeout: 25000 });
// Keeps every audio context the page opens, so its state can be read.
const watchAudio = (page) => page.addInitScript(() => {
  const Real = window.AudioContext;
  window.opened = [];
  window.AudioContext = class extends Real { constructor(...a) { super(...a); window.opened.push(this); } };
});
const states = (page) => page.evaluate(() => window.opened.map((c) => c.state));

test("the page is silent until a key is pressed, and lets go of the speakers afterward", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await watchAudio(page);
  await page.goto("/");
  await phase(page, "idle");
  expect(await states(page)).toEqual(["suspended"]); // opened while the desk loaded, so the key press has no pause
  await page.keyboard.press("Space");
  await phase(page, "boot");
  expect(await states(page)).toEqual(["running"]);
  await desktop(page);
  // The desktop opens its own; the first one is the intro's.
  await expect.poll(async () => (await states(page))[0], { timeout: 20000 }).toBe("closed");
  expect(errors).toEqual([]);
});

test("the sound button works without starting the intro, and is remembered", async ({ page }) => {
  await page.goto("/");
  await phase(page, "idle");
  await page.getByRole("button", { name: "sound on" }).click();
  await expect(page.getByRole("button", { name: "sound off" })).toBeVisible();
  await phase(page, "idle");
  await page.reload();
  await phase(page, "idle");
  const button = page.getByRole("button", { name: "sound off" });
  await button.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "sound on" })).toBeVisible();
  await phase(page, "idle");
});

test("the sound button can be used while the intro plays", async ({ page }) => {
  await page.goto("/");
  await phase(page, "idle");
  await page.keyboard.press("Space");
  await phase(page, "boot");
  await page.getByRole("button", { name: "sound on" }).click();
  await expect(page.getByRole("button", { name: "sound off" })).toBeVisible();
  await desktop(page);
});

test("sounds that never arrive do not hold up the intro", async ({ page }) => {
  await page.route(/desk\/sound\//, () => {});
  await page.goto("/");
  await phase(page, "idle");
  await page.keyboard.press("Space");
  await desktop(page);
  await expect(intro(page)).toHaveCount(0, { timeout: 15000 });
});
