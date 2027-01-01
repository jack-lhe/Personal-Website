// The whole intro as a function of time since the key press. Everything that
// moves reads from here, so timing can be changed and tested in one place.
// reducedStart is where reduced motion begins: the form is already filled in.
export const T = { press: 1250, release: 1400, handEnd: 2350, bootStart: 1500, zoomStart: 2700, loginStart: 4900, done: 8800, reducedStart: 7250 };

const MAX_STEP = 100;
const span = (ms, from, to) => Math.min(1, Math.max(0, (ms - from) / (to - from)));
const smoother = (t) => t * t * t * (t * (6 * t - 15) + 10); // zero speed at both ends

function phaseAt(ms) {
  if (ms >= T.done) return "done";
  if (ms >= T.loginStart) return "login";
  if (ms >= T.zoomStart) return "zoom";
  if (ms >= T.bootStart) return "boot";
  return "hand";
}

export function timelineAt(ms) {
  return {
    phase: phaseAt(ms),
    hand: span(ms, 0, T.handEnd),
    pressed: ms >= T.press && ms < T.release,
    boot: span(ms, T.bootStart, T.zoomStart),
    zoom: smoother(span(ms, T.zoomStart, T.loginStart)),
  };
}

// A hidden tab stops drawing. Limiting each step makes the intro pause there
// and carry on, rather than jump to the end.
export function advance(elapsed, deltaMs) {
  return elapsed + Math.min(deltaMs, MAX_STEP);
}

// Camera distance at which the screen fills the window in both directions.
export function coverDistance(screenW, screenH, fovDeg, aspect) {
  const perMeter = 2 * Math.tan((fovDeg * Math.PI) / 360);
  return Math.min(screenH / perMeter, screenW / (perMeter * aspect));
}
