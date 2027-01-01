import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { chompAt, CHOMP_TIME, createGrowth, createReaction, REACTIONS } from "./reactions.js";
import { createReactiveMaterial } from "./reactiveMaterial.js";

const HOVER_LIGHT = 0.07; // how much brighter an object is under the pointer
const GLOWS = [[1.25, 0.72, 0.95], [0.72, 1.05, 1.3], [0.85, 1.25, 0.8], [1.3, 1.0, 0.62]]; // the cat lamp's colors, one per click
const AXES = { x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1) };

const meshOf = (object) => {
  let mesh;
  object.traverse((o) => { if (o.isMesh) mesh = o; });
  return mesh;
};

// Where the object stands: the outline of its lowest centimeter.
function footprint(mesh, box) {
  const foot = new THREE.Box3();
  const at = mesh.geometry.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i += 1) {
    p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
    if (p.y < box.min.y + 0.01) foot.expandByPoint(p);
  }
  return foot;
}

// Turns the spring's number into a place for the whole object.
function place(matrix, { kind, axis, size }, value, box, foot, v) {
  matrix.identity();
  if (kind === "squash") {
    const mid = box.getCenter(v.pivot).setY(box.min.y);
    const wide = 1 + value * size * 0.55;
    v.turn.makeScale(wide, 1 - value * size, wide);
  } else if (kind === "slide") {
    matrix.makeTranslation(value * size, 0, 0);
    return;
  } else if (kind === "swing") {
    box.getCenter(v.pivot).setY(box.max.y);
    v.turn.makeRotationAxis(AXES[axis], value * size);
  } else { // rock: it tips over one edge of its foot, then over the other
    foot.getCenter(v.pivot).setY(foot.min.y);
    const side = axis === "x" ? "z" : "x";
    v.pivot[side] = (axis === "x") === value > 0 ? foot.max[side] : foot.min[side];
    v.turn.makeRotationAxis(AXES[axis], value * size);
  }
  matrix.makeTranslation(v.pivot).multiply(v.turn).multiply(v.back.makeTranslation(-v.pivot.x, -v.pivot.y, -v.pivot.z));
}

// One object that answers the pointer: it lights up a little and moves as its material would.
export default function Reactive({ name, parts, lamp, focus, active, still, onTouch }) {
  const gl = useThree((s) => s.gl);
  const config = REACTIONS[name];
  const group = useRef();
  const over = useRef(false);
  const light = useRef(0);
  const glow = useRef({ left: 0, next: 0, color: new THREE.Color(1, 1, 1) });
  const reaction = useMemo(() => createReaction(name), [name]);
  const growth = useMemo(() => (config.extra === "grow" ? createGrowth() : null), [config]);
  const bite = useRef({ ms: CHOMP_TIME, from: 0 });

  const made = useMemo(() => {
    const mesh = meshOf(parts[name]);
    const box = new THREE.Box3().setFromObject(parts[name]);
    const held = box.clone();
    if (name === "piranha") held.min.y += (box.max.y - box.min.y) * 0.3; // the pot stays where it is
    const source = mesh.material;
    return { mesh, source, box, foot: footprint(mesh, box), ...createReactiveMaterial(source, config, held, source.onBeforeCompile) };
  }, [parts, name, config]);

  useEffect(() => {
    made.mesh.material = made.material;
    return () => { made.mesh.material = made.source; made.material.dispose(); };
  }, [made]);

  const hover = (on) => {
    over.current = on;
    if (on && config.switches) lamp.prepare();
    if (on) focus.look(name); else focus.leave(name);
    reaction.hover(on && !still);
    gl.domElement.style.cursor = on ? "pointer" : "";
  };
  useEffect(() => { if (!active) hover(false); }); // the pointer no longer counts once the intro plays

  const v = useMemo(() => ({ pivot: new THREE.Vector3(), turn: new THREE.Matrix4(), back: new THREE.Matrix4() }), []);
  useFrame((_, delta) => {
    const { uniforms, box, foot } = made;
    light.current += ((over.current ? 1 : 0) - light.current) * (1 - Math.exp(-12 * Math.min(delta, 0.1)));
    uniforms.bright.value = 1 + HOVER_LIGHT * light.current;
    if (glow.current.left > 0) {
      glow.current.left = Math.max(0, glow.current.left - delta / 2.6);
      const k = Math.sin(Math.PI * Math.min(1, (1 - glow.current.left) * 1.15 + 0.0001)) ** 1.2;
      uniforms.tint.value.setRGB(1, 1, 1).lerp(glow.current.color, glow.current.left > 0 ? Math.max(0, k) : 0);
    }
    if (growth?.moving()) {
      growth.step(delta);
      uniforms.extra.value = growth.value();
    }
    if (bite.current.ms < CHOMP_TIME) {
      bite.current.ms += Math.min(delta, 0.05) * 1000;
      uniforms.extra.value = chompAt(bite.current.ms, bite.current.from);
    }
    if (!reaction.moving()) return;
    reaction.step(delta);
    uniforms.move.value = reaction.value();
    if (["bend", "ripple", "curl"].includes(config.kind)) return;
    place(group.current.matrix, config, reaction.value(), box, foot, v);
    group.current.matrixWorldNeedsUpdate = true;
  });

  const click = (e) => {
    e.stopPropagation();
    if (!still) {
      reaction.click();
      growth?.click();
      if (config.extra === "chomp") bite.current = { ms: 0, from: made.uniforms.extra.value };
    }
    if (name === "cat") {
      glow.current.color.setRGB(...GLOWS[glow.current.next % GLOWS.length]);
      glow.current.next += 1;
      glow.current.left = 1;
    }
    if (config.switches) lamp.toggle();
    onTouch?.(config.sound);
  };

  return (
    <group
      ref={group}
      matrixAutoUpdate={false}
      onPointerOver={(e) => { e.stopPropagation(); hover(true); }}
      onPointerOut={() => hover(false)}
      onClick={click}
    >
      <primitive object={parts[name]} />
      {config.with?.map((other) => <primitive key={other} object={parts[other]} />)}
    </group>
  );
}
