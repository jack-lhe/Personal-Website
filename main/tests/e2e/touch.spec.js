import { test, expect } from "@playwright/test";
import { SOUNDS, TOUCHES } from "../../src/intro/sound.js";

const listen = (page) => page.addInitScript(() => {
  window.played = [];
  window.opened = [];
  const Real = window.AudioContext;
  window.AudioContext = class extends Real { constructor(...a) { super(...a); window.opened.push(this); } };
  window.unpacking = { begun: 0, done: 0 };
  const unpack = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (...a) {
    window.unpacking.begun += 1;
    return unpack.apply(this, a).finally(() => { window.unpacking.done += 1; });
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { window.played.push({ loop: this.loop, seconds: this.buffer.duration }); return start.apply(this, a); };
});
const idle = (page) => expect(page.getByTestId("intro")).toHaveAttribute("data-phase", "idle", { timeout: 30000 });
const touches = async (page) => (await page.evaluate(() => window.played)).filter((p) => !p.loop);

test("clicking things on the desk is heard in the room, and does not start the intro", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await listen(page);
  await page.goto("/");
  await idle(page);
  // A touch is silent until its sound is unpacked, and a busy computer takes its time.
  const files = Object.keys(SOUNDS).length + Object.keys(TOUCHES).length * 2;
  await expect.poll(() => page.evaluate(() => window.unpacking), { timeout: 30000 }).toEqual({ begun: files, done: files });
  await page.mouse.click(425, 540); // the cat
  await expect.poll(() => page.evaluate(() => window.opened.map((c) => c.state))).toEqual(["running"]);
  await expect.poll(() => page.evaluate(() => window.played.map((p) => p.loop).sort())).toEqual([false, true]); // the touch, and the room
  await page.waitForTimeout(150); // touches closer together than a hand can manage make one sound
  await page.mouse.click(282, 555); // the mug
  await expect.poll(async () => (await touches(page)).length).toBe(2);
  await idle(page);
  expect(errors).toEqual([]);
});

// The sound module by itself, in a real browser with the real files.
test("every material has a short sound", async ({ page }) => {
  await page.route(/\/src\/intro\/\w+\.js$/, (r) => r.fulfill({ path: `.${new URL(r.request().url()).pathname}`, contentType: "text/javascript" }));
  await listen(page);
  await page.goto("/");
  await idle(page);
  await page.evaluate(async () => {
    const { TOUCHES, createSound } = await import("/src/intro/sound.js");
    window.sound = createSound({ day: true });
    await window.sound.load();
    window.materials = Object.keys(TOUCHES);
    window.addEventListener("click", () => window.sound.touch("can"), { once: true });
  });
  await page.mouse.click(200, 690); // bare desk: a browser only lets sound begin with a click
  await expect.poll(async () => (await touches(page)).length).toBe(1);
  await page.evaluate(async () => {
    for (const name of window.materials) {
      await new Promise((r) => setTimeout(r, 100));
      window.sound.touch(name);
    }
  });
  const heard = await touches(page);
  expect(heard).toHaveLength(14);
  expect(heard.filter((t) => t.seconds < 0.6)).toHaveLength(12); // the cat and the engine take their time
  heard.forEach((t) => expect(t.seconds).toBeLessThan(2));
});
