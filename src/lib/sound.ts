import type { Rarity } from "./superpower";

const MUTE_KEY = "superpower-muted";
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || isMuted()) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function isMuted(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

export function setMuted(muted: boolean): void {
  window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
}

function tone(
  c: AudioContext,
  freq: number,
  start: number,
  duration: number,
  {
    type = "sine",
    volume = 0.2,
    endFreq,
    out,
  }: { type?: OscillatorType; volume?: number; endFreq?: number; out?: AudioNode } = {},
) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(out ?? c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

/** Soft click for each name flash. progress 0 → 1 lowers the pitch as the spin slows. */
export function playTick(progress: number): void {
  const c = audio();
  if (!c) return;
  tone(c, 1900 - progress * 700, c.currentTime, 0.035, { type: "triangle", volume: 0.08 });
}

function noiseSweep(c: AudioContext, start: number, duration: number) {
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 3;
  filter.frequency.setValueAtTime(300, start);
  filter.frequency.exponentialRampToValueAtTime(6000, start + duration);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.25, start + duration * 0.9);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(start);
}

export function playWin(rarity: Rarity): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  if (rarity === "common") {
    tone(c, 880, t, 0.7, { volume: 0.18 });
    tone(c, 1760, t, 0.4, { volume: 0.05 });
  } else if (rarity === "rare") {
    tone(c, 880, t, 0.5, { volume: 0.18 });
    tone(c, 1175, t + 0.12, 0.8, { volume: 0.18 });
  } else if (rarity === "legendary") {
    [523, 659, 784, 1047].forEach((f, i) => tone(c, f, t + i * 0.08, 0.9, { type: "triangle", volume: 0.16 }));
    tone(c, 2093, t + 0.32, 1.2, { volume: 0.05 });
  } else if (rarity === "transcendent") {
    // Transcendent: prismatic swell, a huge choir chord and a shimmer tail.
    noiseSweep(c, t, 0.6);
    [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) =>
      tone(c, f, t + i * 0.05, 2.2, { type: "triangle", volume: 0.09 }),
    );
    tone(c, 130.81, t, 1.8, { volume: 0.4, endFreq: 65 });
    tone(c, 196, t + 0.1, 1.6, { type: "sine", volume: 0.22 });
  } else if (rarity === "beyond") {
    // Beyond: a descending void drone that inverts into a bright ascending swell.
    tone(c, 110, t, 1.2, { type: "sawtooth", volume: 0.3, endFreq: 28 });
    tone(c, 55, t, 1.6, { type: "sine", volume: 0.45, endFreq: 20 });
    noiseSweep(c, t, 0.8);
    const rise = t + 0.9;
    [130.81, 261.63, 392, 587.33, 880].forEach((f, i) =>
      tone(c, f, rise + i * 0.06, 2.4, { type: "triangle", volume: 0.1 }),
    );
    tone(c, 2616.5, rise, 1.6, { type: "sine", volume: 0.05 });
  } else if (rarity === "godlike") {
    // Godlike: absolute silence for a beat, then a wall of pure light.
    const hit = t + 0.35;
    tone(c, 40, hit, 3.2, { volume: 0.75, endFreq: 18 });
    tone(c, 65.41, hit, 2.6, { type: "triangle", volume: 0.28 });
    noiseSweep(c, hit, 1.2);
    [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      tone(c, f, hit + 0.02 + i * 0.035, 3, { type: "sine", volume: 0.075 }),
    );
    for (let i = 0; i < 24; i++) {
      tone(c, 2000 + Math.random() * 3400, hit + Math.random() * 1.8, 0.6, { volume: 0.03 });
    }
  } else if (rarity === "secret") {
    // Secret: eerie low drone and heartbeat in the dark, then a dissonant slam.
    tone(c, 55, t, 1.4, { type: "sawtooth", volume: 0.08, endFreq: 45 });
    [0, 0.35].forEach((d) => tone(c, 70, t + d, 0.25, { volume: 0.5, endFreq: 35 }));
    noiseSweep(c, t + 0.4, 0.5);
    const slam = t + 0.9;
    tone(c, 120, slam, 2, { volume: 0.6, endFreq: 25 });
    tone(c, 60, slam, 1.6, { type: "square", volume: 0.12, endFreq: 28 });
    [466, 494, 740, 988].forEach((f) => tone(c, f, slam, 2.2, { type: "triangle", volume: 0.06 }));
  } else {
    // Mythic: power-up riser, then a heavy bass drop with a bright chord on top.
    noiseSweep(c, t, 0.45);
    tone(c, 200, t, 0.45, { type: "sawtooth", volume: 0.08, endFreq: 1200 });
    const drop = t + 0.45;
    tone(c, 160, drop, 1.6, { volume: 0.6, endFreq: 32 });
    tone(c, 80, drop, 1.2, { type: "square", volume: 0.12, endFreq: 30 });
    [523, 659, 784, 1047, 1319].forEach((f) => tone(c, f, drop, 1.8, { type: "triangle", volume: 0.07 }));
  }
}

