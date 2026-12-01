/**
 * Returns a uniformly distributed random integer in [0, max).
 *
 * Uses the Web Crypto API with rejection sampling so every index is equally
 * likely (no modulo bias). Works in browsers and in Node 22+.
 */
export function randomIndex(max) {
  if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) {
    throw new RangeError(
      `randomIndex: max must be an integer from 1 to 2^32, got ${max}`
    );
  }
  const limit = Math.floor(2 ** 32 / max) * max;
  const buffer = new Uint32Array(1);
  do {
    globalThis.crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);
  return buffer[0] % max;
}
