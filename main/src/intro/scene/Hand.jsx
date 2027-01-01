import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { LAYOUT } from "./layout.js";
import { T } from "../timeline.js";

const [KX, KY, KZ] = LAYOUT.keyboard.position;
const TOUCH = [KX + 0.02, KY + LAYOUT.keyboard.size[1] / 2 + 0.008, KZ + 0.045]; // fingertip on the spacebar
const AWAY = [0.16, -0.12, 0.75]; // added to TOUCH: below and behind the camera's view
const smooth = (t) => t * t * (3 - 2 * t);

// 0 = out of view, 1 = finger on the key.
export function reachAt(ms) {
  if (ms <= 0 || ms >= T.handEnd) return 0;
  if (ms < T.press) return smooth(ms / T.press);
  if (ms < T.release) return 1;
  return 1 - smooth((ms - T.release) / (T.handEnd - T.release));
}

export default function Hand({ getElapsed }) {
  const group = useRef();
  useFrame(() => {
    const ms = getElapsed();
    const reach = reachAt(ms);
    const away = 1 - reach;
    const dip = ms >= T.press && ms < T.release ? -0.003 : 0;
    group.current.visible = reach > 0;
    group.current.position.set(TOUCH[0] + AWAY[0] * away, TOUCH[1] + AWAY[1] * away + dip + Math.sin(reach * Math.PI) * 0.05, TOUCH[2] + AWAY[2] * away);
  });
  return (
    <group ref={group} visible={false}>
      <group rotation={[0.25, 0.25, 0]}>
        <mesh position={[0, 0.008, 0.035]}>
          <boxGeometry args={[0.018, 0.016, 0.07]} />
          <meshStandardMaterial color="#d9a27e" roughness={0.7} />
        </mesh>
        <mesh position={[0.02, 0.014, 0.11]}>
          <boxGeometry args={[0.085, 0.028, 0.1]} />
          <meshStandardMaterial color="#d9a27e" roughness={0.7} />
        </mesh>
        <mesh position={[0.02, 0.014, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.048, 0.06, 0.38, 20]} />
          <meshStandardMaterial color="#1f2a44" roughness={1} />
        </mesh>
      </group>
    </group>
  );
}
