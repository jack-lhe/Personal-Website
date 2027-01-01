import React, { Component, useCallback, useEffect, useRef, useState } from "react";
import LoginScreen from "./LoginScreen.jsx";
import { isStartKey } from "./rules.js";
import { T, advance, timelineAt } from "./timeline.js";
import "./intro.css";

const LOAD_LIMIT = 15000;
const EDITING = import.meta.env.DEV && new URLSearchParams(window.location.search).has("edit");
const LOGIN_STEPS = 40; // the login redraws this many times at most

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function IntroShell({ onSceneReady, onLogin, onDone, onSkip, onFail }) {
  const [phase, setPhase] = useState("loading");
  const [login, setLogin] = useState(0);
  const [Scene, setScene] = useState(null);
  const [reducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const elapsed = useRef(0);
  const getElapsed = useCallback(() => elapsed.current, []);
  const started = phase !== "loading" && phase !== "idle";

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
    if (EDITING) return;
    if (reducedMotion) elapsed.current = T.loginStart; // no hand, boot or zoom
    setPhase((p) => (p === "idle" ? timelineAt(elapsed.current).phase : p));
  }, [reducedMotion]);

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
      const at = timelineAt(elapsed.current);
      setPhase(at.phase);
      setLogin(Math.round(at.login * LOGIN_STEPS) / LOGIN_STEPS);
      if (at.phase !== "done") frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [started]);

  const atLogin = phase === "login" || phase === "done";
  useEffect(() => { if (atLogin) onLogin(); }, [atLogin, onLogin]);
  useEffect(() => { if (phase === "done") onDone(); }, [phase, onDone]);

  return (
    <div className="intro" data-testid="intro" data-phase={phase === "done" ? "login" : phase}>
      {Scene && !atLogin && (
        <SceneBoundary onFail={onFail}>
          <Scene getElapsed={getElapsed} started={started} reducedMotion={reducedMotion} onReady={ready} onStart={start} onFail={onFail} />
        </SceneBoundary>
      )}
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
      {atLogin && <LoginScreen progress={login} fade={reducedMotion} />}
    </div>
  );
}
