import { getSkip } from "./skipPref.js";

const MIN_WIDTH = 900;
const IGNORED_KEYS = new Set([
  "Tab", "Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "NumLock", "ScrollLock", "Fn", "ContextMenu",
]);

export function shouldShowIntro({ width, touchOnly, webgl2, skip }) {
  return width >= MIN_WIDTH && !touchOnly && webgl2 && !skip;
}

export function readEnvironment() {
  return {
    width: window.innerWidth,
    touchOnly: window.matchMedia("(hover: none) and (pointer: coarse)").matches,
    webgl2: hasWebgl2(),
    skip: getSkip(),
  };
}

function hasWebgl2() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // free the probe context
    return !!gl;
  } catch (e) {
    return false;
  }
}

// Any key starts the intro, except modifiers, browser shortcuts, held-key
// repeats, and Space/Enter meant for a focused control.
export function isStartKey(event) {
  const { key, target } = event;
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return false;
  if (IGNORED_KEYS.has(key) || /^F\d+$/.test(key)) return false;
  if ((key === " " || key === "Enter") && target?.closest?.("input, button, a")) return false;
  return true;
}
