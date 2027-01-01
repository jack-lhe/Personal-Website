import { existsSync, readFileSync } from "node:fs";
import { SHEETS, PARTS } from "../../src/intro/scene/parts.js";

// A .glb starts with a 12-byte header, then its JSON chunk.
const gltf = (sheet) => {
  const b = readFileSync(`public/assets/desk/models/${sheet}.glb`);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
};

test.each(SHEETS)("the %s model file holds every part the scene expects", (sheet) => {
  expect(gltf(sheet).nodes.map((n) => n.name)).toEqual(expect.arrayContaining(PARTS[sheet]));
});

test.each(SHEETS)("every surface in the %s model file can show its texture", (sheet) => {
  for (const p of gltf(sheet).meshes.flatMap((m) => m.primitives)) expect(p.attributes).toHaveProperty("TEXCOORD_0");
});

// Each model has its own map of where a surface lies in the picture. A picture made for an
// older map paints every object with pieces of the others.
const stamps = () => JSON.parse(readFileSync("public/assets/desk/models/layouts.json", "utf8"));
test.each(["day", "night", "dayoff", "nightoff"])("every %s picture fits the model it is shown on", (time) => {
  const layout = stamps();
  for (const sheet of SHEETS) {
    const file = `${time}_${sheet}`;
    if (!existsSync(`public/assets/desk/models/${file}.webp`)) continue; // kept out of the repository
    expect(layout[sheet], sheet).toBeTruthy();
    expect(layout[file], file).toBe(layout[sheet]);
  }
});
