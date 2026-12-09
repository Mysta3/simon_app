import { STATES } from './game.js';
import { createScores } from './scores.js';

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
/** '2026-12-08' -> 'Dec 8' in the player's own language. */
function formatDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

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
 * @param {ReturnType<import('./scores.js').createScores>} scores
 */
export function initUI(game, sounds, storage, scores = createScores()) {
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
    gameOverForm: document.getElementById('game-over-form'),
    gameOverOk: document.getElementById('game-over-ok'),
    nameEntry: document.getElementById('name-entry'),
    highScorePlace: document.getElementById('high-score-place'),
    playerName: document.getElementById('player-name'),
    nameError: document.getElementById('name-error'),
    scoresButton: document.getElementById('scores-btn'),
    scores: document.getElementById('scores'),
    scoreList: document.getElementById('score-list'),
    scoresEmpty: document.getElementById('scores-empty'),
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
  let pendingScore = 0; // a top 5 score waiting for a name
  let newPlace = 0; // where the last saved score landed, to highlight it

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
    const place = scores.placeFor(score);
    pendingScore = place ? score : 0;
    el.nameEntry.hidden = !place;
    el.gameOverOk.textContent = place ? 'Save' : 'OK';
    if (place) {
      el.highScorePlace.textContent = `High score! #${place}`;
      el.playerName.value = scores.lastName();
      clearNameError();
    }
    el.gameOver.showModal();
    // A tap's mousedown can pull focus back out of the dialog; put it back.
    requestAnimationFrame(() => {
      if (!place) return el.gameOverOk.focus();
      el.playerName.focus();
      el.playerName.select();
    });
  }

  function showNameError(message) {
    el.nameError.textContent = message;
    el.nameError.hidden = false;
    el.playerName.setAttribute('aria-invalid', 'true');
  }

  function clearNameError() {
    el.nameError.textContent = '';
    el.nameError.hidden = true;
    el.playerName.removeAttribute('aria-invalid');
  }

  function saveScore(name) {
    const result = scores.add(pendingScore, name);
    if (result.error) return result;
    pendingScore = 0;
    newPlace = result.place;
    return result;
  }

  /** Builds the list with DOM text only: names are player input. */
  function renderScores() {
    const list = scores.list();
    const rows = list.map((entry, index) => {
      const row = document.createElement('li');
      row.className = 'score-row';
      if (index + 1 === newPlace) {
        row.classList.add('is-new');
        row.setAttribute('aria-current', 'true');
      }
      for (const [part, text] of [
        ['score-name', entry.name],
        ['score-points', String(entry.score)],
        ['score-date', formatDate(entry.date)],
      ]) {
        const cell = document.createElement('span');
        cell.className = part;
        cell.textContent = text;
        row.append(cell);
      }
      return row;
    });
    el.scoreList.replaceChildren(...rows);
    el.scoreList.hidden = list.length === 0;
    el.scoresEmpty.hidden = list.length > 0;
  }

  function showScores() {
    renderScores();
    newPlace = 0;
    el.scores.showModal();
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
  el.playerName.addEventListener('input', clearNameError);
  // Save (or Enter in the name box) checks the name before the dialog closes
  el.gameOverForm.addEventListener('submit', (event) => {
    if (!pendingScore) return;
    const result = saveScore(el.playerName.value);
    if (!result.error) return;
    event.preventDefault(); // keep the dialog open
    showNameError(result.error);
    el.playerName.focus();
  });
  // Closing Game Over never starts a game by itself. A top 5 score closed
  // with Escape still counts, under the last name used (or "Player").
  el.gameOver.addEventListener('close', () => {
    if (pendingScore) saveScore(scores.lastName());
    if (newPlace)
      showScores(); // show where the new score landed
    else el.start.focus(); // one Enter away from a new game
  });
  el.scoresButton.addEventListener('click', showScores);
  el.scores.addEventListener('close', () => {
    if (game.getState().state === STATES.GAME_OVER) el.start.focus();
  });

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
