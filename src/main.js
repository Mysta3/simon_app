import { createGame } from './game.js';

// Phase 1: the game logic lives in game.js. This file only connects it to the
// page. Markup and styles stay the same until Phase 2.

//SELECTED ELEMENTS
const startButton = document.querySelector('.start-panel');
const gamePanel = document.querySelector('.game-panel');
const gameOverPanel = document.querySelector('.gameOver');
const instructions = document.querySelector('.instructions');
const hiddenInstructions = document.querySelector('.lists');
const colorCube = document.querySelector('.colorCube');

const game = createGame();

//TIMING (same feel as the original game)
const FIRST_GLOW_DELAY_MS = 200;
const GLOW_MS = 300;
const GAP_MS = 700;
const PAD_FLASH_MS = 300;

//HIDDEN CONTENT
gamePanel.style.opacity = 0;
gameOverPanel.style.opacity = 0;

//EVENT LISTENERS
instructions.addEventListener('click', showInstructions);
startButton.addEventListener('click', startGame);
gamePanel.addEventListener('click', userInput);
gameOverPanel.addEventListener('click', reloadPage);

//HOWLERJS FOR AUDIO
setTimeout(() => {
  new Howl({
    src: ['sounds/piston-3.mp3'],
  }).play();
}, 1000);

//POKEBALL SOUND
const pokeSound = new Howl({
  src: ['sounds/pokeballSound (1).mp3'],
});

//GAMEOVER SOUND
const gameOverSound = new Howl({
  src: ['sounds/gameOverSound.mp3'],
});

//HELPERS
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// glow classes in style.css are capitalized: glowEffectBlack, glowEffectGreen...
const glowClass = (color) =>
  `glowEffect${color.charAt(0).toUpperCase()}${color.slice(1)}`;

function flash(element, color, ms) {
  const className = glowClass(color);
  element.classList.add(className);
  setTimeout(() => element.classList.remove(className), ms);
}

//FUNCTIONS SECTION
function showInstructions() {
  hiddenInstructions.classList.toggle('hide');
}

//INITIALIZE GAME
function startGame() {
  startButton.style.opacity = 0;
  gamePanel.style.opacity = 1;
  gameOverPanel.style.opacity = 0;
  instructions.style.opacity = 1;
  game.start();
  playSequence();
}

//PLAY THE COMPUTER'S SEQUENCE ON THE POKEBALL
// Each playback gets an id; starting a new game or losing cancels the old one.
let playbackId = 0;

async function playSequence() {
  const id = ++playbackId;
  const { sequence } = game.getState();
  await sleep(FIRST_GLOW_DELAY_MS);
  for (const color of sequence) {
    if (id !== playbackId) return;
    pokeSound.play();
    flash(colorCube, color, GLOW_MS);
    await sleep(GLOW_MS + GAP_MS);
  }
  if (id === playbackId) game.playbackComplete();
}

//USER CLICK > COLORS LIGHT UP
function userInput(evt) {
  const pad = evt.target.closest('[data-color]');
  if (!pad || !gamePanel.contains(pad)) return; // clicked the gap or border

  const color = pad.dataset.color;
  const { result } = game.press(color);
  if (result === 'ignored') return; // sequence still playing, or game not running

  flash(pad, color, PAD_FLASH_MS);
  if (result === 'wrong') gameOver();
  if (result === 'roundComplete') playSequence();
}

//GAME OVER FUNCTION
function gameOver() {
  playbackId += 1;
  gameOverSound.play();
  startButton.style.opacity = 1;
  gamePanel.style.opacity = 0;
  gameOverPanel.style.opacity = 1;
  instructions.style.opacity = 0;
}

//reload function (replaced with an in-place reset in Phase 2)
function reloadPage() {
  location.reload();
}
