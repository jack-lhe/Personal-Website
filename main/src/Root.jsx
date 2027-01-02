import React, { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import IntroShell from "./intro/IntroShell.jsx";
import { drawDesktop } from "./intro/desktopDraw.js";
import { readEnvironment, shouldShowIntro } from "./intro/rules.js";
import { setSkip } from "./intro/skipPref.js";

// Loaded on demand: a visitor who skips never fetches the 3D scene, and a visitor
// watching the intro does not wait for the desktop's code first.
const loadApp = () => import("./App.jsx");
const App = lazy(loadApp);
const prefetchApp = () => { loadApp().catch(() => {}); }; // the boundary reports a real failure

// The desktop is its own download, so a dropped connection can lose it.
class DesktopBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ padding: 40, color: "#fff", font: "16px sans-serif" }}>
        <p>The desktop did not load.</p>
        <button type="button" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}

function Mounted({ onMount }) {
  useEffect(onMount, [onMount]);
  return null;
}

export default function Root() {
  const [env] = useState(readEnvironment);
  const [introOn, setIntroOn] = useState(() => shouldShowIntro(env));
  const [desktopOn, setDesktopOn] = useState(!introOn);
  const [desktopDrawn, setDesktopDrawn] = useState(false);
  const [introDone, setIntroDone] = useState(false);

  // Someone at the desk is a visitor too, even if they leave before the desktop.
  useEffect(() => {
    if (!introOn) return undefined;
    let stop = null;
    let alive = true;
    import("./counter/visits.js").then(({ recordVisit, trackPresence }) => {
      if (!alive) return;
      recordVisit();
      stop = trackPresence(() => {});
    }).catch(() => {});
    return () => { alive = false; stop?.(); };
  }, [introOn]);

  const showDesktop = useCallback(() => setDesktopOn(true), []);
  const finishIntro = useCallback(() => setIntroDone(true), []);
  const markDrawn = useCallback(() => setDesktopDrawn(true), []);
  const leaveIntro = useCallback(() => { setDesktopOn(true); setIntroOn(false); }, []);
  const endIntro = useCallback(() => setIntroOn(false), []);
  // React 18 has no `inert` prop. Keeps Tab out of the windows under the login.
  const desktop = useRef(null);
  const lockDesktop = useCallback((el) => { desktop.current = el; if (el) el.inert = introOn; }, [introOn]);
  const skip = useCallback(() => { setSkip(true); leaveIntro(); }, [leaveIntro]);
  const showDesk = useCallback(() => {
    setSkip(false);
    setIntroDone(false);
    setDesktopDrawn(false);
    setDesktopOn(false);
    setIntroOn(true);
  }, []);

  const leaving = introOn && introDone && desktopDrawn;
  useLayoutEffect(() => (leaving ? drawDesktop(desktop.current, document.body.classList, endIntro) : undefined), [leaving, endIntro]);

  const canShowDesk = shouldShowIntro({ ...env, skip: false });
  return (
    <>
      {desktopOn && (
        <div ref={lockDesktop} style={{ height: "100%" }}>
          <DesktopBoundary onFail={endIntro}>
            <Suspense fallback={null}>
              <App onShowDesk={canShowDesk ? showDesk : undefined} />
              <Mounted onMount={markDrawn} />
            </Suspense>
          </DesktopBoundary>
        </div>
      )}
      {/* The sign-in stays up until the desktop is ready underneath it, which then draws itself. */}
      {introOn && (
        <IntroShell leaving={leaving} onSceneReady={prefetchApp} onLogin={showDesktop} onDone={finishIntro} onSkip={skip} onFail={leaveIntro} />
      )}
    </>
  );
}
