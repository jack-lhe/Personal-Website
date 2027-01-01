import { FAINT, powerAt, screenView, screenLight, tubeAt } from "../../src/intro/tube.js";
import { BOXES, screenAt } from "../../src/intro/win95.js";
import { T } from "../../src/intro/timeline.js";

const PICTURE = T.bootStart + 150; // the tube needs power before it can show anything

test("a cold tube fades up: the whole picture at once, dim and soft, then clear", () => {
  expect(tubeAt(T.bootStart - 1).gain).toBe(0);
  expect(tubeAt(PICTURE - 1).gain).toBe(0);
  let last = tubeAt(PICTURE);
  for (let t = PICTURE; t < PICTURE + 700; t += 8) {
    const now = tubeAt(t);
    expect(now.height).toBe(now.width); // never a line
    expect(now.width).toBeGreaterThan(0.95);
    expect(now.gain).toBeGreaterThan(last.gain - 0.02);
    expect(now.gain - last.gain, `at ${t}`).toBeLessThan(0.05);
    expect(now.soft).toBeLessThanOrEqual(last.soft);
    last = now;
  }
  expect(tubeAt(PICTURE + 100).gain).toBeLessThan(0.3);
  expect(tubeAt(PICTURE + 100).soft).toBeGreaterThan(0.5);
  expect(tubeAt(PICTURE + 450).gain).toBeGreaterThan(0.8); // half a second, not a slow fade
  const settled = tubeAt(PICTURE + 700);
  expect(settled).toMatchObject({ width: 1, height: 1, haze: 0, soft: 0 });
  expect(Math.abs(settled.gain - 1)).toBeLessThan(0.015); // all that is left is the flicker
});
test("the case and the desk catch a little light while it warms up", () => {
  const green = (t) => screenLight(t)[1];
  expect(green(PICTURE + 300)).toBeGreaterThan(0.01);
  expect(green(PICTURE + 300)).toBeLessThan(0.06);
});
test("the power light comes on with the power, before the picture, and stays on", () => {
  expect(powerAt(T.bootStart - 1)).toBe(0);
  for (let t = PICTURE; t <= T.done; t += 50) expect(powerAt(t)).toBe(1);
  expect(powerAt(T.reducedStart)).toBe(1);
});
test("reduced motion has no warm-up and no flicker", () => {
  for (let t = T.reducedStart; t < T.done; t += 7) expect(tubeAt(t, true)).toEqual({ width: 1, height: 1, gain: 1, haze: 0, soft: 0, bare: 0, even: 0, mirror: FAINT });
});
test("light from the screen never flashes more than three times in a second", () => {
  const total = (t) => screenLight(t).reduce((a, b) => a + b, 0) / 3;
  const turns = []; // times at which brightness has swung by a tenth and then changed direction
  let low = 0, high = 0, rising = true;
  for (let t = 0; t < T.done; t += 4) {
    const v = total(t);
    if (rising) { if (v > high) high = v; else if (high - v > 0.1) { turns.push(t); rising = false; low = v; } }
    else if (v < low) low = v; else if (v - low > 0.1) { turns.push(t); rising = true; high = v; }
  }
  turns.forEach((t, i) => expect(turns.filter((u) => u >= t && u < t + 1000).length, `at ${t}`).toBeLessThanOrEqual(6));
  expect(total(T.bootStart - 1)).toBe(0);
});
test("the desktop color lights the room with teal", () => {
  const [r, g, b] = screenLight(T.loginStart - 300);
  expect(g).toBeGreaterThan(r * 2);
  expect(b).toBeCloseTo(g, 1);
});
test("the sign-in window is fully visible in every window shape", () => {
  const screen = { width: 0.24, height: 0.18 };
  for (const aspect of [0.8, 1, 4 / 3, 16 / 10, 16 / 9, 21 / 9, 32 / 9]) {
    const { distance, y } = screenView(screen, 27, aspect);
    const h = (2 * distance * Math.tan((27 * Math.PI) / 360) / screen.height) * 480;
    const middle = 240 - (y / screen.height) * 480;
    const d = BOXES.dialog;
    expect(middle - h / 2, `top at ${aspect}`).toBeLessThanOrEqual(d.y);
    expect(middle + h / 2, `bottom at ${aspect}`).toBeGreaterThanOrEqual(d.y + d.h);
    expect(h * aspect, `width at ${aspect}`).toBeGreaterThanOrEqual(d.w + 2 * (320 - d.x - d.w / 2));
  }
});

test("a change of video mode is a short black, then the new picture at nearly full level", () => {
  const green = (t) => screenLight(t)[1];
  for (const mode of ["splash", "desktop"]) {
    let start = 0;
    while (screenAt(start).mode !== mode) start += 1;
    expect(screenAt(start - 1).mode).toBe("blank");
    let black = start - 1;
    while (screenAt(black).mode === "blank") { expect(green(black)).toBeLessThan(0.01); black -= 1; }
    expect(start - black).toBeGreaterThan(50);
    expect(start - black).toBeLessThan(130);
    expect(green(start)).toBeGreaterThan(green(start + 300) * 0.85);
  }
});
test("the start-up logo is shown a little below full white, so its clouds keep their color", () => {
  const splash = T.zoomStart + 400;
  expect(screenAt(splash).mode).toBe("splash");
  expect(tubeAt(splash).gain).toBeLessThan(0.9);
  expect(tubeAt(splash).gain).toBeGreaterThan(0.7);
});

test("between two pictures the glass is the gray of the room's light, not black", () => {
  expect(tubeAt(4230).bare).toBe(1);
  expect(tubeAt(3600).bare).toBe(0);
  expect(tubeAt(5000).bare).toBe(0);
  expect(tubeAt(4230, true).bare).toBe(0);
});

test("the picture is an even teal by the time the desktop takes over, so nothing brightens at that moment", () => {
  expect(tubeAt(T.done - 200).even).toBe(0);
  expect(tubeAt(T.done).even).toBe(1);
  for (let t = T.done - 300; t < T.done; t += 8) expect(tubeAt(t + 8).even - tubeAt(t).even).toBeLessThan(0.1);
  expect(tubeAt(T.done, true).even).toBe(1);
});

test("the switched-off glass mirrors the room, and a lit screen leaves only a faint trace of it", () => {
  expect(tubeAt(0).mirror).toBe(1);
  expect(tubeAt(PICTURE - 1).mirror).toBe(1);
  expect(tubeAt(0, true).mirror).toBe(1);
  let last = 1;
  for (let t = PICTURE; t <= T.done; t += 8) {
    const { mirror } = tubeAt(t);
    expect(mirror).toBeLessThanOrEqual(last); // it never grows again
    expect(last - mirror, `at ${t}`).toBeLessThan(0.05); // and never jumps
    if (["splash", "blank", "desktop"].includes(screenAt(t).mode)) expect(mirror, `at ${t}`).toBe(FAINT);
    last = mirror;
  }
  expect(FAINT).toBeGreaterThan(0.05);
  expect(FAINT).toBeLessThan(0.2);
});
