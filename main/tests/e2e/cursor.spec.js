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

test("when the film starts the cursor fades out, and does not come back", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(640, 300); // the computer's screen
  await expect(ring(page)).toHaveAttribute("data-state", "focus");
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator("canvas")).toHaveCSS("cursor", "none");
  // The real cursor cannot fade, so a drawn point takes its place at that moment.
  await expect(ring(page).locator(".intro-cursor-point")).toHaveCSS("opacity", "1");
  await expect(ring(page)).toHaveAttribute("data-state", "focus"); // it fades as it was, and does not change its shape
  await expect(ring(page)).toHaveCSS("opacity", "0");
  await page.mouse.move(300, 300);
  await page.mouse.move(320, 320);
  await page.waitForTimeout(400);
  await expect(ring(page)).toHaveCSS("opacity", "0");
  await expect(page.locator("canvas")).toHaveCSS("cursor", "none");
  await page.getByRole("button", { name: /sound/ }).hover();
  await expect(page.getByRole("button", { name: /sound/ })).toHaveCSS("cursor", "none");
  // The desktop arrives under the sign-in and brings its own arrow for the whole page.
  await expect(page.getByTestId("intro")).toHaveAttribute("data-phase", "login", { timeout: 15000 });
  await page.mouse.move(340, 300);
  await expect(page.locator(".intro canvas")).toHaveCSS("cursor", "none");
});

test("the mark is small", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...EMPTY_DESK);
  await expect(ring(page)).toHaveAttribute("data-state", "open");
  await page.waitForTimeout(500);
  const { width } = await ring(page).locator(".intro-cursor-ring").boundingBox();
  expect(width).toBeLessThanOrEqual(18);
});

test("the four corners are even on both sides", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...CAT);
  await expect(ring(page)).toHaveAttribute("data-state", "focus");
  const line = ring(page).locator(".intro-cursor-ring");
  await expect(line).toHaveCSS("rx", "2px");
  await page.waitForTimeout(400); // the lines glide to their place
  const off = await line.evaluate((el) => {
    const { rx, strokeDasharray, strokeDashoffset } = getComputedStyle(el);
    const r = parseFloat(rx), straight = 16 - 2 * r, arc = (Math.PI * r) / 2;
    const corner = ((straight + arc / 2) / (4 * (straight + arc))) * 100;
    return -parseFloat(strokeDashoffset) + parseFloat(strokeDasharray) / 2 - corner;
  });
  expect(Math.abs(off)).toBeLessThan(0.2);
});

test("every thing on the desk has its own name for the cursor, so the next one locks on again", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...CAT);
  await expect(page.locator("canvas")).toHaveAttribute("data-hot", "cat");
  await page.mouse.move(...EMPTY_DESK);
  await expect(page.locator("canvas")).not.toHaveAttribute("data-hot");
});

test("a press shows while the corners are locking on", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...CAT);
  await expect(ring(page)).toHaveAttribute("data-state", "focus");
  await page.mouse.down();
  await expect(ring(page).locator("svg")).toHaveCSS("transform", "matrix(0.8, 0, 0, 0.8, 0, 0)");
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

test("only the main button presses the mark: a menu can swallow the end of a right click", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...EMPTY_DESK);
  await expect(ring(page)).toHaveAttribute("data-state", "open");
  await page.mouse.down({ button: "right" });
  await expect(ring(page)).not.toHaveClass(/--down/);
  await page.mouse.up({ button: "right" });
});

test("a finger on a touch screen has no cursor", async ({ page }) => {
  await page.goto("/");
  await idle(page);
  await page.mouse.move(...EMPTY_DESK);
  await expect(ring(page)).toHaveAttribute("data-state", "open");
  await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointermove", { pointerType: "touch", clientX: 300, clientY: 300 })));
  await expect(ring(page)).toHaveAttribute("data-state", "hidden");
});
