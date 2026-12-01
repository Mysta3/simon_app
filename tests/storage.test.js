import { describe, it, expect } from 'vitest';
import { createStorage, sanitize, MAX_BEST } from '../src/storage.js';

function memoryStore(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    raw: (k) => data.get(k),
  };
}

const KEY = 'simon-says:v1';

describe('storage', () => {
  it('returns defaults when nothing is saved', () => {
    expect(createStorage(memoryStore()).load()).toEqual({
      best: 0,
      muted: false,
    });
  });

  it('saves and loads the best score and mute setting', () => {
    const store = memoryStore();
    const storage = createStorage(store);
    storage.save({ best: 12 });
    storage.save({ muted: true });
    expect(storage.load()).toEqual({ best: 12, muted: true });
    expect(JSON.parse(store.raw(KEY))).toEqual({ best: 12, muted: true });
  });

  it.each([
    ['not json', '{oops'],
    ['wrong types', '{"best":"99","muted":"yes"}'],
    ['negative', '{"best":-5}'],
    ['too large', `{"best":${MAX_BEST + 1}}`],
    ['fraction', '{"best":3.5}'],
    ['oversized blob', JSON.stringify({ best: 1, pad: 'x'.repeat(500) })],
    ['prototype pollution attempt', '{"__proto__":{"best":50},"best":2}'],
  ])('ignores tampered data: %s', (_label, raw) => {
    const storage = createStorage(memoryStore({ [KEY]: raw }));
    const loaded = storage.load();
    expect(Number.isSafeInteger(loaded.best)).toBe(true);
    expect(loaded.best).toBeGreaterThanOrEqual(0);
    expect(loaded.best).toBeLessThanOrEqual(MAX_BEST);
    expect(typeof loaded.muted).toBe('boolean');
    expect({}.best).toBeUndefined();
  });

  it('keeps working when storage is missing or throws', () => {
    const throwing = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('full');
      },
    };
    for (const store of [null, throwing]) {
      const storage = createStorage(store);
      expect(storage.load()).toEqual({ best: 0, muted: false });
      expect(storage.save({ best: 3 })).toEqual({ best: 3, muted: false });
    }
  });

  it('sanitize only keeps known fields', () => {
    expect(sanitize({ best: 4, muted: true, extra: 'x' })).toEqual({
      best: 4,
      muted: true,
    });
  });
});