/* ---------- Transcendent cutscene soundtrack ---------- */

/** Oscillator with a shaped swell: rises over `attack`, holds, then fades over `release`. */
function voice(
  c: AudioContext,
  out: AudioNode,
  freq: number,
  start: number,
  duration: number,
  {
    type = "sine",
    volume = 0.2,
    endFreq,
    attack = 0.02,
    release = 0.3,
    detune = 0,
  }: { type?: OscillatorType; volume?: number; endFreq?: number; attack?: number; release?: number; detune?: number },
) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.detune.value = detune;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + attack);
  gain.gain.setValueAtTime(volume, Math.max(start + attack, start + duration - release));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(out);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

function noise(
  c: AudioContext,
  out: AudioNode,
  start: number,
  duration: number,
  { from, to, volume, attack, q = 2 }: { from: number; to: number; volume: number; attack: number; q?: number },
) {
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * duration), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + duration);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter).connect(gain).connect(out);
  src.start(start);
}

function hall(c: AudioContext, seconds: number): ConvolverNode {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
  }
  const conv = c.createConvolver();
  conv.buffer = buf;
  return conv;
}

/** Cutscene timeline in seconds — shared with the visuals so sound and picture stay in sync. */
export const TRANSCENDENT_TIMELINE = {
  stars: [0.25, 0.55, 0.85],
  warp: 1.1,
  pixel: 3.7,
  implode: 4.9,
  boom: 5.35,
  continue: 8.6,
  end: 19,
} as const;

/** Plays the full Transcendent soundtrack. Returns a function that fades it out early (skip). */
export function playTranscendent(): () => void {
  const c = audio();
  if (!c) return () => {};
  const T = TRANSCENDENT_TIMELINE;
  const t = c.currentTime + 0.02;

  const master = c.createGain();
  master.gain.value = 0.85;
  master.connect(c.destination);
  const reverb = hall(c, 3.8);
  const wet = c.createGain();
  wet.gain.value = 0.5;
  wet.connect(reverb).connect(master);
  const bus = c.createGain();
  bus.connect(master);
  bus.connect(wet);

  // 1. Three star chimes, each one higher.
  [1319, 1760, 2637].forEach((f, i) => {
    const s = t + (T.stars[i] ?? 0);
    voice(c, bus, f, s, 1.4, { volume: 0.14, release: 1.3 });
    voice(c, bus, f * 2.01, s, 0.7, { volume: 0.03, release: 0.65 });
  });
  voice(c, bus, 55, t, T.warp + 0.2, { type: "sine", volume: 0.12, attack: 0.8, release: 0.3 });

  // 2. Warp: rumble, rising saw and a whooshing noise riser.
  const warpLen = T.pixel - T.warp;
  voice(c, bus, 38, t + T.warp, warpLen + 1.2, { volume: 0.4, endFreq: 70, attack: warpLen, release: 0.4 });
  voice(c, bus, 70, t + T.warp, warpLen, { type: "sawtooth", volume: 0.07, endFreq: 880, attack: warpLen * 0.95, release: 0.1 });
  voice(c, bus, 72, t + T.warp, warpLen, { type: "sawtooth", volume: 0.05, endFreq: 892, attack: warpLen * 0.95, release: 0.1, detune: 12 });
  noise(c, bus, t + T.warp, warpLen + 0.15, { from: 180, to: 9000, volume: 0.22, attack: warpLen });

  // 3. Pixelate: a glitchy 8-bit arpeggio that keeps speeding up.
  const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
  let s = t + T.pixel;
  let step = 0.1;
  while (s < t + T.implode) {
    const f = scale[Math.floor(Math.random() * scale.length)] ?? 880;
    voice(c, bus, f, s, 0.08, { type: "square", volume: 0.045, release: 0.05 });
    s += step;
    step = Math.max(0.028, step * 0.9);
  }
  voice(c, bus, 110, t + T.pixel, T.implode - T.pixel, { type: "square", volume: 0.05, endFreq: 220, attack: 1, release: 0.05 });

  // 4. Implosion: everything gets sucked inward, then a beat of silence.
  const suck = T.boom - T.implode - 0.08;
  voice(c, bus, 2600, t + T.implode, suck, { volume: 0.16, endFreq: 70, attack: suck * 0.9, release: 0.03 });
  noise(c, bus, t + T.implode, suck, { from: 9000, to: 250, volume: 0.25, attack: suck * 0.9 });

  // 5. Detonation: huge sub drop, crack and a bell.
  const b = t + T.boom;
  voice(c, bus, 150, b, 3.2, { volume: 0.85, endFreq: 26, release: 2.8 });
  voice(c, bus, 75, b, 2.2, { type: "square", volume: 0.14, endFreq: 24, release: 2 });
  noise(c, bus, b, 1.6, { from: 4000, to: 120, volume: 0.6, attack: 0.01, q: 0.6 });
  [1047, 1568, 2093, 3136].forEach((f, i) => voice(c, bus, f, b, 4, { type: "sine", volume: 0.09 / (i + 1), release: 3.9 }));

  // 6. Heavenly choir chord that swells through the reveal.
  const choir = c.createBiquadFilter();
  choir.type = "lowpass";
  choir.Q.value = 0.8;
  choir.frequency.setValueAtTime(400, b);
  choir.frequency.exponentialRampToValueAtTime(2600, b + 2);
  choir.connect(bus);
  const chordLen = T.end - T.boom - 1;
  [130.81, 196, 261.63, 329.63, 392, 493.88, 587.33, 783.99].forEach((f) =>
    [-9, 0, 9].forEach((d) =>
      voice(c, choir, f, b + 0.05, chordLen, { type: "sawtooth", volume: 0.016, attack: 1.2, release: 4, detune: d }),
    ),
  );
  [523.25, 659.25, 783.99, 1046.5].forEach((f) =>
    voice(c, bus, f, b + 0.4, chordLen, { volume: 0.03, attack: 2, release: 4 }),
  );

  // 7. Sparkles drifting over the top.
  for (let i = 0; i < 46; i++) {
    const at = b + 0.3 + Math.random() * (chordLen - 2);
    voice(c, bus, 2000 + Math.random() * 3200, at, 0.5, { volume: 0.025, release: 0.48 });
  }

  return () => {
    const now = c.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    window.setTimeout(() => master.disconnect(), 800);
  };
}

