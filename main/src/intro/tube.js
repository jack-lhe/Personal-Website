// How the picture tube behaves: warming up, flickering, lighting the room, and
// how close the camera must be for the picture to fill the window.
import { T, coverDistance } from "./timeline.js";
import { BOXES, screenAt, sinceSwitch } from "./win95.js";

const span = (ms, from, length) => Math.min(1, Math.max(0, (ms - from) / length));
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) ** 3;

const PICTURE_AT = T.bootStart + 150; // the power light is on before the tube can show anything
const WARM = 600;
export const FAINT = 0.12; // how much of the room still shows in the glass of a lit screen
const LEVEL = { splash: 0.8 }; // its clouds are close to white: at full level they would lose their color

// The small green light on the case.
export const powerAt = (ms) => span(ms, T.bootStart, 60);

// A cold tube fades up. The whole picture is there from the first moment, dim, soft and
// a touch small, until the cathodes are hot and the high voltage has settled.
// width, height: how much of the glass the picture covers. gain: its brightness.
// bare: 1 while there is no picture and the gray of the glass shows.
// haze: light where the picture is black. soft: 1 is out of focus.
// mirror: how much of the room shows in the glass. A lit screen leaves a faint trace.
export function tubeAt(ms, still = false) {
  if (still) return { width: 1, height: 1, gain: 1, haze: 0, soft: 0, bare: 0, even: ms >= T.done ? 1 : 0, mirror: ms < T.bootStart ? 1 : FAINT };
  if (ms < PICTURE_AT) return { width: 1, height: 1, gain: 0, haze: 0, soft: 1, bare: 1, even: 0, mirror: 1 };
  const warm = smooth(span(ms, PICTURE_AT, WARM));
  const size = 0.965 + 0.035 * easeOut(span(ms, PICTURE_AT, WARM));
  const { mode } = screenAt(ms);
  const lock = mode === "starting" ? 1 : 0.9 + 0.1 * easeOut(span(sinceSwitch(ms), 0, 140)); // after a change of video mode
  const flicker = 0.007 * Math.sin(ms * 0.377) + 0.005 * Math.sin(ms * 0.0131);
  const even = smooth(span(ms, T.done - 150, 150)); // the desktop has neither dark corners nor lines: they fade before it comes
  return {
    width: size,
    height: size,
    gain: warm * lock * (LEVEL[mode] ?? 1) * (1 + flicker * (1 - even)),
    haze: 0.07 * (1 - smooth(span(ms, PICTURE_AT + 150, WARM - 150))), // even black glows at first
    soft: 1 - smooth(span(ms, PICTURE_AT, WARM)),
    bare: mode === "blank" ? 1 : 0,
    even,
    mirror: FAINT + (1 - FAINT) * (1 - warm),
  };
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
