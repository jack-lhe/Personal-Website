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
