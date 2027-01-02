import * as THREE from "three";
import { FELT_SWAY } from "./reactions.js";

// How far a point moves for the soft objects. `k` is 0 where the object is held and 1 at
// its free end; `move` is the object's spring. Everything else turns as a whole. The light is
// painted on, so paper and cloth also say how far they now face up, toward it: `lean`.
const SHAPES = {
  bend: `float k = pow(clamp((at.y - lo.y) / (hi.y - lo.y), 0.0, 1.0), 1.7);
    at.x += move * size * k; at.y -= abs(move) * size * k * 0.12;`,
  ripple: `float k = clamp((hi.y - at.y) / (hi.y - lo.y), 0.0, 1.0);
    at.z += size * k * (abs(move) * (0.55 + 0.45 * sin(k * 7.5 - move * 5.0)));
    at.x += size * ${FELT_SWAY} * mix(move, late, k) * k * k;
    lean = size * abs(move) * (0.55 + 0.45 * sin(k * 7.5 - move * 5.0) + 3.375 * k * cos(k * 7.5 - move * 5.0)) / (hi.y - lo.y);`,
  hang: `float k = clamp((hi.y - at.y) / (hi.y - lo.y), 0.0, 1.0), turn = size * mix(move, late, k * k);
    vec2 hook = vec2((lo.x + hi.x) * 0.5, hi.y), arm = at.xy - hook;
    at.xy = hook + vec2(arm.x * cos(turn) - arm.y * sin(turn), arm.x * sin(turn) + arm.y * cos(turn));`,
  curl: `float k = clamp((at.x - lo.x) / (hi.x - lo.x) * 0.9 + (hi.y - at.y) / (hi.y - lo.y) - 0.95, 0.0, 1.0);
    at.z += size * abs(move) * k * k * 1.9; at.x -= size * abs(move) * k * k * 0.35;
    lean = size * abs(move) * 3.8 * k * (0.63 / (hi.x - lo.x) + 0.7 / (hi.y - lo.y));`,
};

// Movements only one object has. `extra` is how far along it is.
const EXTRAS = {
  // The head is a ball with its mouth at the front. Turning every point around the line
  // through the corners of the mouth, less and less toward the back, shuts it like a jaw.
  chomp: { rest: 0, code: `vec3 mid = vec3(0.2804, 0.206, 0.0041), up = vec3(0.0693, 0.7197, -0.6908), front = vec3(-0.3981, 0.6549, 0.6423);
    vec3 d = at - mid; float a = dot(d, up), b = dot(d, front), r = length(vec2(a, b));
    float held = 1.0 - smoothstep(0.063, 0.074, length(d)), open = 0.593;
    float turn = atan(a, b), wide = abs(turn), shut = open * (1.0 - 0.62 * extra);
    float to = wide < open ? wide * shut / open : 3.14159265 - (3.14159265 - wide) * (3.14159265 - shut) / (3.14159265 - open);
    float by = mix(wide, to, held) * (turn < 0.0 ? -1.0 : 1.0);
    at += up * (r * sin(by) - a) + front * (r * cos(by) - b);` },
  // The pencils are loose in the mug: what stands out of it leans a little further.
  rattle: { rest: 0, code: `at.x += extra * max(0.0, at.y - mix(lo.y, hi.y, 0.54));` },
  // The plant grows out of the soil; the pot stays.
  grow: { rest: 1, code: `float above = smoothstep(0.40, 0.47, (at.y - lo.y) / (hi.y - lo.y));
    vec3 soil = vec3((lo.x + hi.x) * 0.5, mix(lo.y, hi.y, 0.40), (lo.z + hi.z) * 0.5);
    at = mix(at, soil + (at - soil) * extra, above);` },
};

// A copy of the sheet's material for one object. `first` is a change the sheet already
// has (the light of the lit screen, the lamp switch), which must keep working.
export function createReactiveMaterial(source, { kind, size, extra }, box, first) {
  const uniforms = {
    move: { value: 0 }, late: { value: 0 }, extra: { value: EXTRAS[extra]?.rest ?? 0 }, size: { value: size }, lo: { value: box.min }, hi: { value: box.max },
    bright: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) },
  };
  const material = source.clone();
  const special = EXTRAS[extra];
  const shape = SHAPES[kind] ?? (special ? "" : undefined);
  material.onBeforeCompile = (shader, gl) => {
    Object.assign(shader.uniforms, uniforms);
    if (shape !== undefined) {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float move;\nuniform float late;\nuniform float extra;\nuniform float size;\nuniform vec3 lo;\nuniform vec3 hi;\nvarying float vLean;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
        float lean = 0.0;
        if (move != 0.0 || late != 0.0${special ? ` || extra != ${special.rest}.0` : ""}) {
          vec3 at = (modelMatrix * vec4(transformed, 1.0)).xyz;
          ${special?.code ?? ""}
          ${shape}
          transformed = (inverse(modelMatrix) * vec4(at, 1.0)).xyz;
        }
        vLean = lean;`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float bright;\nuniform vec3 tint;${shape !== undefined ? "\nvarying float vLean;" : ""}`)
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>\ngl_FragColor.rgb *= bright * tint${shape !== undefined ? " * clamp(1.0 + 0.7 * vLean, 0.6, 1.35)" : ""};`);
    first.call(source, shader, gl);
  };
  // three.js shares programs between materials that look alike; these do not.
  material.customProgramCacheKey = () => `reactive ${kind} ${extra} ${source.uuid}`;
  return { material, uniforms };
}
