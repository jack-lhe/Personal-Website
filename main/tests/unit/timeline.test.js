import { timelineAt, advance, coverDistance } from "../../src/intro/timeline.js";

test("phases", () => {
  expect([0, 1499, 1500, 2700, 4900, 8799, 8800, 99999].map((t) => timelineAt(t).phase))
    .toEqual(["hand", "hand", "boot", "zoom", "login", "login", "done", "done"]);
});
test("key goes down once the hand arrives", () => {
  expect(timelineAt(1249).pressed).toBe(false);
  expect(timelineAt(1250).pressed).toBe(true);
  expect(timelineAt(1400).pressed).toBe(false);
});
test("zoom is complete before login and never goes backward", () => {
  expect(timelineAt(2700).zoom).toBe(0);
  expect(timelineAt(4900).zoom).toBe(1);
  let last = 0;
  for (let t = 2700; t <= 4900; t += 16) {
    const z = timelineAt(t).zoom;
    expect(z).toBeGreaterThanOrEqual(last);
    last = z;
  }
});
test("a hidden tab pauses instead of jumping", () => {
  expect(advance(1000, 16)).toBe(1016);
  expect(advance(1000, 60000)).toBe(1100);
});
test("screen covers wide, square and tall windows", () => {
  for (const aspect of [21 / 9, 16 / 9, 1, 0.8]) {
    const d = coverDistance(0.24, 0.18, 27, aspect);
    const seenH = 2 * d * Math.tan((27 * Math.PI) / 360);
    expect(seenH).toBeLessThanOrEqual(0.18 + 1e-9);
    expect(seenH * aspect).toBeLessThanOrEqual(0.24 + 1e-9);
  }
});
