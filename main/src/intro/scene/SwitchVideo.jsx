import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { timelineAt } from "../timeline.js";

// The game running on the Switch. The still picture baked into the model stays until the
// video has a frame to show, and comes back if the video cannot be loaded.
const LEVEL = { day: 0.8, night: 0.64 }; // as bright as a real screen in this room, and never brighter than the computer

export default function SwitchVideo({ part, video, day, getElapsed }) {
  const mesh = useMemo(() => {
    let found;
    part.traverse((o) => { if (o.isMesh) found = o; });
    return found;
  }, [part]);

  useEffect(() => {
    const still = { material: mesh.material, geometry: mesh.geometry };
    const geometry = fitPicture(mesh.geometry.clone());
    const map = new THREE.VideoTexture(video);
    map.colorSpace = THREE.SRGBColorSpace;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true; // the screen is small from here, so it would sparkle without them
    map.anisotropy = 8;
    const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
    material.color.setScalar(LEVEL[day ? "day" : "night"] ** 2.2);
    const show = () => { mesh.geometry = geometry; mesh.material = material; };
    if (video.readyState >= 2) show();
    else video.addEventListener("loadeddata", show, { once: true });
    video.play().catch(() => {}); // a blocked video simply leaves the still picture
    return () => {
      video.removeEventListener("loadeddata", show);
      video.pause();
      Object.assign(mesh, still);
      geometry.dispose();
      map.dispose();
      material.dispose();
    };
  }, [mesh, video, day]);

  useFrame(() => {
    if (!video.paused && timelineAt(getElapsed()).zoom > 0.35) video.pause(); // out of sight from here
  });
  return null;
}

// Stretches the picture over the flat screen, whatever way the model is turned.
function fitPicture(geometry) {
  const at = geometry.attributes.position;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const size = max.clone().sub(min);
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) {
    uv[i * 2] = (at.getX(i) - min.x) / size.x;
    uv[i * 2 + 1] = (at.getY(i) - min.y) / size.y;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
}
