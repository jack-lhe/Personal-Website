import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import Computer from "./Computer.jsx";
import Hand from "./Hand.jsx";
import Props from "./Props.jsx";
import { CAMERA, SCREEN } from "./layout.js";
import { timelineAt, coverDistance } from "../timeline.js";
import { createGovernor, pixelRatioFor } from "../frameGovernor.js";
import { isDaytime } from "../../dayNight.js";

// The build drops this branch, so visitors never download the editor.
const LayoutEditor = import.meta.env.DEV && new URLSearchParams(window.location.search).has("edit")
  ? lazy(() => import("./LayoutEditor.jsx"))
  : null;

const DRIFT = LayoutEditor ? 0 : 0.02; // meters the camera follows the mouse
const FIT_ASPECT = 1.6; // narrower windows step back so the desk still fits

const screenCenter = new THREE.Vector3(...SCREEN.center);
const target = new THREE.Vector3(...CAMERA.target);
const home = new THREE.Vector3(...CAMERA.position);

function CameraRig({ getElapsed, reducedMotion }) {
  const drift = useRef(new THREE.Vector2());
  const mouse = useRef(new THREE.Vector2());
  const v = useMemo(() => ({ from: new THREE.Vector3(), to: new THREE.Vector3(), look: new THREE.Vector3() }), []);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const move = (e) => mouse.current.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
    window.addEventListener("pointermove", move);
    return () => window.removeEventListener("pointermove", move);
  }, [reducedMotion]);

  useFrame(({ camera }, delta) => {
    const zoom = reducedMotion ? 0 : timelineAt(getElapsed()).zoom;
    drift.current.lerp(mouse.current, 1 - Math.exp(-4 * Math.min(delta, 0.1)));
    const back = Math.max(1, FIT_ASPECT / camera.aspect);
    v.from.copy(home).sub(target).multiplyScalar(back).add(target);
    v.from.x += drift.current.x * DRIFT * (1 - zoom);
    v.from.y += drift.current.y * DRIFT * (1 - zoom);
    // Recalculated every frame, so resizing mid-zoom still ends edge to edge.
    v.to.copy(screenCenter);
    v.to.z += coverDistance(SCREEN.width, SCREEN.height, CAMERA.fov, camera.aspect) * 0.98;
    camera.position.lerpVectors(v.from, v.to, zoom);
    camera.lookAt(v.look.lerpVectors(target, screenCenter, zoom));
  });
  return null;
}

function Lifecycle({ onReady, onFail }) {
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  // Removed on unmount: closing the scene also drops its context, which is not a failure.
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onFail);
    return () => canvas.removeEventListener("webglcontextlost", onFail);
  }, [gl, onFail]);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 2) onReady(); // the first frame has been drawn
  });
  return null;
}

// Only mounted while idle, so quality never changes during the zoom.
function FrameGuard({ governor }) {
  useFrame((_, delta) => governor.sample(delta * 1000));
  return null;
}

function Lights({ day }) {
  return day ? (
    <>
      <hemisphereLight args={["#ffe9cc", "#6b4a35", 1.1]} />
      <directionalLight color="#ffc27a" intensity={2.6} position={[2, 1.6, 1.4]} />
    </>
  ) : (
    <>
      <hemisphereLight args={["#6f7fb8", "#2a2030", 0.7]} />
      <pointLight color="#ffb066" intensity={0.9} distance={3} decay={2} position={[-0.3, 0.42, 0.15]} />
    </>
  );
}

export default function DeskScene({ getElapsed, started, reducedMotion, onReady, onStart, onFail }) {
  const day = useMemo(() => isDaytime(new Date()), []);
  const [tier, setTier] = useState(0);
  const [governor] = useState(() => createGovernor(setTier));
  return (
    <Canvas
      dpr={pixelRatioFor(tier)}
      camera={{ fov: CAMERA.fov, near: 0.02, far: 10, position: CAMERA.position }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      style={{ position: "absolute", inset: 0, pointerEvents: started ? "none" : "auto" }}
    >
      <color attach="background" args={["#000"]} />
      <Lights day={day} />
      <Props day={day} />
      <Computer getElapsed={getElapsed} onStart={onStart} />
      <Hand getElapsed={getElapsed} />
      <CameraRig getElapsed={getElapsed} reducedMotion={reducedMotion} />
      {!started && <FrameGuard governor={governor} />}
      {LayoutEditor && <Suspense fallback={null}><LayoutEditor /></Suspense>}
      <Lifecycle onReady={onReady} onFail={onFail} />
    </Canvas>
  );
}
