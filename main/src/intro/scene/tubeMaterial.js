import * as THREE from "three";
import { SCREEN } from "./parts.js";

const CURVE = 1.05; // radius of the glass in meters, as modeled

const HOT = { arrow: [0, 0, 0], beam: [1, 10, 10], hourglass: [2, 10, 10] }; // column in the sheet, and the point that counts

const vertexShader = `
varying vec2 vUv;
varying vec3 vAt;
varying vec2 vWindow;
void main() {
  vUv = uv;
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vWindow = gl_Position.xy / gl_Position.w * 0.5;
}`;

// The picture as a color tube shows it. Every pattern fades out before it gets
// too small to draw, so it never turns into moving stripes.
const fragmentShader = `
#define CURVE_RADIUS ${CURVE.toFixed(3)}
uniform sampler2D map;
uniform sampler2D pointers;
uniform vec3 pointer;  // left, top, column (negative: hidden)
uniform vec2 spread;   // part of the glass the picture covers
uniform float gain;
uniform float haze;     // glow of the empty picture while the tube warms up
uniform float blur;    // 1: out of focus
uniform float close;   // 0 from the desk, 1 when the glass fills the window
uniform float roll;
uniform float stripes; // 0 when the window will resize the drawing, which would turn stripes into bands
uniform vec3 bare;
uniform float even; // 1: a plain picture, as the web page will draw it      // gray of the glass while it shows no picture
uniform sampler2D mirror; // the room behind the visitor: 150 by 80 degrees of it
uniform vec3 glassAt;
varying vec2 vUv;
varying vec3 vAt;
varying vec2 vWindow; // place in the window, -0.5 to 0.5

// What the curved glass mirrors at this point. The glass bulges like a piece of a ball,
// so the room looks small and bends, and it slides when the camera moves.
vec3 mirrored() {
  vec3 normal = normalize(vec3((vAt.xy - glassAt.xy) / CURVE_RADIUS, 1.0));
  vec3 look = normalize(vAt - cameraPosition);
  vec3 away = reflect(look, normal);
  vec2 angle = vec2(atan(away.x, away.z), asin(clamp(away.y, -1.0, 1.0)));
  vec2 at = 0.5 + (angle * 2.2 - vec2(0.30, 0.10)) / vec2(2.618, 1.396);
  // The glass is etched against glare, so the room is a soft glow in it, not a picture.
  // Past the edge of the room's picture there is nothing to show: blur it and let it go dark.
  vec2 past = max(abs(at - 0.5) - 0.48, 0.0);
  float beyond = past.x + past.y;
  float level = 2.4 + min(4.0, beyond * 40.0);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 12; i++) { // many small looks side by side: one large one would show as blocks
    float k = float(i) + 0.5;
    vec2 off = vec2(cos(k * 2.39996), sin(k * 2.39996)) * sqrt(k / 12.0) * vec2(0.016, 0.030);
    c += textureLod(mirror, clamp(vec2(at.x, 1.0 - at.y) + off, 0.0, 1.0), level).rgb;
  }
  c *= exp(-beyond * 7.0) / 12.0;
  float grazing = 1.0 - max(dot(-look, normal), 0.0);
  c = c * c * 6.0;
  c *= smoothstep(-0.25, 0.9, dot(c, vec3(0.33)));
  return c * (0.045 + 0.955 * pow(grazing, 5.0));
}

vec3 picture(vec2 p) {
  // Sharp pixels with a soft edge one screen pixel wide.
  vec2 at = p * vec2(640.0, 480.0);
  vec2 w = clamp(fwidth(at), 0.0001, 1.0);
  vec2 cell = floor(at - 0.5) + 0.5;
  vec2 f = clamp((at - cell - 0.5) / max(w, 0.45) + 0.5, 0.0, 1.0);
  vec3 sharp = texture2D(map, (cell + f) / vec2(640.0, 480.0)).rgb;
  return blur > 0.0 ? mix(sharp, textureLod(map, p, 1.0 + 2.0 * blur).rgb, min(1.0, blur * 1.6)) : sharp;
}

void main() {
  vec2 c = vUv - 0.5;
  c *= 1.0 + 0.035 * dot(c, c) * 2.0; // picture bows out a little less than the glass
  vec2 p = c / max(spread, vec2(0.0001)) + 0.5;
  vec2 soft = max(fwidth(p), vec2(0.0015));
  soft = max(soft, vec2(0.03 * blur));
  vec2 edge = smoothstep(vec2(0.0), soft, p) * smoothstep(vec2(0.0), soft, 1.0 - p);

  // The three beams meet exactly in the middle and drift apart slightly at the sides.
  float drift = c.x * 0.0011;
  vec3 sharp = picture(p);
  vec3 col = vec3(picture(p + vec2(drift, 0.0)).r, sharp.g, picture(p - vec2(drift, 0.0)).b);

  if (pointer.z >= 0.0) {
    vec2 q = floor(vec2(p.x, 1.0 - p.y) * vec2(640.0, 480.0)) - pointer.xy;
    if (q.x >= 0.0 && q.y >= 0.0 && q.x < 32.0 && q.y < 32.0) {
      vec4 k = texture2D(pointers, vec2((q.x + 0.5 + pointer.z * 32.0) / 96.0, 1.0 - (q.y + 0.5) / 32.0));
      col = mix(col, k.rgb, k.a);
    }
  }

  // Light scattered inside the glass: a wide blur read from the small copies of the picture.
  vec3 halo = textureLod(map, p, 3.5).rgb * 0.6 + textureLod(map, p, 5.5).rgb * 0.4;
  col = col * 0.94 + halo * 0.045 + haze * vec3(0.80, 0.92, 1.0);

  // Scan lines: 480 of them, a little brighter in their middle.
  float line = p.y * 480.0;
  float lineSize = fwidth(line);
  float lineShow = (1.0 - even) * (1.0 - smoothstep(0.24, 0.5, lineSize));
  float bright = dot(col, vec3(0.3, 0.6, 0.1));
  col *= 1.0 + lineShow * mix(0.24, 0.13, bright) * cos(6.28318 * (line - 0.5));

  // Red, green and blue stripes, locked to the pixels of the window.
  vec3 stripe = 0.5 + 0.5 * cos(6.28318 * (gl_FragCoord.x / 3.0 - vec3(0.0, 1.0, 2.0) / 3.0));
  col *= 1.0 + close * (1.0 - even) * stripes * 0.18 * (stripe - 0.5);

  // Corners are darker. Close up the window shows only the upper part of the glass, so
  // measure from the middle of what is seen: all four corners then darken alike.
  vec2 off = mix(c, vWindow, close);
  float falloff = 1.0 - (1.0 - even) * 0.55 * dot(off, off);
  float hum = 1.0 + (1.0 - even) * 0.012 * sin(6.28318 * (vUv.y + roll));
  vec3 lit = col * gain * falloff * hum * edge.x * edge.y;

  // Switched-off glass is gray, not black, and mirrors the room behind the visitor.
  vec2 rim = smoothstep(vec2(0.5), vec2(0.452, 0.436), abs(c)); // the reflection fades out toward the bezel, over about 15 pixels
  float shine = min(1.0, dot(lit, vec3(0.3, 0.6, 0.1))); // a bright picture drowns the reflections
  lit += mirrored() * 0.75 * (1.0 - close) * (1.0 - 0.6 * shine) * rim.x * rim.y;

  // Added to the dark glass underneath, whose own baked reflections are coarse and must be
  // gone by the time the picture fills the view.
  float cover = max(smoothstep(0.0, 0.8, close), 0.8 * shine);
  lit += bare * cover;
  gl_FragColor = vec4(lit, cover);
  #include <colorspace_fragment>
}`;

