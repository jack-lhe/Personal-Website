// The scene is modeled and lit in Blender, then saved as four model files. Each has
// one texture per time of day that already contains the light and shadows.
export const SHEETS = ["room", "wall", "props", "pc"];
export const PARTS = {
  room: ["room"],
  wall: ["claudePoster", "controller", "figmaFlag", "frameCat", "frameDinner", "frameFriends", "frameSunset",
    "gt4Poster", "hoodie", "memoryCard", "pinboard", "ps2", "sapling"],
  props: ["arduino", "cat", "lamp", "mug", "piranha", "piranhaCard", "redbull", "switch2", "switchScreen"],
  pc: ["computer", "keyboard", "mouse", "screen", "spacebar"],
};

// Meters. Desk top is y = 0 and the camera looks toward -z. Must match scene.py.
export const SCREEN = { center: [0, 0.246, 0.0195], width: 0.232, height: 0.174 };
export const POWER_LIGHT = { center: [0.1128, 0.1232, 0.0312], width: 0.0048, height: 0.0019 }; // just in front of the modeled lens
export const TOUCH = [0.02, 0.0347, 0.337]; // where the fingertip meets the spacebar, its pad over the front edge; the arm model starts there
export const KEY_TRAVEL = 0.0036; // how far the spacebar goes down
export const CAMERA = { fov: 27, position: [0, 0.47, 1.8], target: [0, 0.238, 0] };
