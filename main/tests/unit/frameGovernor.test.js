import { createGovernor, pixelRatioFor } from "../../src/intro/frameGovernor.js";

const feed = (g, ms, n) => { for (let i = 0; i < n; i++) g.sample(ms); };
test("lowers one step after two slow windows of 60 frames", () => {
  const tiers = [];
  const g = createGovernor((t) => tiers.push(t));
  feed(g, 16, 600);
  expect(tiers).toEqual([]);
  feed(g, 25, 60);
  expect(tiers).toEqual([]);
  feed(g, 25, 60);
  expect(tiers).toEqual([1]);
  feed(g, 25, 1200);
  expect(tiers).toEqual([1, 2, 3, 4]);
});
test("ignores pauses from a hidden tab", () => {
  const tiers = [];
  const g = createGovernor((t) => tiers.push(t));
  for (let i = 0; i < 200; i++) { feed(g, 16, 9); g.sample(5000); }
  expect(tiers).toEqual([]);
});
test("very slow frames lower it sooner, and two steps at a time", () => {
  const tiers = [];
  const g = createGovernor((t) => tiers.push(t));
  feed(g, 100, 21); // two seconds at 10 frames a second
  expect(tiers).toEqual([2]);
});
test("one long frame is a pause, but one after another is a slow computer", () => {
  const tiers = [];
  const g = createGovernor((t) => tiers.push(t));
  feed(g, 400, 8);
  expect(tiers.length).toBeGreaterThan(0);
});
test("the scene is drawn with four points for each pixel of the display, so thin lines do not break", () => {
  expect(pixelRatioFor(0, { width: 1920, height: 1080, device: 1 })).toBe(2);
  expect(pixelRatioFor(0, { width: 1536, height: 864, device: 1.25 })).toBe(2.5);
});
test("a large display never costs more than a 4K picture, and each step costs less", () => {
  const screens = [[1280, 720, 1], [1920, 1080, 1], [2560, 1440, 1], [1920, 1080, 2], [3840, 2160, 1], [390, 844, 3]];
  for (const [width, height, device] of screens) {
    const drawn = [0, 1, 2, 3, 4].map((tier) => width * height * pixelRatioFor(tier, { width, height, device }) ** 2);
    expect(drawn[0]).toBeLessThanOrEqual(3840 * 2160 + 1);
    expect(drawn[4]).toBeLessThanOrEqual(1440 * 810 + 1);
    for (let i = 1; i < 5; i += 1) expect(drawn[i]).toBeLessThanOrEqual(drawn[i - 1]);
  }
  const hd = [0, 1, 2, 3, 4].map((tier) => pixelRatioFor(tier, { width: 1920, height: 1080, device: 1 }));
  expect(hd).toEqual([2, 1.5, 1.25, 1, 0.75]);
});
