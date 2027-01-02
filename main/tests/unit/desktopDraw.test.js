import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DRAW, drawDesktop, iconTimes } from "../../src/intro/desktopDraw.js";

const fake = () => ({ dataset: {}, body: new Set(), querySelectorAll: () => [] });
const draw = (el, done) => drawDesktop(el, { toggle: (name, on) => (on ? el.body.add(name) : el.body.delete(name)) }, done);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test("the steps come one after another and the whole desktop is there within a second and a half", () => {
  const el = fake();
  const done = vi.fn();
  draw(el, done);
  expect(el.dataset.draw).toBe("0");
  expect(el.body.has("app-launching")).toBe(true);
  DRAW.slice(1).forEach((gap, i) => {
    vi.advanceTimersByTime(gap - 1);
    expect(el.dataset.draw).toBe(String(i));
    vi.advanceTimersByTime(1);
    expect(el.dataset.draw).toBe(i + 2 === DRAW.length ? undefined : String(i + 1));
  });
  const total = DRAW.reduce((a, b) => a + b);
  expect(total).toBeGreaterThan(1200); // a machine of 1995 had to work for it
  expect(total).toBeLessThanOrEqual(1500); // and a visitor of today does not wait
  expect(Math.max(...DRAW) / Math.min(...DRAW.slice(1))).toBeGreaterThan(2.5); // not like a metronome
  expect(el.body.has("app-launching")).toBe(true); // still busy for a moment
  expect(done).not.toHaveBeenCalled();
  vi.advanceTimersByTime(300);
  expect(done).toHaveBeenCalledTimes(1);
  expect(el.body.has("app-launching")).toBe(false);
});

test("the icons come one at a time, down the left column and then the next, before the first window", () => {
  const at = (left, top) => ({ left, top });
  const page = [at(10, 0), at(70, 0), at(10, 80), at(70, 80), at(10, 160), at(71, 160)]; // as the page lists them: row by row
  const times = iconTimes(page);
  const order = times.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  expect(order).toEqual([0, 2, 4, 1, 3, 5]);
  const many = iconTimes(Array.from({ length: 14 }, (_, i) => at(i < 7 ? 10 : 70, i * 80))).sort((a, b) => a - b);
  many.slice(1).forEach((t, i) => expect(t - many[i]).toBeGreaterThanOrEqual(16)); // never two in one picture
  expect(many.at(-1)).toBeLessThan(DRAW[4]);
});

test("leaving halfway shows everything at once", () => {
  const el = fake();
  const done = vi.fn();
  draw(el, done)();
  vi.advanceTimersByTime(2000);
  expect(el.dataset.draw).toBeUndefined();
  expect(el.body.has("app-launching")).toBe(false);
  expect(done).not.toHaveBeenCalled();
});
