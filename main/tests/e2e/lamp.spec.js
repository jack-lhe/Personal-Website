import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";

const LAMP = [245, 277], EMPTY_DESK = [200, 680]; // in a 1280 x 720 window
const WALL = { x: 110, y: 340, width: 80, height: 60 }; // lit by the desk lamp alone

// Stands in for the pictures of the dark room: without a graphics card the real ones take half a minute to load.
const DARK = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGPk4eJjgAEmBiSAmwMACAoALPW/2RcAAAAASUVORK5CYII=", "base64");

// Mean brightness of the wall beside the lamp, 0 to 255.
async function wall(page) {
  const png = (await page.screenshot({ clip: WALL })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const draw = new OffscreenCanvas(image.width, image.height).getContext("2d");
    draw.drawImage(image, 0, 0);
    const px = draw.getImageData(0, 0, image.width, image.height).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) sum += (px[i] + px[i + 1] + px[i + 2]) / 3;
    return sum / (px.length / 4);
  }, png);
}

test("at night a click on the desk lamp darkens the room, and a second click lights it again", async ({ page }) => {
  test.setTimeout(180000); // without a graphics card each picture takes seconds
  await page.clock.install({ time: new Date(2027, 0, 1, 22, 0) });
  await page.clock.resume(); // a clock that stands still would stop the fade too
  await page.route(/nightoff_\w+\.webp$/, (r) => r.fulfill({ body: DARK, contentType: "image/png" }));
  await page.goto("/");
  await expect(page.getByText("press any key to start")).toBeVisible({ timeout: 30000 });
  await page.mouse.move(...EMPTY_DESK);
  await page.waitForTimeout(2500); // the scene has faded in
  const lit = await wall(page);
  await page.mouse.click(...LAMP);
  await page.mouse.move(...EMPTY_DESK);
  await expect.poll(() => wall(page), { timeout: 50000 }).toBeLessThan(lit * 0.5);
  await page.mouse.click(...LAMP);
  await page.mouse.move(...EMPTY_DESK);
  await expect.poll(() => wall(page), { timeout: 50000 }).toBeGreaterThan(lit * 0.95);
  await expect(page.getByText("press any key to start")).toBeEnabled(); // the intro did not start
});

