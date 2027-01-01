import { test, expect } from "@playwright/test";

// The sound module by itself, in a real browser with the real files: the built
// site has no door to it until something on the desk is clicked.
test("a click on a thing is heard in the room, and does not start the intro", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/\/src\/intro\/\w+\.js$/, (r) => r.fulfill({ path: `.${new URL(r.request().url()).pathname}`, contentType: "text/javascript" }));
  await page.addInitScript(() => {
    window.played = [];
    window.opened = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(...a) { super(...a); window.opened.push(this); } };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.played.push({ loop: this.loop, seconds: this.buffer.duration }); return start.apply(this, a); };
  });
  await page.goto("/");
  const intro = page.getByTestId("intro");
  await expect(intro).toHaveAttribute("data-phase", "idle", { timeout: 20000 });
  await page.evaluate(async () => {
    const { TOUCHES, createSound } = await import("/src/intro/sound.js");
    window.sound = createSound({ day: true });
    await window.sound.load();
    window.materials = Object.keys(TOUCHES);
  });

  await page.evaluate(() => window.addEventListener("click", () => window.sound.touch("can"), { once: true }));
  await page.mouse.click(425, 540); // the cat
  await expect.poll(() => page.evaluate(() => window.opened.map((c) => c.state))).toEqual(["running"]);
  expect(await page.evaluate(() => window.played.map((p) => p.loop).sort())).toEqual([false, true]); // the touch, and the room

  await page.evaluate(async () => {
    for (const name of window.materials) {
      await new Promise((r) => setTimeout(r, 100));
      window.sound.touch(name);
    }
  });
  const touches = (await page.evaluate(() => window.played)).filter((p) => !p.loop);
  expect(touches).toHaveLength(12);
  touches.forEach((t) => expect(t.seconds).toBeLessThan(0.6));
  await expect(intro).toHaveAttribute("data-phase", "idle");
  expect(errors).toEqual([]);
});
