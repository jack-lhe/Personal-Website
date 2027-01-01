import { test, expect } from "@playwright/test";

const intro = (p) => p.getByTestId("intro");
const phase = (p, name) => expect(intro(p)).toHaveAttribute("data-phase", name, { timeout: 40000 });
const state = (p) => p.getByTestId("switch-video").evaluate((v) => ({ paused: v.paused, time: v.currentTime, muted: v.muted, loop: v.loop }));

test("the game on the Switch plays silently at the desk and stops when the camera moves in", async ({ page }) => {
  await page.goto("/");
  await phase(page, "idle");
  await expect.poll(async () => (await state(page)).time, { timeout: 15000 }).toBeGreaterThan(0.2);
  expect(await state(page)).toMatchObject({ paused: false, muted: true, loop: true });
  await page.keyboard.press("Space");
  await phase(page, "login");
  await expect.poll(async () => (await state(page)).paused).toBe(true);
});

test("without the video the Switch shows its still picture and the intro works", async ({ page }) => {
  await page.route("**/kart.mp4", (r) => r.abort());
  await page.goto("/");
  await phase(page, "idle");
  await page.keyboard.press("Space");
  await expect(intro(page)).not.toHaveAttribute("data-phase", "idle");
});

test("reduced motion keeps the Switch still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await phase(page, "idle");
  await expect(page.getByTestId("switch-video")).toHaveCount(0);
});
