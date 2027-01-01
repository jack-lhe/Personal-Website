// The scene is modeled and lit in Blender, then saved as four model files. Each has
// one texture per time of day that already contains the light and shadows.
export const SHEETS = ["room", "wall", "props", "pc"];
export const PARTS = {
  room: ["room"],
  wall: ["claudePoster", "controller", "figmaFlag", "frameCat", "frameDinner", "frameFriends", "frameSunset",
    "gt4Poster", "hoodie", "pinboard", "ps2", "sapling"],
  props: ["arduino", "cat", "lamp", "mug", "piranha", "piranhaCard", "redbull", "switch2", "switchScreen"],
  pc: ["computer", "keyboard", "mouse", "screen", "spacebar"],
};

// Meters. Desk top is y = 0 and the camera looks toward -z. Must match scene.py.
export const SCREEN = { center: [0, 0.214, 0.1105], width: 0.226, height: 0.1695 };
export const TOUCH = [0.02, 0.0284, 0.2897]; // where the fingertip meets the spacebar; the arm model starts there
export const KEY_TRAVEL = 0.0036; // how far the spacebar goes down
export const CAMERA = { fov: 27, position: [0, 0.47, 1.8], target: [0, 0.238, 0] };
