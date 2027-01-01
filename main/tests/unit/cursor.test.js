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

test("the point never touches the line of the ring", () => {
  const c = createCursor();
  let x = 0;
  c.move(0, 0);
  for (let i = 0; i < 60; i += 1) { x += 50; c.move(x, 0); c.step(1 / 60); expect(x - c.at().x).toBeLessThan(8.4); } // 14 inside the line, less 5.6 for the point
});

test("the mark opens when it locks on, closes again, and then rests", () => {
  const c = createCursor();
  c.move(0, 0);
  expect(c.at().size).toBe(1);
  c.grip("cat");
  let most = 1, least = 2;
  for (let i = 0; i < 60; i += 1) { c.step(1 / 60); most = Math.max(most, c.at().size); least = Math.min(least, c.at().size); }
  expect(most).toBeGreaterThan(1.15); expect(most).toBeLessThan(1.35);
  expect(least).toBeGreaterThan(0.9); expect(least).toBeLessThan(0.99);
  expect(c.at().size).toBe(1);
  expect(c.moving()).toBe(false);
});

test("letting go halfway does not make the mark jump", () => {
  const c = createCursor();
  c.move(0, 0); c.grip("cat"); run(c, 0.07, 60);
  const before = c.at().size;
  c.grip(null);
  expect(c.at().size).toBe(before);
  c.step(1 / 60);
  expect(Math.abs(c.at().size - before)).toBeLessThan(0.06);
});

test("going straight from one thing to the next locks on again, staying on one thing does not", () => {
  const c = createCursor();
  c.move(0, 0); c.grip("cat"); run(c, 1, 60);
  c.grip("cat"); c.step(1 / 60);
  expect(c.at().size).toBe(1);
  c.grip("mug"); c.step(1 / 60);
  expect(c.at().size).toBeGreaterThan(1);
});

test("without motion the mark does not open", () => {
  const c = createCursor({ still: true });
  c.move(0, 0); c.grip("cat"); c.step(1 / 60);
  expect(c.at().size).toBe(1);
});

test("a clock that runs backwards for a moment does not push the ring away", () => {
  const c = createCursor();
  c.move(0, 0); c.move(100, 0); c.step(1 / 60);
  const before = c.at().x;
  c.step(-0.01);
  expect(c.at().x).toBe(before);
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
