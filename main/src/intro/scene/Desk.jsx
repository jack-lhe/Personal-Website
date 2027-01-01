import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { SHEETS, PARTS, SCREEN } from "./parts.js";
import { createScreen } from "./screenTexture.js";
import Reactive from "./Reactive.jsx";
import { keyDropAt, REACTIONS } from "./reactions.js";
import { createTube } from "./tubeMaterial.js";
import { addScreenGlow, setScreenGlow } from "./screenGlow.js";
import { addSwitchLight } from "./switchLight.js";
import { timelineAt } from "../timeline.js";
import { screenAt } from "../win95.js";
import { powerAt, screenLight, tubeAt } from "../tube.js";
import { createPowerLight } from "./powerLight.js";
import { createFocus, createWallBlur } from "./wallBlur.js";

const COMPUTER = ["computer", "keyboard", "spacebar", "screen"]; // clicking any of these starts the intro
const TOUCHED = Object.keys(REACTIONS);
const WITH_OTHERS = TOUCHED.flatMap((name) => REACTIONS[name].with ?? []);
const SCENERY = SHEETS.flatMap((s) => PARTS[s]).filter((name) => ![...COMPUTER, ...TOUCHED, ...WITH_OTHERS].includes(name));

// The picture on the curved glass: the same surface, mapped straight from the front.
function useLitScreen(glass, art, day) {
  const lit = useMemo(() => {
    const screen = createScreen(art);
    let source;
    glass.traverse((o) => { if (o.isMesh) source = o; });
    const geometry = source.geometry.clone().applyMatrix4(source.matrixWorld);
    const at = geometry.attributes.position;
    const uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i += 1) {
      uv[i * 2] = (at.getX(i) - SCREEN.center[0]) / SCREEN.width + 0.5;
      uv[i * 2 + 1] = (at.getY(i) - SCREEN.center[1]) / SCREEN.height + 0.5;
    }
    geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return { screen, geometry, tube: createTube(screen, art.mirror, day) };
  }, [glass, art, day]);
  useEffect(() => () => {
    lit.screen.dispose();
    lit.geometry.dispose();
    lit.tube.material.dispose();
  }, [lit]);
  return lit;
}

// Surfaces the lit screen can brighten. Each sheet shares one material.
const LIT_BY_SCREEN = ["room", "computer", "mug"];
const LIT_BY_SWITCH = ["room", "mug"];

function useGlow(parts) {
  useMemo(() => {
    LIT_BY_SCREEN.forEach((name) => {
      let material;
      parts[name].traverse((o) => { if (o.isMesh) material = o.material; });
      addScreenGlow(material);
      if (LIT_BY_SWITCH.includes(name)) addSwitchLight(material);
    });
  }, [parts]);
}

export default function Desk({ parts, lamp, art, day, soft, getElapsed, started, still, onStart, onTouch }) {
  const gl = useThree((s) => s.gl);
  const lit = useLitScreen(parts.screen, art, day);
  useGlow(parts);
  const power = useMemo(createPowerLight, []);
  useEffect(() => power.dispose, [power]);
  const focus = useMemo(createFocus, []);
  const blur = useMemo(() => createWallBlur(parts), [parts]);
  useEffect(() => blur.dispose, [blur]);
  const keyUp = useMemo(() => parts.spacebar.position.y, [parts]);

  useFrame(({ gl }, delta) => {
    lamp.step(delta, (texture) => gl.initTexture(texture));
    focus.step(delta);
    blur.set(soft ? 1 - focus.wall() : 0);
    const ms = getElapsed();
    const now = timelineAt(ms);
    const shown = screenAt(ms, still);
    lit.screen.draw(shown);
    lit.tube.update({ pointer: shown.pointer, tube: tubeAt(ms, still), zoom: now.zoom, ms, still, exact: gl.getPixelRatio() === window.devicePixelRatio });
    setScreenGlow(screenLight(ms, still));
    power.set(powerAt(ms));
    parts.spacebar.position.y = keyUp - keyDropAt(ms);
  });

  return (
    <>
      <primitive object={blur.mesh} />
      {SCENERY.map((name) => <primitive key={name} object={parts[name]} />)}
      {TOUCHED.map((name) => <Reactive key={name} name={name} parts={parts} lamp={lamp} focus={focus} active={!started} still={still} onTouch={onTouch} />)}
      <group
        onClick={(e) => { e.stopPropagation(); onStart(); }}
        onPointerOver={(e) => { e.stopPropagation(); gl.domElement.style.cursor = "pointer"; }}
        onPointerOut={() => { gl.domElement.style.cursor = ""; }}
      >
        {COMPUTER.map((name) => <primitive key={name} object={parts[name]} />)}
        <mesh geometry={lit.geometry} material={lit.tube.material} position={[0, 0, 0.0004]} />
        <primitive object={power.mesh} />
      </group>
    </>
  );
}
