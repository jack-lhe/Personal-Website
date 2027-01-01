import { LAYOUT } from "../../src/intro/scene/layout.js";

const IDS = ["computer", "keyboard", "mouse", "lamp", "cat", "piranha", "piranhaCard", "switch2", "mug", "redbull",
  "ps2", "controller", "arduino", "sapling", "hoodie", "claudePoster", "gt4Poster", "figmaFlag",
  "frameFriends", "frameSunset", "frameDinner", "frameCat", "printBostonHacks", "printRedHat", "pinboard"];
const desk = Object.entries(LAYOUT).filter(([, p]) => p.zone === "desk");

test("every prop has a place", () => {
  expect(Object.keys(LAYOUT).sort()).toEqual([...IDS].sort());
});
test("desk props sit on the desk, not inside it", () => {
  for (const [id, p] of desk) expect(p.position[1] - p.size[1] / 2, id).toBeGreaterThanOrEqual(-1e-6);
});
test("desk props do not overlap", () => {
  const hit = (a, b, axis) => Math.abs(a.position[axis] - b.position[axis]) < (a.size[axis] + b.size[axis]) / 2 - 1e-6;
  const overlaps = desk.flatMap(([ia, a], i) => desk.slice(i + 1)
    .filter(([, b]) => hit(a, b, 0) && hit(a, b, 2)).map(([ib]) => `${ia}+${ib}`));
  expect(overlaps).toEqual([]);
});
test("the hackathon prints are pinned on the board", () => {
  const b = LAYOUT.pinboard;
  for (const id of ["printBostonHacks", "printRedHat"]) {
    const p = LAYOUT[id];
    for (const axis of [0, 1])
      expect(Math.abs(p.position[axis] - b.position[axis]) + p.size[axis] / 2, id).toBeLessThan(b.size[axis] / 2);
    expect(p.position[2], id).toBeGreaterThan(b.position[2] + b.size[2] / 2);
  }
});
test("wall items do not overlap each other", () => {
  const wall = Object.entries(LAYOUT).filter(([id, p]) => p.zone === "wall" && !id.startsWith("print"));
  const hit = (a, b, axis) => Math.abs(a.position[axis] - b.position[axis]) < (a.size[axis] + b.size[axis]) / 2;
  expect(wall.flatMap(([ia, a], i) => wall.slice(i + 1).filter(([, b]) => hit(a, b, 0) && hit(a, b, 1)).map(([ib]) => `${ia}+${ib}`))).toEqual([]);
});
