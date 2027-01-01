import { readFileSync } from "node:fs";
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
