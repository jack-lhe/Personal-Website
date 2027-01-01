import * as THREE from "three";
import { expect, test } from "vitest";
import { buildLights } from "../../src/intro/scene/loadArm.js";
import { catcherMaterial } from "../../src/intro/scene/shadowCatchers.js";

const light = (name, power) => ({ name, dir: [0, 1, 0], color: [power, power / 2, 0] });
const measured = { sh: Array.from({ length: 9 }, () => [0, 0, 0]), lights: [light("lamp", 0.3), light("sun", 7), light("sky", 0.4)] };

test("the hand shades its own fingers from the two strongest lights, the main one first", () => {
  const { lights } = buildLights(measured, measured, new THREE.Object3D());
  const directed = lights.filter((l) => l.isDirectionalLight);
  expect(directed.map((l) => l.castShadow)).toEqual([true, true, false]);
  expect(directed[0].intensity).toBe(7);
});

test("the desk shows the shadow of the main light only", () => {
  const shader = { fragmentShader: THREE.ShaderLib.shadow.fragmentShader };
  catcherMaterial(0.5).onBeforeCompile(shader);
  expect(shader.fragmentShader).toContain("i < 1;");
  expect(shader.fragmentShader).not.toContain("NUM_DIR_LIGHT_SHADOWS; i ++");
});
