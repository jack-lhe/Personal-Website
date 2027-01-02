import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import Desk from "./Desk.jsx";
import Arm from "./Arm.jsx";
import { CAMERA, SCREEN } from "./parts.js";
import { timelineAt } from "../timeline.js";
import { screenView } from "../tube.js";
import { createGovernor, firstTier, pixelRatioFor, rendererName } from "../frameGovernor.js";
import { isDaytime } from "../../dayNight.js";
import SwitchVideo from "./SwitchVideo.jsx";
import { loadArm } from "./loadArm.js";
import { loadDesk } from "./loadDesk.js";
import { loadScreenArt } from "./screenTexture.js";

const DRIFT = 0.02; // meters the camera follows the mouse
const EXPOSURE = 2 ** 0.55; // as in the Blender scene; only the arm is developed live
const FIT_ASPECT = 1.6; // narrower windows step back so the desk still fits

const screenCenter = new THREE.Vector3(...SCREEN.center);
const target = new THREE.Vector3(...CAMERA.target);
const home = new THREE.Vector3(...CAMERA.position);

function CameraRig({ getElapsed, reducedMotion }) {
  const drift = useRef(new THREE.Vector2());
  const mouse = useRef(new THREE.Vector2());
  const v = useMemo(() => ({ from: new THREE.Vector3(), to: new THREE.Vector3(), look: new THREE.Vector3(), end: new THREE.Vector3() }), []);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const move = (e) => mouse.current.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [reducedMotion]);

  useFrame(({ camera }, delta) => {
    const { zoom } = timelineAt(getElapsed());
    drift.current.lerp(mouse.current, 1 - Math.exp(-4 * Math.min(delta, 0.1)));
    const back = Math.max(1, FIT_ASPECT / camera.aspect);
    v.from.copy(home).sub(target).multiplyScalar(back).add(target);
    v.from.x += drift.current.x * DRIFT * (1 - zoom);
    v.from.y += drift.current.y * DRIFT * (1 - zoom);
    // Recalculated every frame, so resizing mid-zoom still ends edge to edge.
    const view = screenView(SCREEN, CAMERA.fov, camera.aspect);
    v.end.copy(screenCenter);
    v.end.y += view.y;
    v.to.copy(v.end);
    v.to.z += view.distance;
    camera.position.lerpVectors(v.from, v.to, zoom);
    camera.lookAt(v.look.lerpVectors(target, v.end, zoom));
  });
  return null;
}

function Lifecycle({ loaded, onReady, onFail }) {
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  // Removed on unmount: closing the scene also drops its context, which is not a failure.
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFail);
    return () => canvas.removeEventListener("webglcontextlost", onFail);
  }, [gl, onFail]);
  useFrame(() => {
    if (!loaded) return;
    frames.current += 1;
    if (frames.current === 2) onReady(); // the first frame has been drawn
  });
  return null;
}

const readView = () => ({ width: window.innerWidth, height: window.innerHeight, device: window.devicePixelRatio });

// The size of the window and how dense its display is, also after it changes.
function useWindowView() {
  const [view, setView] = useState(readView);
  useEffect(() => {
    const change = () => setView(readView());
    window.addEventListener("resize", change);
    return () => window.removeEventListener("resize", change);
  }, []);
  return view;
}

// Only mounted while idle, so quality never changes during the zoom.
function FrameGuard({ governor }) {
  useFrame((_, delta) => governor.sample(delta * 1000));
  return null;
}

// Loads the models for this time of day, and stops the downloads if the intro is skipped.
function useDesk(day, onFail) {
  const [desk, setDesk] = useState(null);
  useEffect(() => {
    const stop = new AbortController();
    let loaded;
    const time = day ? "day" : "night";
    Promise.allSettled([loadDesk(time, stop.signal), loadScreenArt(time, stop.signal), loadArm(time, stop.signal)]).then(([d, art, arm]) => {
      const dispose = () => [d, art, arm].forEach((r) => r.value?.dispose());
      const failed = d.reason ?? art.reason ?? arm.reason;
      if (failed || stop.signal.aborted) { dispose(); throw failed ?? stop.signal.reason; }
      loaded = { parts: d.value.parts, lamp: d.value.lamp, art: art.value, arm: arm.value, dispose };
      setDesk(loaded);
    }).catch(() => { if (!stop.signal.aborted) onFail(); });
    return () => { stop.abort(); loaded?.dispose(); };
  }, [day, onFail]);
  return desk;
}

export default function DeskScene({ getElapsed, started, frozen, reducedMotion, onReady, onStart, onTouch, onFail }) {
  const day = useMemo(() => isDaytime(new Date()), []);
  const [tier, setTier] = useState(() => firstTier(rendererName()));
  const view = useWindowView();
  const desk = useDesk(day, onFail);
  const [video, setVideo] = useState(null);
  const [governor] = useState(() => createGovernor(setTier, tier));
  return (
    <>
    {!reducedMotion && <video ref={setVideo} data-testid="switch-video" src="/assets/desk/video/kart.mp4" muted loop playsInline preload="auto" hidden aria-hidden="true" />}
    <Canvas
      frameloop={frozen ? "never" : "always"} // the desktop needs the time more
      dpr={pixelRatioFor(tier, view)}
      camera={{ fov: CAMERA.fov, near: 0.02, far: 10, position: CAMERA.position }}
      shadows="percentage"
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.AgXToneMapping, toneMappingExposure: EXPOSURE }}
      style={{ position: "absolute", inset: 0, pointerEvents: started ? "none" : "auto" }}
    >
      <color attach="background" args={["#000"]} />
      {desk && <Desk parts={desk.parts} lamp={desk.lamp} art={desk.art} day={day} getElapsed={getElapsed} started={started} still={reducedMotion} onStart={onStart} onTouch={onTouch} />}
      {desk && <Arm arm={desk.arm} parts={desk.parts} lamp={desk.lamp} day={day} getElapsed={getElapsed} />}
      {desk && video && <SwitchVideo part={desk.parts.switchScreen} video={video} day={day} getElapsed={getElapsed} />}
      <CameraRig getElapsed={getElapsed} reducedMotion={reducedMotion} />
      {!started && <FrameGuard governor={governor} />}
      <Lifecycle loaded={Boolean(desk)} onReady={onReady} onFail={onFail} />
    </Canvas>
    </>
  );
}
