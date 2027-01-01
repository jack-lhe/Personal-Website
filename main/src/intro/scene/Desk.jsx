import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SHEETS, PARTS, SCREEN } from "./parts.js";
import { createScreen } from "./screenTexture.js";
import { createTube } from "./tubeMaterial.js";
import { addScreenGlow, setScreenGlow } from "./screenGlow.js";
import { timelineAt } from "../timeline.js";
import { screenAt } from "../win95.js";
import { screenLight, tubeAt } from "../tube.js";

const KEY_TRAVEL = 0.003;
const COMPUTER = ["computer", "keyboard", "spacebar", "screen"]; // clicking any of these starts the intro
const SCENERY = SHEETS.flatMap((s) => PARTS[s]).filter((name) => !COMPUTER.includes(name) && name !== "hand");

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
    return { screen, geometry, tube: createTube(screen, day) };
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

function useGlow(parts) {
  useMemo(() => {
    LIT_BY_SCREEN.forEach((name) => {
      let material;
      parts[name].traverse((o) => { if (o.isMesh) material = o.material; });
      addScreenGlow(material);
    });
  }, [parts]);
}

export default function Desk({ parts, art, day, getElapsed, still, onStart }) {
  const lit = useLitScreen(parts.screen, art, day);
  useGlow(parts);
  const keyUp = useMemo(() => parts.spacebar.position.y, [parts]);

  useFrame(({ gl }) => {
    const ms = getElapsed();
    const now = timelineAt(ms);
    const shown = screenAt(ms, still);
    lit.screen.draw(shown);
    lit.tube.update({ pointer: shown.pointer, tube: tubeAt(ms, still), zoom: now.zoom, ms, still, exact: gl.getPixelRatio() === window.devicePixelRatio });
    setScreenGlow(screenLight(ms, still));
    parts.spacebar.position.y = keyUp - (now.pressed ? KEY_TRAVEL : 0);
  });

  return (
    <>
      {SCENERY.map((name) => <primitive key={name} object={parts[name]} />)}
      <group onClick={(e) => { e.stopPropagation(); onStart(); }}>
        {COMPUTER.map((name) => <primitive key={name} object={parts[name]} />)}
        <mesh geometry={lit.geometry} material={lit.tube.material} position={[0, 0, 0.0004]} />
      </group>
    </>
  );
}
