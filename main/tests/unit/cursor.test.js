import { REST_AFTER, createCursor } from "../../src/intro/cursor.js";

const run = (c, seconds, fps) => { for (let i = 0; i < Math.round(seconds * fps); i += 1) c.step(1 / fps); return c.at(); };

test("the ring starts where the mouse is first seen, it does not fly in from a corner", () => {
  const c = createCursor();
  expect(c.at().seen).toBe(false);
  c.move(300, 200);
  expect(c.at()).toMatchObject({ x: 300, y: 200, seen: true });
});

test("the ring follows a little behind, arrives without overshooting, and then rests", () => {
  const c = createCursor();
  c.move(0, 0); c.move(100, 50);
  let last = 0;
  for (let i = 0; i < 60; i += 1) {
    c.step(1 / 60);
    const { x } = c.at();
    expect(x).toBeGreaterThanOrEqual(last);
    expect(x).toBeLessThanOrEqual(100);
    last = x;
  }
  expect(c.at()).toMatchObject({ x: 100, y: 50 });
  expect(c.moving()).toBe(false);
});

test("it follows equally fast on a slow and a fast display", () => {
  const far = (fps) => { const c = createCursor(); c.move(0, 0); c.move(100, 0); return run(c, 0.1, fps).x; };
  expect(Math.abs(far(30) - far(240))).toBeLessThan(1);
  expect(far(60)).toBeGreaterThan(70); // near the hand, not dragging behind it
});

test("without motion the ring is always exactly on the pointer", () => {
  const c = createCursor({ still: true });
  c.move(0, 0); c.move(100, 50);
  expect(c.at()).toMatchObject({ x: 100, y: 50 });
  expect(c.moving()).toBe(false);
});

test("while the film plays a mouse that lies still disappears, and comes back when it moves", () => {
  const c = createCursor();
  c.move(10, 10, 1000);
  expect(c.resting(1000 + REST_AFTER - 1)).toBe(false);
  expect(c.resting(1000 + REST_AFTER)).toBe(true);
  c.move(11, 10, 9000);
  expect(c.resting(9001)).toBe(false);
});
