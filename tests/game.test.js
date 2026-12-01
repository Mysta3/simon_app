import { describe, it, expect, vi } from 'vitest';
import { createGame, COLORS, STATES } from '../src/game.js';

/** Deterministic picker: returns the given indexes in order, then repeats the last. */
function scripted(...indexes) {
  let i = 0;
  return () => indexes[Math.min(i++, indexes.length - 1)];
}

/** Plays the current sequence back correctly. */
function playCorrectly(game) {
  let last;
  for (const color of game.getState().sequence) last = game.press(color);
  return last;
}

describe('createGame', () => {
  it('starts idle with nothing to play', () => {
    const s = createGame().getState();
    expect(s.state).toBe(STATES.IDLE);
    expect(s.sequence).toEqual([]);
    expect(s.score).toBe(0);
  });

  it('uses the four pad colors by default', () => {
    expect(createGame().colors).toEqual(['black', 'green', 'orange', 'purple']);
    expect(COLORS).toHaveLength(4);
  });

  it.each([[[]], [['red', 'red']], [['red', '']], ['red'], [[1, 2]]])(
    'rejects invalid colors %j',
    (colors) => {
      expect(() => createGame({ colors })).toThrow(TypeError);
    }
  );
});

describe('start', () => {
  it('adds one color and shows it', () => {
    const game = createGame({ pickIndex: scripted(2) });
    const s = game.start();
    expect(s.state).toBe(STATES.SHOWING);
    expect(s.sequence).toEqual(['orange']);
    expect(s.round).toBe(1);
  });

  it('restarts cleanly after a game over', () => {
    const game = createGame({ pickIndex: scripted(0, 1, 2) });
    game.start();
    game.playbackComplete();
    game.press('green'); // wrong
    const s = game.start();
    expect(s.state).toBe(STATES.SHOWING);
    expect(s.sequence).toHaveLength(1);
    expect(s.score).toBe(0);
  });
});

describe('input lock', () => {
  it('ignores taps while the sequence is showing', () => {
    const game = createGame({ pickIndex: scripted(0) });
    game.start();
    expect(game.press('black')).toEqual({ result: 'ignored' });
    expect(game.getState().inputIndex).toBe(0);
  });

  it('ignores taps before the game starts and after it ends', () => {
    const game = createGame({ pickIndex: scripted(0) });
    expect(game.press('black').result).toBe('ignored');
    game.start();
    game.playbackComplete();
    game.press('green');
    expect(game.getState().state).toBe(STATES.GAME_OVER);
    expect(game.press('black').result).toBe('ignored');
  });

  it('only unlocks input from the showing state', () => {
    const game = createGame();
    expect(game.playbackComplete()).toBe(false);
    game.start();
    expect(game.playbackComplete()).toBe(true);
    expect(game.playbackComplete()).toBe(false);
  });

  it.each([undefined, null, '', 'Black', 'red', 0, {}])(
    'ignores unknown color %j',
    (color) => {
      const game = createGame({ pickIndex: scripted(0) });
      game.start();
      game.playbackComplete();
      expect(game.press(color).result).toBe('ignored');
      expect(game.getState().state).toBe(STATES.AWAITING_INPUT);
    }
  );
});

describe('rounds', () => {
  it('grows the sequence by one and keeps the earlier colors', () => {
    const game = createGame({ pickIndex: scripted(3, 1, 0) });
    game.start();
    game.playbackComplete();
    expect(playCorrectly(game).result).toBe('roundComplete');
    let s = game.getState();
    expect(s.sequence).toEqual(['purple', 'green']);
    expect(s.state).toBe(STATES.SHOWING);
    expect(s.score).toBe(1);

    game.playbackComplete();
    expect(game.press('purple').result).toBe('correct');
    expect(game.press('green').result).toBe('roundComplete');
    s = game.getState();
    expect(s.sequence).toEqual(['purple', 'green', 'black']);
    expect(s.score).toBe(2);
  });

  it('locks input again after each round until playback completes', () => {
    const game = createGame({ pickIndex: scripted(0, 0) });
    game.start();
    game.playbackComplete();
    playCorrectly(game);
    expect(game.press('black').result).toBe('ignored');
  });
});

describe('fail on first wrong tap', () => {
  it('ends the game on the first wrong color, not at the end of the round', () => {
    const game = createGame({ pickIndex: scripted(0, 1, 2) });
    game.start();
    game.playbackComplete();
    playCorrectly(game); // round 1: black
    game.playbackComplete();
    expect(game.press('orange')).toEqual({
      result: 'wrong',
      expected: 'black',
    });
    const s = game.getState();
    expect(s.state).toBe(STATES.GAME_OVER);
    expect(s.score).toBe(1);
  });

  it('tracks the best score across games', () => {
    const game = createGame({ pickIndex: scripted(0) });
    game.start();
    game.playbackComplete();
    playCorrectly(game);
    game.playbackComplete();
    playCorrectly(game);
    game.playbackComplete();
    game.press('green');
    expect(game.getState().best).toBe(2);

    game.start();
    game.playbackComplete();
    game.press('green');
    const s = game.getState();
    expect(s.score).toBe(0);
    expect(s.best).toBe(2);
  });
});

describe('events', () => {
  it('notifies listeners with a snapshot', () => {
    const game = createGame({ pickIndex: scripted(1) });
    const listener = vi.fn();
    const unsubscribe = game.subscribe(listener);
    game.start();
    game.playbackComplete();
    game.press('black');
    expect(listener.mock.calls.map(([type]) => type)).toEqual([
      'roundStart',
      'awaitingInput',
      'gameOver',
    ]);
    expect(listener.mock.calls.at(-1)[1].state).toBe(STATES.GAME_OVER);

    unsubscribe();
    game.reset();
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('rejects a non-function listener', () => {
    expect(() => createGame().subscribe('nope')).toThrow(TypeError);
  });
});

describe('state integrity', () => {
  it('returns frozen snapshots that cannot change the game', () => {
    const game = createGame({ pickIndex: scripted(0) });
    game.start();
    const s = game.getState();
    expect(Object.isFrozen(s)).toBe(true);
    expect(Object.isFrozen(s.sequence)).toBe(true);
    expect(() => s.sequence.push('green')).toThrow(TypeError);
    expect(game.getState().sequence).toEqual(['black']);
  });

  it('throws if the random source returns a bad index', () => {
    for (const bad of [-1, 4, 1.5, NaN, '1']) {
      const game = createGame({ pickIndex: () => bad });
      expect(() => game.start()).toThrow(RangeError);
    }
  });

  it('validates a restored best score', () => {
    const game = createGame();
    expect(game.setBest(7)).toBe(true);
    expect(game.getState().best).toBe(7);
    for (const bad of [-1, 1.5, '9', NaN, Infinity, 2 ** 60]) {
      expect(game.setBest(bad)).toBe(false);
    }
    expect(game.getState().best).toBe(7);
  });

  it('resets to idle', () => {
    const game = createGame();
    game.start();
    game.reset();
    expect(game.getState()).toMatchObject({
      state: STATES.IDLE,
      sequence: [],
      score: 0,
    });
  });
});