/** Bright prismatic chime when the transcendent power settles into the box. */
export function playTranscendentSettle(): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(c, f, t + i * 0.06, 1.4, { type: "triangle", volume: 0.1 }));
}

/* ---------- Beyond cutscene soundtrack ---------- */

/** Cutscene timeline in seconds — shared with the visuals so sound and picture stay in sync. */
export const BEYOND_TIMELINE = {
  unfold: 0,
  tear: 1.6,
  void: 4.2,
  reveal: 6.4,
  continue: 11,
  end: 22,
} as const;

/**
 * Plays the full Beyond soundtrack: glass bells, a reality tearing apart,
 * a long drop into silence and one final bell from outside the frame.
 * Returns a function that fades it out early (skip).
 */
export function playBeyond(): () => void {
  const c = audio();
  if (!c) return () => {};
  const T = BEYOND_TIMELINE;
  const t = c.currentTime + 0.02;

  const master = c.createGain();
  master.gain.value = 0.9;
  master.connect(c.destination);
  const reverb = hall(c, 5.5);
  const wet = c.createGain();
  wet.gain.value = 0.65;
  wet.connect(reverb).connect(master);
  const bus = c.createGain();
  bus.connect(master);
  bus.connect(wet);

  // 1. Unfold: detuned glass bells ringing into an empty room.
  [523.25, 622.25, 783.99, 987.77].forEach((f, i) => {
    const s = t + i * 0.24;
    voice(c, bus, f, s, 3.4, { type: "sine", volume: 0.085, release: 3.1 });
    voice(c, bus, f * 1.006, s, 3.4, { type: "sine", volume: 0.065, release: 3.1 });
    voice(c, bus, f * 2.01, s, 1.6, { type: "sine", volume: 0.022, release: 1.5 });
  });

  // 2. A low detuned pair an octave apart: something enormous, patiently waiting.
  voice(c, bus, 55, t, T.tear + 1.6, { type: "sawtooth", volume: 0.09, endFreq: 41, attack: 1.4, release: 0.6 });
  voice(c, bus, 55 * 1.014, t, T.tear + 1.6, { type: "sawtooth", volume: 0.07, endFreq: 40, attack: 1.4, release: 0.6 });
  voice(c, bus, 27.5, t, T.tear + 2.2, { type: "sine", volume: 0.22, endFreq: 20, attack: 1.6, release: 0.8 });

  // 3. Tear: the world coming apart — noise falling away with hard stutters.
  const tearLen = T.void - T.tear;
  noise(c, bus, t + T.tear, tearLen, { from: 7000, to: 300, volume: 0.2, attack: tearLen * 0.85 });
  for (let i = 0; i < 9; i++) {
    const at = t + T.tear + Math.random() * tearLen * 0.8;
    voice(c, bus, 1400 + Math.random() * 2600, at, 0.05, { type: "square", volume: 0.05, endFreq: 300, release: 0.04 });
  }
  // Falling debris: small glassy fragments sliding down the scale.
  for (let i = 0; i < 16; i++) {
    const at = t + T.tear + Math.random() * tearLen;
    voice(c, bus, 1800 + Math.random() * 3400, at, 0.32, { type: "triangle", volume: 0.03, endFreq: 400, release: 0.3 });
  }

  // 4. Void: everything drains away to almost nothing. A held breath.
  const voidLen = T.reveal - T.void;
  voice(c, bus, 82.41, t + T.void, voidLen, { type: "sine", volume: 0.16, endFreq: 41, attack: voidLen * 0.5, release: voidLen * 0.5 });
  voice(c, bus, 123.47, t + T.void, voidLen * 0.8, { type: "sine", volume: 0.05, endFreq: 61, attack: voidLen * 0.5, release: voidLen * 0.4 });

  // 5. Reveal: a single enormous bell struck from very far away.
  const r = t + T.reveal;
  voice(c, bus, 65.41, r, 5.5, { type: "sine", volume: 0.55, endFreq: 32, release: 5 });
  voice(c, bus, 98, r, 4.6, { type: "sine", volume: 0.22, endFreq: 48, release: 4 });
  voice(c, bus, 196, r, 3.8, { type: "sine", volume: 0.11, release: 3.6 });
  voice(c, bus, 261.63, r, 3.2, { type: "sine", volume: 0.06, release: 3 });
  voice(c, bus, 392, r, 2.4, { type: "sine", volume: 0.03, release: 2.3 });
  noise(c, bus, r, 1.4, { from: 5000, to: 200, volume: 0.16, attack: 0.01 });
  // The seam opening: a thin, high, ringing edge.
  voice(c, bus, 2093, r, 2.6, { type: "sine", volume: 0.035, release: 2.5 });

  // 6. A slow, sourceless shimmer that never resolves.
  for (let i = 0; i < 22; i++) {
    const at = r + 0.4 + Math.random() * (T.end - T.reveal - 1.5);
    voice(c, bus, 1200 + Math.random() * 2800, at, 0.9, { type: "sine", volume: 0.018, release: 0.88 });
  }

  return () => {
    const now = c.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    window.setTimeout(() => master.disconnect(), 800);
  };
}

