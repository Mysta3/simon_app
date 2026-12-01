import { registerSW } from 'virtual:pwa-register';

/**
 * Registers the service worker. A new version never replaces the running one
 * on its own: the player is asked, so an update can't interrupt a game.
 */
export function initServiceWorker({ onOfflineReady, onUpdateReady }) {
  if (!('serviceWorker' in navigator)) return;
  const updateSW = registerSW({
    immediate: true,
    onOfflineReady,
    onNeedRefresh() {
      onUpdateReady(() => updateSW(true));
    },
  });
}

/** Shows an Install button when the browser offers installation (Chrome, Edge, Android). */
export function initInstallButton(button) {
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event;
    button.hidden = false;
  });
  button.addEventListener('click', async () => {
    if (!deferred) return;
    button.hidden = true;
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
  });
  window.addEventListener('appinstalled', () => {
    button.hidden = true;
    deferred = null;
  });
}

/** iOS Safari has no install prompt, so show a short how-to instead. */
export function shouldShowIOSInstallHint() {
  const ua = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true;
  return isIOS && !standalone;
}
