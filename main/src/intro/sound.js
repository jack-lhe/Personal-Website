// The intro's sound. Cues are worked out from the same timeline as the picture,
// and handed to the browser's audio clock a moment ahead, so they stay in step
// even when drawing stutters. With no audio, or no permission, it is just silent.
import { T, timelineAt } from "./timeline.js";
import { tubeAt } from "./tube.js";
import { CLICKS, screenAt } from "./win95.js";

const KEY = "jh-mute-intro";
const BASE = "/assets/desk/sound/";
const LOOK_AHEAD = 250; // ms
const STEP = 8; // ms: nothing on the screen changes twice within this
const TOO_LATE = 150; // ms: a click this late is worse than no click
const KEY_BOTTOM = 38; // ms from the start of the press until the key hits the bottom
const LIMITER_DELAY = 0.006; // seconds: the browser's compressor looks this far ahead
const LOOP_MARGIN = 0.15; // seconds repeated at both ends of a loop, so its joint is never heard

// bus: what the sound belongs to. lead: ms in the file before its attack.
// peak: ms in the file before its fullest moment. long: may join part-way. duck: the music steps back.
// fade: seconds to full level. rise: the speed it starts from, when it winds up over that time.
// settle: the part of its level it keeps once it has run for a moment.
export const SOUNDS = {
  room: { bus: "room", gain: 0.14, long: true, loop: true, fade: 1.2 },
  bed: { file: "bed.mp3", bus: "music", gain: 0.34, long: true },
  swell: { file: "swell.mp3", bus: "music", gain: 0.385, long: true, peak: 2900 },
  home: { file: "home.mp3", bus: "ending", gain: 0.565, long: true, peak: 1050 },
  "sleeve-in": { file: "sleeve-in.mp3", bus: "near", gain: 0.2, pan: 0.35 },
  "sleeve-out": { file: "sleeve-out.mp3", bus: "near", gain: 0.1, pan: 0.4 },
  "space-down": { file: "space-down.wav", bus: "near", gain: 0.62, pan: 0.04, lead: 2, duck: 0.5 },
  "space-up": { file: "space-up.wav", bus: "near", gain: 0.38, pan: 0.04, lead: 2 },
  relay: { file: "relay.wav", bus: "machine", gain: 0.3, lead: 2 },
  tube: { file: "tube.mp3", bus: "machine", gain: 0.5, lead: 20, duck: 0.6 },
  fan: { file: "fan.mp3", bus: "machine", gain: 0.14, long: true, loop: true, fade: 0.8, rise: 0.55, settle: 0.7 },
  "spin-up": { file: "spin-up.mp3", bus: "machine", gain: 0.14 },
  drive: { file: "drive.mp3", bus: "machine", gain: 0.14, long: true, loop: true, fade: 0.3 },
  tick1: { file: "tick1.wav", bus: "machine", gain: 0.17, lead: 2 },
  tick2: { file: "tick2.wav", bus: "machine", gain: 0.14, lead: 2 },
  beep: { file: "beep.mp3", bus: "machine", gain: 0.2, duck: 0.6 },
  floppy: { file: "floppy.mp3", bus: "machine", gain: 0.24, lead: 10 },
  disk: { file: "disk.mp3", bus: "machine", gain: 0.17 },
  disk2: { file: "disk2.mp3", bus: "machine", gain: 0.11 },
  key1: { file: "key1.wav", bus: "near", gain: 0.24, lead: 2 },
  key2: { file: "key2.wav", bus: "near", gain: 0.24, lead: 2 },
  key3: { file: "key3.wav", bus: "near", gain: 0.24, lead: 2 },
  key4: { file: "key4.wav", bus: "near", gain: 0.24, lead: 2 },
  "mouse-down": { file: "mouse-down.wav", bus: "near", gain: 0.28, pan: 0.15, lead: 2 },
  "mouse-up": { file: "mouse-up.wav", bus: "near", gain: 0.26, pan: 0.15, lead: 2 },
};