/** Cold, hollow chime when the Beyond power settles into the box. */
export function playBeyondSettle(): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  [311.13, 415.3, 622.25].forEach((f, i) =>
    tone(c, f, t + i * 0.09, 2.2, { type: "sine", volume: 0.075 }),
  );
  tone(c, 77.78, t, 1.6, { volume: 0.16 });
}

/* ---------- Godlike cutscene soundtrack ---------- */

/** Cutscene timeline in seconds — shared with the visuals so sound and picture stay in sync. */
export const GODLIKE_TIMELINE = {
  silence: 0,
  hum: 1.2,
  bloom: 4,
  nova: 6,
  reveal: 8,
  continue: 13,
  end: 26,
} as const;

/**
 * Plays the full Godlike soundtrack: a long silence, a rising choir, a blinding
 * nova and a golden chord that never fades. Returns a function that fades it out (skip).
 */
export function playGodlike(): () => void {
  const c = audio();
  if (!c) return () => {};
  const T = GODLIKE_TIMELINE;
  const t = c.currentTime + 0.02;

  const master = c.createGain();
  master.gain.value = 0.95;
  master.connect(c.destination);
  const reverb = hall(c, 6.5);
  const wet = c.createGain();
  wet.gain.value = 0.7;
  wet.connect(reverb).connect(master);
  const bus = c.createGain();
  bus.connect(master);
  bus.connect(wet);

  // 1. Silence, then a single organ pedal far below.
  voice(c, bus, 65.41, t + T.hum, T.bloom - T.hum + 1.4, { type: "sine", volume: 0.26, attack: 2.4, release: 1.2 });
  voice(c, bus, 98, t + T.hum, T.bloom - T.hum + 1.2, { type: "sine", volume: 0.16, attack: 2.6, release: 1 });
  voice(c, bus, 32.7, t + T.hum, T.bloom - T.hum + 1.6, { type: "sine", volume: 0.3, attack: 2.2, release: 1.4 });

  // 2. The choir rises: a wide major ninth, dozens of detuned voices, slowly opening.
  const choir = c.createBiquadFilter();
  choir.type = "lowpass";
  choir.Q.value = 0.7;
  choir.frequency.setValueAtTime(260, t + T.hum);
  choir.frequency.exponentialRampToValueAtTime(3400, t + T.bloom + 1.4);
  choir.connect(bus);
  const chord = [130.81, 196, 261.63, 329.63, 392, 493.88, 587.33, 783.99, 987.77];
  const choirLen = T.nova - T.hum;
  chord.forEach((f, i) => {
    [-11, -5, 0, 6, 11].forEach((d) => {
      voice(c, choir, f, t + T.hum + i * 0.05, choirLen + 2, {
        type: "sawtooth",
        volume: 0.014,
        attack: choirLen * 0.75,
        release: 3,
        detune: d,
      });
    });
  });

  // 3. Ascending shimmer: bells climbing toward the light.
  for (let i = 0; i < 26; i++) {
    const at = t + T.hum + (i / 26) * (T.bloom - T.hum);
    const f = 523.25 * Math.pow(2, (i / 26) * 3);
    voice(c, bus, f, at, 1.1, { type: "sine", volume: 0.03, release: 1 });
    voice(c, bus, f * 2, at, 0.7, { type: "sine", volume: 0.012, release: 0.65 });
  }

  // 4. Bloom: the light thickens, a low swell underneath it.
  voice(c, bus, 130.81, t + T.bloom, T.nova - T.bloom, { type: "sawtooth", volume: 0.1, endFreq: 261, attack: T.nova - T.bloom });
  noise(c, bus, t + T.bloom, T.nova - T.bloom, { from: 400, to: 12000, volume: 0.16, attack: T.nova - T.bloom });

  // 5. Nova: the sun arrives. Sub drop, enormous crash, and a great golden bell.
  const n = t + T.nova;
  voice(c, bus, 196, n, 3.4, { type: "sine", volume: 0.8, endFreq: 32, release: 3 });
  voice(c, bus, 98, n, 2.8, { type: "square", volume: 0.13, endFreq: 30, release: 2.6 });
  noise(c, bus, n, 1.8, { from: 9000, to: 160, volume: 0.5, attack: 0.01, q: 0.5 });
  [523.25, 784, 1046.5, 1568, 2093].forEach((f, i) =>
    voice(c, bus, f, n + 0.02 + i * 0.02, 5, { type: "sine", volume: 0.075 / (i * 0.5 + 1), release: 4.8 }),
  );
  [130.81, 196, 261.63, 329.63].forEach((f) =>
    voice(c, bus, f, n + 0.04, 6, { type: "triangle", volume: 0.045, release: 5.8 }),
  );

  // 6. Reveal: the chord holds, warm and enormous, with a slow tremolo.
  const sustain = c.createGain();
  sustain.gain.value = 0.9;
  sustain.connect(bus);
  const trem = c.createOscillator();
  const tremGain = c.createGain();
  trem.frequency.value = 3.2;
  tremGain.gain.value = 0.05;
  trem.connect(tremGain).connect(sustain.gain);
  trem.start(t + T.reveal);
  trem.stop(t + T.end + 1);
  const chord2 = [130.81, 196, 261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5];
  chord2.forEach((f, i) => {
    voice(c, sustain, f, t + T.reveal, T.end - T.reveal + 2, {
      type: "triangle",
      volume: 0.032,
      attack: 2.2,
      release: 5,
      detune: i % 2 === 0 ? -4 : 4,
    });
  });

  // 7. Golden motes drifting up over the sustained chord.
  for (let i = 0; i < 54; i++) {
    const at = t + T.reveal + Math.random() * (T.end - T.reveal - 1);
    voice(c, bus, 1800 + Math.random() * 3600, at, 0.7, { volume: 0.022, release: 0.66 });
  }

  // 8. Golden hour: a slow wind of clouds and an endless cascade of bells.
  noise(c, bus, t + T.bloom, T.end - T.bloom + 2, { from: 220, to: 900, volume: 0.05, attack: 6, q: 0.8 });
  const bellScale = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
  for (let i = 0; i < 90; i++) {
    const at = t + T.reveal + Math.random() * (T.end - T.reveal - 1.5);
    const f = bellScale[Math.floor(Math.random() * bellScale.length)]!;
    voice(c, bus, f, at, 1.6 + Math.random() * 1.6, { type: "sine", volume: 0.016, attack: 0.02, release: 1.6 });
    if (Math.random() < 0.4) {
      voice(c, bus, f * 2.01, at, 1.1, { type: "sine", volume: 0.008, release: 1.1 });
    }
  }

  // 9. A warm string of high harmonics that keeps the golden hour alive.
  [1567.98, 1975.53, 2349.32, 3135.96].forEach((f, i) => {
    voice(c, sustain, f, t + T.reveal + 0.6 + i * 0.35, T.end - T.reveal - 1, {
      type: "sine",
      volume: 0.011,
      attack: 3.5,
      release: 6,
      detune: i % 2 === 0 ? -6 : 6,
    });
  });

  return () => {
    const now = c.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    window.setTimeout(() => master.disconnect(), 1000);
  };
}

