import { expect, test } from "vitest";
import { mixLight } from "../../src/intro/scene/armLight.js";

const on = { sh: [[1, 1, 1]], lights: [{ name: "moon", dir: [0, 1, 0], color: [0.2, 0.2, 0.4] }, { name: "lamp", dir: [1, 0, 0], color: [3, 2, 1] }] };
const off = { sh: [[0.5, 0.4, 0.3]], lights: [{ name: "moon", dir: [0, 1, 0], color: [0.2, 0.2, 0.4] }] };

test("with the lamp on, the strongest light comes first and casts the shadow", () => {
  expect(mixLight(on, off, 0).lights.map((l) => l.color)).toEqual([[3, 2, 1], [0.2, 0.2, 0.4]]);
  expect(mixLight(on, off, 0).sh).toEqual([1, 1, 1]);
});

test("with the lamp off, its light is gone and the others stay in their places", () => {
  const { sh, lights } = mixLight(on, off, 1);
  expect(lights.map((l) => l.color)).toEqual([[0, 0, 0], [0.2, 0.2, 0.4]]);
  expect(sh).toEqual([0.5, 0.4, 0.3]);
});

test("without a measurement for the dark room the light does not change", () => {
  expect(mixLight(on, undefined, 1).lights[0].color).toEqual([3, 2, 1]);
});
