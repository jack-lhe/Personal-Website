import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { SHEETS, PARTS, SCREEN } from "./parts.js";
import { createScreen } from "./screenTexture.js";
import { timelineAt } from "../timeline.js";

const KEY_TRAVEL = 0.003;
const COMPUTER = ["computer", "keyboard", "spacebar", "screen"]; // clicking any of these starts the intro
const SCENERY = SHEETS.flatMap((s) => PARTS[s]).filter((name) => !COMPUTER.includes(name) && name !== "hand");

// The picture on the curved glass: the same surface, mapped straight from the front.
function useLitScreen(glass) {
  const lit = useMemo(() => {
    const screen = createScreen();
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
    const material = new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false, transparent: true, opacity: 0 });
    return { screen, geometry, material };
  }, [glass]);
  useEffect(() => () => {
    lit.screen.texture.dispose();
    lit.geometry.dispose();
    lit.material.dispose();
  }, [lit]);
  return lit;
}

export default function Desk({ parts, getElapsed, onStart }) {
  const lit = useLitScreen(parts.screen);
  const keyUp = useMemo(() => parts.spacebar.position.y, [parts]);

  useFrame(() => {
    const now = timelineAt(getElapsed());
    lit.screen.draw(now);
    // Off: only the dark glass shows. On: the picture covers it, reflections last.
    lit.material.opacity = now.boot > 0 ? Math.min(1, 0.9 + now.zoom) : 0;
    parts.spacebar.position.y = keyUp - (now.pressed ? KEY_TRAVEL : 0);
  });

  return (
    <>
      {SCENERY.map((name) => <primitive key={name} object={parts[name]} />)}
      <group onClick={(e) => { e.stopPropagation(); onStart(); }}>
        {COMPUTER.map((name) => <primitive key={name} object={parts[name]} />)}
        <mesh geometry={lit.geometry} material={lit.material} position={[0, 0, 0.0004]} />
      </group>
    </>
  );
}
