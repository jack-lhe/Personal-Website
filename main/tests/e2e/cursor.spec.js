import { expect, test } from "@playwright/test";

const CAT = [425, 540], EMPTY_DESK = [200, 680];
const idle = (page) => expect(page.getByTestId("intro")).toHaveAttribute("data-phase", "idle", { timeout: 30000 });
const ring = (page) => page.getByTestId("intro-cursor");
const center = async (page) => { const b = await ring(page).locator("svg").boundingBox(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; };

test("the ring follows the mouse and closes in on things that can be clicked", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await expect(ring(page)).toHaveAttribute("data-state", "hidden"); // nobody has moved the mouse yet
  await page.mouse.move(...EMPTY_DESK);
  await expect(ring(page)).toHaveAttribute("data-state", "open");
  await expect.poll(() => center(page)).toEqual(EMPTY_DESK);
  await page.mouse.move(...CAT);
  await expect(ring(page)).toHaveAttribute("data-state", "focus");
  await expect(page.locator("canvas")).toHaveCSS("cursor", /^url\(.*pointer$/); // the exact point is the real cursor
  await page.getByRole("button", { name: /sound/ }).hover();
  await expect(ring(page)).toHaveAttribute("data-state", "focus");
  await page.mouse.move(...EMPTY_DESK);
  await expect(ring(page)).toHaveAttribute("data-state", "open");
});

test("while the intro plays the cursor steps out of the picture until the mouse moves", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...EMPTY_DESK);
  await page.keyboard.press("a");
  await expect(ring(page)).toHaveAttribute("data-state", "hidden", { timeout: 6000 });
  await expect(page.locator("canvas")).toHaveCSS("cursor", "none");
  await page.mouse.move(300, 300);
  await expect(ring(page)).toHaveAttribute("data-state", "open");
  // The desktop arrives under the sign-in and brings its own arrow for the whole page.
  await expect(page.getByTestId("intro")).toHaveAttribute("data-phase", "login", { timeout: 15000 });
  await expect(page.locator(".intro canvas")).toHaveCSS("cursor", "none");
  await page.mouse.move(320, 300);
  await expect(page.locator(".intro canvas")).toHaveCSS("cursor", /svg/);
});

test("the exact point hides too when the mouse rests on the sound button", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  const sound = page.getByRole("button", { name: /sound/ });
  await page.keyboard.press("a");
  await sound.hover();
  await expect(ring(page)).toHaveAttribute("data-state", "focus");
  await expect(ring(page)).toHaveAttribute("data-state", "hidden", { timeout: 6000 });
  await expect(sound).toHaveCSS("cursor", "none");
});

test("a press shows even while the corners are still locking on", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...CAT);
  await expect(ring(page)).toHaveAttribute("data-state", "focus");
  const svg = ring(page).locator("svg");
  // Hold the lock-on halfway, so that the test does not depend on how fast the computer is.
  await svg.evaluate((el) => { el.style.animationPlayState = "paused"; el.style.animationDelay = "-.1s"; });
  await page.mouse.down();
  await expect(svg).toHaveCSS("transform", "matrix(0.8, 0, 0, 0.8, 0, 0)");
  await page.mouse.up();
});

test("a press that ends outside the window does not leave the ring small", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...EMPTY_DESK);
  await page.mouse.down();
  await expect(ring(page)).toHaveClass(/--down/);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(ring(page)).not.toHaveClass(/--down/);
  await page.mouse.up();
});

test("a finger on a touch screen has no cursor", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...EMPTY_DESK);
  await expect(ring(page)).toHaveAttribute("data-state", "open");
  await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointermove", { pointerType: "touch", clientX: 300, clientY: 300 })));
  await expect(ring(page)).toHaveAttribute("data-state", "hidden");
});
