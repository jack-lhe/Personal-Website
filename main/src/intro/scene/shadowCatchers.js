import * as THREE from "three";

// The room is never lit here, so its models come without surface directions; shadows need them.
function withNormals(source) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(source.index);
  geometry.setAttribute("position", source.attributes.position);
  geometry.computeVertexNormals();
  return geometry;
}

// The light baked into the room does not know about the arm, so the surfaces named
// here are drawn once more with nothing on them but its shadow. They follow the
// originals: the spacebar goes down, and its shadow must not stay behind on the fingertip.
export function createCatchers(parts, names, material) {
  const pairs = [];
  for (const name of names) {
    parts[name].traverse((source) => {
      if (!source.isMesh) return;
      const mesh = new THREE.Mesh(withNormals(source.geometry), material);
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = true;
      pairs.push([source, mesh]);
    });
  }
  const follow = () => pairs.forEach(([source, mesh]) => {
    source.updateWorldMatrix(true, false);
    mesh.matrix.copy(source.matrixWorld);
    mesh.updateMatrixWorld(true);
  });
  follow();
  const meshes = pairs.map(([, mesh]) => mesh);
  return { meshes, follow, dispose: () => meshes.forEach((m) => m.geometry.dispose()) };
}
