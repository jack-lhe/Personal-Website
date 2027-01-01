import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { LAYOUT, SCREEN } from "./layout.js";
import { labelTexture } from "./labelTexture.js";
import { createScreen } from "./screenTexture.js";
import { timelineAt } from "../timeline.js";

const WHITE = "#eeebe3";
const KEY_TRAVEL = 0.003;

export default function Computer({ getElapsed, onStart }) {
  const { position, size } = LAYOUT.computer;
  const keyboard = LAYOUT.keyboard;
  const screen = useMemo(createScreen, []);
  const badge = useMemo(() => labelTexture("JBM", WHITE, 2), []);
  useEffect(() => () => { screen.texture.dispose(); badge.dispose(); }, [screen, badge]);
  const spacebar = useRef();
  const keyTop = keyboard.size[1] / 2 + 0.004;

  useFrame(() => {
    const now = timelineAt(getElapsed());
    screen.draw(now);
    spacebar.current.position.y = keyTop - (now.pressed ? KEY_TRAVEL : 0);
  });

  return (
    <group onClick={(e) => { e.stopPropagation(); onStart(); }}>
      <mesh name="computer" position={position}>
        <boxGeometry args={size} />
        <meshStandardMaterial color={WHITE} roughness={0.6} />
      </mesh>
      <mesh position={[SCREEN.center[0], SCREEN.center[1], SCREEN.center[2] - 0.0005]}>
        <planeGeometry args={[SCREEN.width + 0.016, SCREEN.height + 0.016]} />
        <meshStandardMaterial color="#b9b5aa" roughness={0.8} />
      </mesh>
      <mesh position={SCREEN.center}>
        <planeGeometry args={[SCREEN.width, SCREEN.height]} />
        <meshBasicMaterial map={screen.texture} toneMapped={false} />
      </mesh>
      <mesh position={[-0.075, 0.085, SCREEN.center[2]]}>
        <planeGeometry args={[0.05, 0.025]} />
        <meshStandardMaterial map={badge} roughness={0.6} />
      </mesh>
      <group name="keyboard" position={keyboard.position} rotation={keyboard.rotation}>
        <mesh>
          <boxGeometry args={keyboard.size} />
          <meshStandardMaterial color={WHITE} roughness={0.7} />
        </mesh>
        <mesh ref={spacebar} position={[0, keyTop, 0.045]}>
          <boxGeometry args={[0.13, 0.008, 0.018]} />
          <meshStandardMaterial color="#d3cfc4" roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}
