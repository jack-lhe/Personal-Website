import { expect, test, vi } from "vitest";
import * as THREE from "three";
import { createUpload } from "../../src/intro/scene/uploadInParts.js";

const picture = (width, height) => { const t = new THREE.Texture({ width, height, close() {} }); t.flipY = false; return t; };

test("every row is sent exactly once, a part per frame, and the smaller sizes are made once at the end", () => {
  const sent = [], mips = [], readyAtInit = [];
  const gl = {
    initTexture: vi.fn((t) => readyAtInit.push(t.source.dataReady)),
    copyTextureToTexture: vi.fn((from, to, box, at) => { sent.push([box.min.y, box.max.y, at.y, box.max.x - box.min.x]); mips.push(to.generateMipmaps); }),
  };
  const upload = createUpload(gl, 400);
  const t = picture(1000, 1000);
  expect(upload(t)).toBe(false); // makes room for it
  expect(readyAtInit).toEqual([false]); // without sending the picture itself
  expect([upload(t), upload(t), upload(t)]).toEqual([false, false, true]);
  expect(sent).toEqual([[0, 400, 0, 1000], [400, 800, 400, 1000], [800, 1000, 800, 1000]]);
  expect(mips).toEqual([false, false, true]);
  expect(t.source.dataReady).toBe(true); // so a lost graphics card can get it again
  expect(gl.initTexture).toHaveBeenCalledTimes(1);
});

test("one picture after the other", () => {
  const gl = { initTexture: vi.fn(), copyTextureToTexture: vi.fn() };
  const upload = createUpload(gl, 400);
  for (const t of [picture(10, 400), picture(10, 400)]) { expect(upload(t)).toBe(false); expect(upload(t)).toBe(true); }
  expect(gl.initTexture).toHaveBeenCalledTimes(2);
});
