import { screenView, screenLight, tubeAt } from "../../src/intro/tube.js";
import { BOXES, screenAt } from "../../src/intro/win95.js";
import { T } from "../../src/intro/timeline.js";

test("the tube is dark until the computer starts, then opens from a thin line", () => {
  expect(tubeAt(T.bootStart - 1).gain).toBe(0);
  const first = tubeAt(T.bootStart + 60);
  expect(first.height).toBeLessThan(0.03);
  expect(first.gain).toBeGreaterThan(0);
  expect(first.haze).toBeGreaterThan(0.3); // the line shows although nothing is written yet
  const settled = tubeAt(T.bootStart + 1500);
  expect(settled.width).toBeCloseTo(1, 3);
  expect(settled.height).toBeCloseTo(1, 3);
  expect(settled.haze).toBe(0);
  expect(Math.abs(settled.gain - 1)).toBeLessThan(0.015); // all that is left is the flicker
});
test("reduced motion has no warm-up and no flicker", () => {
  for (let t = T.reducedStart; t < T.done; t += 7) expect(tubeAt(t, true)).toEqual({ width: 1, height: 1, gain: 1, haze: 0 });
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

test("a new screen swells up instead of snapping on", () => {
  const green = (t) => screenLight(t)[1];
  for (const mode of ["splash", "desktop"]) {
    let start = 0;
    while (screenAt(start).mode !== mode) start += 1;
    expect(green(start + 10)).toBeLessThan(green(start + 400) * 0.4);
    for (let t = start; t < start + 250; t += 8) expect(green(t + 8)).toBeGreaterThan(green(t) * 0.98);
  }
});
