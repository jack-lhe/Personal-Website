import * as THREE from "three";
import kart from "./kartLight.json";

// What the game on the Switch throws on the desk. tools/kart.py wrote the video's average
// color ten times a second, so nothing has to be read back from the graphics card.
export const LOOP_SECONDS = kart.colors.length * kart.step;
const MEAN = [0, 1, 2].map((c) => kart.colors.reduce((sum, color) => sum + color[c], 0) / kart.colors.length);
const STRENGTH = { day: 0.5, night: 1.0 };

// The night textures already hold the average of this light; the day ones hold none.
export function switchLight(seconds, day) {
  const at = ((seconds / kart.step) % kart.colors.length + kart.colors.length) % kart.colors.length;
  const i = Math.floor(at);
  const a = kart.colors[i];
  const b = kart.colors[(i + 1) % kart.colors.length];
  return a.map((v, c) => v + (b[c] - v) * (at - i) - (day ? 0 : MEAN[c]));
}

const SHARED = {
  color: { value: new THREE.Color(0, 0, 0) },
  at: { value: new THREE.Vector3() },
  facing: { value: new THREE.Vector3(0, 0, 1) },
  area: { value: 0 },
};

export const setSwitchLight = ([r, g, b], day) =>
  SHARED.color.value.setRGB(r, g, b, THREE.LinearSRGBColorSpace).multiplyScalar(STRENGTH[day ? "day" : "night"]);

// Finds where the screen stands and which way it looks.
export function placeSwitchLight(mesh) {
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  mesh.updateWorldMatrix(true, false);
  geometry.boundingBox.getCenter(SHARED.at.value).applyMatrix4(mesh.matrixWorld);
  const [a, b, c] = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(geometry.attributes.position, geometry.index ? geometry.index.getX(i) : i).applyMatrix4(mesh.matrixWorld));
  SHARED.facing.value.crossVectors(b.sub(a), c.sub(a)).normalize();
  if (SHARED.facing.value.z < 0) SHARED.facing.value.negate(); // it looks toward the visitor
  const scale = mesh.getWorldScale(new THREE.Vector3());
  const sides = [size.x * scale.x, size.y * scale.y, size.z * scale.z].sort((x, y) => y - x);
  SHARED.area.value = sides[0] * sides[1];
}

export function addSwitchLight(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.switchColor = SHARED.color;
    shader.uniforms.switchAt = SHARED.at;
    shader.uniforms.switchFacing = SHARED.facing;
    shader.uniforms.switchArea = SHARED.area;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSwitchAt;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSwitchAt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 switchColor;\nuniform vec3 switchAt;\nuniform vec3 switchFacing;\nuniform float switchArea;\nvarying vec3 vSwitchAt;")
      .replace("#include <opaque_fragment>", `#include <opaque_fragment>
      {
        vec3 toward = switchAt - vSwitchAt;
        float far2 = dot(toward, toward);
        toward /= sqrt(far2);
        vec3 facing = normalize(cross(dFdx(vSwitchAt), dFdy(vSwitchAt)));
        float reach = max(dot(facing, toward), 0.0) * max(-dot(switchFacing, toward), 0.0) * switchArea / (3.14159 * far2 + switchArea);
        vec3 paint = gl_FragColor.rgb / (dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1)) + 0.12);
        gl_FragColor.rgb = max(gl_FragColor.rgb + paint * switchColor * reach, 0.0);
      }`);
  };
  material.needsUpdate = true;
}
