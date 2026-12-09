// Local top 5 high scores. Names are typed by the player and the list is read
// back from localStorage, which anyone can edit in DevTools, so both are
// treated as untrusted: names go through an allowlist, every saved entry is
// checked again on load, and names only ever reach the page as text.

import { MAX_BEST, browserStorage } from './storage.js';

export const KEY = 'simon-says:scores:v1';
export const MAX_ENTRIES = 5;
export const MAX_NAME = 12;
export const DEFAULT_NAME = 'Player';
const MAX_RAW = 2048; // 5 full entries fit easily; anything bigger is junk

// Starts with a letter or number, then letters (any language), accent marks,
// numbers, spaces and . ' -  No emoji, symbols, HTML or invisible characters.
const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'-]*$/u;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Tidies a typed name and checks it.
 * @returns {{ name: string } | { error: string }}
 */
export function cleanName(input) {
  if (typeof input !== 'string') return { error: 'Enter a name.' };
  const name = input.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (!name) return { error: 'Enter a name.' };
  if ([...name].length > MAX_NAME) {
    return { error: `Keep it to ${MAX_NAME} characters.` };
  }
  if (!NAME_PATTERN.test(name)) {
    return { error: "Use letters, numbers, spaces, . ' or - only." };
  }
  return { name };
}

/** Today's date on the player's clock, as YYYY-MM-DD. */
export function localDate(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function validEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const { name, score, date } = entry;
  // Saved names must already be clean; a tidied-up version means tampering
  if (cleanName(name).name !== name) return null;
  if (!Number.isSafeInteger(score) || score < 1 || score > MAX_BEST)
    return null;
  if (typeof date !== 'string' || !DATE_PATTERN.test(date)) return null;
  if (Number.isNaN(Date.parse(date))) return null;
  return { name, score, date };
}

/** Highest first. Ties keep their order, so the earlier score stays ahead. */
const rank = (entries) =>
  [...entries].sort((a, b) => b.score - a.score).slice(0, MAX_ENTRIES);

/** Keeps only valid entries and the known fields, best five, in order. */
export function sanitizeScores(value) {
  const list = Array.isArray(value?.scores) ? value.scores.slice(0, 50) : [];
  return {
    scores: rank(list.map(validEntry).filter(Boolean)),
    lastName: cleanName(value?.lastName).name ?? '',
  };
}

/** Where a score would land (1 to 5), or 0 if it doesn't make the list. */
export function placeFor(scores, score) {
  if (!Number.isSafeInteger(score) || score < 1 || score > MAX_BEST) return 0;
  const place = scores.filter((entry) => entry.score >= score).length + 1;
  return place <= MAX_ENTRIES ? place : 0;
}

export function createScores(store = browserStorage(), today = localDate) {
  function load() {
    try {
      const raw = store?.getItem(KEY);
      if (!raw || raw.length > MAX_RAW) return sanitizeScores(null);
      return sanitizeScores(JSON.parse(raw));
    } catch {
      return sanitizeScores(null);
    }
  }

  function write(data) {
    try {
      store?.setItem(KEY, JSON.stringify(data));
    } catch {
      // storage full or blocked: the game still works, it just won't remember
    }
  }

  /**
   * Records a score under a name (blank means "Player").
   * @returns {{ place: number, scores: object[] } | { error: string }}
   */
  function add(score, typedName) {
    const { scores } = load();
    const place = placeFor(scores, score);
    if (!place) return { place: 0, scores };
    const typed = typeof typedName === 'string' ? typedName.trim() : '';
    const result = typed ? cleanName(typed) : { name: DEFAULT_NAME };
    if (result.error) return result;
    const entry = { name: result.name, score, date: today() };
    const next = sanitizeScores({
      scores: [...scores, entry],
      lastName: typed ? result.name : load().lastName,
    });
    write(next);
    return { place, scores: next.scores, entry };
  }

  return Object.freeze({
    list: () => load().scores,
    lastName: () => load().lastName,
    placeFor: (score) => placeFor(load().scores, score),
    add,
  });
}
