// All sound in the game. Tones are generated as square waves, the way the
// NES pulse channels sound, so there are no audio files to license for them.
// The background music lives in music.js and plays through the same master
// volume, so Mute covers it too.

import { createMusic } from './music.js';

/** Pitches modeled on the classic Simon spread, low to high (Hz). */
const TONES = new Map([
  ['black', 209],
  ['purple', 252],
  ['orange', 310],
  ['green', 415.3],
]);

/** Start jingle: a quick C major arpeggio (frequency Hz, seconds). */
export const JINGLE = Object.freeze([
  [523.25, 0.08],
  [659.25, 0.08],
  [783.99, 0.08],
  [1046.5, 0.2],
]);

const SAMPLES = Object.freeze([
  ['roundClear', 'round-clear.mp3'],
  ['gameOver', 'game-over.mp3'],
]);

const VOLUME = 0.2;

export function toneFrequency(color) {
  return TONES.get(color) ?? null;
}

/**
 * iPhone and iPad mute web audio when the ring/silent switch is on silent,
 * unless the page says it is media playback. Safari 17+ (iOS 17+) supports
 * this; elsewhere it does nothing. The in-game Mute button stays the off switch.
 */
export function usePlaybackSession(nav = globalThis.navigator) {
  try {
    if (nav?.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
    return nav?.audioSession?.type === 'playback';
  } catch {
    return false;
  }
}

/**
 * Creates the game's audio. Nothing plays until unlock() runs inside a user
 * gesture (browsers block audio before that), so call it from a tap or click.
 */
export function createAudio({ baseUrl = import.meta.env.BASE_URL } = {}) {
  let ctx = null;
  let master = null;
  let muted = false;
  let music = null;
  let musicLevel = 'menu';
  const buffers = new Map();

  async function loadSamples() {
    for (const [name, file] of SAMPLES) {
      try {
        const response = await fetch(`${baseUrl}sounds/${file}`);
        if (!response.ok) continue;
        const data = await response.arrayBuffer();
        buffers.set(name, await ctx.decodeAudioData(data));
      } catch {
        // A missing sample only means silence for that moment.
      }
    }
  }

  function unlock() {
    usePlaybackSession();
    if (!ctx) {
      const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : VOLUME;
      master.connect(ctx.destination);
      music = createMusic(ctx, master);
      music.setLevel(musicLevel);
      loadSamples();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function beep(frequency, seconds, delay = 0) {
    if (!ctx || muted) return;
    const start = ctx.currentTime + delay;
    const end = start + seconds;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = frequency;
    // short fade in and out so notes don't click
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(1, start + 0.01);
    env.gain.setValueAtTime(1, Math.max(start + 0.01, end - 0.03));
    env.gain.linearRampToValueAtTime(0, end);
    osc.connect(env).connect(master);
    osc.start(start);
    osc.stop(end + 0.02);
  }

  function sample(name) {
    if (!ctx || muted) return;
    const buffer = buffers.get(name);
    if (!buffer) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(master);
    source.start();
  }

  return Object.freeze({
    unlock,
    tone(color, ms = 300) {
      const frequency = toneFrequency(color);
      if (frequency) beep(frequency, ms / 1000);
    },
    intro() {
      let delay = 0;
      for (const [frequency, seconds] of JINGLE) {
        beep(frequency, seconds, delay);
        delay += seconds + 0.02;
      }
    },
    roundClear: () => sample('roundClear'),
    gameOver: () => sample('gameOver'),
    /** True once the browser actually lets sound play. */
    isRunning: () => ctx?.state === 'running',
    /** Starts the background loop (once). Call after unlock(). */
    startMusic() {
      music?.start();
    },
    /** 'menu' (full) or 'game' (low, so the color tones stand out). */
    setMusicLevel(level) {
      musicLevel = level;
      music?.setLevel(level);
    },
    /** Pause all sound while the app is in the background. */
    setPaused(paused) {
      if (!ctx) return;
      if (paused) ctx.suspend();
      else ctx.resume();
    },
    setMuted(value) {
      muted = value === true;
      if (master) master.gain.value = muted ? 0 : VOLUME;
    },
    isMuted: () => muted,
  });
}
