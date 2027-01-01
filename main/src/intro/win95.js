// What the computer shows at each moment of the intro, as plain data in the
// pixels of its 640 x 480 screen. Positions are measured on real screenshots.
import { T } from "./timeline.js";

export const BOXES = {
  dialog: { x: 90, y: 89, w: 459, h: 142 },
  name: { x: 257, y: 159, w: 131, h: 19 },
  password: { x: 257, y: 189, w: 131, h: 19 },
  ok: { x: 461, y: 122, w: 75, h: 23 },
};
export const MEMORY = 8192;

const DIALOG_AT = T.loginStart - 150;
const from = (start, ...gaps) => { let t = start; return gaps.map((gap) => (t += gap)); };
const at = (ms) => T.loginStart + ms;
export const CLICKS = { name: [at(620), at(700)], password: [at(1880), at(1955)], ok: [at(3290), at(3400)] };
const CLOSED = CLICKS.ok[1] + 60;
// People do not type at an even pace: pairs come quickly, and there is a pause before a new word.
const NAME_KEYS = from(CLICKS.name[1], 150, 105, 80, 125, 165, 110, 75);
const PASSWORD_KEYS = from(CLICKS.password[1], 170, 90, 70, 130, 85, 65, 140, 80);
export const NAME_LENGTH = NAME_KEYS.length;

const SCREENS = [
  ["desktop", T.loginStart - 620],
  ["blank", T.loginStart - 720],
  ["splash", T.bootStart + 1180],
  ["starting", T.bootStart + 860],
  ["memory", T.bootStart],
];

// [start, end, x, y, bow]: bow is how far, in pixels, the path bends sideways.
const START = { x: 320, y: 262 };
const MOVES = [
  [at(200), at(560), 296, 171, 9],
  [at(1480), at(1800), 283, 200, -4],
  [at(2850), at(3230), 503, 134, 15],
];
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);

function position(ms) {
  let { x, y } = START;
  for (const [start, end, toX, toY, bow] of MOVES) {
    if (ms <= start) break;
    const t = Math.min(1, (ms - start) / (end - start));
    const k = ease(t ** 0.85); // quick to leave, careful to arrive
    const dx = toX - x;
    const dy = toY - y;
    const side = (Math.sin(Math.PI * k) * bow) / Math.hypot(dx, dy);
    x = x + dx * k + dy * side;
    y = y + dy * k - dx * side;
  }
  return { x: Math.round(x), y: Math.round(y) };
}

const over = (p, b) => p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h;
const count = (keys, ms) => keys.filter((t) => ms >= t).length;

// Time since the computer last changed to a different kind of screen.
export const sinceSwitch = (ms) => ms - (SCREENS.find(([, start]) => ms >= start)?.[1] ?? ms);

export function screenAt(ms, still = false) {
  const mode = SCREENS.find(([, start]) => ms >= start)?.[0] ?? "off";
  if (mode === "memory") {
    const done = Math.min(1, Math.max(0, (ms - T.bootStart - 180) / 560));
    return { mode, memory: Math.round((MEMORY * done) / 64) * 64 };
  }
  if (mode === "splash") return { mode, bar: Math.floor((ms - T.bootStart) / 70) };
  if (mode !== "desktop") return { mode };

  const dialog = ms >= DIALOG_AT && ms < CLOSED;
  const p = position(ms);
  const beam = over(p, BOXES.name) || over(p, BOXES.password);
  const inPassword = ms >= CLICKS.password[0];
  const lastKey = [...CLICKS.name, ...NAME_KEYS, ...CLICKS.password, ...PASSWORD_KEYS].filter((t) => ms >= t).at(-1) ?? DIALOG_AT;
  return {
    mode,
    dialog,
    name: count(NAME_KEYS, ms),
    stars: count(PASSWORD_KEYS, ms),
    caret: (ms - lastKey) % 1060 < 530 ? (inPassword ? "password" : "name") : null,
    okDown: ms >= CLICKS.ok[0] && ms < CLICKS.ok[1],
    pointer: still ? null : { ...p, kind: !dialog ? "hourglass" : beam ? "beam" : "arrow" },
  };
}
