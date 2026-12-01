import './styles/base.css';
import './styles/layout.css';
import './styles/game.css';
import { createGame } from './game.js';
import { initUI } from './ui.js';

// Sounds still come from Howler on a CDN; Phase 3 moves them into audio.js
// with one tone per color and unlocks audio on the first tap.
const pokeSound = new Howl({ src: ['sounds/pokeballSound (1).mp3'] });
const gameOverSound = new Howl({ src: ['sounds/gameOverSound.mp3'] });

setTimeout(() => {
  new Howl({ src: ['sounds/piston-3.mp3'] }).play();
}, 1000);

const game = createGame();

initUI(game, {
  tone: () => pokeSound.play(),
  gameOver: () => gameOverSound.play(),
});
