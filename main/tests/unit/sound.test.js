import { vi } from "vitest";
import { T } from "../../src/intro/timeline.js";
import { CLICKS, NAME_LENGTH, screenAt } from "../../src/intro/win95.js";
import { SOUNDS, TOUCHES, createSound, cuesFor, getMuted, setMuted } from "../../src/intro/sound.js";

const named = (cues, name) => cues.filter((c) => c.name === name);
const only = (cues, name) => { expect(named(cues, name)).toHaveLength(1); return named(cues, name)[0]; };

test("the key sounds exactly when it goes down and comes up", () => {
  const cues = cuesFor(0);
  expect(only(cues, "space-down").at).toBe(T.press);
  expect(only(cues, "space-up").at).toBe(T.release);
});
test("the swell is fullest halfway through the zoom, and the last chord lands on the desktop", () => {
  const cues = cuesFor(0);
  expect(only(cues, "swell").at + SOUNDS.swell.peak).toBe((T.zoomStart + T.loginStart) / 2);
  expect(only(cues, "home").at + SOUNDS.home.peak).toBe(T.done);
});
test("the computer makes no sound before it has power", () => {
  for (const name of ["relay", "tube", "whine", "spin-up", "drive", "beep", "floppy", "disk"]) {
    const cues = named(cuesFor(0), name);
    expect(cues.length).toBeGreaterThan(0);
    cues.forEach((c) => expect(c.at).toBeGreaterThanOrEqual(T.bootStart));
  }
});
test("one tick for every letter that appears, one click for every press of the button", () => {
  const cues = cuesFor(0);
  const ticks = cues.filter((c) => /^key\d$/.test(c.name));
  expect(ticks).toHaveLength(NAME_LENGTH + screenAt(T.done - 1).stars);
  for (const { at } of ticks) {
    const [before, after] = [screenAt(at - 2), screenAt(at)];
    expect(after.name + after.stars).toBe(before.name + before.stars + 1);
  }
  expect(named(cues, "mouse-down").map((c) => c.at)).toEqual(Object.values(CLICKS).map(([down]) => down));
  expect(named(cues, "mouse-up").map((c) => c.at)).toEqual(Object.values(CLICKS).map(([, up]) => up));
});
test("starting late leaves out everything that came before", () => {
  const cues = cuesFor(T.reducedStart);
  expect(named(cues, "space-down")).toEqual([]);
  expect(named(cues, "swell")).toEqual([]);
  only(cues, "room");
  only(cues, "home");
  cues.forEach((c) => expect(c.at).toBeGreaterThanOrEqual(T.reducedStart));
});
test("cues are in order of time and every one has a sound", () => {
  const cues = cuesFor(0);
  cues.forEach((c, i) => { expect(SOUNDS[c.name]).toBeTruthy(); if (i) expect(c.at).toBeGreaterThanOrEqual(cues[i - 1].at); });
});

// A stand-in for the browser's audio, which records what it is asked to play.
function fakeAudio() {
  const log = { contexts: [], played: [] };
  const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(v) { this.target = v; }, cancelScheduledValues() {} });
  const node = (extra) => ({ connect: (to) => to, disconnect() {}, ...extra });
  class AudioContext {
    constructor() { this.state = "running"; this.currentTime = 10; this.destination = node(); log.contexts.push(this); }
    createGain() { const n = node({ gain: param() }); log.gains = [...(log.gains ?? []), n]; return n; }
    createDynamicsCompressor() { return node({ threshold: param(), ratio: param(), attack: param(), release: param(), knee: param() }); }
    createStereoPanner() { return node({ pan: param() }); }
    createBufferSource() { const s = node({ playbackRate: param(), start: (when, offset) => log.played.push({ buffer: s.buffer, when, offset, loop: !!s.loop }), stop() {} }); return s; }
    suspend() { this.state = "suspended"; return Promise.resolve(); }
    resume() { this.state = "running"; return Promise.resolve(); }
    close() { this.state = "closed"; return Promise.resolve(); }
  }
  class OfflineAudioContext { decodeAudioData(data) { return Promise.resolve({ file: data.file, duration: 20 }); } }
  vi.stubGlobal("window", { AudioContext, OfflineAudioContext });
  vi.stubGlobal("document", { hidden: false, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("fetch", vi.fn(async (url) => ({ ok: true, arrayBuffer: async () => ({ file: url.split("/").pop() }) })));
  return log;
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const at = (log, file) => log.played.filter((p) => p.buffer.file.startsWith(file));

test("nothing touches the speakers until the visitor acts", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  expect(fetch).toHaveBeenCalled();
  expect(log.contexts).toHaveLength(0);
  sound.start(0);
  expect(log.contexts).toHaveLength(1);
});
test("only this time of day's room is downloaded", async () => {
  fakeAudio();
  await createSound({ day: false }).load();
  const files = fetch.mock.calls.map(([url]) => url).join();
  expect(files).toContain("room-night");
  expect(files).not.toContain("room-day");
});
test("each cue is played once, at its own moment on the audio clock", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  for (let t = 0; t <= T.done; t += 16) { log.contexts[0].currentTime = 10 + t / 1000; sound.update(t); }
  const [press, ...more] = at(log, "space-down");
  expect(more).toEqual([]);
  expect(press.when).toBeCloseTo(10 + T.press / 1000 - 0.002, 3); // the file has 2 ms before its attack
});
test("sounds stay with the picture when the picture falls behind", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  for (let t = 0; t <= T.press; t += 16) { log.contexts[0].currentTime = 12 + t / 1000; sound.update(t); } // two seconds late
  expect(at(log, "space-down")[0].when).toBeCloseTo(12 + T.press / 1000 - 0.002, 3);
});
test("a sound that arrives after its moment is left out", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  sound.update(0);
  sound.update(T.press + 400);
  expect(at(log, "space-down")).toEqual([]);
});
test("mute is silent and is remembered", async () => {
  const store = new Map();
  const log = fakeAudio();
  vi.stubGlobal("localStorage", { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) });
  expect(getMuted()).toBe(false);
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  sound.setMuted(true);
  setMuted(true);
  expect(log.gains[0].gain.target).toBe(0);
  expect(getMuted()).toBe(true);
  setMuted(false);
  expect(getMuted()).toBe(false);
});
test("leaving fades out and then lets go of the speakers", async () => {
  vi.useFakeTimers();
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  sound.stop();
  expect(log.gains[0].gain.target).toBe(0);
  expect(log.contexts[0].state).toBe("running");
  await vi.advanceTimersByTimeAsync(3000);
  expect(log.contexts[0].state).toBe("closed");
});
test("no audio, blocked audio and missing files are all silent, never errors", async () => {
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", { hidden: false, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
  const none = createSound({ day: true });
  await none.load();
  none.start(0); none.update(50); none.setMuted(true); none.finish(); none.stop();

  fakeAudio();
  window.AudioContext = class { constructor() { throw new Error("blocked"); } };
  const blocked = createSound({ day: true });
  await blocked.load();
  blocked.start(0); blocked.update(50); blocked.stop();
});

