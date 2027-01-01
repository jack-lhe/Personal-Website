import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DRAW, drawDesktop } from "../../src/intro/desktopDraw.js";

const fake = () => ({ dataset: {}, body: new Set() });
const draw = (el, done) => drawDesktop(el, { toggle: (name, on) => (on ? el.body.add(name) : el.body.delete(name)) }, done);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test("the steps come one after another and the whole desktop is there within half a second", () => {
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
  expect(DRAW.reduce((a, b) => a + b)).toBeLessThanOrEqual(500);
  expect(el.body.has("app-launching")).toBe(true); // still busy for a moment
  expect(done).not.toHaveBeenCalled();
  vi.advanceTimersByTime(300);
  expect(done).toHaveBeenCalledTimes(1);
  expect(el.body.has("app-launching")).toBe(false);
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
