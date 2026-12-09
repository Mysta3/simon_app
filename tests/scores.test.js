import { describe, it, expect } from 'vitest';
import {
  cleanName,
  createScores,
  sanitizeScores,
  placeFor,
  localDate,
  KEY,
  MAX_NAME,
  DEFAULT_NAME,
} from '../src/scores.js';
import { MAX_BEST } from '../src/storage.js';

function memoryStore(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    raw: (k) => data.get(k),
  };
}

// Invisible characters built from code points, so none hide in this file
const RLO = String.fromCharCode(0x202e); // right-to-left override
const ZWSP = String.fromCharCode(0x200b); // zero-width space
const ACUTE = String.fromCharCode(0x0301); // combining accent: e + ACUTE = é

const today = () => '2026-12-08';
const entry = (name, score, date = '2026-12-01') => ({ name, score, date });

describe('cleanName', () => {
  it.each([
    ['Alex'],
    ['Myshawne'],
    ['José'],
    ['Zoë'],
    ['Mary-Jane'],
    ["O'Brien"],
    ['Jr. Smith'],
    ['李小龙'],
    ['Player 2'],
    ['ABCDEFGHIJKL'], // exactly 12
  ])('accepts %s', (name) => {
    expect(cleanName(name)).toEqual({ name });
  });

  it('trims and squeezes spaces', () => {
    expect(cleanName('  Big   Al  ')).toEqual({ name: 'Big Al' });
  });

  it('joins accents typed as separate characters (José = 4, not 5)', () => {
    const decomposed = `Jose${ACUTE}`;
    expect(cleanName(decomposed)).toEqual({ name: 'José' });
    expect(cleanName(`Josefinaaaa${ACUTE}`)).toEqual({ name: 'Josefinaaaá' });
  });

  it(`rejects names over ${MAX_NAME} characters`, () => {
    expect(cleanName('ABCDEFGHIJKLM')).toHaveProperty('error');
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
    ['HTML', '<img src=x onerror=alert(1)>'],
    ['script tag', '<script>'],
    ['quotes and brackets', 'a"b'],
    ['emoji', 'Al😀'],
    ['right-to-left override', `abc${RLO}def`],
    ['zero-width space', `Al${ZWSP}ex`],
    ['null byte', 'Al\u0000ex'],
    ['starts with a dash', '-Alex'],
    ['starts with a dot', '.Alex'],
    ['slash', 'a/b'],
    ['ampersand', 'A&B'],
  ])('rejects %s', (_label, name) => {
    expect(cleanName(name)).toHaveProperty('error');
  });

  it.each([[null], [undefined], [42], [{}], [['Alex']]])(
    'rejects non-strings: %s',
    (value) => {
      expect(cleanName(value)).toHaveProperty('error');
    }
  );
});

describe('placeFor', () => {
  const five = [50, 40, 30, 20, 10].map((s, i) => entry(`P${i}`, s));

  it('puts the first score at #1', () => {
    expect(placeFor([], 1)).toBe(1);
  });

  it('never ranks zero, negative, fractional or impossible scores', () => {
    for (const score of [0, -1, 2.5, NaN, '9', MAX_BEST + 1]) {
      expect(placeFor([], score)).toBe(0);
    }
  });

  it('a tie goes after the earlier score', () => {
    expect(placeFor(five, 30)).toBe(4);
  });

  it('a full list only takes scores that beat the lowest', () => {
    expect(placeFor(five, 11)).toBe(5);
    expect(placeFor(five, 10)).toBe(0);
    expect(placeFor(five, 60)).toBe(1);
  });
});

