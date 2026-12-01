import { randomIndex } from './random.js';

/** The four pad colors. The game reads these, never the text on the page. */
export const COLORS = Object.freeze(['black', 'green', 'orange', 'purple']);

export const STATES = Object.freeze({
  IDLE: 'idle',
  SHOWING: 'showing',
  AWAITING_INPUT: 'awaitingInput',
  GAME_OVER: 'gameOver',
});

/**
 * Creates a Simon game engine. It holds all game state, has no DOM or timer
 * code, and only changes state through the methods below.
 *
 *   idle --start()--> showing --playbackComplete()--> awaitingInput
 *   awaitingInput --press(correct, last)--> showing (next round)
 *   awaitingInput --press(wrong)--> gameOver
 *   any --start()--> showing,  any --reset()--> idle
 *
 * @param {object} [options]
 * @param {readonly string[]} [options.colors] pad colors, unique non-empty strings
 * @param {(max: number) => number} [options.pickIndex] random index source (injectable for tests)
 */
export function createGame({ colors = COLORS, pickIndex = randomIndex } = {}) {
  if (
    !Array.isArray(colors) ||
    colors.length === 0 ||
    new Set(colors).size !== colors.length ||
    !colors.every((c) => typeof c === 'string' && c.length > 0)
  ) {
    throw new TypeError(
      'createGame: colors must be a list of unique, non-empty strings'
    );
  }
  const palette = Object.freeze([...colors]);

  let state = STATES.IDLE;
  let sequence = [];
  let inputIndex = 0;
  let score = 0; // rounds completed this game
  let best = 0; // best score this session
  const listeners = new Set();

  function snapshot() {
    return Object.freeze({
      state,
      sequence: Object.freeze([...sequence]),
      round: sequence.length,
      inputIndex,
      score,
      best,
    });
  }

  function emit(type) {
    const current = snapshot();
    for (const listener of listeners) listener(type, current);
  }

  function addColor() {
    const index = pickIndex(palette.length);
    if (!Number.isInteger(index) || index < 0 || index >= palette.length) {
      throw new RangeError(
        `createGame: pickIndex returned an invalid index (${index})`
      );
    }
    sequence.push(palette.at(index));
  }

  function start() {
    sequence = [];
    inputIndex = 0;
    score = 0;
    addColor();
    state = STATES.SHOWING;
    emit('roundStart');
    return snapshot();
  }

  /** Call when the UI has finished showing the sequence. Unlocks input. */
  function playbackComplete() {
    if (state !== STATES.SHOWING) return false;
    state = STATES.AWAITING_INPUT;
    inputIndex = 0;
    emit('awaitingInput');
    return true;
  }

  /**
   * Records a player tap. Ignored unless the game is waiting for input and the
   * color is one of the pads. A wrong tap ends the game immediately.
   * @returns {{ result: 'ignored' | 'correct' | 'roundComplete' | 'wrong', expected?: string }}
   */
  function press(color) {
    if (state !== STATES.AWAITING_INPUT || !palette.includes(color)) {
      return { result: 'ignored' };
    }
    const expected = sequence.at(inputIndex);
    if (color !== expected) {
      state = STATES.GAME_OVER;
      best = Math.max(best, score);
      emit('gameOver');
      return { result: 'wrong', expected };
    }
    inputIndex += 1;
    if (inputIndex < sequence.length) {
      return { result: 'correct' };
    }
    score += 1;
    best = Math.max(best, score);
    inputIndex = 0;
    addColor();
    state = STATES.SHOWING;
    emit('roundStart');
    return { result: 'roundComplete' };
  }

  function reset() {
    state = STATES.IDLE;
    sequence = [];
    inputIndex = 0;
    score = 0;
    emit('reset');
  }

  /** Restores a saved best score (used by storage in a later phase). */
  function setBest(value) {
    if (!Number.isSafeInteger(value) || value < 0) return false;
    best = value;
    return true;
  }

  function subscribe(listener) {
    if (typeof listener !== 'function')
      throw new TypeError('subscribe: listener must be a function');
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return Object.freeze({
    colors: palette,
    start,
    playbackComplete,
    press,
    reset,
    setBest,
    subscribe,
    getState: snapshot,
  });
}
