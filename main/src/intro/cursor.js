// The cursor of the intro. Its exact point is the browser's own cursor (intro.css), so it
// never lags. Around it floats a ring, like the focus mark of a film camera: it follows a
// little behind, and closes in on whatever can be clicked.
const PULL = 16; // per second: how eagerly the ring follows
const THERE = 0.2; // px
export const LEASH = 9; // px: the ring never falls so far behind that the point leaves it
export const REST_AFTER = 1600; // ms: while the film plays, a mouse that lies still disappears

// Things in the picture have no element of their own, so the canvas tells when one is under the mouse.
export const setHot = (canvas, on) => canvas.classList.toggle("is-hot", on);
export const isHot = (target) => Boolean(target?.closest?.(".is-hot, button:not(:disabled), label"));

export function createCursor({ still = false } = {}) {
  let x = 0, y = 0, toX = 0, toY = 0, seen = false, movedAt = 0;
  return {
    move(px, py, now = 0) {
      toX = px; toY = py; movedAt = now;
      if (!seen || still) { x = px; y = py; }
      seen = true;
    },
    step(seconds) {
      const k = 1 - Math.exp(-PULL * seconds);
      x += (toX - x) * k;
      y += (toY - y) * k;
      const behind = Math.hypot(toX - x, toY - y);
      if (behind < THERE) { x = toX; y = toY; }
      else if (behind > LEASH) { x = toX + ((x - toX) * LEASH) / behind; y = toY + ((y - toY) * LEASH) / behind; }
    },
    leave() { seen = false; },
    at: () => ({ x, y, seen }),
    moving: () => x !== toX || y !== toY,
    resting: (now) => now - movedAt >= REST_AFTER,
  };
}
