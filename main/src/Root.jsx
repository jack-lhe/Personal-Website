import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import IntroShell from "./intro/IntroShell.jsx";
import { readEnvironment, shouldShowIntro } from "./intro/rules.js";
import { setSkip } from "./intro/skipPref.js";

// Loaded on demand: a visitor who skips never fetches the 3D scene, and a visitor
// watching the intro does not wait for the desktop's code first.
const loadApp = () => import("./App.jsx");
const App = lazy(loadApp);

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

  // The login stays up until the desktop has drawn underneath it.
  useEffect(() => {
    if (introDone && desktopDrawn) setIntroOn(false);
  }, [introDone, desktopDrawn]);

  const showDesktop = useCallback(() => setDesktopOn(true), []);
  const finishIntro = useCallback(() => setIntroDone(true), []);
  const markDrawn = useCallback(() => setDesktopDrawn(true), []);
  const leaveIntro = useCallback(() => { setDesktopOn(true); setIntroOn(false); }, []);
  const skip = useCallback(() => { setSkip(true); leaveIntro(); }, [leaveIntro]);
  const showDesk = useCallback(() => {
    setSkip(false);
    setIntroDone(false);
    setDesktopDrawn(false);
    setDesktopOn(false);
    setIntroOn(true);
  }, []);

  const canShowDesk = shouldShowIntro({ ...env, skip: false });
  return (
    <>
      {desktopOn && (
        <Suspense fallback={null}>
          <App onShowDesk={canShowDesk ? showDesk : undefined} />
          <Mounted onMount={markDrawn} />
        </Suspense>
      )}
      {introOn && (
        <IntroShell onSceneReady={loadApp} onLogin={showDesktop} onDone={finishIntro} onSkip={skip} onFail={leaveIntro} />
      )}
    </>
  );
}
