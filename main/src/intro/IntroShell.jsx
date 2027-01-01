import React, { Component, useCallback, useEffect, useRef, useState } from "react";
import { isStartKey } from "./rules.js";
import { T, advance, timelineAt } from "./timeline.js";
import { useSound } from "./useSound.js";
import "./intro.css";

const LOAD_LIMIT = 15000;
const DISSOLVE_LIMIT = 1500; // in case the browser never reports the end of the dissolve

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function IntroShell({ leaving, onLeft, onSceneReady, onLogin, onDone, onSkip, onFail }) {
  const [phase, setPhase] = useState("loading");
  const [Scene, setScene] = useState(null);
  const [reducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const elapsed = useRef(0);
  const getElapsed = useCallback(() => elapsed.current, []);
  const started = phase !== "loading" && phase !== "idle";
  const sound = useSound(phase !== "loading");
  const { start: startSound, update: updateSound, finish: finishSound } = sound;

  useEffect(() => {
    let alive = true;
    import("./scene/DeskScene.jsx").then((m) => alive && setScene(() => m.default), () => alive && onFail());
    return () => { alive = false; };
  }, [onFail]);

  useEffect(() => {
    if (phase !== "loading") return undefined;
    // Only time on screen counts: a tab opened in the background draws nothing
    // until it is looked at, and must not lose the intro for that.
    let timer;
    const update = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(onFail, LOAD_LIMIT);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", update); };
  }, [phase, onFail]);

  const ready = useCallback(() => {
    setPhase((p) => (p === "loading" ? "idle" : p));
    onSceneReady();
  }, [onSceneReady]);

  const start = useCallback(() => {
    if (reducedMotion) elapsed.current = T.reducedStart; // no hand, boot or zoom
    startSound(elapsed.current); // browsers allow sound only from inside the key press or click
    setPhase((p) => (p === "idle" ? timelineAt(elapsed.current).phase : p));
  }, [reducedMotion, startSound]);

  useEffect(() => {
    if (phase !== "idle") return undefined;
    const onKey = (e) => {
      if (!isStartKey(e)) return;
      e.preventDefault();
      start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, start]);

  useEffect(() => {
    if (!started) return undefined;
    let frame;
    let last = performance.now();
    const tick = (now) => {
      elapsed.current = advance(elapsed.current, Math.max(0, now - last));
      last = now;
      updateSound(elapsed.current);
      const at = timelineAt(elapsed.current);
      setPhase(at.phase);
      if (at.phase !== "done") frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [started, updateSound]);

  const atLogin = phase === "login" || phase === "done";
  useEffect(() => { if (atLogin) onLogin(); }, [atLogin, onLogin]);
  useEffect(() => { if (phase === "done") { finishSound(); onDone(); } }, [phase, onDone, finishSound]);

  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(onLeft, DISSOLVE_LIMIT);
    return () => clearTimeout(timer);
  }, [leaving, onLeft]);

  return (
    <div className={`intro ${leaving ? "intro--leaving" : ""}`} onTransitionEnd={(e) => { if (leaving && e.target === e.currentTarget) onLeft(); }} data-testid="intro" data-phase={phase === "done" ? "login" : phase}>
      {Scene && (
        <SceneBoundary onFail={onFail}>
          <Scene frozen={phase === "done"} getElapsed={getElapsed} started={started} reducedMotion={reducedMotion} onReady={ready} onStart={start} onTouch={sound.touch} onFail={onFail} />
        </SceneBoundary>
      )}
      <div className={`intro-edges ${atLogin || phase === "zoom" ? "intro-edges--gone" : ""}`} data-testid="intro-edges" />
      <div className={`intro-black ${phase === "loading" ? "" : "intro-black--clear"}`} />
      {phase === "loading" && <div className="intro-progress" role="progressbar" aria-label="Loading the desk" />}
      {!atLogin && (
        <div className={`intro-controls ${started ? "intro-controls--gone" : ""}`}>
          <button type="button" className={`intro-prompt ${phase === "loading" ? "intro-prompt--hidden" : ""}`} onClick={start} disabled={phase !== "idle"}>
            press any key to start
          </button>
          <label className="intro-skip">
            <input type="checkbox" disabled={started} onChange={onSkip} />
            skip intro
          </label>
        </div>
      )}
      {phase !== "loading" && (
        <button type="button" className={`intro-sound ${started ? "intro-sound--playing" : ""}`} onClick={sound.toggle}>
          sound {sound.muted ? "off" : "on"}
        </button>
      )}
      {atLogin && reducedMotion && <div className="intro-black intro-black--reveal" />}
    </div>
  );
}