describe('localDate', () => {
  it('formats the local day as YYYY-MM-DD', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('scores storage', () => {
  it('starts empty', () => {
    const scores = createScores(memoryStore(), today);
    expect(scores.list()).toEqual([]);
    expect(scores.lastName()).toBe('');
  });

  it('saves a named score and remembers the name for next time', () => {
    const store = memoryStore();
    const scores = createScores(store, today);
    const result = scores.add(7, '  Alex ');
    expect(result.place).toBe(1);
    expect(scores.list()).toEqual([entry('Alex', 7, '2026-12-08')]);
    expect(scores.lastName()).toBe('Alex');
    expect(JSON.parse(store.raw(KEY)).scores).toHaveLength(1);
  });

  it(`a blank name is saved as "${DEFAULT_NAME}" and doesn't replace the last name`, () => {
    const scores = createScores(memoryStore(), today);
    scores.add(3, 'Alex');
    scores.add(2, '');
    expect(scores.list().map((e) => e.name)).toEqual(['Alex', DEFAULT_NAME]);
    expect(scores.lastName()).toBe('Alex');
  });

  it('refuses a bad name and saves nothing', () => {
    const scores = createScores(memoryStore(), today);
    expect(scores.add(5, '<b>hi</b>')).toHaveProperty('error');
    expect(scores.list()).toEqual([]);
  });

  it('keeps only the top 5, highest first, earlier score first on a tie', () => {
    const scores = createScores(memoryStore(), today);
    for (const [name, score] of [
      ['A', 3],
      ['B', 9],
      ['C', 3],
      ['D', 1],
      ['E', 6],
      ['F', 4],
    ]) {
      scores.add(score, name);
    }
    expect(scores.list().map((e) => `${e.name}${e.score}`)).toEqual([
      'B9',
      'E6',
      'F4',
      'A3',
      'C3',
    ]);
    expect(scores.add(1, 'G').place).toBe(0); // doesn't make the list
  });

  it.each([
    ['not JSON', '{oops'],
    ['oversized blob', JSON.stringify({ scores: [], pad: 'x'.repeat(3000) })],
    ['scores is not a list', '{"scores":{"0":{"name":"A","score":5}}}'],
    ['null', 'null'],
    ['a bare list', '[{"name":"A","score":5,"date":"2026-12-01"}]'],
  ])('falls back to an empty list: %s', (_label, raw) => {
    const scores = createScores(memoryStore({ [KEY]: raw }), today);
    expect(scores.list()).toEqual([]);
  });

  it('drops tampered entries and keeps the valid ones', () => {
    const good = entry('Alex', 8);
    const raw = JSON.stringify({
      scores: [
        entry('<img src=x onerror=alert(1)>', 99),
        entry(`ok${RLO}evil`, 90),
        entry('Way too long name', 80),
        entry(' Alex', 70), // untidy: real saves are always tidy
        entry('Cheater', MAX_BEST + 1),
        entry('Neg', -5),
        entry('Frac', 2.5),
        entry('Str', '50'),
        entry('Date', 5, 'yesterday'),
        entry('Date2', 5, '2026-13-45'),
        { name: 'NoDate', score: 5 },
        null,
        'Alex',
        good,
      ],
      lastName: '<script>',
    });
    const scores = createScores(memoryStore({ [KEY]: raw }), today);
    expect(scores.list()).toEqual([good]);
    expect(scores.lastName()).toBe('');
  });

  it('sorts a tampered order and trims to 5', () => {
    const list = [1, 2, 3, 4, 5, 6, 7].map((s) => entry(`P${s}`, s));
    const { scores } = sanitizeScores({ scores: list });
    expect(scores.map((e) => e.score)).toEqual([7, 6, 5, 4, 3]);
  });

  it('only keeps known fields (no prototype pollution)', () => {
    const raw =
      '{"__proto__":{"polluted":true},"scores":[{"name":"Alex","score":4,"date":"2026-12-01","admin":true,"__proto__":{"x":1}}]}';
    const scores = createScores(memoryStore({ [KEY]: raw }), today);
    expect(scores.list()).toEqual([entry('Alex', 4)]);
    expect({}.polluted).toBeUndefined();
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
      const scores = createScores(store, today);
      expect(scores.list()).toEqual([]);
      expect(scores.add(4, 'Alex').place).toBe(1);
    }
  });
});
