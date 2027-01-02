import * as THREE from "three";

// Sending a large picture to the graphics card at once holds up the drawing. This sends
// some rows per frame instead. Each call does one part; true means the picture is complete.
export function createUpload(gl, rows = 512) {
  const box = new THREE.Box2(), place = new THREE.Vector2();
  let source = null, row = 0;
  return (texture) => {
    const { width, height } = texture.image;
    if (!source) {
      texture.source.dataReady = false; // only make room for it, and for its smaller sizes
      gl.initTexture(texture);
      texture.source.dataReady = true;
      texture.generateMipmaps = false;
      source = new THREE.Texture(texture.image);
      row = 0;
      return false;
    }
    const end = Math.min(height, row + rows), last = end === height;
    texture.generateMipmaps = last; // the smaller sizes are made from the complete picture
    box.min.set(0, row);
    box.max.set(width, end);
    gl.copyTextureToTexture(source, texture, box, place.set(0, row));
    row = end;
    if (last) source = null;
    return last;
  };
}
