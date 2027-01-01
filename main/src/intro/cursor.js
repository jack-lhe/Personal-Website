// The cursor of the intro. Its exact point is the browser's own cursor (intro.css), so it
// never lags. Around it floats a ring, like the focus mark of a film camera: it follows a
// little behind, and closes in on whatever can be clicked.
const PULL = 22; // per second: how eagerly the ring follows
const THERE = 0.2; // px
export const LEASH = 8; // px: the ring never falls so far behind that the point touches its line
const SOFT = 16; // px: how gradually it gets there
// The mark opens and closes like a spring, so it can be interrupted at any moment.
const KICK = 7.5, SPRING = 18, DAMPING = 0.45;
export const REST_AFTER = 1600; // ms: while the film plays, a mouse that lies still disappears

// Things in the picture have no element of their own, so the canvas tells which one is under the mouse.
export const setHot = (canvas, name) => {
  canvas.classList.toggle("is-hot", Boolean(name));
  if (name) canvas.dataset.hot = name;
  else delete canvas.dataset.hot;
};
// What can be clicked here: the name of a thing in the picture, an element of the page, or null.
export const hotThing = (target) => {
  const found = target?.closest?.(".is-hot, button:not(:disabled), label");
  return found ? found.dataset.hot ?? found : null;
};

export function createCursor({ still = false } = {}) {
  let x = 0, y = 0, toX = 0, toY = 0, seen = false, movedAt = 0;
  let size = 1, growth = 0, held = null;
  return {
    move(px, py, now = 0) {
      toX = px; toY = py; movedAt = now;
      if (!seen || still) { x = px; y = py; }
      seen = true;
    },
    grip(thing) {
      if (thing && thing !== held && !still) growth = KICK;
      held = thing;
    },
    step(time) {
      const seconds = Math.max(0, time); // the clock of the display can be a little behind
      const k = 1 - Math.exp(-PULL * seconds);
      x += (toX - x) * k;
      y += (toY - y) * k;
      if (Math.hypot(toX - x, toY - y) < THERE) { x = toX; y = toY; }
      for (let left = seconds; left > 0 && (size !== 1 || growth); left -= 1 / 240) { // small steps: the same on every display
        const t = Math.min(left, 1 / 240);
        growth -= (SPRING * SPRING * (size - 1) + 2 * DAMPING * SPRING * growth) * t;
        size += growth * t;
        if (Math.abs(size - 1) < 0.002 && Math.abs(growth) < 0.05) { size = 1; growth = 0; }
      }
    },
    leave() { seen = false; },
    // The faster the hand, the further behind, but ever less so: close to the leash it hardly grows.
    at() {
      const near = LEASH / (SOFT + Math.hypot(toX - x, toY - y));
      return { x: toX + (x - toX) * near, y: toY + (y - toY) * near, size, seen };
    },
    moving: () => x !== toX || y !== toY || size !== 1 || growth !== 0,
    resting: (now) => now - movedAt >= REST_AFTER,
  };
}
