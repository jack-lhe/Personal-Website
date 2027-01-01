import * as THREE from "three";

// A flat color with the prop's name on it. Gray-version placeholder only.
export function labelTexture(text, color, aspect) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = Math.max(32, Math.round(256 / aspect));
  const g = c.getContext("2d");
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  const { r, g: gr, b } = new THREE.Color(color);
  g.fillStyle = r * 0.3 + gr * 0.6 + b * 0.1 > 0.25 ? "#111" : "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const size = Math.min(c.height * 0.5, (256 / Math.max(4, text.length)) * 1.5);
  g.font = `600 ${size}px sans-serif`;
  g.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
