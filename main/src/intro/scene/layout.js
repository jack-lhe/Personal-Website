// Where everything stands, in meters. Desk top is y = 0, x = 0 is the middle of
// the computer screen, and the camera looks toward -z. `position` is the center
// of the prop's bounding box and `size` is [width, height, depth].
// Edit by eye with `npm run dev` and /?edit.

export const WALL_Z = -0.45;
export const SHELF = { y: 0.32, depth: 0.2, spans: [[-0.92, -0.36], [0.27, 0.57]] };
export const SCREEN = { center: [0, 0.22, 0.121], width: 0.19, height: 0.1425 };
export const CAMERA = { fov: 27, position: [0, 0.57, 1.78], target: [0, 0.25, 0] };

const onDesk = (x, z, size, rotation = [0, 0, 0]) => ({ position: [x, size[1] / 2, z], rotation, size, zone: "desk" });
const onShelf = (x, size, rotation = [0, 0, 0], z = WALL_Z + 0.1) => ({ position: [x, SHELF.y + size[1] / 2, z], rotation, size, zone: "shelf" });
const onWall = (x, y, size, rotation = [0, 0, 0]) => ({ position: [x, y, WALL_Z + size[2] / 2], rotation, size, zone: "wall" });
const onBoard = (x, y, size, tilt = 0) => ({ position: [x, y, WALL_Z + 0.02], rotation: [0, 0, tilt], size, zone: "wall" });

export const LAYOUT = {
  computer: onDesk(0, -0.02, [0.25, 0.34, 0.28]),
  keyboard: onDesk(0, 0.235, [0.33, 0.03, 0.13]),
  mouse: onDesk(0.24, 0.22, [0.06, 0.035, 0.1]),
  lamp: onDesk(-0.43, -0.12, [0.18, 0.38, 0.18]),
  cat: onDesk(-0.25, 0.1, [0.1, 0.15, 0.1], [0, 0.25, 0]),
  piranha: onDesk(0.28, 0, [0.14, 0.26, 0.14], [0, -0.25, 0]),
  piranhaCard: onDesk(0.3, 0.13, [0.055, 0.002, 0.085], [0, 0.3, 0]),
  switch2: onDesk(0.52, 0.14, [0.27, 0.12, 0.014], [-0.2, -0.25, 0]),
  mug: onDesk(-0.41, 0.1, [0.12, 0.1, 0.09]),
  arduino: onDesk(-0.24, 0.22, [0.069, 0.015, 0.053], [0, 0.2, 0]),
  redbull: onDesk(-0.54, 0.08, [0.053, 0.135, 0.053]),

  ps2: onShelf(-0.74, [0.3, 0.08, 0.18]),
  controller: { ...onShelf(-0.7, [0.16, 0.06, 0.1]), position: [-0.7, SHELF.y + 0.11, WALL_Z + 0.1] }, // on top of the PS2
  sapling: onShelf(0.52, [0.08, 0.14, 0.08]),
  frameSunset: onShelf(0.33, [0.088, 0.11, 0.012], [-0.15, 0.1, 0]),
  frameDinner: onShelf(0.43, [0.088, 0.11, 0.012], [-0.15, -0.05, 0]),
  frameCat: onShelf(-0.42, [0.088, 0.11, 0.012], [-0.15, 0.15, 0]),

  claudePoster: onWall(-0.79, 0.545, [0.21, 0.28, 0.004]),
  gt4Poster: onWall(-0.55, 0.55, [0.2, 0.28, 0.004]),
  figmaFlag: onWall(-0.36, 0.56, [0.12, 0.2, 0.004]),
  pinboard: onWall(0, 0.49, [0.56, 0.37, 0.018]),
  frameFriends: onWall(0.425, 0.59, [0.24, 0.16, 0.016]),
  hoodie: onWall(0.745, 0.455, [0.34, 0.46, 0.08]),
  printBostonHacks: onBoard(-0.21, 0.6, [0.08, 0.08, 0.001], 0.05),
  printRedHat: onBoard(0.2, 0.6, [0.1, 0.075, 0.001], -0.04),
};