const MATERIALS = ["silicone", "plush", "felt", "fabric", "paper", "ceramic", "can", "wood", "plastic", "metal", "leaf"];
async function touchable(options) {
  const log = fakeAudio();
  const clock = vi.spyOn(performance, "now").mockReturnValue(1000);
  const sound = createSound({ day: true });
  if (options?.load !== false) await sound.load();
  return { log, clock, sound, touches: () => log.played.filter((p) => p.buffer.file.startsWith("touch-")) };
}
describe("touching the things on the desk", () => {
  afterEach(() => vi.restoreAllMocks());

  test("every material has its own sound", () => {
    expect(Object.keys(TOUCHES).sort()).toEqual([...MATERIALS].sort());
    expect(new Set(Object.values(TOUCHES).map((t) => t.file)).size).toBe(MATERIALS.length);
    MATERIALS.forEach((name) => expect(SOUNDS[name]).toBeUndefined());
  });
  test("a touch is heard at once, from its very beginning, at a slightly different pitch each time", async () => {
    const { log, clock, sound, touches } = await touchable();
    const rates = new Set();
    const make = window.AudioContext.prototype.createBufferSource;
    window.AudioContext.prototype.createBufferSource = function () { const s = make.call(this); log.sources = [...(log.sources ?? []), s]; return s; };
    window.AudioContext.prototype.outputLatency = 0.05;
    for (let i = 0; i < 40; i++) { clock.mockReturnValue(1000 + i * 100); sound.touch(MATERIALS[i % MATERIALS.length]); }
    expect(touches()).toHaveLength(40);
    touches().forEach((p) => { expect(p.when).toBe(10); expect(p.offset).toBe(0); });
    log.sources.filter((s) => s.buffer.file.startsWith("touch-")).forEach((s) => {
      rates.add(s.playbackRate.value);
      expect(Math.abs(s.playbackRate.value - 1)).toBeLessThanOrEqual(0.04);
    });
    expect(rates.size).toBeGreaterThan(10);
  });
  test("at most one touch every 90 ms, whatever is touched", async () => {
    const { clock, sound, touches } = await touchable();
    sound.touch("can");
    clock.mockReturnValue(1089); sound.touch("wood");
    expect(touches()).toHaveLength(1);
    clock.mockReturnValue(1090); sound.touch("wood");
    expect(touches()).toHaveLength(2);
  });
  test("a touch brings in the room, once, and nothing else of the intro", async () => {
    const { log, clock, sound } = await touchable();
    sound.touch("plush");
    clock.mockReturnValue(2000); sound.touch("plush");
    expect(log.played.map((p) => p.buffer.file).sort()).toEqual(["room-day.mp3", "touch-plush.mp3", "touch-plush.mp3"]);
  });
  test("the intro can still start after a touch, in the same room", async () => {
    const { log, sound } = await touchable();
    sound.touch("plush");
    sound.start(0);
    sound.update(0);
    expect(log.contexts).toHaveLength(1);
    expect(at(log, "room-day")).toHaveLength(1);
    expect(at(log, "bed")).toHaveLength(1);
  });
  test("before the files are here a touch is silent, and the room follows when they are", async () => {
    const { log, sound, touches } = await touchable({ load: false });
    const loaded = sound.load();
    sound.touch("leaf");
    expect(log.played).toEqual([]);
    await loaded;
    await Promise.resolve();
    expect(touches()).toEqual([]);
    expect(at(log, "room-day")).toHaveLength(1);
  });
  test("muted, unknown, or after leaving: nothing is played", async () => {
    const { log, clock, sound } = await touchable();
    sound.touch("lava");
    sound.setMuted(true);
    sound.touch("can");
    expect(log.contexts).toHaveLength(0);
    sound.setMuted(false);
    sound.touch("can");
    const before = log.played.length;
    sound.stop();
    clock.mockReturnValue(5000); sound.touch("can");
    expect(log.played).toHaveLength(before);
  });
  test("passing over things before the first click does not ask for the speakers", async () => {
    const { log, sound } = await touchable();
    vi.stubGlobal("navigator", { userActivation: { hasBeenActive: false } });
    sound.touch("can");
    expect(log.contexts).toHaveLength(0);
    vi.stubGlobal("navigator", { userActivation: { hasBeenActive: true } });
    sound.touch("can");
    expect(log.contexts).toHaveLength(1);
  });
});
