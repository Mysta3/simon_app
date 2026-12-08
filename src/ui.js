import { STATES } from './game.js';

const STATUS_TEXT = new Map([
  [STATES.IDLE, 'Press Start to play'],
  [STATES.SHOWING, 'Watch the pokeball...'],
  [STATES.AWAITING_INPUT, 'Your turn!'],
  [STATES.GAME_OVER, 'Game over. Press Start'],
]);

// Browsers only allow sound after the player interacts with the page, so the
// background music starts on the first tap, click or key press anywhere.
const GESTURES = ['pointerdown', 'touchend', 'click', 'keydown'];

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
 * @param {ReturnType<import('./audio.js').createAudio>} sounds
 * @param {ReturnType<import('./storage.js').createStorage>} storage
 */
export function initUI(game, sounds, storage) {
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
    mute: document.getElementById('mute'),
    colorblind: document.getElementById('colorblind'),
    toast: document.getElementById('toast'),
    toastText: document.getElementById('toast-text'),
    toastAction: document.getElementById('toast-action'),
    toastDismiss: document.getElementById('toast-dismiss'),
  };

  const saved = storage.load();
  game.setBest(saved.best);
  sounds.setMuted(saved.muted);
  let colorblind = saved.colorblind;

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
    const playing = state === STATES.SHOWING || state === STATES.AWAITING_INPUT;
    el.start.hidden = playing;
    sounds.setMusicLevel(playing ? 'game' : 'menu');
  }

  async function playSequence(sequence, round) {
    const id = ++playbackId;
    const { leadIn, glow, gap } = playbackTiming(round);
    el.announcer.textContent = '';
    await sleep(leadIn);
    for (const color of sequence) {
      if (id !== playbackId) return;
      sounds.tone(color, glow);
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
    storage.save({ best });
    if (typeof navigator.vibrate === 'function') navigator.vibrate(200);
    el.finalScore.textContent = String(score);
    el.finalBest.textContent = String(best);
    el.newBest.hidden = !(score > 0 && score > bestBeforeGame);
    el.gameOver.showModal();
    // A tap's mousedown can pull focus back out of the dialog; put it on OK.
    requestAnimationFrame(() =>
      el.gameOver.querySelector('[autofocus]')?.focus()
    );
  }

  function startGame() {
    if (el.gameOver.open) el.gameOver.close();
    sounds.unlock(); // runs inside the click, so browsers allow audio
    sounds.intro();
    bestBeforeGame = game.getState().best;
    game.start();
  }

  function pressPad(button) {
    if (!button || !el.pad.contains(button)) return; // gap, border, or outside
    sounds.unlock();
    const color = button.dataset.color;
    const { result } = game.press(color);
    if (result === 'ignored') return; // not the player's turn
    light(button, color, 220);
    if (result === 'wrong') return; // the Game Over sound covers it
    sounds.tone(color, 200);
    if (result === 'roundComplete') setTimeout(sounds.roundClear, 180);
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

  function renderMute() {
    const muted = sounds.isMuted();
    el.mute.setAttribute('aria-pressed', String(muted));
    el.mute.querySelector('.icon-on').hidden = muted;
    el.mute.querySelector('.icon-off').hidden = !muted;
  }

  el.mute.addEventListener('click', () => {
    const muted = !sounds.isMuted();
    sounds.setMuted(muted);
    storage.save({ muted });
    renderMute();
  });

  // Colorblind mode: CSS swaps the palette and shows a shape per color.
  function renderColorblind() {
    el.body.dataset.colorblind = colorblind ? 'on' : 'off';
    el.colorblind.setAttribute('aria-pressed', String(colorblind));
  }

  el.colorblind.addEventListener('click', () => {
    colorblind = !colorblind;
    storage.save({ colorblind });
    renderColorblind();
  });

  let toastTimer = 0;
  let toastActionHandler = null;

  /** Small non-blocking message, e.g. "Ready to play offline". */
  function showToast(
    text,
    { actionLabel, onAction, dismissLabel = 'OK', hideAfterMs } = {}
  ) {
    clearTimeout(toastTimer);
    el.toastText.textContent = text;
    el.toastDismiss.textContent = dismissLabel;
    toastActionHandler = typeof onAction === 'function' ? onAction : null;
    el.toastAction.hidden = !toastActionHandler;
    if (actionLabel) el.toastAction.textContent = actionLabel;
    el.toast.hidden = false;
    if (hideAfterMs) toastTimer = setTimeout(hideToast, hideAfterMs);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    el.toast.hidden = true;
    toastActionHandler = null;
  }

  el.toastDismiss.addEventListener('click', hideToast);
  el.toastAction.addEventListener('click', () => {
    const handler = toastActionHandler;
    hideToast();
    if (handler) handler();
  });

  el.start.addEventListener('click', startGame);
  el.help.addEventListener('click', () => el.instructions.showModal());
  // Closing Game Over (OK or Escape) never starts a game by itself. Focus goes
  // to Start so keyboard players are one Enter away from a new game.
  el.gameOver.addEventListener('close', () => el.start.focus());

  game.subscribe((type, snapshot) => {
    render(snapshot);
    if (type === 'roundStart') playSequence(snapshot.sequence, snapshot.round);
    if (type === 'gameOver') showGameOver(snapshot);
  });

  function startMusic() {
    if (!sounds.unlock()) return; // no Web Audio: keep the game silent
    sounds.startMusic();
    // iPhone may ignore the first touch; keep listening until sound is on
    if (!sounds.isRunning()) return;
    for (const type of GESTURES) {
      document.removeEventListener(type, startMusic, true);
    }
  }
  for (const type of GESTURES) {
    document.addEventListener(type, startMusic, true);
  }
  // No music from a tab or app in the background
  document.addEventListener('visibilitychange', () =>
    sounds.setPaused(document.hidden)
  );

  renderMute();
  renderColorblind();
  render(game.getState());
  return Object.freeze({ showToast });
}
