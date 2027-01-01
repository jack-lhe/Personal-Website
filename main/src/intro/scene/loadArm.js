import * as THREE from "three";
import { armMotion } from "./arm.js";
import { get, loadModel, loadTexture } from "./loadDesk.js";

// Skin lets a little light through: red reaches past the edge of the shadow.
const SKIN_GLOW = `
  #if NUM_DIR_LIGHTS > 0
    float lit = dot(geometryNormal, directionalLights[0].direction);
    float through = max(0.0, (lit + 0.45) / 1.45) - max(0.0, lit);
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.30, 0.075, 0.035) * through * directionalLights[0].color;
  #endif
`;

// The film look that the rest of the room was developed with in Blender.
const FILM = `
  gl_FragColor.rgb = mix(vec3(0.46), gl_FragColor.rgb, 1.12);
`;

function develop(material, extra = "") {
  material.customProgramCacheKey = () => extra; // each material keeps its own version
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${extra}`)
      .replace("#include <colorspace_fragment>", `#include <colorspace_fragment>\n${FILM}`);
  };
  return material;
}

// Light measured in the Blender room at the hand: soft light from all around, plus the lamps and the sun.
function buildLights({ sh, lights }, target) {
  const probe = new THREE.LightProbe(new THREE.SphericalHarmonics3().fromArray(sh.flat()));
  const power = ({ color }) => Math.max(...color);
  const directed = [...lights].sort((a, b) => power(b) - power(a)).slice(0, 3).map(({ dir, color }, i) => {
    const light = new THREE.DirectionalLight();
    light.color.setRGB(...color.map((c) => c / Math.max(...color)));
    light.intensity = Math.max(...color);
    light.target = target;
    light.position.copy(target.position).addScaledVector(new THREE.Vector3(...dir), 1.5);
    if (i === 0) {
      light.castShadow = true;
      light.shadow.mapSize.set(2048, 2048);
      light.shadow.radius = 3.5;
      light.shadow.bias = -0.0004;
      light.shadow.normalBias = 0.0012;
      Object.assign(light.shadow.camera, { left: -0.42, right: 0.42, top: 0.42, bottom: -0.42, near: 0.7, far: 2.4 });
      light.shadow.camera.updateProjectionMatrix();
    }
    return light;
  });
  return [probe, ...directed];
}

export async function loadArm(time, signal) {
  const names = ["skin_color", "skin_normal", "sleeve_color", "sleeve_normal"];
  const results = await Promise.allSettled([
    loadModel("arm.glb", signal),
    get("arm_light.json", signal).then((r) => r.json()),
    ...names.map((n) => loadTexture(`arm_${n}.webp`, signal, n.endsWith("color"))),
  ]);
  const textures = results.slice(2).filter((r) => r.value).map((r) => r.value);
  const release = () => textures.forEach((t) => { t.dispose(); t.image.close(); });
  const failed = results.find((r) => r.status === "rejected");
  if (failed || signal.aborted) { release(); throw failed?.reason ?? signal.reason; }

  const [gltf, light, skinColor, skinNormal, sleeveColor, sleeveNormal] = results.map((r) => r.value);
  for (const t of [sleeveColor, sleeveNormal]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.MirroredRepeatWrapping; }
  const arm = armMotion(gltf);
  arm.hand.material = develop(new THREE.MeshPhysicalMaterial({ map: skinColor, normalMap: skinNormal, roughness: 0.5, specularIntensity: 0.8 }), SKIN_GLOW);
  arm.sleeve.material = develop(new THREE.MeshPhysicalMaterial({
    map: sleeveColor, normalMap: sleeveNormal, roughness: 0.95, side: THREE.DoubleSide,
    sheen: 0.12, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.25, 0.32, 0.6),
  }));
  arm.meshes.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  const target = new THREE.Object3D();
  target.position.copy(arm.object.position).add(new THREE.Vector3(0.14, 0.03, 0.13));
  const lights = buildLights(light[time], target);
  const dispose = () => {
    release();
    arm.meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); m.skeleton?.dispose(); });
    lights.forEach((l) => l.dispose?.());
  };
  return { ...arm, lights: [...lights, target], dispose };
}
