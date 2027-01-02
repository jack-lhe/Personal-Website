import * as THREE from "three";
import { POWER_LIGHT } from "./parts.js";

const SIZE = 0.03; // meters: the light and the glow around it

// The small green light on the case. The model has it switched off; this is its light,
// added on top: a bright lens and a faint glow on the plastic around it.
export function createPowerLight() {
  const level = { value: 0 };
  const [x, y, z] = POWER_LIGHT.center;
  const half = [POWER_LIGHT.width / 2, POWER_LIGHT.height / 2].map((v) => v.toFixed(5)).join(", ");
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE);
  const material = new THREE.ShaderMaterial({
    uniforms: { level },
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float level;
      varying vec2 vAt;
      void main() {
        vec2 past = max(abs(vAt) - vec2(${half}), 0.0);
        float away = length(past) * 1000.0; // millimeters from the edge of the lens
        float lens = 1.0 - smoothstep(0.0, 0.35, away);
        float middle = 1.0 - 0.5 * min(1.0, length(vAt / vec2(${half})));
        float glow = 0.16 * exp(-away * 0.75) * smoothstep(${(SIZE * 500).toFixed(1)}, ${(SIZE * 250).toFixed(1)}, away);
        gl_FragColor = vec4((vec3(0.10, 0.80, 0.16) * (lens * middle + glow) + vec3(0.25, 0.1, 0.2) * lens * middle * middle) * level, 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return {
    mesh,
    set(value) { level.value = value; }, // always drawn, so it causes no delay when it comes on
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
