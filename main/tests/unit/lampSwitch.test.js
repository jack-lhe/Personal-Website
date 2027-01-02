import { expect, test, vi } from "vitest";
import { createLampSwitch } from "../../src/intro/scene/lampSwitch.js";

const settle = () => new Promise((r) => setTimeout(r, 0));
const run = (lamp, frames) => { const seen = []; for (let i = 0; i < frames; i += 1) { lamp.step(1 / 60, () => {}); seen.push(lamp.off.value); } return seen; };
const texture = () => ({ dispose: vi.fn(), image: { close: vi.fn() } });

test("the lamp is on at first, and a click fades it out without a jump", async () => {
  const lamp = createLampSwitch(["room", "props"], async () => texture());
  expect(lamp.off.value).toBe(0);
  lamp.toggle();
  await settle();
  const seen = run(lamp, 60);
  seen.reduce((a, b) => { expect(b).toBeGreaterThanOrEqual(a); expect(b - a).toBeLessThan(0.4); return b; }, 0);
  expect(seen.at(-1)).toBe(1);
  lamp.toggle();
  expect(run(lamp, 60).at(-1)).toBe(0);
});

test("the light stays as it is until every dark picture is on the graphics card", async () => {
  let arrive;
  const lamp = createLampSwitch(["room", "props"], (s) => (s === "room" ? Promise.resolve(texture()) : new Promise((r) => { arrive = () => r(texture()); })));
  lamp.toggle();
  await settle();
  expect(run(lamp, 10).at(-1)).toBe(0);
  arrive();
  await settle();
  const upload = vi.fn();
  lamp.step(1 / 60, upload);
  lamp.step(1 / 60, upload);
  expect(upload).toHaveBeenCalledTimes(2); // one picture per frame, so no frame is late
  expect(run(lamp, 60).at(-1)).toBe(1);
});

test("a large picture goes over in parts, and no surface uses it before it is complete", async () => {
  const lamp = createLampSwitch(["room"], async () => texture());
  lamp.toggle();
  await settle();
  const answers = [false, false, true];
  const upload = vi.fn(() => answers.shift());
  lamp.step(1 / 60, upload); lamp.step(1 / 60, upload);
  expect(lamp.maps.room.value).toBe(null);
  expect(lamp.off.value).toBe(0);
  lamp.step(1 / 60, upload);
  expect(lamp.maps.room.value).not.toBe(null);
  expect(upload).toHaveBeenCalledTimes(3);
});

test("the dark pictures are downloaded once, and only when somebody comes near the switch", async () => {
  const load = vi.fn(async () => texture());
  const lamp = createLampSwitch(["room", "props"], load);
  run(lamp, 5);
  expect(load).not.toHaveBeenCalled();
  lamp.prepare(); lamp.prepare(); lamp.toggle();
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
});

test("when the pictures cannot be downloaded the lamp just stays on", async () => {
  const lamp = createLampSwitch(["room"], async () => { throw new Error("404"); });
  lamp.toggle();
  await settle();
  expect(run(lamp, 30).at(-1)).toBe(0);
});

test("pictures that arrive after the scene is closed are thrown away", async () => {
  const made = [];
  const lamp = createLampSwitch(["room"], async () => { const t = texture(); made.push(t); return t; });
  lamp.toggle();
  lamp.dispose();
  await settle();
  expect(made[0].dispose).toHaveBeenCalled();
});
