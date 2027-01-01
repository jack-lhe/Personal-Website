import { BOXES, CLICKS, NAME_LENGTH, screenAt } from "../../src/intro/win95.js";
import { T } from "../../src/intro/timeline.js";

const every = (from, to, step = 8) => Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);
const all = every(0, T.done);
const inside = ({ x, y }, b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

test("shows the real start-up screens in order, and nothing before the key press", () => {
  const order = [];
  for (const t of all) { const { mode } = screenAt(t); if (order.at(-1) !== mode) order.push(mode); }
  expect(order).toEqual(["off", "memory", "starting", "blank", "splash", "blank", "desktop"]);
  expect(screenAt(T.bootStart - 1).mode).toBe("off");
});
test("memory is counted upward in 64 KB steps", () => {
  const counts = all.map(screenAt).filter((s) => s.mode === "memory").map((s) => s.memory);
  counts.forEach((c, i) => { expect(c % 64).toBe(0); if (i) expect(c).toBeGreaterThanOrEqual(counts[i - 1]); });
  expect(counts.at(-1)).toBe(8192);
});
test("the pointer is at rest inside each target when it clicks", () => {
  for (const target of ["password", "ok"]) {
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
const typed = (field) => {
  const at = [];
  for (const t of every(0, T.done, 1)) if (screenAt(t).dialog && screenAt(t)[field] > at.length) at.push(t);
  return at;
};
const gapsOf = (at) => at.slice(1).map((t, i) => t - at[i]);
test("keys follow each other at an uneven human pace", () => {
  for (const field of ["name", "stars"]) {
    const gaps = gapsOf(typed(field));
    gaps.forEach((gap) => { expect(gap).toBeGreaterThanOrEqual(60); expect(gap).toBeLessThanOrEqual(180); });
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(70);
  }
  expect(screenAt(CLICKS.ok[0]).name).toBe(NAME_LENGTH);
});
test("one hand does it all: it needs time to go between the keys and the mouse", () => {
  const where = (t) => { const { x, y } = screenAt(t).pointer; return `${x},${y}`; };
  for (const [field, target] of [["name", "password"], ["stars", "ok"]]) {
    const last = typed(field).at(-1);
    let moves = last;
    while (where(moves) === where(last)) moves += 1;
    expect(moves - last, `after ${field}`).toBeGreaterThanOrEqual(250);
    expect(moves - last, `after ${field}`).toBeLessThanOrEqual(370); // the first pixel comes a moment after the hand moves
    expect(CLICKS[target][0] - moves).toBeLessThan(450);
  }
  const first = typed("stars")[0] - CLICKS.password[1];
  expect(first).toBeGreaterThanOrEqual(250);
  expect(first).toBeLessThanOrEqual(350);
});
test("the pointer makes no trip to a box that is ready for typing already", () => {
  expect(screenAt(T.loginStart).caret).toBe("name");
  const rest = screenAt(T.loginStart).pointer;
  for (const t of every(T.loginStart, typed("name").at(-1))) expect(screenAt(t).pointer).toEqual(rest);
});
test("pressing OK takes the caret out of the password and puts the focus on the button", () => {
  expect(screenAt(CLICKS.ok[0] - 1).focus).toBe("password");
  for (const t of every(CLICKS.ok[0], T.done, 4)) {
    expect(screenAt(t).caret).toBe(null);
    if (screenAt(t).dialog) expect(screenAt(t).focus).toBe("ok");
  }
});
test("text screens have a blinking cursor", () => {
  const shown = all.map((t) => screenAt(t)).filter((s) => ["memory", "starting"].includes(s.mode));
  for (const mode of ["memory", "starting"]) expect(new Set(shown.filter((s) => s.mode === mode).map((s) => s.cursor))).toEqual(new Set([true, false]));
  const turns = shown.filter((s, i) => i && s.cursor !== shown[i - 1].cursor).length;
  expect(turns).toBeGreaterThanOrEqual(4);
  expect(turns).toBeLessThanOrEqual(6); // about twice a second, as on VGA
});
test("after OK the wait is short, and the hand is still moving", () => {
  let closed = CLICKS.ok[1];
  while (screenAt(closed).dialog) closed += 1;
  expect(T.done - closed).toBeLessThanOrEqual(300);
  const a = screenAt(closed + 60).pointer, b = screenAt(T.done - 20).pointer;
  expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(15);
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

test("the hand stops just short of OK, sees it, and corrects before it clicks", () => {
  const goal = screenAt(CLICKS.ok[0]).pointer;
  const gap = (ms) => { const p = screenAt(CLICKS.ok[0] - ms).pointer; return Math.hypot(p.x - goal.x, p.y - goal.y); };
  expect(gap(170)).toBeGreaterThanOrEqual(2);
  expect(gap(170)).toBeLessThanOrEqual(6);
  expect(gap(40)).toBe(0);
});