test("pictures made for another version of the models are never shown", async ({ page }) => {
  await page.route(/layouts\.json/, async (route) => {
    const layout = await (await route.fetch()).json();
    await route.fulfill({ json: { ...layout, dayoff_wall: "other", nightoff_wall: "other" } });
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.getByText("press any key to start")).toBeVisible({ timeout: 30000 });
  const asked = [];
  page.on("request", (r) => { if (/off_\w+\.webp/.test(r.url())) asked.push(r.url()); });
  await page.mouse.click(244, 280); // the desk lamp
  await page.waitForTimeout(1500);
  expect(asked.some((u) => u.includes("off_wall"))).toBe(false);
  expect(errors).toEqual([]);
});

// Brightness of the page in blocks of 16 x 16 pixels.
async function blocks(page) {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const draw = new OffscreenCanvas(80, 45).getContext("2d");
    draw.drawImage(image, 0, 0, 80, 45);
    const px = draw.getImageData(0, 0, 80, 45).data;
    // The race on the Switch keeps moving, so its screen does not count.
    const race = (i) => i % 80 > 57 && i % 80 < 78 && i > 28 * 80 && i < 39 * 80;
    return Array.from({ length: 80 * 45 }, (_, i) => (race(i) ? 0 : (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3));
  }, png);
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// 1 when both pictures show the same shapes, 0 when they have nothing in common.
function likeness(a, b) {
  const [ma, mb] = [mean(a), mean(b)];
  const sum = (f) => a.reduce((t, _, i) => t + f(a[i] - ma, b[i] - mb), 0);
  return sum((x, y) => x * y) / Math.sqrt(sum((x) => x * x) * sum((_, y) => y * y));
}

for (const [time, hour] of [["day", 14], ["night", 22]]) {
  test(`by ${time} a click on the desk lamp dims the real room and a second click restores it`, async ({ page }) => {
    test.skip(!existsSync(`public/assets/desk/models/${time}off_wall.webp`), "the pictures are not in the repository");
    test.setTimeout(180000);
    await page.clock.install({ time: new Date(2027, 0, 1, hour, 0) });
    await page.clock.resume();
    await page.goto("/");
    await expect(page.getByText("press any key to start")).toBeVisible({ timeout: 30000 });
    await page.mouse.move(...EMPTY_DESK);
    await page.waitForTimeout(2500); // the scene has faded in
    const lit = await blocks(page);
    await page.mouse.click(...LAMP);
    await page.mouse.move(...EMPTY_DESK);
    await expect.poll(async () => mean(await blocks(page)), { timeout: 60000 }).toBeLessThan(mean(lit) * 0.95);
    await page.waitForTimeout(1500); // the fade is over
    const dim = await blocks(page);
    expect(mean(dim)).toBeGreaterThan(mean(lit) * 0.2);
    expect(likeness(lit, dim)).toBeGreaterThan(time === "day" ? 0.9 : 0.6);
    await page.mouse.click(...LAMP);
    await page.mouse.move(...EMPTY_DESK);
    await page.waitForTimeout(2500);
    expect(likeness(lit, await blocks(page))).toBeGreaterThan(0.99);
  });
}

// Mean brightness of a strip of bare wall, in 9 columns.
const FAR_LEFT = { x: 0, y: 115, width: 189, height: 70 }; // above the left shelf, up to the first poster
const BY_LAMP = { ...WALL, x: WALL.x + 160 }; // the window is 320 px wider, half of it on the left
async function strip(page, clip) {
  const png = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const { width, height } = image, draw = new OffscreenCanvas(width, height).getContext("2d");
    draw.drawImage(image, 0, 0);
    const px = draw.getImageData(0, 0, width, height).data, sums = Array(9).fill(0);
    for (let i = 0; i < width * height; i += 1) sums[Math.floor((i % width) / width * 9)] += px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2];
    return sums.map((sum) => sum / 3 / (width * height / 9));
  }, png);
}

for (const [time, hour] of [["day", 14], ["night", 22]]) {
  test(`by ${time} a wide window shows no edge in the light when the lamp is off`, async ({ page }) => {
    test.skip(!existsSync(`public/assets/desk/models/${time}off_wall.webp`), "the pictures are not in the repository");
    test.setTimeout(180000);
    await page.setViewportSize({ width: 1600, height: 720 });
    await page.clock.install({ time: new Date(2027, 0, 1, hour, 0) });
    await page.clock.resume();
    await page.goto("/");
    await expect(page.getByText("press any key to start")).toBeVisible({ timeout: 30000 });
    await page.mouse.move(800, 690);
    await page.waitForTimeout(2500);
    const lit = await strip(page, FAR_LEFT), near = mean(await strip(page, BY_LAMP));
    await page.mouse.click(LAMP[0] + 160, LAMP[1]);
    await page.mouse.move(800, 690);
    await expect.poll(async () => mean(await strip(page, BY_LAMP)) / near, { timeout: 60000 }).toBeLessThan(0.85);
    await page.waitForTimeout(1500);
    const kept = (await strip(page, FAR_LEFT)).map((v, i) => v / lit[i]); // how much light is left in each column
    const steps = kept.slice(1).map((v, i) => Math.abs(v - kept[i]));
    expect(Math.max(...steps), `light left: ${kept.map((v) => v.toFixed(2)).join(" ")}`).toBeLessThan(0.025);
  });
}

test("a click on the Arduino moves it and leaves the light alone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("press any key to start")).toBeVisible({ timeout: 30000 });
  const asked = [];
  page.on("request", (r) => { if (/off_\w+\.webp/.test(r.url())) asked.push(r.url()); });
  await page.mouse.click(419, 597);
  await expect(page.locator("canvas")).toHaveCSS("cursor", /pointer/); // it was the Arduino, not the bare desk
  await page.waitForTimeout(1500);
  expect(asked).toEqual([]);
});
