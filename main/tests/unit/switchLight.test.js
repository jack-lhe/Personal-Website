import { expect, test } from "vitest";
import { LOOP_SECONDS, switchLight } from "../../src/intro/scene/switchLight.js";

const times = Array.from({ length: 500 }, (_, i) => (i / 500) * LOOP_SECONDS);
const mean = (day) => [0, 1, 2].map((c) => times.reduce((sum, t) => sum + switchLight(t, day)[c], 0) / times.length);

test("at night the light only moves around what is already in the room's textures", () => {
  mean(false).forEach((v) => expect(Math.abs(v)).toBeLessThan(0.004));
});

test("by day the textures hold none of it, so the light is never negative", () => {
  times.forEach((t) => switchLight(t, true).forEach((v) => expect(v).toBeGreaterThanOrEqual(0)));
  mean(true).forEach((v) => expect(v).toBeGreaterThan(0.02));
});

test("the light never jumps, not even where the video starts again", () => {
  for (let i = 0; i < 1600; i += 1) {
    const a = switchLight(LOOP_SECONDS - 1 + i / 60, true);
    const b = switchLight(LOOP_SECONDS - 1 + (i + 1) / 60, true);
    a.forEach((v, c) => expect(Math.abs(v - b[c])).toBeLessThan(0.03));
  }
});
