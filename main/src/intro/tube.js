// How the picture tube behaves: warming up, flickering, lighting the room, and
// how close the camera must be for the picture to fill the window.
import { T, coverDistance } from "./timeline.js";
import { BOXES, screenAt, sinceSwitch } from "./win95.js";

const clamp = (v) => Math.min(1, Math.max(0, v));
const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;

const SWITCHES = 1100; // after power-on, each new kind of screen is a change of video mode

// width and height: how much of the glass the picture covers. gain: its brightness.
// haze: light where the picture is black.
export function tubeAt(ms, still = false) {
  if (still) return { width: 1, height: 1, gain: 1, haze: 0 };
  const t = ms - T.bootStart;
  if (t < 0) return { width: 0, height: 0, gain: 0, haze: 0 };
  const open = (t - 110) / 300;
  // A line first, then the picture springs open a little too far and settles.
  const height = 0.008 + 0.992 * (easeOut(open) + 0.035 * Math.sin(Math.PI * clamp((open - 0.45) / 1.6)) * (open > 0.45 ? 1 : 0));
  const width = 0.15 + 0.85 * easeOut(t / 130);
  const warm = 0.45 + 0.55 * easeOut((t - 110) / 900);
  const line = 1.5 * (1 - easeOut(open)); // all the light in one line looks brighter
  const swell = t < SWITCHES ? 1 : 0.2 + 0.8 * easeOut(sinceSwitch(ms) / 260); // the tube needs a moment to lock on
  const flicker = 0.007 * Math.sin(ms * 0.377) + 0.005 * Math.sin(ms * 0.0131);
  const haze = 0.5 * (1 - easeOut(open)) ** 2.5 + 0.016 * (1 - easeOut((t - 250) / 1100)); // even black glows at first
  return { width, height, gain: (warm + line) * (1 + flicker) * swell, haze };
}

// Average color of each screen, in linear light.
const AVERAGE = {
  off: [0, 0, 0],
  memory: [0.012, 0.012, 0.013],
  starting: [0.012, 0.012, 0.013],
  splash: [0.3, 0.42, 0.56],
  blank: [0.006, 0.006, 0.007],
  desktop: [0, 0.216, 0.216],
};
const DIALOG = [0.5, 0.5, 0.56]; // the gray window covers about a fifth of the teal
const DIALOG_SHARE = (BOXES.dialog.w * BOXES.dialog.h) / (640 * 480);

export function screenLight(ms, still = false) {
  const { mode, dialog } = screenAt(ms, still);
  const { width, height, gain, haze } = tubeAt(ms, still);
  const power = gain * width * height;
  return AVERAGE[mode].map((c, i) => power * ((dialog ? c + (DIALOG[i] - c) * DIALOG_SHARE : c) + (mode === "off" ? 0 : haze)));
}

const EDGE = 0.93; // the glass curves away at its corners, so stop a little inside them
const MARGIN = 12; // pixels kept beside the sign-in window
const CURVE = 18; // pixels at the top where the glass curves away

// Where the camera ends: distance from the glass, and height above its middle.
export function screenView(screen, fov, aspect) {
  const perMeter = 2 * Math.tan((fov * Math.PI) / 360);
  const cover = coverDistance(screen.width, screen.height, fov, aspect) * EDGE;
  const needed = (BOXES.dialog.w + MARGIN * 2) / 640; // narrow windows stay back and show some of the case
  const distance = Math.max(cover, (needed * screen.width) / (perMeter * aspect));
  const seen = ((distance * perMeter) / screen.height) * 480;
  // The window sits high on the screen, so aim as high as the glass allows.
  const middle = Math.min(240, Math.max(BOXES.dialog.y + BOXES.dialog.h / 2, CURVE + seen / 2));
  return { distance, y: ((240 - middle) / 480) * screen.height };
}
