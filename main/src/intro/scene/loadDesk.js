import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { addLampSwitch, createLampSwitch } from "./lampSwitch.js";
import { SHEETS, PARTS } from "./parts.js";
import { unpack } from "./unpack.js";

const BASE = "/assets/desk/models/";

export async function get(file, signal) {
  const res = await fetch(BASE + file, { signal });
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return res;
}

// color: pictures are stored in sRGB; surface detail maps are plain numbers.
export async function loadTexture(file, signal, color = true) {
  const blob = await (await get(file, signal)).blob();
  // Decoded off the main thread, already turned the way glTF expects.
  const image = await unpack(blob, { colorSpaceConversion: "none" });
  const texture = new THREE.Texture(image);
  texture.flipY = false;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export async function loadModel(file, signal) {
  const data = await (await get(file, signal)).arrayBuffer();
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, "");
}

async function loadSheet(sheet, time, signal, lamp) {
  const [model, map] = await Promise.all([
    loadModel(`${sheet}.glb`, signal),
    loadTexture(`${time}_${sheet}.webp`, signal),
  ]);
  // The light is in the texture, so the browser only has to show it.
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  addLampSwitch(material, lamp, sheet);
  const parts = PARTS[sheet].map((name) => {
    const object = model.scene.getObjectByName(name);
    if (!object) throw new Error(`${sheet}.glb has no ${name}`);
    object.updateWorldMatrix(true, true);
    object.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.material = material; } });
    return [name, object];
  });
  const dispose = () => {
    map.dispose();
    map.image.close();
    material.dispose();
    model.scene.traverse((o) => o.geometry?.dispose());
  };
  return { parts, dispose };
}

// A picture only fits the model it was made for: layouts.json says which belong together.
async function loadDark(sheet, time, signal) {
  const layout = await (await get("layouts.json", signal)).json();
  const file = `${time}off_${sheet}`;
  if (!layout[sheet] || layout[file] !== layout[sheet]) throw new Error(`${file} does not fit ${sheet}.glb`);
  return loadTexture(`${file}.webp`, signal);
}

// All parts by name. Aborting the signal cancels whatever is still downloading.
export async function loadDesk(time, signal) {
  const lamp = createLampSwitch(SHEETS, (s) => loadDark(s, time, signal));
  const results = await Promise.allSettled(SHEETS.map((s) => loadSheet(s, time, signal, lamp)));
  const sheets = results.filter((r) => r.status === "fulfilled").map((r) => r.value);
  const dispose = () => { sheets.forEach((s) => s.dispose()); lamp.dispose(); };
  const failed = results.find((r) => r.status === "rejected");
  if (failed || signal.aborted) {
    dispose();
    throw failed?.reason ?? signal.reason;
  }
  return { parts: Object.fromEntries(sheets.flatMap((s) => s.parts)), lamp, dispose };
}
