// Styles load in a fixed order: NES.css first, then the game's own rules.
import 'nes.css/css/nes.min.css';
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/game.css';

import { installDefaultPolicy } from './trusted-types.js';
import { createGame } from './game.js';
import { createAudio } from './audio.js';
import { createStorage } from './storage.js';
import { createScores } from './scores.js';
import { initUI } from './ui.js';
import {
  initServiceWorker,
  initInstallButton,
  shouldShowIOSInstallHint,
} from './pwa.js';

// Must run before anything touches a Trusted Types sink (service worker registration)
installDefaultPolicy();

const ui = initUI(createGame(), createAudio(), createStorage(), createScores());

initInstallButton(document.getElementById('install'));
document.getElementById('ios-install-hint').hidden =
  !shouldShowIOSInstallHint();

initServiceWorker({
  onOfflineReady() {
    ui.showToast('Ready to play offline.', { hideAfterMs: 4000 });
  },
  onUpdateReady(applyUpdate) {
    ui.showToast('A new version is ready.', {
      actionLabel: 'Refresh',
      onAction: applyUpdate,
      dismissLabel: 'Later',
    });
  },
});

// Let players know the game keeps working without a connection
const OFFLINE_MESSAGE = "You're offline. The game still works.";
window.addEventListener('offline', () => {
  ui.showToast(OFFLINE_MESSAGE, { hideAfterMs: 5000 });
});
if (!navigator.onLine) ui.showToast(OFFLINE_MESSAGE, { hideAfterMs: 5000 });
