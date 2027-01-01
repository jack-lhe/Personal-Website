// Watches how long frames take and lowers quality one step at a time when they
// run slow. Steps: 1 no background blur, 2 no grain or dust, 3 pixel ratio 1,
// 4 pixel ratio 0.75. Steps 1 and 2 do nothing until those effects exist.
const WINDOW = 60;
const SLOW_MS = 20;
const PAUSE_MS = 250; // longer than this is a hidden tab, not a slow frame
const SLOW_WINDOWS = 2;
const LAST_TIER = 4;

export const pixelRatioFor = (tier) => (tier >= 4 ? 0.75 : tier === 3 ? 1 : [1, 1.5]);

export function createGovernor(onTier) {
  let tier = 0;
  let total = 0;
  let count = 0;
  let slow = 0;
  return {
    sample(deltaMs) {
      if (deltaMs > PAUSE_MS || tier === LAST_TIER) return;
      total += deltaMs;
      count += 1;
      if (count < WINDOW) return;
      slow = total / count > SLOW_MS ? slow + 1 : 0;
      total = 0;
      count = 0;
      if (slow < SLOW_WINDOWS) return;
      slow = 0;
      tier += 1;
      onTier(tier);
    },
  };
}
