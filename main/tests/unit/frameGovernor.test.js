import { createGovernor } from "../../src/intro/frameGovernor.js";

const feed = (g, ms, n) => { for (let i = 0; i < n; i++) g.sample(ms); };
test("lowers one step after two slow windows of 60 frames", () => {
  const tiers = [];
  const g = createGovernor((t) => tiers.push(t));
  feed(g, 16, 600);
  expect(tiers).toEqual([]);
  feed(g, 25, 60);
  expect(tiers).toEqual([]);
  feed(g, 25, 60);
  expect(tiers).toEqual([1]);
  feed(g, 25, 1200);
  expect(tiers).toEqual([1, 2, 3, 4]);
});
test("ignores pauses from a hidden tab", () => {
  const tiers = [];
  const g = createGovernor((t) => tiers.push(t));
  for (let i = 0; i < 200; i++) { feed(g, 16, 9); g.sample(5000); }
  expect(tiers).toEqual([]);
});
