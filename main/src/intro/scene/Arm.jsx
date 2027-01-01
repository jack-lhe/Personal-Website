import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { T } from "../timeline.js";

const CATCHERS = ["room", "keyboard", "spacebar", "computer", "mouse"]; // what the arm's shadow can fall on
const SHADE = { day: 0.62, night: 0.4 };
const LOST = { day: 0, night: 0.75 }; // how much of that shadow goes with the desk lamp; by day the sun makes it

// The room is never lit here, so its models come without surface directions; shadows need them.
function withNormals(source) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(source.index);
  geometry.setAttribute("position", source.attributes.position);
  geometry.computeVertexNormals();
  return geometry;
}

// The light baked into the room does not know about the arm, so the same
// surfaces are drawn once more with nothing on them but its shadow.
function useShadowCatchers(parts, time) {
  const catchers = useMemo(() => {
    const material = new THREE.ShadowMaterial({
      color: 0x1a0a04, opacity: SHADE[time], depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const meshes = CATCHERS.flatMap((name) => {
      const found = [];
      parts[name].traverse((o) => {
        if (!o.isMesh) return;
        const copy = new THREE.Mesh(withNormals(o.geometry), material);
        o.updateWorldMatrix(true, false);
        copy.applyMatrix4(o.matrixWorld);
        copy.receiveShadow = true;
        found.push(copy);
      });
      return found;
    });
    return { material, meshes };
  }, [parts, time]);
  useEffect(() => () => {
    catchers.material.dispose();
    catchers.meshes.forEach((m) => m.geometry.dispose());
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
    if (here) arm.pose(ms);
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
