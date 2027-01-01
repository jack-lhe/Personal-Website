// Measures the built site's frame rate in a real window at 1920x1080.
//   npm run build && npm run fps -- --min 60 --gpu high
// --gpu high|low asks for the fast or built-in card. Trust a result only if the
// printed card is the one you meant.
import { chromium } from "@playwright/test";
import { preview } from "vite";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};
const min = Number(arg("min", 60));
const gpu = arg("gpu", "high");
const PORT = 4175;
const IDLE_MS = 10000;
const MARGIN = 1; // measurement error on a 60 Hz display

const server = await preview({ preview: { port: PORT, strictPort: true, host: "localhost" }, logLevel: "error" });
const browser = await chromium.launch({
  headless: false,
  args: [gpu === "low" ? "--force_low_power_gpu" : "--force_high_performance_gpu", "--window-size=1940,1180", "--window-position=0,0"],
});
let ok = true;
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`http://localhost:${PORT}/`);
  const phase = (name) => page.waitForSelector(`[data-phase=${name}]`, { timeout: 20000 });
  await phase("idle");
  const card = await page.evaluate(() => {
    const gl = document.querySelector("canvas").getContext("webgl2");
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "unknown";
  });
  console.log(`card: ${card}`);

  const record = () => page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => { window.__frames.push(now - last); last = now; window.__raf = requestAnimationFrame(tick); };
    window.__raf = requestAnimationFrame(tick);
  });
  const report = async (name) => {
    const frames = (await page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__frames; })).slice(2);
    const slowest = [...frames].sort((a, b) => b - a).slice(0, Math.max(1, Math.ceil(frames.length * 0.05)));
    const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    const fps = 1000 / mean(frames);
    ok &&= fps >= min - MARGIN;
    console.log(`${name}: ${fps.toFixed(1)} fps average, ${(1000 / mean(slowest)).toFixed(1)} fps in the slowest 5%, ${frames.length} frames`);
  };

  await page.waitForTimeout(2200); // let the fade finish
  await record();
  const end = Date.now() + IDLE_MS;
  for (let i = 0; Date.now() < end; i++) {
    await page.mouse.move(960 + Math.sin(i / 20) * 700, 500 + Math.cos(i / 15) * 300);
    await page.waitForTimeout(16);
  }
  await report("idle");
  await record();
  await page.keyboard.press("Space");
  await phase("login");
  await report("hand, boot and zoom");
  await record();
  await page.waitForSelector("[data-testid=intro]", { state: "detached", timeout: 20000 });
  await report("sign-in and handoff to the desktop");
} finally {
  await browser.close();
  server.httpServer.close();
}
console.log(ok ? `PASS: at least ${min} fps` : `FAIL: below ${min} fps`);
process.exit(ok ? 0 : 1);