/** Pure, ringing chime when the Godlike power settles into the box. */
export function playGodlikeSettle(): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) =>
    tone(c, f, t + i * 0.07, 3.2, { type: "sine", volume: 0.085 }),
  );
  tone(c, 65.41, t, 2.4, { volume: 0.22 });
}

/* ---------- Unworldly / Cataclysmic / Cosmic / How cutscenes ---------- */

/**
 * Shared cutscene timeline in seconds. The canvas component and the soundtrack
 * both read these numbers, so picture and score stay locked together.
 */
export interface NewTierTimeline {
  omen: number;
  gather: number;
  breach: number;
  reveal: number;
  continue: number;
  end: number;
}

/** Default pacing, used by Unworldly / Cosmic / How. */
export const NEW_TIER_TIMELINE: NewTierTimeline = {
  omen: 0,
  gather: 2.8,
  breach: 7.2,
  reveal: 10.6,
  continue: 16.2,
  end: 23,
};

/**
 * Cataclysmic runs longer because the shot keeps pulling back:
 * city under nuclear strike, then the country, then orbit, then the planet.
 */
export const CATACLYSMIC_TIMELINE: NewTierTimeline = {
  omen: 0,
  gather: 6.4,
  breach: 12.2,
  reveal: 20.2,
  continue: 26,
  end: 31.5,
};

