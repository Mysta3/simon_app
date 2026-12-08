import { describe, it, expect } from 'vitest';
import {
  noteFrequency,
  SONG,
  loopBeats,
  loopSeconds,
  MUSIC_LEVELS,
  createMusic,
  renderLoop,
} from '../src/music.js';

const C_MAJOR = new Set(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
const allEvents = () => [...SONG.keys, ...SONG.bass, ...SONG.melody];
const notesOf = ([, , notes]) => [notes].flat();

describe('music', () => {
  it('turns note names into frequencies', () => {
    expect(noteFrequency('A4')).toBe(440);
    expect(noteFrequency('A5')).toBeCloseTo(880);
    expect(noteFrequency('C4')).toBeCloseTo(261.63, 1);
    for (const bad of ['H2', 'A', 'A9', '', null, undefined, '<b>A4</b>']) {
      expect(noteFrequency(bad)).toBeNull();
    }
  });

  it('is a slow, chill loop of about 25 seconds', () => {
    expect(SONG.bpm).toBeLessThanOrEqual(90);
    expect(loopSeconds()).toBeGreaterThan(20);
    expect(loopSeconds()).toBeLessThan(30);
  });

  it('keeps every note inside the loop, so it repeats without a seam', () => {
    for (const [beat, length] of allEvents()) {
      expect(beat).toBeGreaterThanOrEqual(0);
      expect(length).toBeGreaterThan(0);
      expect(beat + length).toBeLessThanOrEqual(loopBeats());
    }
  });

  it('only uses real notes, all in C major', () => {
    for (const event of allEvents()) {
      for (const name of notesOf(event)) {
        expect(noteFrequency(name)).not.toBeNull();
        expect(C_MAJOR.has(name.replace(/\d$/, ''))).toBe(true);
      }
    }
  });

  it('ducks while playing but stays audible (about -7 dB, not silent)', () => {
    const ratio = MUSIC_LEVELS.get('game') / MUSIC_LEVELS.get('menu');
    expect(ratio).toBeGreaterThan(0.3); // not "stopped"
    expect(ratio).toBeLessThan(0.6); // a real duck
  });

  it('renders nothing without Web Audio', async () => {
    expect(await renderLoop({ OfflineContext: undefined })).toBeNull();
  });
});

/** Just enough of an AudioContext to watch what the music does. */
function fakeContext() {
  const ctx = { currentTime: 0, targets: [], sources: [] };
  ctx.createGain = () => ({
    gain: { value: 1, setTargetAtTime: (v) => ctx.targets.push(v) },
    connect() {},
  });
  ctx.createBufferSource = () => {
    const source = {
      loop: false,
      connect() {},
      start() {
        source.started = true;
      },
    };
    ctx.sources.push(source);
    return source;
  };
  return ctx;
}

const fakeRender = async () => ({ duration: 25 });

describe('createMusic', () => {
  it('starts once, loops, and fades in to the menu level', async () => {
    const ctx = fakeContext();
    const music = createMusic(ctx, {}, fakeRender);
    expect(ctx.sources).toHaveLength(0); // nothing until start()
    await music.start();
    await music.start();
    expect(ctx.sources).toHaveLength(1);
    expect(ctx.sources[0]).toMatchObject({ loop: true, started: true });
    expect(ctx.targets.at(-1)).toBe(MUSIC_LEVELS.get('menu'));
  });

  it('drops while playing and comes back on the menu', async () => {
    const ctx = fakeContext();
    const music = createMusic(ctx, {}, fakeRender);
    await music.start();
    music.setLevel('game');
    expect(ctx.targets.at(-1)).toBe(MUSIC_LEVELS.get('game'));
    music.setLevel('menu');
    expect(ctx.targets.at(-1)).toBe(MUSIC_LEVELS.get('menu'));
  });

  it('ignores unknown or repeated levels', async () => {
    const ctx = fakeContext();
    const music = createMusic(ctx, {}, fakeRender);
    await music.start();
    const count = ctx.targets.length;
    music.setLevel('menu'); // already there
    music.setLevel('LOUD');
    music.setLevel(undefined);
    expect(ctx.targets).toHaveLength(count);
    expect(music.level()).toBe('menu');
  });

  it('remembers a level chosen before the music starts', async () => {
    const ctx = fakeContext();
    const music = createMusic(ctx, {}, fakeRender);
    music.setLevel('game');
    await music.start();
    expect(ctx.targets.at(-1)).toBe(MUSIC_LEVELS.get('game'));
  });

  it('a failed render just means no music', async () => {
    const ctx = fakeContext();
    const failing = async () => {
      throw new Error('render failed');
    };
    await expect(createMusic(ctx, {}, failing).start()).resolves.toBe(
      undefined
    );
    expect(ctx.sources).toHaveLength(0);
  });
});
