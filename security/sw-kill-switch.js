// EMERGENCY SERVICE WORKER KILL SWITCH. Not deployed normally.
//
// If a broken or compromised service worker ever ships, it keeps serving the
// cached app from players' devices even after the site is fixed. Deploying
// this file in place of sw.js (Actions > Deploy to GitHub Pages > Run workflow
// > "Ship the service worker kill switch") replaces it. Browsers check sw.js
// for changes on every visit, so on each player's next visit this worker:
//   1. installs immediately (no waiting for the update prompt),
//   2. deletes every cache this site created,
//   3. unregisters itself,
//   4. reloads open tabs so they load straight from the network.
// See SECURITY.md, "Incident runbook".

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: 'window' });
      for (const client of windows) client.navigate(client.url);
    })()
  );
});
