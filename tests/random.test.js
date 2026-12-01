import { describe, it, expect } from 'vitest';
import { randomIndex } from '../src/random.js';

describe('randomIndex', () => {
  it('stays in range', () => {
    for (let i = 0; i < 2000; i += 1) {
      const n = randomIndex(4);
      expect(Number.isInteger(n) && n >= 0 && n < 4).toBe(true);
    }
  });

  it('hits every value with a roughly even spread', () => {
    const counts = [0, 0, 0, 0];
    const draws = 40000;
    for (let i = 0; i < draws; i += 1) counts[randomIndex(4)] += 1;
    for (const c of counts) {
      // expected 10,000 each; allow +/- 5% (failure odds are astronomically small)
      expect(Math.abs(c - draws / 4)).toBeLessThan(draws * 0.05);
    }
  });

  it.each([0, -1, 1.5, NaN, '4', 2 ** 32 + 1])('rejects %j', (bad) => {
    expect(() => randomIndex(bad)).toThrow(RangeError);
  });
});
