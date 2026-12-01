import { STATES } from './game.js';

const STATUS_TEXT = new Map([
  [STATES.IDLE, 'Press Start to play'],
  [STATES.SHOWING, 'Watch the pokeball...'],
  [STATES.AWAITING_INPUT, 'Your turn!'],
  [STATES.GAME_OVER, 'Game over'],
]);

const label = (color) => color.charAt(0).toUpperCase() + color.slice(1);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Playback gets a little faster each round, down to a floor. */
export function playbackTiming(round) {
  const step = Math.max(0, round - 1);
  return {
    leadIn: 500,
    glow: Math.max(220, 320 - step * 8),
    gap: Math.max(260, 680 - step * 35),
  };
}

/**
 * Connects the game engine to the page.
 * @param {ReturnType<import('./game.js').createGame>} game
 * @param {{ tone: (color: string) => void, gameOver: () => void }} sounds
 */
export function initUI(game, sounds) {
  const el = {
    body: document.body,
    score: document.getElementById('score'),
    best: document.getElementById('best'),
    status: document.getElementById('status'),
    cube: document.getElementById('cube'),
    announcer: document.getElementById('sequence-announcer'),
    pad: document.getElementById('pad'),
    start: document.getElementById('start'),
    help: document.getElementById('help'),
    instructions: document.getElementById('instructions'),
    gameOver: document.getElementById('game-over'),
    finalScore: document.getElementById('final-score'),
    finalBest: document.getElementById('final-best'),
    newBest: document.getElementById('new-best'),
  };

  let playbackId = 0;
  let bestBeforeGame = 0;

  function light(element, color, ms) {
    element.dataset.lit = color;
    setTimeout(() => {
      if (element.dataset.lit === color) delete element.dataset.lit;
    }, ms);
  }

  function render(snapshot) {
    const { state, score, best } = snapshot;
    el.body.dataset.state = state;
    el.score.textContent = String(score);
    el.best.textContent = String(best);
    el.status.textContent = STATUS_TEXT.get(state) ?? '';
    el.pad.setAttribute(
      'aria-disabled',
      String(state !== STATES.AWAITING_INPUT)
    );
    el.start.hidden =
      state === STATES.SHOWING || state === STATES.AWAITING_INPUT;
  }

  async function playSequence(sequence, round) {
    const id = ++playbackId;
    const { leadIn, glow, gap } = playbackTiming(round);
    el.announcer.textContent = '';
    await sleep(leadIn);
    for (const color of sequence) {
      if (id !== playbackId) return;
      sounds.tone(color);
      light(el.cube, color, glow);
      el.announcer.textContent = label(color);
      await sleep(glow + gap);
    }
    if (id === playbackId) game.playbackComplete();
  }

  function showGameOver({ score, best }) {
    playbackId += 1; // cancel any playback still running
    delete el.cube.dataset.lit;
    sounds.gameOver();
    if (typeof navigator.vibrate === 'function') navigator.vibrate(200);
    el.finalScore.textContent = String(score);
    el.finalBest.textContent = String(best);
    el.newBest.hidden = !(score > 0 && score > bestBeforeGame);
    el.gameOver.showModal();
    // A tap's mousedown can pull focus back out of the dialog; put it on Play again.
    requestAnimationFrame(() =>
      el.gameOver.querySelector('[autofocus]')?.focus()
    );
  }

  function startGame() {
    if (el.gameOver.open) el.gameOver.close();
    bestBeforeGame = game.getState().best;
    game.start();
  }

  function pressPad(button) {
    if (!button || !el.pad.contains(button)) return; // gap, border, or outside
    const color = button.dataset.color;
    const { result } = game.press(color);
    if (result === 'ignored') return; // not the player's turn
    light(button, color, 220); // per-color tap tones arrive in Phase 3
  }

  // Touch and mouse: react on pointerdown so taps feel instant on phones.
  el.pad.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault(); // no focus jump or text selection on rapid taps
    pressPad(event.target.closest('.pad-btn'));
  });
  // Keyboard (Enter/Space) fires click with detail 0; pointer clicks are already handled.
  el.pad.addEventListener('click', (event) => {
    if (event.detail === 0) pressPad(event.target.closest('.pad-btn'));
  });

  el.start.addEventListener('click', startGame);
  el.help.addEventListener('click', () => el.instructions.showModal());
  el.gameOver.addEventListener('close', () => {
    if (el.gameOver.returnValue === 'again') startGame();
    el.gameOver.returnValue = '';
  });

  game.subscribe((type, snapshot) => {
    render(snapshot);
    if (type === 'roundStart') playSequence(snapshot.sequence, snapshot.round);
    if (type === 'gameOver') showGameOver(snapshot);
  });

  render(game.getState());
}