// The things on the desk, by what they are made of. Heard when touched.
const TOUCH_GAP = 90; // ms
const TOUCH_PITCH = 0.04; // no two touches are quite the same
// Two takes of each, heard in turn. whole: plays to its end before it can start again.
export const TOUCHES = {
  silicone: { gain: 0.137 },
  chomp: { gain: 0.4 }, // a cartoon bite, louder than the other things: its two bites land when the mouth shuts
  felt: { gain: 0.107 },
  fabric: { gain: 0.114 },
  paper: { gain: 0.1 },
  ceramic: { gain: 0.0989 },
  can: { gain: 0.17 },
  wood: { gain: 0.114 },
  plastic: { gain: 0.15 },
  metal: { gain: 0.115 },
  leaf: { gain: 0.132 },
  purr: { gain: 0.148, whole: true },
  engine: { gain: 0.157, whole: true },
};
const takesOf = (material) => [`touch-${material}.mp3`, `touch-${material}-2.mp3`];

// An uneven hand, the same every time: which key sound, how hard, how high.
const TYPING = [
  [2, 0.9, 1.01], [4, 0.8, 0.97], [1, 1.05, 1.03], [3, 0.78, 0.99], [1, 0.95, 0.96],
  [4, 1.1, 1.04], [2, 0.84, 1], [3, 1, 0.95], [1, 0.76, 1.05], [4, 1.08, 0.98],
  [3, 0.92, 1.02], [1, 1.02, 0.96], [2, 0.86, 1.04], [4, 0.98, 0.99], [1, 0.8, 1.01],
];

// What happens on the computer's screen, read off the screen itself. Worked out
// once, while the sounds load, so the key press has nothing to wait for.
let onScreen;
function screenCues() {
  if (onScreen) return onScreen;
  const cues = [];
  let last = screenAt(T.bootStart - 1);
  let letters = 0;
  let changes = 0;
  const same = (a, b) => a.mode === b.mode && a.name === b.name && a.stars === b.stars;
  for (let ms = T.bootStart; ms < T.done; ms += STEP) {
    let now = screenAt(ms);
    if (same(now, last)) continue;
    while (same(now, screenAt(ms - 1))) ms -= 1; // back to the exact moment it changed
    now = screenAt(ms);
    const count = (now.name ?? 0) + (now.stars ?? 0);
    if (count > letters) {
      const [key, gain, rate] = TYPING[letters % TYPING.length];
      cues.push({ name: `key${key}`, at: ms, gain, rate });
      letters = count;
    }
    if (now.mode !== last.mode) {
      if (now.mode === "starting") cues.push({ name: "beep", at: ms }, { name: "floppy", at: ms + 190 });
      if (now.mode === "blank") cues.push({ name: `tick${1 + (changes++ % 2)}`, at: ms }); // the monitor follows a new signal
      if (now.mode === "splash") cues.push({ name: "disk", at: ms + 320 });
    }
    last = now;
  }
  let light = T.bootStart;
  while (light < T.done && !tubeAt(light).gain && !tubeAt(light).haze) light += 1;
  cues.push({ name: "tube", at: light });
  for (const [down, up] of Object.values(CLICKS)) cues.push({ name: "mouse-down", at: down }, { name: "mouse-up", at: up });
  cues.push({ name: "disk2", at: CLICKS.ok[1] + 60 });
  onScreen = cues;
  return cues;
}

// Every sound of the intro and its moment, for an intro that begins at `from`.
export function cuesFor(from) {
  const cues = [
    { name: "sleeve-in", at: 0 },
    { name: "space-down", at: T.press + KEY_BOTTOM },
    { name: "space-up", at: T.release },
    { name: "sleeve-out", at: T.release + 80 },
    { name: "relay", at: T.bootStart },
    { name: "spin-up", at: T.bootStart + 40 },
    { name: "fan", at: T.bootStart + 40 },
    { name: "swell", at: (T.zoomStart + T.loginStart) / 2 - SOUNDS.swell.peak },
    { name: "drive", at: T.bootStart + 1250 },
    ...screenCues(),
    { name: "home", at: T.done - SOUNDS.home.peak },
  ].filter((c) => c.at >= from);
  return [{ name: "room", at: from }, { name: "bed", at: from }, ...cues].sort((a, b) => a.at - b.at);
}

export function getMuted() {
  try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; }
}