const GLASS = { day: [0.031, 0.0375, 0.0345], night: [0.0172, 0.0207, 0.0194] }; // as in the baked picture of the glass

export function createTube(screen, mirror, day = true) {
  const glass = new THREE.Vector3(...GLASS[day ? "day" : "night"]);
  const uniforms = {
    map: { value: screen.texture },
    pointers: { value: screen.pointers },
    pointer: { value: new THREE.Vector3(0, 0, -1) },
    spread: { value: new THREE.Vector2(0, 0) },
    gain: { value: 0 },
    haze: { value: 0 },
    blur: { value: 0 },
    bare: { value: new THREE.Vector3() },
    even: { value: 0 },
    mirror: { value: mirror },
    glassAt: { value: new THREE.Vector3(...SCREEN.center) },
    close: { value: 0 },
    roll: { value: 0 },
    stripes: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, toneMapped: false, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const update = ({ pointer, tube, zoom, ms, still, exact }) => {
    uniforms.spread.value.set(tube.width, tube.height);
    uniforms.gain.value = tube.gain;
    uniforms.haze.value = tube.haze;
    uniforms.blur.value = tube.soft;
    uniforms.bare.value.copy(glass).multiplyScalar(tube.bare);
    uniforms.even.value = tube.even;
    uniforms.close.value = zoom ** 3;
    uniforms.roll.value = still ? 0 : (ms / 5200) % 1;
    uniforms.stripes.value = exact ? 1 : 0;
    if (!pointer) { uniforms.pointer.value.z = -1; return; }
    const [column, x, y] = HOT[pointer.kind];
    uniforms.pointer.value.set(pointer.x - x, pointer.y - y, column);
  };
  return { material, update };
}
