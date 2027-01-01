const LIGHTS = 3; // the strongest ones; the rest is part of the soft light
const power = ({ color }) => Math.max(...color);

// The light around the hand, measured in Blender with the desk lamp on and off.
// `amount` goes from 0 (on) to 1 (off).
export function mixLight(on, off = on, amount = 0) {
  const mix = (a, b) => a * (1 - amount) + b * amount;
  const dark = new Map(off.lights.map((l) => [l.name, l.color]));
  const soft = off.sh.flat();
  return {
    sh: on.sh.flat().map((v, i) => mix(v, soft[i])),
    lights: [...on.lights].sort((a, b) => power(b) - power(a)).slice(0, LIGHTS)
      .map(({ name, dir, color }) => ({ dir, color: color.map((c, i) => mix(c, dark.get(name)?.[i] ?? 0)) })),
  };
}
