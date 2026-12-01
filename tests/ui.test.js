import { describe, it, expect } from 'vitest';
import { playbackTiming } from '../src/ui.js';

describe('playbackTiming', () => {
  it('starts at the original pace', () => {
    expect(playbackTiming(1)).toEqual({ leadIn: 500, glow: 320, gap: 680 });
  });

  it('speeds up as rounds go on', () => {
    const r5 = playbackTiming(5);
    const r10 = playbackTiming(10);
    expect(r10.glow + r10.gap).toBeLessThan(r5.glow + r5.gap);
  });

  it('never drops below a readable floor', () => {
    const late = playbackTiming(500);
    expect(late.glow).toBe(220);
    expect(late.gap).toBe(260);
  });

  it('treats round 0 or less like round 1', () => {
    expect(playbackTiming(0)).toEqual(playbackTiming(1));
  });
});
