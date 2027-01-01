import { BOXES, CLICKS, NAME_LENGTH, screenAt } from "../../src/intro/win95.js";
import { T } from "../../src/intro/timeline.js";

const every = (from, to, step = 8) => Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);
const all = every(0, T.done);
const inside = ({ x, y }, b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

test("shows the real start-up screens in order, and nothing before the key press", () => {
  const order = [];
  for (const t of all) { const { mode } = screenAt(t); if (order.at(-1) !== mode) order.push(mode); }
  expect(order).toEqual(["off", "memory", "starting", "splash", "blank", "desktop"]);
  expect(screenAt(T.bootStart - 1).mode).toBe("off");
});
test("memory is counted upward in 64 KB steps", () => {
  const counts = all.map(screenAt).filter((s) => s.mode === "memory").map((s) => s.memory);
  counts.forEach((c, i) => { expect(c % 64).toBe(0); if (i) expect(c).toBeGreaterThanOrEqual(counts[i - 1]); });
  expect(counts.at(-1)).toBe(8192);
});
test("the pointer is at rest inside each target when it clicks", () => {
  for (const target of ["name", "password", "ok"]) {
    const [down, up] = CLICKS[target];
    for (const t of [down, up]) expect(inside(screenAt(t).pointer, BOXES[target])).toBe(true);
    expect(screenAt(up).pointer).toMatchObject({ x: screenAt(down).pointer.x, y: screenAt(down).pointer.y });
  }
});
test("the pointer is an I-beam over the boxes, an hourglass while waiting, an arrow elsewhere", () => {
  for (const t of all) {
    const s = screenAt(t);
    if (!s.pointer) continue;
    const overBox = s.dialog && (inside(s.pointer, BOXES.name) || inside(s.pointer, BOXES.password));
    expect(s.pointer.kind).toBe(!s.dialog ? "hourglass" : overBox ? "beam" : "arrow");
  }
});
test("the pointer moves like a hand: no jumps, and not in a straight line", () => {
  let last = null;
  for (const t of every(T.loginStart, T.done)) {
    const { pointer: p } = screenAt(t);
    if (last) expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(12);
    last = p;
  }
  const [a, b] = [screenAt(CLICKS.password[1]).pointer, screenAt(CLICKS.ok[0]).pointer];
  const off = every(CLICKS.password[1], CLICKS.ok[0]).map((t) => screenAt(t).pointer)
    .map((p) => Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / Math.hypot(b.x - a.x, b.y - a.y));
  expect(Math.max(...off)).toBeGreaterThan(4);
});
test("typing starts only after its box was clicked, with an uneven rhythm", () => {
  for (const [field, click] of [["name", "name"], ["stars", "password"]]) {
    const at = [];
    for (const t of every(0, T.done, 1)) if (screenAt(t).dialog && screenAt(t)[field] > at.length) at.push(t);
    expect(at[0]).toBeGreaterThan(CLICKS[click][1]);
    const gaps = at.slice(1).map((t, i) => t - at[i]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(30);
  }
  expect(screenAt(CLICKS.ok[0]).name).toBe(NAME_LENGTH);
});
test("OK goes down under the pointer, then the dialog closes and the computer works briefly", () => {
  expect(screenAt(CLICKS.ok[0] - 1).okDown).toBe(false);
  expect(screenAt(CLICKS.ok[0]).okDown).toBe(true);
  expect(screenAt(CLICKS.ok[1]).okDown).toBe(false);
  expect(screenAt(T.done - 50)).toMatchObject({ dialog: false, pointer: { kind: "hourglass" } });
});
test("reduced motion starts with the form filled in and hides the moving pointer", () => {
  const s = screenAt(T.reducedStart, true);
  expect(s).toMatchObject({ mode: "desktop", dialog: true, name: NAME_LENGTH, pointer: null });
  expect(T.done - T.reducedStart).toBeLessThan(2000);
});
