import { vi } from "vitest";
import { T } from "../../src/intro/timeline.js";
import { CLICKS, NAME_LENGTH, screenAt } from "../../src/intro/win95.js";
import { KEY_TRAVEL } from "../../src/intro/scene/parts.js";
import { keyDropAt } from "../../src/intro/scene/reactions.js";
import { tubeAt } from "../../src/intro/tube.js";
import { SOUNDS, TOUCHES, createSound, cuesFor, getMuted, setMuted } from "../../src/intro/sound.js";

const named = (cues, name) => cues.filter((c) => c.name === name);
const only = (cues, name) => { expect(named(cues, name)).toHaveLength(1); return named(cues, name)[0]; };

const HIT = T.press + 38; // the key reaches the bottom a little after the finger starts to press
const DELAY = 0.006 + 0.002; // the browser's limiter holds sound back 6 ms, and the file has 2 ms before its attack
test("the key sounds when it reaches the bottom, and when it comes up", () => {
  const cues = cuesFor(0);
  const { at } = only(cues, "space-down");
  expect(at).toBe(HIT);
  expect(keyDropAt(at) / KEY_TRAVEL).toBeGreaterThan(0.98);
  expect(keyDropAt(at - 20) / KEY_TRAVEL).toBeLessThan(0.95);
  expect(only(cues, "space-up").at).toBe(T.release);
});
test("the swell is fullest halfway through the zoom, and the last chord lands on the desktop", () => {
  const cues = cuesFor(0);
  expect(only(cues, "swell").at + SOUNDS.swell.peak).toBe((T.zoomStart + T.loginStart) / 2);
  expect(only(cues, "home").at + SOUNDS.home.peak).toBe(T.done);
});
test("the computer makes no sound before it has power", () => {
  for (const name of ["relay", "tube", "fan", "spin-up", "drive", "beep", "floppy", "disk", "disk2"]) {
    const cues = named(cuesFor(0), name);
    expect(cues.length).toBeGreaterThan(0);
    cues.forEach((c) => expect(c.at).toBeGreaterThanOrEqual(T.bootStart));
  }
});
test("one hard drive: it is at full speed, and the handover is over, before it first reads", () => {
  const cues = cuesFor(0);
  const drive = only(cues, "drive");
  expect(SOUNDS.drive.gain).toBe(SOUNDS["spin-up"].gain); // cut from one recording at one level
  expect(drive.at + SOUNDS.drive.fade * 1000).toBeLessThanOrEqual(only(cues, "disk").at + 60);
});
test("the fan starts with the power and takes a moment to reach its speed", () => {
  expect(only(cuesFor(0), "fan").at).toBe(only(cuesFor(0), "spin-up").at);
  expect(SOUNDS.fan).toMatchObject({ loop: true, fade: 0.8 });
  expect(SOUNDS.fan.rise).toBeLessThan(1);
});
test("no television whine: this is a computer's screen", () => {
  expect(SOUNDS.whine).toBeUndefined();
});
test("the tube thumps at the first light on the glass", () => {
  const { at } = only(cuesFor(0), "tube");
  const light = (ms) => tubeAt(ms).gain + tubeAt(ms).haze;
  expect(light(at - 1)).toBe(0);
  expect(light(at)).toBeGreaterThan(0);
});
test("the screen ticks each time it changes its mode, never twice the same", () => {
  const changes = [];
  for (let ms = T.bootStart + 1; ms < T.done; ms++) if (screenAt(ms).mode === "blank" && screenAt(ms - 1).mode !== "blank") changes.push(ms);
  const ticks = cuesFor(0).filter((c) => /^tick\d$/.test(c.name));
  expect(changes.length).toBeGreaterThan(1);
  expect(ticks.map((c) => c.at)).toEqual(changes);
  expect(new Set(ticks.map((c) => c.name)).size).toBe(ticks.length);
  ticks.forEach((c) => expect(SOUNDS[c.name].bus).toBe("machine"));
});
test("typing has no pattern the ear could follow", () => {
  const keys = cuesFor(0).filter((c) => /^key\d$/.test(c.name));
  const order = keys.map((c) => Number(c.name[3]));
  const steps = order.slice(1).map((n, i) => (n - order[i] + 4) % 4);
  expect(new Set(order).size).toBe(4);
  expect(steps).not.toContain(0); // never the same sound twice in a row
  steps.slice(2).forEach((s, i) => expect([steps[i], steps[i + 1]].every((x) => x === s)).toBe(false));
  const turns = keys.slice(1).map((c, i) => Math.sign(c.rate - keys[i].rate));
  turns.slice(2).forEach((s, i) => expect([turns[i], turns[i + 1]].every((x) => x === s)).toBe(false));
  expect(cuesFor(0)).toEqual(cuesFor(0)); // and it is the same every time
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
  const node = (extra) => {
    const n = { to: [], connect(to) { n.to.push(to); return to; }, disconnect() {}, ...extra };
    return n;
  };
  class AudioContext {
    constructor() { this.state = "running"; this.currentTime = 10; this.sampleRate = 48000; this.destination = node(); log.contexts.push(this); }
    createGain() { const n = node({ gain: param() }); log.gains = [...(log.gains ?? []), n]; return n; }
    createDynamicsCompressor() { return node({ threshold: param(), ratio: param(), attack: param(), release: param(), knee: param() }); }
    createConvolver() { log.hall = node({ normalize: true }); return log.hall; }
    createBuffer(channels, length, rate) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { length, sampleRate: rate, numberOfChannels: channels, duration: length / rate, getChannelData: (c) => data[c] };
    }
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
  expect(press.when).toBeCloseTo(10 + HIT / 1000 - DELAY, 3);
});
test("keys and machine share one small room; the music has its own hall", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  const { hall } = log;
  expect(log.gains.filter((g) => g.to.includes(hall))).toHaveLength(2);
  expect(hall.normalize).toBe(false);
  expect(hall.buffer.sampleRate).toBe(48000);
  expect(hall.buffer.duration).toBeGreaterThanOrEqual(0.3);
  expect(hall.buffer.duration).toBeLessThanOrEqual(0.4);
  for (const c of [0, 1]) {
    const power = hall.buffer.getChannelData(c).reduce((sum, v) => sum + v * v, 0);
    expect(10 * Math.log10(power)).toBeCloseTo(-18, 1);
  }
});
test("once the camera is inside the screen the machine steps back for the music, without a jump", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  const levels = [];
  let machine;
  for (let t = 0; t < T.done; t += 16) {
    sound.update(t);
    machine ??= log.gains.find((g) => g.gain.value === 0.75 && g.to.includes(log.hall));
    levels.push(machine.gain.value);
  }
  const at = (ms) => levels[Math.floor(ms / 16)];
  expect(at(T.loginStart)).toBeGreaterThan(at(T.zoomStart) * 1.3); // closer, louder
  expect(at(T.loginStart + 2000)).toBeLessThan(at(T.loginStart) * 0.7);
  levels.slice(1).forEach((v, i) => expect(Math.abs(20 * Math.log10(v / levels[i]))).toBeLessThan(0.15));
});
test("the room steps back smoothly as the camera moves into the screen", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: false });
  await sound.load();
  sound.start(0);
  const room = log.gains[1]; // made right after the main level
  const levels = [];
  for (let t = 0; t < T.done; t += 16) { sound.update(t); levels.push(room.gain.value); }
  const at = (ms) => levels[Math.floor(ms / 16)];
  expect(at(T.zoomStart - 50)).toBe(1);
  expect(at(T.loginStart + 50)).toBeCloseTo(0.4, 2);
  levels.slice(1).forEach((v, i) => expect(Math.abs(v - levels[i])).toBeLessThan(0.03));
});
test("the fan roars for a moment, then settles to a lower speed", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  const before = log.gains.length;
  sound.update(only(cuesFor(0), "fan").at);
  const settled = log.gains.slice(before).filter((g) => g.gain.target);
  expect(settled).toHaveLength(1);
  expect(settled[0].gain.target / SOUNDS.fan.gain).toBeCloseTo(0.7, 2);
});
test("sounds stay with the picture when the picture falls behind", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  await sound.load();
  sound.start(0);
  for (let t = 0; t <= T.press; t += 16) { log.contexts[0].currentTime = 12 + t / 1000; sound.update(t); } // two seconds late
  expect(at(log, "space-down")[0].when).toBeCloseTo(12 + HIT / 1000 - DELAY, 3);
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
test("made ready while the desk loads, it stays asleep until the visitor acts", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  sound.open();
  await sound.load();
  expect(log.contexts).toHaveLength(1);
  expect(log.contexts[0].state).toBe("suspended");
  sound.update(50);
  expect(log.played).toHaveLength(0);
  sound.start(0);
  expect(log.contexts).toHaveLength(1); // nothing heavy is left to do at the key press
  expect(log.contexts[0].state).toBe("running");
});
test("coming back to the tab does not wake a page nobody has touched", () => {
  const log = fakeAudio();
  let back;
  vi.stubGlobal("document", { hidden: false, addEventListener(name, fn) { back = fn; }, removeEventListener() {} });
  const sound = createSound({ day: true });
  sound.open();
  back?.();
  expect(log.contexts[0].state).toBe("suspended");
});
test("leaving without a touch lets go of the speakers at once", async () => {
  const log = fakeAudio();
  const sound = createSound({ day: true });
  sound.open();
  sound.stop();
  expect(log.contexts[0].state).toBe("closed");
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

// A browser that holds sound back until the visitor has pressed something.
function strict() {
  const log = fakeAudio();
  const page = { pressed: false, waiting: [] };
  window.AudioContext.prototype.resume = function () {
    const go = () => { if (this.state !== "closed") this.state = "running"; };
    if (page.pressed) { go(); page.waiting.splice(0).forEach((f) => f()); return Promise.resolve(); }
    return new Promise((done) => page.waiting.push(() => { go(); done(); }));
  };
  return { log, page };
}
const settle = () => new Promise((done) => setTimeout(done));
describe("the room is heard as soon as the browser allows", () => {
  test("allowed from the start: the room begins with the scene, and nothing else does", async () => {
    const log = fakeAudio();
    const sound = createSound({ day: false });
    sound.open();
    const loaded = sound.load();
    sound.ambience();
    await loaded;
    await settle();
    expect(log.contexts[0].state).toBe("running");
    expect(log.played.map((p) => p.buffer.file)).toEqual(["room-night.mp3"]);
  });
  test("the room does not wait for the other sounds", async () => {
    const log = fakeAudio();
    const quick = fetch;
    vi.stubGlobal("fetch", (url) => (url.includes("room-") ? quick(url) : new Promise(() => {})));
    const sound = createSound({ day: true });
    sound.load();
    sound.ambience();
    await settle();
    expect(at(log, "room-day")).toHaveLength(1);
  });
  test("held back: silent until the first press, then the room, once", async () => {
    const { log, page } = strict();
    const sound = createSound({ day: true });
    await sound.load();
    sound.ambience();
    await settle();
    expect(log.played).toEqual([]);
    page.pressed = true;
    sound.ambience();
    sound.ambience();
    await settle();
    expect(log.played.map((p) => p.buffer.file)).toEqual(["room-day.mp3"]);
  });
  test("the intro started by that press plays in the same room", async () => {
    const log = fakeAudio();
    const sound = createSound({ day: true });
    await sound.load();
    sound.ambience();
    await settle();
    sound.start(0);
    sound.update(0);
    expect(at(log, "room-day")).toHaveLength(1);
    expect(at(log, "bed")).toHaveLength(1);
  });
  test("a tab opened in the background is silent until it is seen", async () => {
    const log = fakeAudio();
    let changed;
    const doc = { hidden: true, addEventListener(name, fn) { changed = fn; }, removeEventListener() {} };
    vi.stubGlobal("document", doc);
    const sound = createSound({ day: true });
    sound.open();
    await sound.load();
    sound.ambience();
    await settle();
    expect(log.played).toEqual([]);
    doc.hidden = false;
    changed();
    await settle();
    expect(at(log, "room-day")).toHaveLength(1);
    doc.hidden = true;
    changed();
    expect(log.contexts[0].state).toBe("suspended");
  });
  test("leaving while it is held back is silent for good", async () => {
    const { log, page } = strict();
    const sound = createSound({ day: true });
    await sound.load();
    sound.ambience();
    sound.stop();
    page.pressed = true;
    sound.ambience();
    await settle();
    expect(log.contexts.map((c) => c.state)).toEqual(["closed"]);
    expect(log.played).toEqual([]);
  });
});

const MATERIALS = ["silicone", "felt", "fabric", "paper", "ceramic", "can", "wood", "plastic", "metal", "leaf", "purr", "engine", "chomp"];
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
    MATERIALS.forEach((name) => expect(SOUNDS[name]).toBeUndefined());
  });
  test("a touch is heard at once, from its very beginning, at a slightly different pitch each time", async () => {
    const { log, clock, sound, touches } = await touchable();
    const rates = new Set();
    const make = window.AudioContext.prototype.createBufferSource;
    window.AudioContext.prototype.createBufferSource = function () { const s = make.call(this); log.sources = [...(log.sources ?? []), s]; return s; };
    window.AudioContext.prototype.outputLatency = 0.05;
    const short = MATERIALS.filter((name) => !TOUCHES[name].whole);
    for (let i = 0; i < 40; i++) { clock.mockReturnValue(1000 + i * 100); sound.touch(short[i % short.length]); }
    expect(touches()).toHaveLength(40);
    touches().forEach((p) => { expect(p.when).toBe(10); expect(p.offset).toBe(0); });
    log.sources.filter((s) => s.buffer.file.startsWith("touch-")).forEach((s) => {
      rates.add(s.playbackRate.value);
      expect(Math.abs(s.playbackRate.value - 1)).toBeLessThanOrEqual(0.04);
    });
    expect(rates.size).toBeGreaterThan(10);
  });
  test("each material has two takes, heard in turn", async () => {
    const { clock, sound, touches } = await touchable();
    const heard = (name) => { clock.mockReturnValue(clock() + 30000); sound.touch(name); return touches().at(-1).buffer.file; };
    for (const name of MATERIALS) {
      const first = heard(name);
      heard(name === "can" ? "wood" : "can"); // another thing in between does not upset the turn
      const second = heard(name);
      expect([first, second].sort()).toEqual([`touch-${name}-2.mp3`, `touch-${name}.mp3`]);
      expect(heard(name)).toBe(first);
    }
  });
  test("the cat and the engine finish before they start again; other things need not wait", async () => {
    const { clock, sound, touches } = await touchable();
    for (const name of ["purr", "engine"]) {
      clock.mockReturnValue(clock() + 60000);
      const before = touches().length;
      sound.touch(name);
      clock.mockReturnValue(clock() + 500); sound.touch(name);
      expect(touches()).toHaveLength(before + 1);
      clock.mockReturnValue(clock() + 100); sound.touch("can");
      expect(touches()).toHaveLength(before + 2);
      clock.mockReturnValue(clock() + 25000); sound.touch(name); // the stand-in files last 20 s
      expect(touches()).toHaveLength(before + 3);
    }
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
    sound.touch("felt");
    clock.mockReturnValue(2000); sound.touch("felt");
    expect(log.played.map((p) => p.buffer.file).sort()).toEqual(["room-day.mp3", "touch-felt-2.mp3", "touch-felt.mp3"]);
  });
  test("the intro can still start after a touch, in the same room", async () => {
    const { log, sound } = await touchable();
    sound.touch("felt");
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
    sound.open();
    sound.touch("can");
    expect(log.contexts[0].state).toBe("suspended");
    vi.stubGlobal("navigator", { userActivation: { hasBeenActive: true } });
    sound.touch("can");
    expect(log.contexts).toHaveLength(1);
    expect(log.contexts[0].state).toBe("running");
  });
});
