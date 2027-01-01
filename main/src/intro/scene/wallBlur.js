import * as THREE from "three";
import { PARTS } from "./parts.js";

// A camera that is focused on the computer shows the wall behind it slightly soft. The wall
// is drawn first, that picture is softened, and everything else is drawn on top of it: what
// stands in front keeps its sharp edge and never smears into the background.
// The framed photos stay sharp: they are small, and worth a look.
const ON_WALL = ["room", ...PARTS.wall.filter((name) => name !== "controller")];
export const FAR_PARTS = ON_WALL.filter((name) => !name.startsWith("frame"));
const SHARP_Z = -0.06, WALL_Z = -0.36; // meters: where the softness begins and where it is complete
const RADIUS = 2.3; // pixels in a window 1080 high
const FOCUS_SPEED = 5; // per second

const clamp = (v) => Math.min(1, Math.max(0, v));
export const softness = (z) => clamp((SHARP_Z - z) / (SHARP_Z - WALL_Z));

// 0: the camera is focused on the computer, 1: on the wall.
export function createFocus() {
  let goal = 0, value = 0, seen = null;
  return {
    wall: () => value,
    look(name) { seen = name; goal = ON_WALL.includes(name) ? 1 : 0; },
    leave(name) { if (name === seen) goal = 0; },
    step(seconds) {
      value += (goal - value) * (1 - Math.exp(-FOCUS_SPEED * Math.min(seconds, 0.1)));
      if (Math.abs(goal - value) < 0.004) value = goal;
    },
  };
}

const vertexShader = "varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const fragmentShader = `
  uniform sampler2D picture;
  uniform vec2 size;
  uniform float radius;
  uniform mat4 toWorld;
  uniform vec3 eye;
  varying vec2 vAt;

  // How far back the desk or the wall is at this place in the picture.
  float depthAt(vec2 at) {
    vec4 far = toWorld * vec4(at * 2.0 - 1.0, 1.0, 1.0);
    vec3 ray = far.xyz / far.w - eye;
    float desk = ray.y < 0.0 ? eye.z - ray.z * eye.y / ray.y : -10.0;
    return max(desk, ${WALL_Z.toFixed(2)});
  }

  void main() {
    float soft = clamp((${SHARP_Z.toFixed(2)} - depthAt(vAt)) / ${(SHARP_Z - WALL_Z).toFixed(2)}, 0.0, 1.0) * radius;
    vec3 sum = texture2D(picture, vAt).rgb;
    sum *= sum;
    float turn = 2.39996 , n = 1.0;
    if (soft > 0.3) for (int i = 1; i < 28; i++) {
      float k = float(i);
      vec2 away = vec2(cos(k * turn), sin(k * turn)) * sqrt(k / 27.0) * soft / size;
      vec3 c = texture2D(picture, vAt + away).rgb;
      sum += c * c; // light adds up before the picture is encoded for the screen
      n += 1.0;
    }
    gl_FragColor = vec4(sqrt(sum / n), 1.0);
  }`;

export function createWallBlur(parts) {
  FAR_PARTS.forEach((name) => parts[name].traverse((o) => { if (o.isMesh) o.renderOrder = -2; }));
  const uniforms = {
    picture: { value: null }, size: { value: new THREE.Vector2() }, radius: { value: 0 },
    toWorld: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  const now = new THREE.Vector2();
  let amount = 1;
  mesh.onBeforeRender = (gl, scene, camera) => {
    if (gl.getRenderTarget()) return;
    gl.getDrawingBufferSize(now);
    if (!uniforms.picture.value || !now.equals(uniforms.size.value)) {
      uniforms.picture.value?.dispose();
      const picture = new THREE.FramebufferTexture(now.x, now.y);
      picture.minFilter = picture.magFilter = THREE.LinearFilter;
      uniforms.picture.value = picture;
      uniforms.size.value.copy(now);
    }
    uniforms.radius.value = (RADIUS * amount * now.y) / 1080;
    uniforms.toWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
    gl.copyFramebufferToTexture(uniforms.picture.value);
  };
  return {
    mesh,
    set(value) { amount = value; mesh.visible = value > 0.02; },
    dispose() { uniforms.picture.value?.dispose(); mesh.geometry.dispose(); material.dispose(); },
  };
}