export function setMuted(value) {
  try {
    if (value) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch (e) { /* storage blocked */ }
}

// The echo of a small furnished room: a third of a second, 18 dB under the sound
// itself, different in each ear. Always the same one.
function smallRoom(ctx) {
  const room = ctx.createBuffer(2, Math.round(ctx.sampleRate * 0.35), ctx.sampleRate);
  let seed = 7;
  for (const channel of [0, 1]) {
    const data = room.getChannelData(channel);
    let soft = 0;
    let power = 0;
    for (let i = Math.round(ctx.sampleRate * 0.004); i < data.length; i += 1) {
      seed = (seed * 48271) % 2147483647;
      soft += ((seed / 2147483647) * 2 - 1 - soft) * 0.35; // cloth and wood take the top off
      data[i] = soft * Math.exp((-6.9 * i) / data.length);
      power += data[i] * data[i];
    }
    const level = 10 ** (-18 / 20) / Math.sqrt(power);
    for (let i = 0; i < data.length; i += 1) data[i] *= level;
  }
  return room;
}

export function createSound({ day }) {
  const buffers = {}; // by file name
  let ctx = null;
  let awake = false; // the browser lets it be heard
  let wanted = false; // the desk is on screen, so the room should be heard
  let bus = {};
  let pending = [];
  let muted = getMuted();
  let leaving = false;
  let loading = null;
  let started = false;
  let inRoom = false;
  let lastTouch = -Infinity;
  const turns = {}; // how often each material was heard
  const busyUntil = {};

  const fileOf = (name) => SOUNDS[name].file ?? `${name}-${day ? "day" : "night"}.mp3`;
  const quiet = (promise) => promise?.catch?.(() => {});
  const glide = (param, value, seconds, when = ctx.currentTime) => param.setTargetAtTime(value, when, seconds);

  // Downloads and unpacks everything. Needs no permission: nothing is played.
  function load() {
    const Offline = window.OfflineAudioContext;
    if (!window.AudioContext || !Offline) return Promise.resolve();
    loading ??= (async () => {
      screenCues();
      let decoder;
      try { decoder = new Offline(2, 1, 44100); } catch (e) { return; }
      const files = [...Object.keys(SOUNDS).map(fileOf), ...Object.keys(TOUCHES).flatMap(takesOf)];
      await Promise.all(files.map(async (file) => {
        try {
          const answer = await fetch(BASE + file);
          if (answer.ok) buffers[file] = await decoder.decodeAudioData(await answer.arrayBuffer());
          if (file === fileOf("room")) enterRoom(); // it does not wait for the others
        } catch (e) { /* this one stays silent */ }
      }));
    })();
    return loading;
  }

  function onVisibility() {
    if (!(awake || wanted) || ctx.state === "closed") return;
    if (document.hidden) quiet(ctx.suspend());
    else if (awake) quiet(ctx.resume());
    else ambience();
  }

  // Prepares the speakers, asleep. This is slow, so it is done while the desk loads.
  function open() {
    if (ctx || leaving) return;
    try {
      ctx = new window.AudioContext();
      quiet(ctx.suspend());
      const master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      const limit = ctx.createDynamicsCompressor(); // only catches moments when everything meets
      limit.threshold.value = -6; limit.knee.value = 6; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.2;
      master.connect(limit);
      limit.connect(ctx.destination);
      for (const name of ["room", "music", "ending", "near", "machine"]) {
        bus[name] = ctx.createGain();
        bus[name].connect(master);
      }
      bus.master = master;
      const echo = ctx.createConvolver();
      echo.normalize = false; // its level is set where it is made
      echo.buffer = smallRoom(ctx);
      bus.near.connect(echo); // the music has a hall of its own, and the room tone is a room
      bus.machine.connect(echo);
      echo.connect(master);
      document.addEventListener("visibilitychange", onVisibility);
    } catch (e) {
      ctx = null;
    }
  }

  // Browsers allow sound only once the visitor has pressed or clicked.
  function wake() {
    open();
    if (!ctx) return;
    awake = true;
    if (!document.hidden) quiet(ctx.resume());
  }

  // The room by itself, before anything was pressed. Some browsers allow that. In the
  // others the request waits, and is made again at the visitor's first press.
  function ambience() {
    if (awake || leaving) return;
    wanted = true;
    open();
    if (!ctx || document.hidden) return;
    quiet(ctx.resume()?.then(() => {
      if (leaving || ctx.state !== "running") return;
      awake = true;
      enterRoom();
    }));
  }

  // Must be called from the visitor's own key press or click.
  function start(from) {
    if (started || leaving) return;
    started = true;
    wake();
    pending = cuesFor(from);
  }

  function enterRoom() {
    if (awake && !leaving) play({ name: "room", at: 0 }, 0);
  }

  // Something on the desk was touched. Never starts the intro or its music.
  function touch(material) {
    const sound = TOUCHES[material];
    const now = performance.now();
    if (!sound || muted || leaving || now - lastTouch < TOUCH_GAP || now < busyUntil[material]) return;
    if (!awake && globalThis.navigator?.userActivation?.hasBeenActive === false) return; // only passing over
    lastTouch = now;
    wake();
    if (!ctx) return;
    enterRoom();
    const turn = turns[material] ?? 0;
    const buffer = buffers[takesOf(material)[turn % 2]];
    if (!buffer) return;
    turns[material] = turn + 1;
    if (sound.whole) busyUntil[material] = now + buffer.duration * 1000;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * TOUCH_PITCH;
    gain.gain.value = sound.gain;
    source.connect(gain);
    gain.connect(bus.near);
    source.start(ctx.currentTime, 0);
  }

  function play(cue, ms) {
    const sound = SOUNDS[cue.name];
    const buffer = buffers[fileOf(cue.name)];
    const late = ms - cue.at;
    if (!buffer) return late > TOO_LATE && !sound.long; // wait for it while it still makes sense
    if (late > TOO_LATE && !sound.long) return true;
    if (cue.name === "room") {
      if (inRoom) return true; // a touch already opened it
      inRoom = true;
    }
    const now = ctx.currentTime;
    const ideal = now - (late + (sound.lead ?? 0)) / 1000 - LIMITER_DELAY - (ctx.outputLatency || 0);
    const when = Math.max(now, ideal);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = cue.rate ?? 1;
    const level = sound.gain * (cue.gain ?? 1);
    gain.gain.value = level;
    if (sound.fade) {
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(level, when + sound.fade);
    }
    if (sound.settle) glide(gain.gain, level * sound.settle, 0.12, when + sound.fade + 0.3);
    if (sound.rise) {
      source.playbackRate.setValueAtTime(sound.rise, when);
      source.playbackRate.linearRampToValueAtTime(1, when + sound.fade);
    }
    let out = gain;
    if (sound.pan && ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = sound.pan;
      gain.connect(pan);
      out = pan;
    }
    source.connect(gain);
    out.connect(bus[sound.bus]);
    if (sound.loop) {
      source.loop = true;
      source.loopStart = LOOP_MARGIN;
      source.loopEnd = buffer.duration - LOOP_MARGIN;
    }
    source.start(when, sound.loop ? LOOP_MARGIN : Math.min(when - ideal, buffer.duration));
    if (sound.duck) {
      glide(bus.music.gain, sound.duck, 0.02, when);
      glide(bus.music.gain, 1, 0.35, when + 0.16);
    }
    return true;
  }

  function update(ms) {
    if (!awake || leaving) return;
    pending = pending.filter((cue) => cue.at - LOOK_AHEAD > ms || !play(cue, ms));
    // Closer to the machine, louder; once inside the screen, it steps back for the music.
    const inside = Math.min(1, Math.max(0, (ms - T.loginStart) / 1800));
    const { zoom } = timelineAt(ms);
    bus.room.gain.value = 1 - 0.6 * zoom; // the crickets stay outside
    bus.machine.gain.value = 0.75 + 0.45 * (zoom - inside * inside * (3 - 2 * inside));
  }

  function close(after) {
    leaving = true;
    const letGo = () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (ctx.state !== "closed") quiet(ctx.close());
    };
    if (awake) setTimeout(letGo, after);
    else letGo(); // nothing was ever heard
  }

  return {
    open,
    load,
    ambience,
    start,
    touch,
    update,
    setMuted(value) {
      muted = value;
      if (ctx) glide(bus.master.gain, value ? 0 : 1, 0.05);
    },
    // The desktop is here: the room goes quiet and the last chord rings out.
    finish() {
      if (!ctx || leaving) return;
      for (const name of ["room", "music", "machine"]) glide(bus[name].gain, 0, 0.45);
      glide(bus.ending.gain, 0, 1.4, ctx.currentTime + 3.8);
      close(8000);
    },
    // The visitor left early.
    stop() {
      if (!ctx || leaving) return;
      glide(bus.master.gain, 0, 0.12);
      close(900);
    },
  };
}
