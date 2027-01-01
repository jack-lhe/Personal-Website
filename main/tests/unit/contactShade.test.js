import { expect, test } from "vitest";
import { createContactShade } from "../../src/intro/scene/contactShade.js";
import { KEY_TRAVEL, TOUCH } from "../../src/intro/scene/parts.js";

test("the shade under the fingertip is there only while the finger holds the key down", () => {
  const shade = createContactShade();
  shade.set(0);
  expect(shade.mesh.visible).toBe(false);
  shade.set(KEY_TRAVEL);
  expect(shade.mesh.visible).toBe(true);
  expect(shade.strength()).toBe(1);
  shade.set(KEY_TRAVEL * 0.1);
  expect(shade.strength()).toBeGreaterThan(0);
  expect(shade.strength()).toBeLessThan(1);
});

test("the shade goes down with the key", () => {
  const shade = createContactShade();
  shade.set(0);
  const up = shade.mesh.position.y;
  shade.set(KEY_TRAVEL);
  expect(up - shade.mesh.position.y).toBeCloseTo(KEY_TRAVEL, 6);
  expect(shade.mesh.position.x).toBe(TOUCH[0]);
});
