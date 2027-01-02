import { useEffect, useMemo, useRef, useState } from "react";
import { isDaytime } from "../dayNight.js";
import { createSound, getMuted, setMuted } from "./sound.js";

const PRESSES = ["pointerdown", "pointerup", "keydown"]; // a finger counts for the browser when it lifts

// Connects the intro to its sound. Downloads wait until the desk is on screen.
export function useSound(sceneReady) {
  const sound = useRef(null);
  const [muted, setMutedState] = useState(getMuted);

  useEffect(() => {
    sound.current = createSound({ day: isDaytime(new Date()) });
    sound.current.open(); // takes the browser a moment, so not at the key press
    return () => sound.current.stop(); // does nothing when the intro ended by itself
  }, []);
  useEffect(() => {
    if (!sceneReady) return undefined;
    const ask = () => sound.current.ambience();
    sound.current.load();
    ask(); // heard at once where the browser allows it, otherwise from the first press on
    PRESSES.forEach((name) => window.addEventListener(name, ask));
    return () => PRESSES.forEach((name) => window.removeEventListener(name, ask));
  }, [sceneReady]);

  const actions = useMemo(() => ({ // never change, so muting does not disturb the running intro
    start: (ms) => sound.current.start(ms),
    touch: (material) => sound.current.touch(material),
    update: (ms) => sound.current.update(ms),
    finish: () => sound.current.finish(),
  }), []);
  const toggle = () => {
    setMuted(!muted);
    setMutedState(!muted);
    sound.current.setMuted(!muted);
  };
  return { ...actions, muted, toggle };
}
