// Watches how long frames take and lowers the resolution one step at a time when they run
// slow. At best the scene is drawn with twice the lines of the display and then shrunk:
// that keeps lines thinner than a pixel whole.
const WINDOW = 60; // frames
const WINDOW_MS = 1000; // at a low rate 60 frames would take too long
const SLOW_MS = 20;
const VERY_SLOW_MS = 45;
const PAUSE_MS = 250; // one frame longer than this is a hidden tab, not a slow computer
const SLOW_WINDOWS = 2;
const DENSITY = 2; // drawn lines for each line of the display
const LINES = [2160, 1620, 1350, 1080, 810]; // most lines drawn in each step, for a picture of 16 by 9
const LAST_TIER = LINES.length - 1;

export function pixelRatioFor(tier, { width, height, device }) {
  const most = LINES[tier] ** 2 * (16 / 9);
  return Math.min(device * DENSITY, Math.sqrt(most / (width * height)));
}

// Without a graphics card the processor draws every point. The best picture would then
// take so long that the intro crawls before the governor has stepped down.
export function firstTier(renderer = "") {
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer) ? LAST_TIER : 0;
}

export function rendererName() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const names = gl.getExtension("WEBGL_debug_renderer_info");
    const name = gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext(); // free the probe context
    return String(name);
  } catch (e) {
    return "";
  }
}

export function createGovernor(onTier, first = 0) {
  let tier = first;
  let total = 0;
  let count = 0;
  let slow = 0;
  let paused = false;
  return {
    sample(deltaMs) {
      if (tier === LAST_TIER) return;
      const pause = deltaMs > PAUSE_MS && !paused;
      paused = deltaMs > PAUSE_MS;
      if (pause) return;
      total += deltaMs;
      count += 1;
      if (count < WINDOW && total < WINDOW_MS) return;
      const mean = total / count;
      slow = mean > SLOW_MS ? slow + 1 : 0;
      total = 0;
      count = 0;
      if (slow < SLOW_WINDOWS) return;
      slow = 0;
      tier = Math.min(LAST_TIER, tier + (mean > VERY_SLOW_MS ? 2 : 1));
      onTier(tier);
    },
  };
}
