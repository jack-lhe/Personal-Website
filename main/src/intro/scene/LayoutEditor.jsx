import React, { useEffect, useState } from "react";
import { useThree } from "@react-three/fiber";
import { Html, TransformControls } from "@react-three/drei";
import { LAYOUT } from "./layout.js";

const round = (v) => v.map((n) => Math.round(n * 1000) / 1000);

// Development only (/?edit): click a prop, W to move, E to rotate, then copy.
export default function LayoutEditor() {
  const { scene, gl, camera, raycaster } = useThree();
  const [picked, setPicked] = useState(null);
  const [mode, setMode] = useState("translate");

  useEffect(() => {
    const canvas = gl.domElement;
    const pick = (e) => {
      const box = canvas.getBoundingClientRect();
      raycaster.setFromCamera({ x: ((e.clientX - box.left) / box.width) * 2 - 1, y: 1 - ((e.clientY - box.top) / box.height) * 2 }, camera);
      const props = Object.keys(LAYOUT).map((id) => scene.getObjectByName(id)).filter(Boolean);
      let hit = raycaster.intersectObjects(props, true)[0]?.object;
      while (hit && !LAYOUT[hit.name]) hit = hit.parent;
      if (hit) setPicked(hit);
    };
    const key = (e) => {
      if (e.key === "w") setMode("translate");
      if (e.key === "e") setMode("rotate");
    };
    canvas.addEventListener("dblclick", pick);
    window.addEventListener("keydown", key);
    return () => { canvas.removeEventListener("dblclick", pick); window.removeEventListener("keydown", key); };
  }, [scene, gl, camera, raycaster]);

  const copy = () => {
    const out = {};
    for (const id of Object.keys(LAYOUT)) {
      const o = scene.getObjectByName(id);
      if (o) out[id] = { position: round(o.position.toArray()), rotation: round(o.rotation.toArray().slice(0, 3)) };
    }
    navigator.clipboard.writeText(JSON.stringify(out, null, 2));
  };

  return (
    <>
      {picked && <TransformControls object={picked} mode={mode} size={0.6} />}
      <Html fullscreen zIndexRange={[10, 10]} style={{ pointerEvents: "none" }}>
        <div style={{ position: "absolute", top: 10, left: 10, pointerEvents: "auto", padding: 10, background: "#000c", color: "#fff", font: "14px sans-serif" }}>
          Double-click a prop. W = move, E = rotate. {picked ? `Selected: ${picked.name}` : ""}{" "}
          <button type="button" onClick={copy}>Copy layout</button>
        </div>
      </Html>
    </>
  );
}
