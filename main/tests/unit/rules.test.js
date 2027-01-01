// @vitest-environment jsdom
import { isDaytime } from "../../src/dayNight.js";
import { getSkip, setSkip } from "../../src/intro/skipPref.js";
import { shouldShowIntro, isStartKey } from "../../src/intro/rules.js";

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

const at = (h, m) => new Date(2027, 0, 1, h, m);
test("day is 06:00 to 19:30", () => {
  expect([at(5, 59), at(6, 0), at(19, 29), at(19, 30)].map(isDaytime)).toEqual([false, true, true, false]);
});

const ok = { width: 1280, touchOnly: false, webgl2: true, skip: false };
test("who sees the intro", () => {
  expect(shouldShowIntro(ok)).toBe(true);
  expect(shouldShowIntro({ ...ok, width: 900 })).toBe(true);
  for (const bad of [{ width: 899 }, { touchOnly: true }, { webgl2: false }, { skip: true }])
    expect(shouldShowIntro({ ...ok, ...bad })).toBe(false);
});

const key = (k, extra = {}) => isStartKey({ key: k, target: document.body, ...extra });
test("which keys start it", () => {
  expect([" ", "a", "Enter", "ArrowUp"].every((k) => key(k))).toBe(true);
  for (const k of ["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock", "F5", "F12"]) expect(key(k)).toBe(false);
  expect(key("r", { ctrlKey: true })).toBe(false);
  expect(key(" ", { repeat: true })).toBe(false);
  const box = document.createElement("input");
  box.type = "checkbox";
  expect(key(" ", { target: box })).toBe(false);
  expect(key("Enter", { target: document.createElement("button") })).toBe(false);
});

test("skip is saved", () => {
  setSkip(true);
  expect(getSkip()).toBe(true);
  setSkip(false);
  expect(getSkip()).toBe(false);
});

test("skip survives blocked storage", () => {
  const blocked = () => { throw new Error("blocked"); };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);
  expect(() => setSkip(true)).not.toThrow();
  expect(() => setSkip(false)).not.toThrow();
  expect(getSkip()).toBe(false);
});
