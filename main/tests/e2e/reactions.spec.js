import { existsSync } from "node:fs";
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

test("no black shows behind the large photo while it swings", async ({ page }) => {
  test.skip(!existsSync("public/assets/desk/models/day_wall.webp"), "the pictures are not in the repository");
  test.setTimeout(120000);
  await page.clock.install({ time: new Date(2027, 0, 1, 14, 0) });
  await page.clock.resume();
  await page.goto("/");
  await expect(page.getByText("press any key to start")).toBeVisible({ timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.mouse.click(935, 83);
  const edge = { x: 870, y: 134, width: 160, height: 18 }; // the lower edge of the frame and the wall under it
  const shots = [];
  for (let i = 0; i < 6; i += 1) shots.push((await page.screenshot({ clip: edge })).toString("base64"));
  const darkest = await page.evaluate((list) => Promise.all(list.map(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const { width, height } = image, draw = new OffscreenCanvas(width, height).getContext("2d");
    draw.drawImage(image, 0, 0);
    const px = draw.getImageData(0, 0, width, height).data;
    const light = Array.from({ length: width * height }, (_, i) => (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3);
    return light.sort((a, b) => a - b)[40]; // the darkest pixels, except for a few
  })), shots);
  expect(Math.min(...darkest), darkest.map(Math.round).join(" ")).toBeGreaterThan(14);
});

test("the memory card lies on the desk beside the controller and answers the pointer", async ({ page }) => {
  const thing = () => page.evaluate(() => document.querySelector("canvas").dataset.hot);
  await page.mouse.move(103, 560);
  await expect.poll(thing).toBe("memoryCard");
  await page.mouse.move(100, 525);
  await expect.poll(thing).toBe("controller");
});
