import * as THREE from "three";
import { expect, test } from "vitest";
import { createFocus, createWallBlur, FAR_PARTS, softness } from "../../src/intro/scene/wallBlur.js";
import { REACTIONS } from "../../src/intro/scene/reactions.js";

test("the computer and the front of the desk are sharp, the wall is soft", () => {
  expect(softness(0.3)).toBe(0);
  expect(softness(0)).toBe(0);
  expect(softness(-0.2)).toBeGreaterThan(0);
  expect(softness(-0.2)).toBeLessThan(1);
  expect(softness(-0.36)).toBe(1);
});

test("looking at something on the wall brings the wall into focus, and back", () => {
  const focus = createFocus();
  expect(focus.wall()).toBe(0);
  focus.look("pinboard");
  for (let i = 0; i < 120; i += 1) focus.step(1 / 60);
  expect(focus.wall()).toBe(1);
  focus.leave("cat"); // left earlier: no longer what counts
  focus.step(1 / 60);
  expect(focus.wall()).toBe(1);
  focus.leave("pinboard");
  focus.step(1 / 60);
  expect(focus.wall()).toBeLessThan(1);
  for (let i = 0; i < 120; i += 1) focus.step(1 / 60);
  expect(focus.wall()).toBe(0);
});

test("things on the desk do not move the focus", () => {
  const focus = createFocus();
  focus.look("cat");
  focus.step(1);
  expect(focus.wall()).toBe(0);
});

test("the wall is drawn first, then softened, then everything in front of it", () => {
  const mesh = () => new THREE.Mesh(new THREE.BoxGeometry());
  const parts = Object.fromEntries([...FAR_PARTS, "computer"].map((name) => [name, mesh()]));
  const blur = createWallBlur(parts);
  expect(parts.pinboard.renderOrder).toBeLessThan(blur.mesh.renderOrder);
  expect(blur.mesh.renderOrder).toBeLessThan(parts.computer.renderOrder);
  expect(blur.mesh.material.transparent).toBe(false); // see-through things are drawn after all others
  expect(FAR_PARTS).not.toContain("controller"); // it lies on the desk
  expect(FAR_PARTS.some((name) => REACTIONS[name])).toBe(true);
});

test("everything on the wall can be brought into focus, the pin board above all", () => {
  const plain = FAR_PARTS.filter((name) => !REACTIONS[name]);
  expect(plain).toEqual(["room"]);
});

test("the framed photos stay sharp, and looking at one still brings the wall into focus", () => {
  const frames = ["frameFriends", "frameSunset", "frameDinner", "frameCat"];
  frames.forEach((name) => expect(FAR_PARTS).not.toContain(name));
  const focus = createFocus();
  focus.look("frameFriends");
  for (let i = 0; i < 120; i += 1) focus.step(1 / 60);
  expect(focus.wall()).toBe(1);
});
