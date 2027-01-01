import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { T } from "../timeline.js";
import { createCatchers } from "./shadowCatchers.js";

const CATCHERS = ["room", "keyboard", "spacebar", "computer", "mouse"]; // what the arm's shadow can fall on
const SHADE = { day: 0.62, night: 0.4 };
const LOST = { day: 0, night: 0.75 }; // how much of that shadow goes with the desk lamp; by day the sun makes it

function useShadowCatchers(parts, time) {
  const catchers = useMemo(() => {
    const material = new THREE.ShadowMaterial({
      color: 0x1a0a04, opacity: SHADE[time], depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6, // no slope factor: it would pull upright key sides in front of the hand
    });
    return { material, ...createCatchers(parts, CATCHERS, material) };
  }, [parts, time]);
  useEffect(() => () => {
    catchers.material.dispose();
    catchers.dispose();
  }, [catchers]);
  return catchers;
}

export default function Arm({ arm, parts, lamp, day, getElapsed }) {
  const group = useRef();
  const time = day ? "day" : "night";
  const catchers = useShadowCatchers(parts, time);
  const warmUp = useRef(3);

  useFrame(({ gl }) => {
    const ms = getElapsed();
    // Drawn a few times while the page is still black, so the graphics card has
    // everything ready and the first real frame does not stutter.
    const warming = warmUp.current > 0;
    if (warming) warmUp.current -= 1;
    const here = ms > 0 && ms < T.handEnd;
    group.current.visible = here || warming;
    gl.shadowMap.autoUpdate = group.current.visible;
    if (here) {
      arm.dim(lamp.off.value);
      catchers.material.opacity = SHADE[time] * (1 - LOST[time] * lamp.off.value);
    }
    if (here) { arm.pose(ms); catchers.follow(); }
    else if (warming) arm.pose(T.press);
  });

  return (
    <group ref={group} visible={false}>
      <primitive object={arm.object} />
      {arm.lights.map((light) => <primitive key={light.uuid} object={light} />)}
      {catchers.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />)}
    </group>
  );
}
