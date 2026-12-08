import { describe, it, expect } from 'vitest';
import {
  toneFrequency,
  JINGLE,
  createAudio,
  usePlaybackSession,
} from '../src/audio.js';
import { COLORS } from '../src/game.js';

describe('audio', () => {
  it('gives every pad color its own tone', () => {
    const freqs = COLORS.map(toneFrequency);
    expect(
      freqs.every((f) => typeof f === 'number' && f > 100 && f < 1000)
    ).toBe(true);
    expect(new Set(freqs).size).toBe(COLORS.length);
  });

  it('orders tones low to high: black, purple, orange, green', () => {
    const [black, purple, orange, green] = [
      'black',
      'purple',
      'orange',
      'green',
    ].map(toneFrequency);
    expect(black < purple && purple < orange && orange < green).toBe(true);
  });

  it('returns null for unknown colors', () => {
    expect(toneFrequency('red')).toBeNull();
    expect(toneFrequency(undefined)).toBeNull();
  });

  it('has a short start jingle', () => {
    const total = JINGLE.reduce((sum, [, s]) => sum + s, 0);
    expect(total).toBeLessThan(0.6);
  });

  it('is safe to call before unlock and without Web Audio', () => {
    const audio = createAudio({ baseUrl: '/' });
    expect(() => {
      audio.tone('green');
      audio.intro();
      audio.roundClear();
      audio.gameOver();
      audio.startMusic();
      audio.setMusicLevel('game');
      audio.setPaused(true);
      audio.setPaused(false);
    }).not.toThrow();
    expect(audio.isRunning()).toBe(false);
    expect(audio.unlock()).toBe(false); // Node has no AudioContext
    audio.setMuted(true);
    expect(audio.isMuted()).toBe(true);
    audio.setMuted('yes');
    expect(audio.isMuted()).toBe(false);
  });
});

describe('usePlaybackSession (iOS silent switch)', () => {
  it('switches the audio session to playback when supported', () => {
    const nav = { audioSession: { type: 'auto' } };
    expect(usePlaybackSession(nav)).toBe(true);
    expect(nav.audioSession.type).toBe('playback');
  });

  it('does nothing on browsers without audioSession', () => {
    expect(usePlaybackSession({})).toBe(false);
    expect(usePlaybackSession(undefined)).toBe(false);
  });

  it('never throws if the browser rejects the change', () => {
    const nav = {
      audioSession: {
        get type() {
          return 'auto';
        },
        set type(_v) {
          throw new Error('not allowed');
        },
      },
    };
    expect(usePlaybackSession(nav)).toBe(false);
  });
});
