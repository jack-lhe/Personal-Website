import * as THREE from "three";
import { armMotion } from "./arm.js";
import { mixLight } from "./armLight.js";
import { get, loadModel, loadTexture } from "./loadDesk.js";

// Skin lets a little light through: red reaches past the edge of the light, but
// only where that light arrives. What the arm itself shades stays dark.
// The model carries, in the alpha of its vertex color, how much of the room each point sees
// while the key is held: little between the folded fingers and under the palm. Away from the
// keyboard the fingers are open, so to the right of it most of that shade goes.
const SKIN = `
  float skinOpen() {
    float away = smoothstep(0.15, 0.205, -vViewPosition.x);
    return mix(smoothstep(0.20, 0.80, vColor.a), 1.0, 0.8 * away);
  }
  void skinDirect(const in IncidentLight light, const in vec3 position, const in vec3 normal, const in vec3 view, const in vec3 coat, const in PhysicalMaterial material, inout ReflectedLight reflected) {
    IncidentLight seen = light;
    seen.color *= mix(0.17, 1.0, smoothstep(0.0, 0.5, skinOpen())); // not every light has a shadow: none gets into the deepest gaps
    RE_Direct_Physical(seen, position, normal, view, coat, material, reflected);
    float lit = dot(normal, light.direction);
    float through = max(0.0, (lit + 0.35) / 1.35) - max(0.0, lit);
    reflected.directDiffuse += BRDF_Lambert(material.diffuseColor) * vec3(0.55, 0.13, 0.06) * through * skinOpen() * light.color;
  }
  #undef RE_Direct
  #define RE_Direct skinDirect
`;

// Fleece: the fuzz wraps light around the arm, so the sun fades out over a few
// centimeters, and it catches more of the light that fills the room than flat cloth does.
const FLEECE = `
  void fleeceDirect(const in IncidentLight light, const in vec3 position, const in vec3 normal, const in vec3 view, const in vec3 coat, const in PhysicalMaterial material, inout ReflectedLight reflected) {
    IncidentLight soft = light;
    float lit = dot(normal, light.direction);
    soft.color *= smoothstep(0.0, 0.42, lit);
    RE_Direct_Physical(soft, position, normal, view, coat, material, reflected);
  }
  #undef RE_Direct
  #define RE_Direct fleeceDirect
`;
// The side toward the desk also gets what the sunlit wood throws back.
const FLEECE_FILL = "reflectedLight.indirectDiffuse *= 2.1;";
// Light that reaches the shaded side of a hand has passed through or bounced off skin: darker, and much redder.
const SKIN_FILL = "reflectedLight.indirectDiffuse *= vec3(1.15, 0.95, 0.85) * mix(0.2, 1.0, skinOpen());";

// The film look that the rest of the room was developed with in Blender. Dark navy
// would be crushed to black by the full contrast, so each material sets its own.
// Blue moonlight on navy leaves no red at all, which no camera would show: color is how much of it stays.
const film = (contrast, color = 1) => `
  gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11))), gl_FragColor.rgb, ${color.toFixed(2)});
  gl_FragColor.rgb = mix(vec3(0.46), gl_FragColor.rgb, ${contrast.toFixed(2)});
`;

function develop(material, { contrast, color = 1, direct = "", after = "" }) {
  material.customProgramCacheKey = () => [contrast, color, direct, after].join(); // each material keeps its own version
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${direct}`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${after}`)
      .replace("#include <colorspace_fragment>", `#include <colorspace_fragment>\n${film(contrast, color)}`);
  };
  return material;
}

const SHADOWS = 2; // the strongest lights; without the second, the sky shines through the hand onto its own fingers

// Light measured in the Blender room at the hand: soft light from all around, plus the lamps and the sun.
export function buildLights(on, off, target) {
  const probe = new THREE.LightProbe();
  const directed = mixLight(on, off).lights.map(({ dir }, i) => {
    const light = new THREE.DirectionalLight();
    light.target = target;
    light.position.copy(target.position).addScaledVector(new THREE.Vector3(...dir), 1.5);
    if (i < SHADOWS) {
      light.castShadow = true;
      light.shadow.mapSize.setScalar(i === 0 ? 2048 : 1024);
      light.shadow.radius = i === 0 ? 6 : 8;
      light.shadow.bias = -0.0007;
      light.shadow.normalBias = 0.006;
      Object.assign(light.shadow.camera, { left: -0.42, right: 0.42, top: 0.42, bottom: -0.42, near: 0.7, far: 2.4 });
      light.shadow.camera.updateProjectionMatrix();
    }
    return light;
  });
  const dim = (amount) => { // 0: the desk lamp is on, 1: it is off
    const { sh, lights } = mixLight(on, off, amount);
    probe.sh.fromArray(sh);
    lights.forEach(({ color }, i) => {
      const most = Math.max(...color, 1e-6);
      directed[i].color.setRGB(...color.map((c) => c / most));
      directed[i].intensity = most;
    });
  };
  dim(0);
  return { lights: [probe, ...directed], dim };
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
  arm.hand.material = develop(new THREE.MeshPhysicalMaterial({ vertexColors: true, map: skinColor, normalMap: skinNormal, roughness: 0.5, specularIntensity: 0.8 }), { contrast: 1.12, direct: SKIN, after: SKIN_FILL });
  arm.sleeve.material = develop(new THREE.MeshPhysicalMaterial({
    map: sleeveColor, normalMap: sleeveNormal, color: new THREE.Color(0.98, 0.98, 1.06), roughness: 1, specularIntensity: 0.12, side: THREE.DoubleSide,
  }), { ...(time === "day" ? { contrast: 1, color: 0.8 } : { contrast: 0.95, color: 0.5 }), // moonlight on navy: nearly gray, and never quite black
     direct: FLEECE, after: FLEECE_FILL });
  arm.meshes.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  const target = new THREE.Object3D();
  target.position.copy(arm.object.position).add(new THREE.Vector3(0.14, 0.03, 0.13));
  const { lights, dim } = buildLights(light[time], light[`${time}off`], target);
  const dispose = () => {
    release();
    arm.meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); m.skeleton?.dispose(); });
    lights.forEach((l) => l.dispose?.());
  };
  return { ...arm, lights: [...lights, target], dim, dispose };
}
