import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { LAYOUT, SHELF, WALL_Z } from "./layout.js";
import { labelTexture, pinboardTexture } from "./labelTexture.js";

// Gray-version look: main color, name, and shape of each prop.
const LOOK = {
  mouse: ["mouse", "#e8e6df"], cat: ["cat", "#f4efe6", "cylinder"],
  piranha: ["piranha plant", "#3f9a45", "cylinder"], piranhaCard: ["card", "#d8d4cc"], switch2: ["Switch 2", "#1d1e22"],
  mug: ["BU mug", "#1b1a1a", "cylinder"], redbull: ["Red Bull", "#2b4fa2", "cylinder"], ps2: ["PS2", "#15161b"],
  controller: ["controller", "#22232a"], arduino: ["Arduino", "#00878f"], sapling: ["sapling", "#5c9a4b", "cylinder"],
  hoodie: ["BU hoodie", "#1f2a44"], claudePoster: ["Claude poster", "#d97757"], gt4Poster: ["Gran Turismo 4", "#3b4a63"],
  figmaFlag: ["Figma flag", "#a259ff"], frameFriends: ["friends", "#6b4a2f"], frameSunset: ["sunset", "#6b4a2f"],
  frameDinner: ["dinner", "#6b4a2f"], frameCat: ["cat photo", "#6b4a2f"],
  pinboard: ["pin board", "#6b3f22"], printBostonHacks: ["BostonHacks", "#f2efe8"], printRedHat: ["Red Hat", "#f2efe8"],
};
const PHOTO = {
  frameFriends: "friends", frameSunset: "sunset", frameDinner: "dinner", frameCat: "cat",
  printBostonHacks: "bostonhacks", printRedHat: "redhat",
};

// The photos are not in the repo yet, so a missing file leaves the label showing.
function usePhoto(name) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    if (!name) return undefined;
    let alive = true;
    let loaded = null;
    new THREE.TextureLoader().load(`/assets/desk/photos/${name}.jpg`, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      if (!alive) { t.dispose(); return; }
      loaded = t;
      setPhoto(t);
    }, undefined, () => {});
    return () => { alive = false; loaded?.dispose(); };
  }, [name]);
  return photo;
}

function GrayProp({ id, place }) {
  const [text, color, shape = "box"] = LOOK[id];
  const [w, h, d] = place.size;
  const label = useMemo(
    () => (id === "pinboard" ? pinboardTexture() : labelTexture(text, color, w / Math.max(h, 0.02))),
    [id, text, color, w, h],
  );
  useEffect(() => () => label.dispose(), [label]);
  const photo = usePhoto(PHOTO[id]);
  const border = id.startsWith("frame") ? 0.88 : 0.94;
  return (
    <group name={id} position={place.position} rotation={place.rotation}>
      <mesh>
        {shape === "cylinder" ? <cylinderGeometry args={[w / 2, w / 2, h, 24]} /> : <boxGeometry args={[w, h, d]} />}
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0, (shape === "cylinder" ? Math.max(w, d) : d) / 2 + 0.0015]}>
        <planeGeometry args={photo ? [w * border, h * border] : id === "pinboard" ? [w, h] : [w * 0.92, Math.max(h * 0.92, 0.012)]} />
        <meshStandardMaterial key={photo ? "photo" : "label"} map={photo ?? label} roughness={0.7} />
      </mesh>
    </group>
  );
}

// Thin like the real lamp, so it does not hide the shelf behind it.
function GrayLamp() {
  const { position, size: [w, h], rotation } = LAYOUT.lamp;
  const dark = <meshStandardMaterial color="#26262a" roughness={0.5} />;
  return (
    <group name="lamp" position={position} rotation={rotation}>
      <mesh position={[0, 0.01 - h / 2, 0]}><cylinderGeometry args={[w * 0.38, w * 0.4, 0.02, 24]} />{dark}</mesh>
      <mesh position={[0, -0.01, 0]}><cylinderGeometry args={[0.005, 0.005, h * 0.9, 8]} />{dark}</mesh>
      <mesh position={[0.05, h / 2 - 0.04, 0.03]} rotation={[0.2, 0, 0.5]}><coneGeometry args={[0.06, 0.1, 24, 1, true]} /><meshStandardMaterial color="#26262a" side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

function Room({ day }) {
  return (
    <group>
      <mesh position={[0, 0.8, WALL_Z - 0.01]}>
        <planeGeometry args={[6, 3]} />
        <meshStandardMaterial color={day ? "#d8b98a" : "#7c7488"} roughness={1} />
      </mesh>
      <mesh position={[0, -0.02, 0.1]}>
        <boxGeometry args={[6, 0.04, 1.2]} />
        <meshStandardMaterial color="#6b3a22" roughness={0.6} />
      </mesh>
      {SHELF.spans.map(([from, to]) => (
        <mesh key={from} position={[(from + to) / 2, SHELF.y - 0.01, WALL_Z + SHELF.depth / 2]}>
          <boxGeometry args={[to - from, 0.02, SHELF.depth]} />
          <meshStandardMaterial color="#8a5533" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

export default function Props({ day }) {
  return (
    <>
      <Room day={day} />
      <GrayLamp />
      {Object.keys(LOOK).map((id) => <GrayProp key={id} id={id} place={LAYOUT[id]} />)}
    </>
  );
}
