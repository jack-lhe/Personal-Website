import { LEASH, REST_AFTER, createCursor } from "../../src/intro/cursor.js";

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
  expect(Math.abs(far(30) - far(240))).toBeLessThan(3);
  expect(far(60)).toBeGreaterThan(70); // near the hand, not dragging behind it
});

test("however fast the hand is, the point stays inside the ring", () => {
  const c = createCursor();
  c.move(0, 0);
  for (let i = 1; i < 30; i += 1) { c.move(i * 60, 0); c.step(1 / 60); expect(i * 60 - c.at().x).toBeLessThanOrEqual(LEASH + 1e-6); }
});

test("a faster hand leaves the ring further behind, so the trail never feels like a fixed offset", () => {
  const lag = (speed) => { const c = createCursor(); let x = 0; c.move(0, 0); for (let i = 0; i < 90; i += 1) { x += speed / 60; c.move(x, 0); c.step(1 / 60); } return x - c.at().x; };
  const [slow, normal, fast] = [150, 500, 1500].map(lag);
  expect(normal - slow).toBeGreaterThan(1.5);
  expect(fast - normal).toBeGreaterThan(1.5);
});

test("when the hand turns around, the ring swings over and does not flip", () => {
  const c = createCursor();
  let x = 0, before;
  c.move(0, 0);
  const go = (by) => { x += by; c.move(x, 0); c.step(1 / 60); const gap = x - c.at().x, swing = before === undefined ? 0 : Math.abs(gap - before); before = gap; return swing; };
  for (let i = 0; i < 60; i += 1) go(20);
  for (let i = 0; i < 60; i += 1) expect(go(-20)).toBeLessThan(LEASH);
});

test("a mouse that left the window comes back where it enters, the ring does not fly across", () => {
  const c = createCursor();
  c.move(0, 0); c.leave();
  expect(c.at().seen).toBe(false);
  c.move(900, 400);
  expect(c.at()).toMatchObject({ x: 900, y: 400, seen: true });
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
