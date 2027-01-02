import * as THREE from "three";
import { loadTexture } from "./loadDesk.js";
import { BOXES, NAME_LENGTH } from "../win95.js";

const ART = "/assets/desk/login/";
const TEAL = "#008080";
const W = 640;
const H = 480;

async function picture(file, signal) {
  const res = await fetch(ART + file, { signal });
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return createImageBitmap(await res.blob());
}

// win95.png holds the sign-in window, pressed button, name, star, pointers and text
// mode letters, cut from real screenshots and fonts. splash.webp is the start-up logo.
export async function loadScreenArt(time, signal) {
  const [sheet, splash, mirror] = await Promise.all([picture("win95.png", signal), picture("splash.webp", signal), loadTexture(`${time}_glass.webp`, signal, false)]);
  return { sheet, splash, mirror, dispose: () => { sheet.close(); splash.close(); mirror.dispose(); mirror.image.close(); } };
}

const NAME_STOPS = [0, 5, 11, 17, 23, 26, 34, 40]; // width of the name after each letter
const STAR = 4;
const BAR = { y: 389, h: 11, step: 32 };
const LINE = 19.2; // text mode: 25 lines stretched over the full height

// Redraws, and re-sends the image to the graphics card, only when it changes.
// The pointer moves every frame, so it is a separate small texture.
export function createScreen({ sheet, splash }) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d", { alpha: false });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const small = document.createElement("canvas");
  small.width = 96;
  small.height = 32;
  small.getContext("2d").drawImage(sheet, 464, 80, 96, 32, 0, 0, 96, 32);
  const pointers = new THREE.CanvasTexture(small);
  pointers.colorSpace = THREE.SRGBColorSpace;
  pointers.generateMipmaps = false;
  pointers.minFilter = pointers.magFilter = THREE.NearestFilter;

  const text = (string, column, row) => [...string].forEach((c, i) => {
    const n = c.charCodeAt(0) - 32;
    g.drawImage(sheet, (n % 80) * 8, 144 + 16 * Math.floor(n / 80), 8, 16, (column + i) * 8, row * LINE, 8, LINE);
  });
  const caret = (box, x) => { g.fillStyle = "#000"; g.fillRect(box.x + 1 + x, box.y + 1, 1, 13); };

  // The cursor of a text screen: the two lowest lines but one of the letter it waits in.
  const underscore = (row) => { g.fillStyle = "#aaa"; g.fillRect(0, (row + 13 / 16) * LINE, 8, LINE / 8); };
  // Every second pixel of the outline, as Windows marks the button that has the keyboard.
  const focusBox = ({ x, y, w, h }) => {
    g.fillStyle = "#3f3f3f";
    for (let i = x + 4; i < x + w - 4; i += 1) for (let j = y + 4; j < y + h - 4; j += 1) {
      const edge = i === x + 4 || i === x + w - 5 || j === y + 4 || j === y + h - 5;
      if (edge && (i + j) % 2 === 0) g.fillRect(i, j, 1, 1);
    }
  };

  const paint = {
    off() {},
    blank() {},
    memory({ memory, cursor }) { text(`${String(memory).padStart(5, "0")} KB OK`, 0, 0); if (cursor) underscore(1); },
    starting({ cursor }) { text("08192 KB OK", 0, 0); text("Starting Windows 95...", 0, 3); if (cursor) underscore(4); },
    splash({ bar }) {
      g.drawImage(splash, 0, 0, 640, 400, 0, 0, W, H);
      const shift = (bar * BAR.step) % W; // the strip of color runs along the bottom
      const to = (x, from, w) => g.drawImage(splash, from, BAR.y, w, BAR.h, x, BAR.y * 1.2, w, BAR.h * 1.2);
      to(shift, 0, W - shift);
      if (shift) to(0, W - shift, shift);
    },
    desktop(s) {
      g.fillStyle = TEAL;
      g.fillRect(0, 0, W, H);
      if (!s.dialog) return;
      const { dialog: d, name, password, ok } = BOXES;
      g.drawImage(sheet, 0, 0, d.w, d.h, d.x, d.y, d.w, d.h);
      if (s.okDown) g.drawImage(sheet, 464, 0, ok.w, ok.h, ok.x, ok.y, ok.w, ok.h);
      if (s.focus === "ok") focusBox(ok);
      const typed = NAME_STOPS[Math.min(s.name, NAME_LENGTH)];
      if (typed) g.drawImage(sheet, 464, 40, typed, 13, name.x + 1, name.y + 1, typed, 13);
      for (let i = 0; i < s.stars; i += 1) g.drawImage(sheet, 464, 60, STAR, 13, password.x + 1 + i * STAR, password.y + 1, STAR, 13);
      if (s.caret === "name") caret(name, typed);
      if (s.caret === "password") caret(password, s.stars * STAR);
    },
  };

  let last = null;
  const draw = ({ pointer, ...state }) => {
    const key = JSON.stringify(state);
    if (key === last) return;
    last = key;
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);
    paint[state.mode](state);
    texture.needsUpdate = true;
  };
  draw({ mode: "off" });
  return { texture, pointers, draw, dispose: () => { texture.dispose(); pointers.dispose(); } };
}
