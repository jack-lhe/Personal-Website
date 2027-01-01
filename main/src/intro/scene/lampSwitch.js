// The desk lamp can be switched off. Its light is part of the baked pictures, so there is
// a second set without it, and the browser fades from one set to the other. That set is
// only downloaded when somebody comes near the switch.
const FADE = 20; // per second; a bulb needs a moment to go dark

export function createLampSwitch(sheets, load) {
  const off = { value: 0 }; // 0: lamp on, 1: lamp off; shared by every material
  const maps = Object.fromEntries(sheets.map((s) => [s, { value: null }]));
  let goal = 0, ready = false, closed = false, asked = null;
  const textures = [], waiting = [];

  const prepare = () => {
    asked ??= Promise.allSettled(sheets.map(load)).then((results) => {
      const good = results.filter((r) => r.value).map((r) => r.value);
      if (closed || good.length < sheets.length) { good.forEach(release); return; }
      results.forEach((r, i) => { textures.push(r.value); waiting.push([sheets[i], r.value]); });
      ready = true;
    });
  };

  return {
    off,
    maps,
    prepare,
    toggle() { prepare(); goal = 1 - goal; },
    step(seconds, upload) {
      if (waiting.length) { // a surface gets its picture once it is complete on the graphics card
        const [sheet, texture] = waiting[0];
        if (upload(texture) !== false) { maps[sheet].value = texture; waiting.shift(); }
        return;
      }
      if (!ready || off.value === goal) return;
      off.value += (goal - off.value) * (1 - Math.exp(-FADE * Math.min(seconds, 0.05)));
      if (Math.abs(goal - off.value) < 0.004) off.value = goal;
    },
    dispose() { closed = true; textures.forEach(release); },
  };
}

function release(texture) {
  texture.dispose();
  texture.image.close();
}

// Lets one sheet's material show its second picture.
export function addLampSwitch(material, lamp, sheet) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    shader.uniforms.lampOff = lamp.off;
    shader.uniforms.darkMap = lamp.maps[sheet];
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float lampOff;\nuniform sampler2D darkMap;")
      .replace("#include <map_fragment>", `#include <map_fragment>
      if (lampOff > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(darkMap, vMapUv).rgb, lampOff);`);
  };
}
