import * as THREE from "three";

export const LOGIN_TEAL = "#008080"; // must match LoginScreen's background
const LINES = ["JBM Personal Computer", "", "Memory test: 640K OK", "", "Starting '95 OS..."];
const FADE_STEPS = 12;

// What the screen shows for a given moment, as plain data.
export function screenState({ boot, zoom }) {
  return {
    lines: boot <= 0 ? 0 : Math.min(LINES.length, 1 + Math.floor(boot * LINES.length)),
    teal: Math.round(Math.min(1, Math.max(0, (zoom - 0.15) / 0.5)) * FADE_STEPS) / FADE_STEPS,
  };
}

// Redraws, and re-sends the image to the graphics card, only when it changes.
export function createScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 480;
  const g = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  let last = null;

  const draw = (time) => {
    const { lines, teal } = screenState(time);
    const key = `${lines}/${teal}`;
    if (key === last) return;
    last = key;
    g.globalAlpha = 1;
    g.fillStyle = lines ? "#0a0d0b" : "#030303";
    g.fillRect(0, 0, 640, 480);
    g.fillStyle = "#c8ffd8";
    g.font = "26px 'Courier New', monospace";
    LINES.slice(0, lines).forEach((l, i) => g.fillText(l, 44, 80 + i * 36));
    g.globalAlpha = teal;
    g.fillStyle = LOGIN_TEAL;
    g.fillRect(0, 0, 640, 480);
    texture.needsUpdate = true;
  };
  draw({ boot: 0, zoom: 0 });
  return { texture, draw };
}
