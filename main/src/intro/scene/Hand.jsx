import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { TOUCH } from "./parts.js";
import { T } from "../timeline.js";

const AWAY = [0.3, -0.2, 0.62]; // added to TOUCH: below and behind the camera's view
const TAP = 110; // ms the finger takes to go down or up
const KEY_TRAVEL = 0.003;
const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => t * t * (3 - 2 * t);

// reach: 0 = out of view, 1 = over the key. lift: 1 = finger raised, 0 = finger down.
export function handAt(ms) {
  if (ms <= 0 || ms >= T.handEnd) return { reach: 0, lift: 1 };
  const arrive = T.press - TAP * 1.6;
  const reach = ms < T.press ? smooth(clamp(ms / arrive)) : 1 - smooth(clamp((ms - T.release - TAP * 0.5) / (T.handEnd - T.release - TAP * 0.5)));
  const lift = ms < T.press ? 1 - smooth(clamp((ms - T.press + TAP) / TAP)) : smooth(clamp((ms - T.release) / TAP));
  return { reach, lift };
}

// A soft dark spot, since the light baked into the desk does not know about the hand.
function useShadow() {
  const shadow = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const g = canvas.getContext("2d");
    const spot = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    spot.addColorStop(0, "rgba(20,8,2,.75)");
    spot.addColorStop(0.5, "rgba(20,8,2,.38)");
    spot.addColorStop(1, "rgba(20,8,2,0)");
    g.fillStyle = spot;
    g.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => shadow.dispose(), [shadow]);
  return shadow;
}

export default function Hand({ model, getElapsed }) {
  const group = useRef();
  const shade = useRef();
  const shadow = useShadow();
  const warmUp = useRef(2);
  const mesh = useMemo(() => {
    let found;
    model.traverse((o) => { if (o.isMesh) { found = o; o.frustumCulled = false; } });
    return found;
  }, [model]);

  useFrame(() => {
    const { reach, lift } = handAt(getElapsed());
    const away = 1 - reach;
    // Drawn twice while the page is still black, so the graphics card has it ready
    // and the first real frame does not stutter.
    const warming = warmUp.current > 0;
    if (warming) warmUp.current -= 1;
    group.current.visible = reach > 0 || warming;
    shade.current.visible = reach > 0 || warming;
    if (!reach && !warming) return;
    mesh.morphTargetInfluences[0] = lift;
    group.current.position.set(
      TOUCH[0] + AWAY[0] * away,
      TOUCH[1] + AWAY[1] * away - (1 - lift) * KEY_TRAVEL + Math.sin(reach * Math.PI) * 0.05,
      TOUCH[2] + AWAY[2] * away,
    );
    shade.current.material.opacity = reach ** 3;
    shade.current.position.x = TOUCH[0] + 0.03 + away * 0.2;
  });

  return (
    <>
      <mesh ref={shade} visible={false} position={[TOUCH[0], TOUCH[1] + 0.0015, TOUCH[2] - 0.015]} rotation={[-Math.PI / 2 + 0.055, 0, 0]}>
        <planeGeometry args={[0.24, 0.13]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={group} visible={false}><primitive object={model} /></group>
    </>
  );
}
