import * as THREE from "three";
import { SCREEN } from "./parts.js";

const STRENGTH = 6.0;

const SHARED = { glowColor: { value: new THREE.Color(0, 0, 0) } };

// The room's light is already in its textures. This adds what the lit screen throws
// on nearby surfaces: brightest close to the glass and on surfaces that face it.
export function addScreenGlow(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.glowColor = SHARED.glowColor;
    shader.uniforms.glowAt = { value: new THREE.Vector3(...SCREEN.center) };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGlowAt;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvGlowAt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 glowColor;\nuniform vec3 glowAt;\nvarying vec3 vGlowAt;")
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
      if (glowColor.g > 0.0) {
        // The glass is wide, so aim at the part of it nearest to this point.
        vec2 halfSize = vec2(${(SCREEN.width * 0.32).toFixed(5)}, ${(SCREEN.height * 0.32).toFixed(5)});
        vec3 toward = glowAt + vec3(clamp(vGlowAt.xy - glowAt.xy, -halfSize, halfSize), 0.0) - vGlowAt;
        float far2 = dot(toward, toward);
        toward /= sqrt(far2);
        vec3 facing = normalize(cross(dFdx(vGlowAt), dFdy(vGlowAt)));
        float area = ${(SCREEN.width * SCREEN.height).toFixed(5)};
        float reach = max(dot(facing, toward), 0.0) * max((0.3 - toward.z) / 1.3, 0.0) * area / (3.14159 * far2 + area);
        vec3 paint = gl_FragColor.rgb / (dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1)) + 0.12);
        gl_FragColor.rgb += paint * glowColor * reach * ${STRENGTH.toFixed(2)};
      }`);
  };
  material.needsUpdate = true;
}

export const setScreenGlow = ([r, g, b]) => SHARED.glowColor.value.setRGB(r, g, b, THREE.LinearSRGBColorSpace);