/**
 * The supreme ladder (1 in 5M up to 1 in 1B). Each step up the ladder gets a
 * longer, slower build so the rarest tier feels like it takes forever.
 */
export const SUPREME_TIMELINES: Partial<Record<Rarity, NewTierTimeline>> = {
  divine: { omen: 0, gather: 2.6, breach: 6, reveal: 9.4, continue: 13.5, end: 18 },
  eternal: { omen: 0, gather: 2.8, breach: 6.6, reveal: 10.4, continue: 14.5, end: 19 },
  infinity: { omen: 0, gather: 3, breach: 7.2, reveal: 11.4, continue: 15.5, end: 20 },
  oblivion: { omen: 0, gather: 3.2, breach: 7.8, reveal: 12.4, continue: 17, end: 21.5 },
  singularity: { omen: 0, gather: 3.4, breach: 8.4, reveal: 13.6, continue: 18.5, end: 23 },
};

const TIMELINES: Partial<Record<Rarity, NewTierTimeline>> = {
  cataclysmic: CATACLYSMIC_TIMELINE,
  ...SUPREME_TIMELINES,
};

/** Pacing for a rarity, falling back to the shared default. */
export const timelineFor = (rarity: Rarity): NewTierTimeline =>
  TIMELINES[rarity] ?? NEW_TIER_TIMELINE;

