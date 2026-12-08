// Background music: an original, chill lo-fi chiptune loop with soft rain.
// It is written as note data and rendered once into a looping buffer with an
// OfflineAudioContext, so there are no audio files to license and the loop
// never stutters when the page is busy. Everything below is part of this
// project (see CREDITS.md).

const NOTES = new Map([
  ['C', 0],
  ['C#', 1],
  ['D', 2],
  ['D#', 3],
  ['E', 4],
  ['F', 5],
  ['F#', 6],
  ['G', 7],
  ['G#', 8],
  ['A', 9],
  ['A#', 10],
  ['B', 11],
]);

/** 'A4' -> 440 Hz. Returns null for anything that isn't a note name. */
export function noteFrequency(name) {
  const match = /^([A-G]#?)([0-8])$/.exec(String(name));
  if (!match) return null;
  const midi = (Number(match[2]) + 1) * 12 + NOTES.get(match[1]);
  return 440 * 2 ** ((midi - 69) / 12);
}

const FMAJ7 = ['F3', 'A3', 'C4', 'E4'];
const EM7 = ['E3', 'G3', 'B3', 'D4'];
const DM7 = ['D3', 'F3', 'A3', 'C4'];
const G7 = ['D3', 'F3', 'G3', 'B3'];
const CMAJ7 = ['C3', 'E3', 'G3', 'B3'];

/**
 * The song, in beats from the start of the loop: [beat, length, note(s)].
 * 8 bars of 4/4 at a slow, laid-back tempo. Chords walk down
 * Fmaj7 - Em7 - Dm7 - Cmaj7 (IV - iii - ii - I in C major), twice.
 */
export const SONG = Object.freeze({
  bpm: 76,
  bars: 8,
  // Soft "electric piano" chords: a hit on 1, then a lazy one on the "and" of 3
  keys: Object.freeze(
    [FMAJ7, EM7, DM7, CMAJ7, FMAJ7, EM7, DM7, CMAJ7].flatMap((chord, bar) => {
      const b = bar * 4;
      if (bar === 6)
        return [
          [b, 2, DM7],
          [b + 2, 2, G7],
        ];
      return [
        [b, 2.4, chord],
        [b + 2.5, 1.5, chord],
      ];
    })
  ),
  // Triangle bass, like the NES triangle channel
  bass: Object.freeze(
    ['F2', 'E2', 'D2', 'C2', 'F2', 'E2', 'D2', 'C2'].flatMap((root, bar) => {
      const b = bar * 4;
      if (bar === 6)
        return [
          [b, 1.5, 'D2'],
          [b + 2, 2, 'G2'],
        ];
      return [
        [b, 1.5, root],
        [b + 2.5, 1, root],
      ];
    })
  ),
  // A sparse, original melody (mostly C major pentatonic)
  melody: Object.freeze([
    [1, 0.5, 'A4'],
    [1.5, 0.5, 'C5'],
    [2, 1.5, 'E5'],
    [4.5, 0.5, 'D5'],
    [5, 1, 'B4'],
    [6.5, 1, 'G4'],
    [8, 0.5, 'A4'],
    [8.5, 0.5, 'C5'],
    [9, 1, 'D5'],
    [10.5, 0.5, 'E5'],
    [12, 1, 'D5'],
    [13, 0.5, 'C5'],
    [13.5, 2, 'G4'],
    [17, 0.5, 'E5'],
    [17.5, 0.5, 'G5'],
    [18, 1, 'A5'],
    [20, 0.5, 'G5'],
    [20.5, 1, 'E5'],
    [22, 1, 'D5'],
    [24, 0.5, 'C5'],
    [24.5, 0.5, 'D5'],
    [25, 1, 'F5'],
    [26, 0.5, 'D5'],
    [26.5, 0.5, 'B4'],
    [28, 2.5, 'C5'],
  ]),
  // Boom-bap: kick on 1 and the "and" of 3, soft snare on 2 and 4,
  // a quiet swung shaker on the off-beats
  kick: Object.freeze([0, 2.5]),
  snare: Object.freeze([1, 3]),
  shaker: Object.freeze([0.5, 1.5, 2.5, 3.5]),
  swing: 0.08, // beats the off-beat shaker lands late
});

export const beatSeconds = () => 60 / SONG.bpm;
export const loopBeats = () => SONG.bars * 4;
export const loopSeconds = () => loopBeats() * beatSeconds();

/**
 * How loud the music sits under the game's master volume. Menu is about 10 dB
 * under the color tones; in a game it ducks about 7 dB more, so it keeps
 * playing in the background while the tones stand out.
 */
export const MUSIC_LEVELS = new Map([
  ['menu', 1.5],
  ['game', 0.65],
]);

/** Small seeded random numbers so the rain sounds the same on every visit. */
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noiseBuffer(ctx, seconds, seed) {
  const random = seededRandom(seed);
  const length = Math.ceil(seconds * ctx.sampleRate);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  buffer.copyToChannel(
    Float32Array.from({ length }, () => random() * 2 - 1),
    0
  );
  return buffer;
}

/** Attack, gentle decay, release, all inside the note so the loop stays seamless. */
function envelope(param, start, seconds, peak, sustain = 0.6) {
  const attack = Math.min(0.02, seconds / 4);
  const release = Math.min(0.25, seconds / 3);
  const end = start + seconds;
  param.setValueAtTime(0, start);
  param.linearRampToValueAtTime(peak, start + attack);
  param.setTargetAtTime(peak * sustain, start + attack, 0.3);
  param.setValueAtTime(peak * sustain * 0.9, end - release);
  param.linearRampToValueAtTime(0, end);
}

/**
 * Renders one loop of the song. Low sample rate on purpose: it is lo-fi,
 * it renders twice as fast, and it uses half the memory.
 * @returns {Promise<AudioBuffer|null>}
 */
export async function renderLoop({
  OfflineContext = globalThis.OfflineAudioContext,
  sampleRate = 22050,
} = {}) {
  if (!OfflineContext) return null;
  const beat = beatSeconds();
  const seconds = loopSeconds();
  const ctx = new OfflineContext(
    1,
    Math.ceil(seconds * sampleRate),
    sampleRate
  );
  const at = (beats) => beats * beat;

  // Mix bus: a low-pass for the muffled, cassette-like lo-fi sound
  const mix = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3200;
  mix.connect(tone).connect(ctx.destination);

  // Tape wobble: pitch drifts a few cents. Whole cycles per loop, no seam.
  const wobble = ctx.createOscillator();
  const wobbleDepth = ctx.createGain();
  wobble.frequency.value = 6 / seconds;
  wobbleDepth.gain.value = 7; // cents
  wobble.connect(wobbleDepth);
  wobble.start(0);

  function note(type, name, start, length, peak, { sustain, wave } = {}) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    if (wave) osc.setPeriodicWave(wave);
    else osc.type = type;
    osc.frequency.value = noteFrequency(name);
    wobbleDepth.connect(osc.detune);
    envelope(env.gain, start, length, peak, sustain);
    osc.connect(env).connect(mix);
    osc.start(start);
    osc.stop(start + length);
  }

  // 25% pulse wave, the softer NES lead sound
  const harmonics = 32;
  const real = new Float32Array(harmonics);
  const imag = Float32Array.from({ length: harmonics }, (_, n) =>
    n === 0 ? 0 : (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25)
  );
  const pulse = ctx.createPeriodicWave(real, imag);

  for (const [b, len, chord] of SONG.keys) {
    for (const name of chord) note('triangle', name, at(b), at(len), 0.055);
  }
  for (const [b, len, name] of SONG.bass) {
    note('triangle', name, at(b), at(len), 0.42, { sustain: 0.8 });
  }
  for (const [b, len, name] of SONG.melody) {
    note(null, name, at(b), at(len), 0.1, { wave: pulse, sustain: 0.7 });
  }

  // Drums
  const hits = noiseBuffer(ctx, 0.3, 7);
  function noiseHit(start, length, peak, filterType, frequency) {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    src.buffer = hits;
    filter.type = filterType;
    filter.frequency.value = frequency;
    env.gain.setValueAtTime(peak, start);
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    src.connect(filter).connect(env).connect(mix);
    src.start(start);
    src.stop(start + length);
  }
  for (let bar = 0; bar < SONG.bars; bar += 1) {
    for (const k of SONG.kick) {
      const start = at(bar * 4 + k);
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.frequency.setValueAtTime(110, start);
      osc.frequency.exponentialRampToValueAtTime(42, start + 0.14);
      env.gain.setValueAtTime(0.55, start);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      osc.connect(env).connect(mix);
      osc.start(start);
      osc.stop(start + 0.3);
    }
    for (const s of SONG.snare)
      noiseHit(at(bar * 4 + s), 0.16, 0.14, 'bandpass', 1600);
    for (const h of SONG.shaker) {
      noiseHit(at(bar * 4 + h + SONG.swing), 0.05, 0.04, 'bandpass', 4200);
    }
  }

  // Rain: filtered noise that swells gently, three whole swells per loop
  const rain = ctx.createBufferSource();
  const rainLow = ctx.createBiquadFilter();
  const rainHigh = ctx.createBiquadFilter();
  const rainLevel = ctx.createGain();
  const swell = ctx.createOscillator();
  const swellDepth = ctx.createGain();
  rain.buffer = noiseBuffer(ctx, seconds, 42);
  rainHigh.type = 'highpass';
  rainHigh.frequency.value = 500;
  rainLow.type = 'lowpass';
  rainLow.frequency.value = 3800;
  rainLevel.gain.value = 0.045;
  swell.frequency.value = 3 / seconds;
  swellDepth.gain.value = 0.015;
  swell.connect(swellDepth).connect(rainLevel.gain);
  rain.connect(rainHigh).connect(rainLow).connect(rainLevel);
  rainLevel.connect(ctx.destination); // rain skips the mix low-pass
  rain.start(0);
  swell.start(0);

  const buffer = await ctx.startRendering();
  normalize(buffer, 0.9);
  return buffer;
}

/** Scales the loop so its loudest moment sits at `target`. */
function normalize(buffer, target) {
  const data = buffer.getChannelData(0);
  const peak = data.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  if (peak > 0)
    buffer.copyToChannel(
      data.map((v) => (v * target) / peak),
      0
    );
}

/**
 * Plays the loop through `destination` (the game's master volume, so Mute
 * covers it too). Nothing renders until start() is called.
 */
export function createMusic(ctx, destination, render = renderLoop) {
  const bus = ctx.createGain();
  let level = 'menu';
  let started = false;
  bus.gain.value = 0;
  bus.connect(destination);

  const fadeTo = (name, seconds) =>
    bus.gain.setTargetAtTime(MUSIC_LEVELS.get(name), ctx.currentTime, seconds);

  async function start() {
    if (started) return;
    started = true;
    try {
      const buffer = await render();
      if (!buffer) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(bus);
      source.start();
      fadeTo(level, 0.8); // gentle fade in
    } catch {
      // No music is fine; the game works without it.
    }
  }

  function setLevel(name) {
    if (!MUSIC_LEVELS.has(name) || name === level) return;
    level = name;
    if (started) fadeTo(level, 0.3);
  }

  return Object.freeze({ start, setLevel, level: () => level });
}
