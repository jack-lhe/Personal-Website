import * as THREE from "three";

// How far a point moves for the soft objects. `k` is 0 where the object is held and 1 at
// its free end; `move` is the object's spring. Everything else turns as a whole.
const SHAPES = {
  bend: `float k = pow(clamp((at.y - lo.y) / (hi.y - lo.y), 0.0, 1.0), 1.7);
    at.x += move * size * k; at.y -= abs(move) * size * k * 0.12;`,
  ripple: `float k = clamp((hi.y - at.y) / (hi.y - lo.y), 0.0, 1.0);
    at.z += size * k * (abs(move) * (0.55 + 0.45 * sin(k * 7.5 - move * 5.0)));
    at.x += size * 0.35 * move * k * k;`,
  curl: `float k = clamp((at.x - lo.x) / (hi.x - lo.x) * 0.9 + (hi.y - at.y) / (hi.y - lo.y) - 0.95, 0.0, 1.0);
    at.z += size * abs(move) * k * k * 1.9; at.x -= size * abs(move) * k * k * 0.35;`,
};

// A copy of the sheet's material for one object. `first` is a change the sheet already
// has (the light of the lit screen), which must keep working.
export function createReactiveMaterial(source, { kind, size }, box, first) {
  const uniforms = {
    move: { value: 0 }, size: { value: size }, lo: { value: box.min }, hi: { value: box.max },
    bright: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) },
  };
  const material = source.clone();
  const shape = SHAPES[kind];
  material.onBeforeCompile = (shader, gl) => {
    Object.assign(shader.uniforms, uniforms);
    if (shape) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float move;\nuniform float size;\nuniform vec3 lo;\nuniform vec3 hi;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
        if (move != 0.0) {
          vec3 at = (modelMatrix * vec4(transformed, 1.0)).xyz;
          ${shape}
          transformed = (inverse(modelMatrix) * vec4(at, 1.0)).xyz;
        }`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float bright;\nuniform vec3 tint;")
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb *= bright * tint;");
    first?.(shader, gl);
  };
  // three.js shares programs between materials that look alike; these do not.
  material.customProgramCacheKey = () => `reactive ${kind} ${first ? "lit" : ""}`;
  return { material, uniforms };
}
