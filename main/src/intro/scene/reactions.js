import { KEY_TRAVEL } from "./parts.js";
import { T } from "../timeline.js";

// How each object answers the pointer. Every object has one number that says how far it
// has moved (0 is rest); it behaves like a weight on a spring.
//   speed: swings per second, calm: how fast it settles (1 = no overshoot),
//   hover: where it leans while the pointer is on it, hit: the push of a click.
// kind, at, axis and size say how that number moves the object (see Reactive.jsx).
const soft = { speed: 3.2, calm: 0.16, hover: 0.34, hit: 1.0 };
const stiff = { speed: 4.6, calm: 0.22, hover: 0.3, hit: 0.9 };
const slow = { speed: 1.05, calm: 0.13, hover: 0.34, hit: 0.9 };

export const REACTIONS = {
  cat: { ...soft, kind: "squash", size: 0.055, sound: "purr" }, // soft silicone
  piranha: { ...soft, speed: 1.9, kind: "bend", axis: "x", from: "bottom", size: 0.03, extra: "chomp", sound: "plush" },
  sapling: { ...slow, speed: 1.7, kind: "bend", axis: "x", from: "bottom", size: 0.012, extra: "grow", sound: "leaf" },
  figmaFlag: { ...slow, kind: "ripple", size: 0.016, sound: "felt" },
  hoodie: { ...slow, speed: 0.85, calm: 0.17, kind: "swing", axis: "z", size: 0.05, sound: "fabric" },
  claudePoster: { ...slow, speed: 1.6, kind: "curl", size: 0.02, sound: "paper" },
  gt4Poster: { ...slow, speed: 1.6, kind: "curl", size: 0.02, sound: "engine" },
  pinboard: { ...slow, speed: 1.5, kind: "swing", axis: "z", size: 0.006, sound: "paper" }, // heavy: a nudge; above all it comes into focus
  frameFriends: { ...slow, speed: 1.3, kind: "swing", axis: "z", size: 0.035, sound: "wood" },
  frameSunset: { ...stiff, kind: "rock", axis: "x", size: 0.07, sound: "wood" },
  frameDinner: { ...stiff, kind: "rock", axis: "x", size: 0.07, sound: "wood" },
  frameCat: { ...stiff, kind: "rock", axis: "x", size: 0.07, sound: "wood" },
  mug: { ...stiff, speed: 5.2, kind: "rock", axis: "z", size: 0.055, sound: "ceramic" },
  redbull: { ...stiff, speed: 5.6, kind: "rock", axis: "z", size: 0.06, sound: "can" },
  lamp: { ...soft, speed: 2.3, kind: "bend", axis: "x", from: "bottom", size: 0.01, switches: true, sound: "metal" },
  switch2: { ...stiff, kind: "rock", axis: "x", size: 0.05, with: ["switchScreen"], sound: "plastic" },
  controller: { ...stiff, kind: "rock", axis: "z", size: 0.05, sound: "plastic" },
  ps2: { ...stiff, kind: "rock", axis: "x", size: 0.006, sound: "plastic" },
  arduino: { ...stiff, kind: "rock", axis: "x", size: 0.09, switches: true, sound: "plastic" },
  mouse: { ...stiff, speed: 2.4, calm: 0.7, kind: "slide", axis: "x", size: 0.003, sound: "plastic" },
  piranhaCard: { ...stiff, speed: 2.6, calm: 0.35, kind: "rock", axis: "x", size: 0.28, sound: "paper" },
};

const STEP = 1 / 480; // small fixed steps, so the motion is the same on every display
const LIMIT = 1.6;

export function createReaction(name) {
  const { speed, calm, hover, hit } = REACTIONS[name];
  const w = speed * 2 * Math.PI;
  let value = 0, pace = 0, goal = 0, aim = 0, push = 0, rest = 0;
  const still = () => value === 0 && pace === 0 && goal === 0 && aim === 0 && push === 0;
  return {
    hover: (on) => { aim = on ? hover : 0; },
    click: () => { push = hit * w * (push < 0 || value > 0.5 ? 0.35 : 1); },
    value: () => value,
    moving: () => !still(),
    step(seconds) {
      if (still()) return;
      rest += Math.min(seconds, 0.1);
      while (rest >= STEP) {
        rest -= STEP;
        goal += (aim - goal) * STEP * 14; // the pointer leans on it, it is not teleported
        const given = push * STEP * 30; // a tap lasts about a thirtieth of a second
        push -= given;
        pace += given + (-w * w * (value - goal) - 2 * calm * w * pace) * STEP;
        value += pace * STEP;
        if (Math.abs(value) > LIMIT) { value = Math.sign(value) * LIMIT; pace = 0; }
      }
      if (aim === 0 && Math.abs(value) < 0.002 && Math.abs(pace) < 0.02 && goal < 0.002 && push < 0.01) { value = 0; pace = 0; goal = 0; push = 0; rest = 0; }
    },
  };
}

// The piranha's two bites: 0 is its open mouth, 1 is shut, below 0 is wide open.
const BITES = [[0, 0], [110, -0.22], [200, 1], [340, -0.08], [440, 1], [760, 0]];
export const CHOMP_TIME = BITES.at(-1)[0];
export function chompAt(ms, from = 0) {
  if (ms >= CHOMP_TIME) return 0;
  const i = BITES.findIndex(([time]) => time > ms);
  const [t0, v0] = BITES[i - 1], [t1, v1] = BITES[i];
  const k = (ms - t0) / (t1 - t0);
  const start = i === 1 ? from : v0;
  return start + (v1 - start) * k * k * (3 - 2 * k);
}

// The sapling's size: a little taller with every click, then small again.
const STAGES = [1, 1.12, 1.25, 1.4];
export function createGrowth() {
  const w = 7, calm = 0.62;
  let stage = 0, value = 1, pace = 0, rest = 0;
  return {
    click: () => { stage = (stage + 1) % STAGES.length; },
    value: () => value,
    moving: () => value !== STAGES[stage] || pace !== 0,
    step(seconds) {
      const goal = STAGES[stage];
      rest += Math.min(seconds, 0.1);
      while (rest >= STEP) {
        rest -= STEP;
        pace += (w * w * (goal - value) - 2 * calm * w * pace) * STEP;
        value += pace * STEP;
      }
      if (Math.abs(value - goal) < 0.0003 && Math.abs(pace) < 0.002) { value = goal; pace = 0; }
    },
  };
}

const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
const along = (ms, from, to) => ease(Math.min(1, Math.max(0, (ms - from) / (to - from))));

// How far down the spacebar is. The arm in Blender was animated with these same times.
export function keyDropAt(ms) {
  return KEY_TRAVEL * along(ms, T.press - 30, T.press + 45) * (1 - along(ms, T.release - 50, T.release + 30));
}
