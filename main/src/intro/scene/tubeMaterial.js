import * as THREE from "three";

const HOT = { arrow: [0, 0, 0], beam: [1, 10, 10], hourglass: [2, 10, 10] }; // column in the sheet, and the point that counts

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The picture as a color tube shows it. Every pattern fades out before it gets
// too small to draw, so it never turns into moving stripes.
const fragmentShader = `
uniform sampler2D map;
uniform sampler2D pointers;
uniform vec3 pointer;  // left, top, column (negative: hidden)
uniform vec2 spread;   // part of the glass the picture covers
uniform float gain;
uniform float haze;     // glow of the empty picture while the tube warms up
uniform float close;   // 0 from the desk, 1 when the glass fills the window
uniform float roll;
uniform float stripes; // 0 when the window will resize the drawing, which would turn stripes into bands
uniform vec3 window;    // color of the room light mirrored in the glass
varying vec2 vUv;

vec3 picture(vec2 p) {
  // Sharp pixels with a soft edge one screen pixel wide.
  vec2 at = p * vec2(640.0, 480.0);
  vec2 w = clamp(fwidth(at), 0.0001, 1.0);
  vec2 cell = floor(at - 0.5) + 0.5;
  vec2 f = clamp((at - cell - 0.5) / max(w, 0.45) + 0.5, 0.0, 1.0);
  return texture2D(map, (cell + f) / vec2(640.0, 480.0)).rgb;
}

void main() {
  vec2 c = vUv - 0.5;
  c *= 1.0 + 0.035 * dot(c, c) * 2.0; // picture bows out a little less than the glass
  vec2 p = c / max(spread, vec2(0.0001)) + 0.5;
  vec2 soft = max(fwidth(p), vec2(0.0015));
  soft.y = max(soft.y, 0.45 * smoothstep(1.0, 0.1, spread.y)); // while it opens, the picture has no sharp edge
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
  float lineShow = 1.0 - smoothstep(0.24, 0.5, lineSize);
  float bright = dot(col, vec3(0.3, 0.6, 0.1));
  col *= 1.0 + lineShow * mix(0.24, 0.13, bright) * cos(6.28318 * (line - 0.5));

  // Red, green and blue stripes, locked to the pixels of the window.
  vec3 stripe = 0.5 + 0.5 * cos(6.28318 * (gl_FragCoord.x / 3.0 - vec3(0.0, 1.0, 2.0) / 3.0));
  col *= 1.0 + close * stripes * 0.18 * (stripe - 0.5);

  float falloff = 1.0 - 0.55 * dot(c, c);
  float hum = 1.0 + 0.012 * sin(6.28318 * (vUv.y + roll));
  vec3 lit = col * gain * falloff * hum * edge.x * edge.y;

  // Switched-off glass is gray, not black, and mirrors the window behind the visitor
  // as a broad soft patch that slides as the camera moves.
  vec2 r = vUv - vec2(0.66, 0.74) + (cameraPosition.xy - vec2(0.0, 0.47)) * vec2(0.5, 0.3);
  r.x += r.y * 0.25 + r.y * r.y * 0.6;
  vec2 pane = smoothstep(vec2(0.34, 0.40), vec2(0.0, 0.02), abs(r));
  float sheen = pane.x * pane.y + 0.10 + 0.12 * smoothstep(0.0, 1.1, vUv.y);
  vec2 rim = smoothstep(vec2(0.5), vec2(0.455, 0.44), abs(c));
  lit += window * sheen * (1.0 - close) * rim.x * rim.y;

  // Added to the dark glass underneath, whose reflections fade as the picture fills the view.
  float cover = close * 0.9 * step(0.0001, gain);
  gl_FragColor = vec4(lit, cover);
  #include <colorspace_fragment>
}`;

export function createTube(screen, day) {
  const uniforms = {
    map: { value: screen.texture },
    pointers: { value: screen.pointers },
    pointer: { value: new THREE.Vector3(0, 0, -1) },
    spread: { value: new THREE.Vector2(0, 0) },
    gain: { value: 0 },
    haze: { value: 0 },
    window: { value: new THREE.Color(...(day ? [0.20, 0.155, 0.115] : [0.030, 0.031, 0.040])) },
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
    uniforms.close.value = zoom ** 3;
    uniforms.roll.value = still ? 0 : (ms / 5200) % 1;
    uniforms.stripes.value = exact ? 1 : 0;
    if (!pointer) { uniforms.pointer.value.z = -1; return; }
    const [column, x, y] = HOT[pointer.kind];
    uniforms.pointer.value.set(pointer.x - x, pointer.y - y, column);
  };
  return { material, update };
}
