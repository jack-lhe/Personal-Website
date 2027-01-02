import { test, expect } from "@playwright/test";
import config from "../../playwright.config.js";

// The test tool counts as a press for the browser whenever it reads from the page. So the
// page reports by itself, and is left alone until the report says what it should.
async function report(page) {
  const last = { phase: null, audio: [], played: [], pressed: null };
  page.on("console", (m) => { if (m.text().startsWith("sound:")) Object.assign(last, JSON.parse(m.text().slice(6))); });
  await page.addInitScript(() => {
    const opened = [];
    const played = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real { constructor(...a) { super(...a); opened.push(this); } };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { played.push(this.loop ? "loop" : "once"); return start.apply(this, a); };
    setInterval(() => console.log(`sound:${JSON.stringify({
      phase: document.querySelector("[data-testid=intro]")?.dataset.phase, audio: opened.map((c) => c.state), played, pressed: navigator.userActivation.hasBeenActive,
    })}`), 100);
  });
  return last;
}
// Each test needs a browser of its own, with its own rule.
async function visit(playwright, rule, look) {
  const { channel, launchOptions, viewport, baseURL } = config.use;
  const browser = await playwright.chromium.launch({ channel, ...launchOptions, args: [...launchOptions.args, `--autoplay-policy=${rule}`] });
  try {
    const page = await browser.newPage({ viewport, baseURL });
    const now = await report(page);
    await page.goto("/");
    await look(page, now);
  } finally {
    await browser.close();
  }
}
const soon = { timeout: 30000 };

test("a browser that allows sound: the room is heard as soon as the desk is there", async ({ playwright }) => {
  await visit(playwright, "no-user-gesture-required", async (page, now) => {
    await expect.poll(() => now, soon).toEqual({ phase: "idle", audio: ["running"], played: ["loop"], pressed: false });
  });
});

test("a browser that holds sound back: the first press anywhere brings in the room, and does not start the intro", async ({ playwright }) => {
  await visit(playwright, "document-user-activation-required", async (page, now) => {
    await expect.poll(() => now.phase, soon).toBe("idle");
    await page.mouse.move(500, 690);
    await page.waitForTimeout(1500); // the room's file has long arrived
    expect(now).toEqual({ phase: "idle", audio: ["suspended"], played: [], pressed: false });
    await page.mouse.click(200, 690); // bare desk
    await expect.poll(() => now, soon).toEqual({ phase: "idle", audio: ["running"], played: ["loop"], pressed: true });
  });
});
