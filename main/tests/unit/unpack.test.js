import { afterEach, expect, test, vi } from "vitest";
import { unpack } from "../../src/intro/scene/unpack.js";

const settle = () => new Promise((r) => setTimeout(r, 0));
function fakeWorkers(answer) {
  const made = [];
  vi.stubGlobal("Worker", class {
    constructor() { this.jobs = []; this.terminate = vi.fn(); made.push(this); }
    postMessage(job) { this.jobs.push(job); answer?.(this, job); }
  });
  return made;
}
afterEach(() => vi.unstubAllGlobals());

test("pictures are unpacked outside the page's own thread, and each caller gets its own", async () => {
  const made = fakeWorkers();
  const a = unpack("A", { x: 1 }), b = unpack("B", { x: 1 });
  expect(made).toHaveLength(1); // one helper for all
  const [first, second] = made[0].jobs;
  expect(first).toMatchObject({ blob: "A", options: { x: 1 } });
  made[0].onmessage({ data: { id: second.id, image: "picture B" } });
  expect(made[0].terminate).not.toHaveBeenCalled();
  made[0].onmessage({ data: { id: first.id, image: "picture A" } });
  expect(await a).toBe("picture A");
  expect(await b).toBe("picture B");
  expect(made[0].terminate).toHaveBeenCalledTimes(1); // nothing stays behind
});

test("when the helper cannot start, the page does it itself", async () => {
  const here = vi.fn(async (blob) => `here ${blob}`);
  vi.stubGlobal("createImageBitmap", here);
  vi.stubGlobal("Worker", class { constructor() { throw new Error("blocked"); } });
  expect(await unpack("A")).toBe("here A");
  const made = fakeWorkers();
  const late = unpack("B");
  made[0].onerror({ preventDefault() {} });
  expect(await late).toBe("here B");
});

test("a picture that cannot be read is reported to the one who asked for it", async () => {
  fakeWorkers((w, job) => setTimeout(() => w.onmessage({ data: { id: job.id, error: "broken" } })));
  await expect(unpack("A")).rejects.toThrow("broken");
  await settle();
});
