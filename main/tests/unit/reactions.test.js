import { expect, test } from "vitest";
import { chompAt, CHOMP_TIME, createGlow, createGrowth, createReaction, FELT_SWAY, heldBox, REACTIONS, keyDropAt } from "../../src/intro/scene/reactions.js";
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

test.each(["mug", "redbull", "frameCat", "switch2", "controller", "memoryCard", "arduino"])("%s stands flat again while the pointer stays on it: nothing balances on an edge", (name) => {
  const r = createReaction(name);
  r.hover(true);
  const seen = run(r, 4);
  expect(Math.max(...seen)).toBeGreaterThan(0.1); // a light touch
  expect(Math.min(...seen)).toBeLessThan(0); // it lands on the other edge too
  expect(Math.abs(seen.at(-1))).toBeLessThan(0.05);
});

test("a click shakes the PlayStation enough to see: it lifts one side, then the other, and is quiet within two seconds", () => {
  const { axis, size } = REACTIONS.ps2;
  const r = createReaction("ps2");
  r.click();
  const lift = run(r, 2).map((v) => v * size * 300); // mm at the far side of a console 30 cm wide
  expect(axis).toBe("z"); // from the front, tipping forward hardly shows
  expect(Math.max(...lift)).toBeGreaterThan(5);
  expect(Math.max(...lift)).toBeLessThan(10); // it is heavy, and a cable hangs from it
  const sides = lift.filter((mm, i) => i && Math.abs(mm) < 99 && mm * lift[i - 1] < 0).length;
  expect(sides).toBeGreaterThan(4);
  expect(Math.abs(lift.at(-1))).toBeLessThan(0.3);
});

test("the felt pennant swings far enough to see and is quiet within three seconds", () => {
  const r = createReaction("figmaFlag");
  r.click();
  const seen = run(r, 3);
  const sway = seen.map((v) => v * REACTIONS.figmaFlag.size * FELT_SWAY); // meters at the tip, sideways
  expect(Math.max(...sway) - Math.min(...sway)).toBeGreaterThan(0.02);
  expect(Math.abs(seen.at(-1))).toBeLessThan(0.05 * Math.max(...seen));
});

test("a hanging hoodie's hem follows its shoulders a little later, and is quiet after two seconds", () => {
  const r = createReaction("hoodie");
  r.click();
  const top = [], hem = [];
  for (let i = 0; i < 132; i += 1) { r.step(1 / 60); top.push(r.value()); hem.push(r.late()); }
  const peak = (a) => a.indexOf(Math.max(...a));
  expect(peak(hem) - peak(top)).toBeGreaterThan(3);
  expect(Math.max(...hem)).toBeGreaterThan(0.5 * Math.max(...top));
  expect(Math.abs(hem.at(-1))).toBeLessThan(0.05 * Math.max(...hem));
  for (let i = 0; i < 300; i += 1) r.step(1 / 60);
  expect(r.late()).toBe(0);
});

test("only the soft part of an object bends: pots, pins and the felt above the pins stay", () => {
  const box = { min: { y: 1 }, max: { y: 2 } };
  expect(heldBox("piranha", box)).toEqual({ lo: 1.3, hi: 2 });
  expect(heldBox("sapling", box).lo).toBeGreaterThan(1.4); // above the rim of the pot
  expect(heldBox("figmaFlag", box).hi).toBeLessThan(1.85); // below the pins
  expect(heldBox("gt4Poster", box)).toEqual({ lo: 1, hi: 2 });
});

test("the cat lamp has its next color at once and keeps it until the next tap", () => {
  const glow = createGlow();
  expect(glow.color()).toEqual([1, 1, 1]);
  const colors = [1, 2, 3, 4, 5].map(() => {
    glow.click();
    for (let i = 0; i < 9; i += 1) glow.step(1 / 60); // 150 ms
    const soon = glow.color();
    for (let i = 0; i < 300; i += 1) glow.step(1 / 60);
    glow.color().forEach((c, i) => expect(Math.abs(c - soon[i])).toBeLessThan(0.04));
    expect(glow.moving()).toBe(false);
    return glow.color().join();
  });
  expect(new Set(colors).size).toBe(5);
  expect(colors[4]).toBe("1,1,1"); // then it is white again
});

test("the spacebar goes down and up smoothly with the fingertip", () => {
  expect(keyDropAt(0)).toBe(0);
  expect(keyDropAt(T.press + 50)).toBeCloseTo(KEY_TRAVEL, 5);
  expect(keyDropAt(T.release - 60)).toBeCloseTo(KEY_TRAVEL, 5);
  expect(keyDropAt(T.release + 60)).toBe(0);
  for (let ms = 0; ms < 2000; ms += 4) expect(Math.abs(keyDropAt(ms + 4) - keyDropAt(ms))).toBeLessThan(KEY_TRAVEL * 0.15);
});

test("the piranha bites twice, opens again, and never jumps", () => {
  const seen = [];
  for (let ms = 0; ms <= CHOMP_TIME; ms += 1000 / 60) seen.push(chompAt(ms));
  expect(chompAt(0)).toBe(0);
  expect(chompAt(CHOMP_TIME)).toBe(0);
  expect(chompAt(5000)).toBe(0);
  const bites = seen.filter((v, i) => i > 0 && v > 0.8 && v >= seen[i - 1] && v > (seen[i + 1] ?? 0));
  expect(bites).toHaveLength(2);
  bites.forEach((v) => expect(v).toBeGreaterThan(1.2)); // shut, not half open
  for (let ms = 0; ms < CHOMP_TIME; ms += 1) expect(Math.abs(chompAt(ms + 1) - chompAt(ms))).toBeLessThan(0.03);
});

test("the piranha is heard biting, not rustling", () => {
  expect(REACTIONS.piranha.sound).toBe("chomp");
});

test("a bite that starts during another bite continues from where the mouth is", () => {
  expect(chompAt(0, 0.7)).toBe(0.7);
  expect(Math.abs(chompAt(1, 0.7) - 0.7)).toBeLessThan(0.03);
});

test("the sapling grows with each click for three stages, then starts again small", () => {
  const grow = createGrowth();
  const sizes = [0, 1, 2, 3].map(() => { grow.click(); for (let i = 0; i < 240; i += 1) grow.step(1 / 60); return grow.value(); });
  expect(sizes[0]).toBeGreaterThan(1.05);
  expect(sizes[1]).toBeGreaterThan(sizes[0]);
  expect(sizes[2]).toBeGreaterThan(sizes[1]);
  expect(sizes[3]).toBeCloseTo(1, 3);
  expect(grow.moving()).toBe(false);
});

test("the cat purrs and the racing poster revs", () => {
  expect(REACTIONS.cat.sound).toBe("purr");
  expect(REACTIONS.gt4Poster.sound).toBe("engine");
});

test("only the lamp switches the light", () => {
  expect(Object.keys(REACTIONS).filter((name) => REACTIONS[name].switches)).toEqual(["lamp"]);
});
