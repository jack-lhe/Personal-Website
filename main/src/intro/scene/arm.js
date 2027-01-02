import * as THREE from "three";
import { T } from "../timeline.js";
import { TOUCH } from "./parts.js";

const PAD = 0.0009; // the soft fingertip flattens this much

// The arm is one recorded movement: a skeleton for the hand, and the sleeve as cloth
// that was simulated in Blender. Its clock is the intro's own, so the finger, the key
// and the sound can never drift apart.
export function armMotion({ scene, animations }) {
  const object = new THREE.Group();
  object.position.set(TOUCH[0], TOUCH[1] - PAD, TOUCH[2]); // the model starts where the fingertip meets the key
  object.add(scene);
  const meshes = [];
  scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; meshes.push(o); } });
  const mixer = new THREE.AnimationMixer(scene);
  const action = mixer.clipAction(animations[0]);
  action.setLoop(THREE.LoopOnce);
  action.clampWhenFinished = true;
  action.play();
  const pose = (ms) => mixer.setTime(Math.min(ms, T.handEnd) / 1000);
  pose(0);
  return { object, meshes, pose, hand: meshes.find((m) => m.isSkinnedMesh), sleeve: meshes.find((m) => !m.isSkinnedMesh) };
}
