import { expect, test } from "vitest";
import * as THREE from "three";
import { createCatchers } from "../../src/intro/scene/shadowCatchers.js";

const box = (x, y, z) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.03));
  mesh.position.set(x, y, z);
  return mesh;
};

test("the shadow on the spacebar goes down with the key", () => {
  const parts = { room: box(0, -0.01, 0), spacebar: box(0, 0.03, 0.33) };
  const { meshes, follow } = createCatchers(parts, ["room", "spacebar"], new THREE.Material());
  parts.spacebar.position.y -= 0.0036;
  follow();
  const at = meshes.map((m) => new THREE.Vector3().setFromMatrixPosition(m.matrixWorld).y);
  expect(at[0]).toBeCloseTo(-0.01, 6);
  expect(at[1]).toBeCloseTo(0.0264, 6);
});

test("parts inside moved and turned groups keep their place", () => {
  const group = new THREE.Group();
  group.position.set(1, 2, 3);
  group.rotation.y = 0.5;
  group.add(box(0.2, 0, 0));
  const { meshes, follow } = createCatchers({ mouse: group }, ["mouse"], new THREE.Material());
  follow();
  group.updateWorldMatrix(true, true);
  meshes[0].matrixWorld.elements.forEach((v, i) => expect(v).toBeCloseTo(group.children[0].matrixWorld.elements[i], 6));
  expect(meshes[0].receiveShadow).toBe(true);
  expect(meshes[0].geometry.attributes.normal).toBeDefined();
});
