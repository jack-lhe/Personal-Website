import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { armMotion } from "../../src/intro/scene/arm.js";
import { CAMERA, KEY_TRAVEL, TOUCH } from "../../src/intro/scene/parts.js";
import { T } from "../../src/intro/timeline.js";

let arm;
beforeAll(async () => {
  const b = readFileSync("public/assets/desk/models/arm.glb");
  const data = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  arm = armMotion(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, ""));
});

// Where every point of the moving arm is, in the room, at a moment of the intro.
function pointsAt(ms) {
  arm.pose(ms);
  arm.object.updateMatrixWorld(true);
  return arm.meshes.map((mesh) => {
    const points = [];
    for (let i = 0; i < mesh.geometry.attributes.position.count; i += 1) {
      const p = mesh.getVertexPosition(i, new THREE.Vector3());
      if (mesh.isSkinnedMesh) mesh.boneTransform?.(i, p);
      points.push(p.applyMatrix4(mesh.matrixWorld));
    }
    return points;
  });
}
const handPoints = (ms) => pointsAt(ms)[arm.meshes.findIndex((m) => m.isSkinnedMesh)];
const gapToKey = (ms) => Math.min(...handPoints(ms)
  .filter((p) => Math.hypot(p.x - TOUCH[0], p.z - TOUCH[2]) < 0.012).map((p) => p.y - TOUCH[1]));

test("the fingertip rests on the spacebar while it is down", () => {
  for (const ms of [T.press + 40, (T.press + T.release) / 2]) {
    expect(gapToKey(ms)).toBeGreaterThan(-KEY_TRAVEL - 0.0015);
    expect(gapToKey(ms)).toBeLessThan(-KEY_TRAVEL + 0.0015);
  }
});

test("the finger is clear of the key before the press and after the release", () => {
  expect(gapToKey(T.press - 150)).toBeGreaterThan(0.005);
  expect(gapToKey(T.release + 150)).toBeGreaterThan(0.005);
});

test.each([0, T.handEnd])("the whole arm is out of view at %i ms", (ms) => {
  const points = pointsAt(ms).flat();
  for (const aspect of [1.6, 16 / 9, 21 / 9]) {
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, aspect, 0.02, 10);
    camera.position.set(...CAMERA.position);
    camera.lookAt(...CAMERA.target);
    camera.updateMatrixWorld();
    const seen = points.filter((p) => { const q = p.clone().project(camera); return Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && Math.abs(q.z) < 1; });
    expect(seen.length).toBe(0);
  }
});

test("the hand leaves before the camera moves in", () => {
  expect(T.handEnd).toBeLessThanOrEqual(T.zoomStart);
});
