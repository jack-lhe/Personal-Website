import * as THREE from "three";
import { KEY_TRAVEL, TOUCH } from "./parts.js";

// Two things that touch leave a thin dark gap that no light gets into. The sun's own
// shadow falls far to the left of the finger, so without this the finger seems to float.
const WIDE = 0.024, HIGH = 0.016;
const FRONT = 0.3362; // just before the front of the key

export function createContactShade() {
  const level = { value: 0 };
  const geometry = new THREE.PlaneGeometry(WIDE, HIGH);
  const material = new THREE.ShaderMaterial({
    uniforms: { level },
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform float level;
      varying vec2 vAt;
      void main() {
        float near = max(0.0, 1.0 - length(vAt));
        gl_FragColor = vec4(0.07, 0.028, 0.012, 0.95 * level * near * near * (3.0 - 2.0 * near));
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(TOUCH[0], TOUCH[1], FRONT);
  mesh.visible = false;
  return {
    mesh,
    set(drop) { // how far down the key is, in meters
      level.value = Math.min(1, drop / (KEY_TRAVEL * 0.4));
      mesh.visible = drop > 0;
      mesh.position.y = TOUCH[1] - drop;
    },
    strength: () => level.value,
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
