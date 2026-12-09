// Saves the best score, sound and colorblind settings between visits.
// Everything read back is treated as untrusted: anything unexpected falls
// back to defaults.

const KEY = 'simon-says:v1';
export const MAX_BEST = 10000;
const DEFAULTS = Object.freeze({ best: 0, muted: false, colorblind: false });

export function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // blocked (private mode, sandboxed frame)
  }
}

export function sanitize(value) {
  const best =
    Number.isSafeInteger(value?.best) &&
    value.best >= 0 &&
    value.best <= MAX_BEST
      ? value.best
      : 0;
  return {
    best,
    muted: value?.muted === true,
    colorblind: value?.colorblind === true,
  };
}

export function createStorage(store = browserStorage()) {
  function load() {
    try {
      const raw = store?.getItem(KEY);
      if (!raw || raw.length > 200) return { ...DEFAULTS };
      return sanitize(JSON.parse(raw));
    } catch {
      return { ...DEFAULTS };
    }
  }

  function save(changes) {
    const next = sanitize({ ...load(), ...changes });
    try {
      store?.setItem(KEY, JSON.stringify(next));
    } catch {
      // storage full or blocked: the game still works, it just won't remember
    }
    return next;
  }

  return Object.freeze({ load, save });
}