/** Plays a full cinematic score for the four ultra-rare tiers. Returns a fade-out (skip). */
export function playNewTier(rarity: Rarity): () => void {
  const c = audio();
  if (!c) return () => {};
  const T = timelineFor(rarity);
  const t = c.currentTime + 0.02;

  const master = c.createGain();
  master.gain.value = 0.9;
  master.connect(c.destination);
  const reverb = hall(c, 5.2);
  const wet = c.createGain();
  wet.gain.value = 0.55;
  wet.connect(reverb).connect(master);
  const bus = c.createGain();
  bus.connect(master);
  bus.connect(wet);

  const build = T.breach - T.gather;
  const tail = T.end - T.reveal - 1;

  if (rarity === "unworldly") {
    // A sub drone sags under everything while the singularity drags the world in.
    voice(c, bus, 27.5, t, T.end, { volume: 0.26, attack: 2, release: 4, endFreq: 21 });
    voice(c, bus, 55, t, T.gather + 1.2, { volume: 0.16, attack: 2.5, release: 2, endFreq: 41 });
    [1318.5, 1760, 2093].forEach((f, i) =>
      voice(c, bus, f, t + 0.6 + i * 1.15, 2.6, { volume: 0.045, attack: 0.05, release: 2.4 }),
    );
    // the pull: rising saw, widening noise, quickening pulse
    voice(c, bus, 60, t + T.gather, build, { type: "sawtooth", volume: 0.14, attack: build * 0.85, release: 0.4, endFreq: 470 });
    noise(c, bus, t + T.gather, build, { from: 110, to: 2800, volume: 0.15, attack: build * 0.8, q: 1.6 });
    for (let i = 0; i < 9; i++) {
      const at = T.gather + Math.pow(i / 9, 1.7) * build;
      voice(c, bus, 44, t + at, 0.4, { volume: 0.2, attack: 0.01, release: 0.35, endFreq: 30 });
    }
    // the horizon swallows everything
    noise(c, bus, t + T.breach, 1.5, { from: 7200, to: 70, volume: 0.3, attack: 0.35, q: 1.2 });
    voice(c, bus, 900, t + T.breach, 1.4, { type: "sawtooth", volume: 0.16, attack: 0.3, release: 0.9, endFreq: 26 });
    // reveal
    const r = t + T.reveal;
    voice(c, bus, 150, r, 3.4, { volume: 0.6, attack: 0.02, release: 3, endFreq: 22 });
    [130.81, 196, 261.63, 329.63, 392].forEach((f, i) =>
      voice(c, bus, f, r + i * 0.06, tail, { type: "triangle", volume: 0.085, attack: 0.5, release: 5, detune: i % 2 ? 7 : -7 }),
    );
    [1046.5, 1568, 2093, 2637].forEach((f, i) =>
      voice(c, bus, f, r + 0.5 + i * 0.4, 4.5, { volume: 0.035, attack: 0.1, release: 4 }),
    );
  } else if (rarity === "cataclysmic") {
    // Sirens in a city, five warheads, a continent on fire, then the planet comes apart.
    voice(c, bus, 32, t, T.end, { volume: 0.2, attack: 2.4, release: 5, endFreq: 24 });
    // air-raid siren over the skyline
    voice(c, bus, 240, t + 0.3, 5.6, { type: "sawtooth", volume: 0.05, attack: 1.4, release: 1.4, endFreq: 300, detune: -14 });
    voice(c, bus, 240, t + 0.3, 5.6, { type: "sawtooth", volume: 0.05, attack: 1.4, release: 1.4, endFreq: 300, detune: 14 });
    // the five city strikes
    [2.15, 3.3, 4.2, 5.05, 5.8].forEach((hit, i) => {
      noise(c, bus, t + hit, 1.1, { from: 4600, to: 60, volume: 0.34, attack: 0.01, q: 0.8 });
      voice(c, bus, 92 - i * 4, t + hit, 1.5, { volume: 0.5, attack: 0.01, release: 1.2, endFreq: 26 });
    });
    // the camera climbs: country-wide firestorm
    noise(c, bus, t + T.gather, T.breach - T.gather, { from: 46, to: 210, volume: 0.22, attack: 1.6, q: 0.9 });
    voice(c, bus, 41, t + T.gather, T.breach - T.gather, { volume: 0.16, attack: 1.4, release: 2, endFreq: 33 });
    for (let i = 0; i < 16; i++) {
      const at = T.gather + 0.5 + Math.pow(i / 16, 1.25) * (T.breach - T.gather - 0.8);
      noise(c, bus, t + at, 0.7, { from: 2400, to: 90, volume: 0.1 + i * 0.008, attack: 0.02, q: 0.9 });
    }
    // leaving the atmosphere
    noise(c, bus, t + T.breach, 3.2, { from: 180, to: 3200, volume: 0.16, attack: 2.2, q: 1.4 });
    voice(c, bus, 55, t + T.breach, 3.4, { type: "sawtooth", volume: 0.1, attack: 2.4, release: 1, endFreq: 440 });
    // orbital hush
    voice(c, bus, 1174.7, t + T.breach + 3, 2.6, { volume: 0.03, attack: 1.2, release: 2.2 });
    // the crust cracks
    noise(c, bus, t + T.reveal - 3, 2, { from: 9000, to: 1600, volume: 0.16, attack: 0.5, q: 2.2 });
    voice(c, bus, 320, t + T.reveal - 3, 2, { type: "sawtooth", volume: 0.09, attack: 1.6, release: 0.6, endFreq: 90 });
    // detonation
    noise(c, bus, t + T.reveal - 1, 2.8, { from: 6400, to: 38, volume: 0.52, attack: 0.01, q: 0.7 });
    voice(c, bus, 74, t + T.reveal - 1, 3.2, { volume: 0.85, attack: 0.01, release: 2.8, endFreq: 16 });
    for (let i = 0; i < 30; i++) {
      noise(c, bus, t + T.reveal - 1 + 0.1 + Math.random() * 2.6, 0.5, { from: 3000 + Math.random() * 4000, to: 120, volume: 0.05, attack: 0.01, q: 1.1 });
    }
    // reveal chord over the debris
    const cr = t + T.reveal;
    voice(c, bus, 150, cr, 3.6, { volume: 0.6, attack: 0.02, release: 3.2, endFreq: 24 });
    [98, 146.83, 196, 246.94, 293.66].forEach((f, i) =>
      voice(c, bus, f, cr + i * 0.07, tail, { type: "triangle", volume: 0.085, attack: 0.6, release: 5, detune: i % 2 ? 6 : -6 }),
    );
    [1174.7, 1567.98, 2349.3].forEach((f, i) =>
      voice(c, bus, f, cr + 0.6 + i * 0.5, 4.2, { volume: 0.03, attack: 0.1, release: 3.6 }),
    );
  } else if (rarity === "cosmic") {
    // Ascension: airy pad, bells climbing an octave, atmosphere breaking open.
    [261.63, 329.63, 392].forEach((f, i) =>
      voice(c, bus, f, t, T.gather + 1.5, { type: "triangle", volume: 0.055, attack: 2.2, release: 2, detune: i * 4 }),
    );
    voice(c, bus, 65.41, t, T.end, { volume: 0.14, attack: 2.5, release: 4 });
    noise(c, bus, t + T.gather, build, { from: 220, to: 3200, volume: 0.14, attack: build * 0.85, q: 1.3 });
    const climb = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093, 2349.32];
    climb.forEach((f, i) =>
      voice(c, bus, f, t + T.gather + (i / climb.length) * build, 1.5, { volume: 0.05, attack: 0.02, release: 1.3 }),
    );
    noise(c, bus, t + T.breach, 1.3, { from: 9000, to: 220, volume: 0.3, attack: 0.25, q: 1.5 });
    [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) =>
      voice(c, bus, f, t + T.breach + 0.2 + i * 0.05, 2.4, { volume: 0.05, attack: 0.02, release: 2.2 }),
    );
    // wide major chord
    const r = t + T.reveal;
    voice(c, bus, 110, r, 3, { volume: 0.5, attack: 0.02, release: 2.6, endFreq: 40 });
    [130.81, 196, 261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) =>
      voice(c, bus, f, r + i * 0.04, tail, { volume: 0.07, attack: 0.9, release: 5, detune: i % 2 ? 5 : -5 }),
    );
    [1567.98, 1975.53, 2349.32, 3135.96].forEach((f, i) =>
      voice(c, bus, f, r + 0.8 + i * 0.35, 4.4, { volume: 0.028, attack: 0.4, release: 4 }),
    );
  } else {
    // HOW: digital stutter that cuts out entirely, then something wrong answers.
    voice(c, bus, 55, t, T.gather, { volume: 0.12, attack: 1.5, release: 1.5 });
    for (let i = 0; i < 8; i++) {
      voice(c, bus, 1800 + Math.random() * 1600, t + i * 0.33 + Math.random() * 0.1, 0.05, {
        type: "square",
        volume: 0.03,
        attack: 0.003,
        release: 0.04,
      });
    }
    for (let i = 0; i < 26; i++) {
      const at = T.gather + (i / 26) * build;
      const f = [220, 233.08, 311.13, 466.16][i % 4] ?? 220;
      voice(c, bus, f, t + at, 0.09, { type: "square", volume: 0.035 + i * 0.0015, attack: 0.003, release: 0.06 });
    }
    voice(c, bus, 110, t + T.gather, build, { type: "sawtooth", volume: 0.1, attack: build * 0.9, release: 0.2, endFreq: 233 });
    noise(c, bus, t + T.gather, build, { from: 400, to: 5200, volume: 0.12, attack: build * 0.9, q: 2.4 });
    // the record stops
    noise(c, bus, t + T.breach + 0.25, 0.9, { from: 8200, to: 380, volume: 0.34, attack: 0.01, q: 0.9 });
    voice(c, bus, 2400, t + T.breach + 0.25, 1.1, { type: "sawtooth", volume: 0.14, attack: 0.02, release: 0.9, endFreq: 150 });
    const r = t + T.reveal;
    voice(c, bus, 90, r, 3, { volume: 0.5, attack: 0.02, release: 2.6, endFreq: 28 });
    [110, 164.81, 220, 277.18].forEach((f, i) =>
      voice(c, bus, f, r + i * 0.05, tail, { volume: 0.08, attack: 0.8, release: 5, detune: i % 2 ? 19 : -19 }),
    );
    for (let i = 0; i < 12; i++) {
      voice(c, bus, 2600 + Math.random() * 2400, r + Math.random() * 4, 0.4, { type: "triangle", volume: 0.02, attack: 0.01, release: 0.35 });
    }
  }

  return () => {
    const now = c.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    window.setTimeout(() => master.disconnect(), 1000);
  };
}
