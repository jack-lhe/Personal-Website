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

// Placeholder for the UX pin board: a user flow, wireframes, sticky notes and
// marker arrows planning this website. Plan 2 replaces it with real paper.
export function pinboardTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 676;
  const g = c.getContext("2d");
  const at = (x, y, tilt, draw) => { g.save(); g.translate(x, y); g.rotate(tilt); draw(); g.restore(); };
  const line = (...pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const text = (t, x, y, size = 20, color = "#222") => { g.fillStyle = color; g.font = `${size}px "Segoe Print", "Comic Sans MS", cursive`; g.fillText(t, x, y); };
  const paper = (w, h, color = "#faf7ef") => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.fillStyle = "#c0392b"; g.beginPath(); g.arc(w / 2, 9, 7, 0, 7); g.fill();
  };
  g.fillStyle = "#6b3f22"; g.fillRect(0, 0, 1024, 676);
  g.fillStyle = "#b9824c"; g.fillRect(22, 22, 980, 632);
  g.lineWidth = 4; g.lineJoin = "round";

  at(255, 52, -0.01, () => { // user flow in marker
    paper(440, 190);
    text("visitor flow", 16, 36, 24, "#1d4ed8");
    ["desk", "press key", "login", "desktop"].forEach((t, i) => {
      g.strokeStyle = "#222"; g.strokeRect(14 + i * 106, 78, 88, 48); text(t, 20 + i * 106, 108, 16);
      g.strokeStyle = "#dc2626"; if (i < 3) line([104 + i * 106, 102], [118 + i * 106, 102]);
    });
    g.strokeStyle = "#dc2626"; line([58, 130], [58, 164], [376, 164], [376, 132]); text("skip intro", 170, 156, 18, "#dc2626");
  });
  at(60, 290, 0.03, () => { // wireframe: the desk
    paper(250, 190); g.strokeStyle = "#333"; g.strokeRect(16, 26, 218, 130);
    g.strokeRect(98, 62, 54, 62); g.strokeRect(106, 70, 38, 28); line([16, 126], [234, 126]);
    line([40, 126], [52, 90], [70, 98]); g.strokeRect(178, 96, 20, 30); text("v1: the desk", 60, 180, 18);
  });
  at(725, 290, -0.03, () => { // wireframe: the desktop
    paper(250, 190); g.strokeStyle = "#333"; g.strokeRect(16, 26, 218, 130); g.strokeRect(76, 46, 120, 74);
    line([76, 62], [196, 62]); line([16, 140], [234, 140]); [44, 74, 104].forEach((y) => g.strokeRect(28, y, 18, 18));
    text("v2: '95 desktop", 46, 180, 18);
  });
  [["who is it for?", "#fde047"], ["recruiter: 30 sec", "#fda4af"], ["friends: explore", "#86efac"], ["make it ME", "#93c5fd"]]
    .forEach(([t, color], i) => at(345 + (i % 2) * 178, 270 + Math.floor(i / 2) * 172, (i % 2 ? 1 : -1) * 0.04, () => {
      paper(150, 150, color); t.split(" ").forEach((w, j) => text(w, 16, 50 + j * 30, 23));
    }));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
