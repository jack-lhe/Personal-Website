import { expect, test } from "vitest";
import { createReaction, REACTIONS, keyDropAt } from "../../src/intro/scene/reactions.js";
import { PARTS, KEY_TRAVEL } from "../../src/intro/scene/parts.js";
import { T } from "../../src/intro/timeline.js";

const run = (r, seconds, fps = 60) => {
  const seen = [];
  for (let i = 0; i < seconds * fps; i += 1) { r.step(1 / fps); seen.push(r.value()); }
  return seen;
};
const names = Object.keys(REACTIONS);

test("every reaction belongs to an object in the scene", () => {
  const all = Object.values(PARTS).flat();
  names.forEach((name) => expect(all).toContain(name));
});

test.each(names)("%s is still until touched, answers the pointer, and comes to rest again", (name) => {
  const r = createReaction(name);
  expect(run(r, 1).every((v) => v === 0)).toBe(true);
  expect(r.moving()).toBe(false);
  r.hover(true);
  expect(Math.max(...run(r, 1).map(Math.abs))).toBeGreaterThan(0.1);
  r.hover(false);
  run(r, 6);
  expect(r.value()).toBe(0);
  expect(r.moving()).toBe(false);
});

test.each(names)("%s moves without jumps and never leaves its limits, however often it is clicked", (name) => {
  const r = createReaction(name);
  r.hover(true);
  let last = 0;
  for (let i = 0; i < 600; i += 1) {
    if (i % 7 === 0 && i < 200) r.click();
    r.step(1 / 60);
    expect(Math.abs(r.value() - last)).toBeLessThan(0.45);
    expect(Math.abs(r.value())).toBeLessThanOrEqual(1.6);
    last = r.value();
  }
});

test("a click moves an object more than the pointer does", () => {
  for (const name of names) {
    const a = createReaction(name), b = createReaction(name);
    a.hover(true); b.hover(true); b.click();
    expect(Math.max(...run(b, 1).map(Math.abs))).toBeGreaterThan(Math.max(...run(a, 1).map(Math.abs)) * 1.2);
  }
});

test("the motion is the same on a fast and a slow display", () => {
  const a = createReaction("cat"), b = createReaction("cat");
  a.click(); b.click();
  const [fast, slow] = [run(a, 0.5, 144).at(-1), run(b, 0.5, 30).at(-1)];
  expect(Math.abs(fast - slow)).toBeLessThan(0.02); // at most one small step apart
});

test("the spacebar goes down and up smoothly with the fingertip", () => {
  expect(keyDropAt(0)).toBe(0);
  expect(keyDropAt(T.press + 50)).toBeCloseTo(KEY_TRAVEL, 5);
  expect(keyDropAt(T.release - 60)).toBeCloseTo(KEY_TRAVEL, 5);
  expect(keyDropAt(T.release + 60)).toBe(0);
  for (let ms = 0; ms < 2000; ms += 4) expect(Math.abs(keyDropAt(ms + 4) - keyDropAt(ms))).toBeLessThan(KEY_TRAVEL * 0.15);
});
