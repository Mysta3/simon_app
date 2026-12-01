import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this repo at https://mysta3.github.io/simon_app/
const BASE = '/simon_app/';

export default defineConfig({
  base: BASE,
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  plugins: [
    VitePWA({
      // Ask before swapping in a new version so an update never interrupts a game
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: BASE,
        name: 'Simon Says',
        short_name: 'Simon',
        description:
          'An 8-bit memory game. Watch the pokeball, then repeat the pattern.',
        start_url: `${BASE}?source=pwa`,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f0f0f',
        theme_color: '#000000',
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        screenshots: [
          {
            src: 'screenshots/narrow-390x844.png',
            sizes: '390x844',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Simon Says on a phone',
          },
          {
            src: 'screenshots/wide-1280x800.png',
            sizes: '1280x800',
            type: 'image/png',
            form_factor: 'wide',
            label: 'Simon Says on a desktop',
          },
        ],
      },
      workbox: {
        // Same-origin files only: the whole game is precached at install
        globPatterns: ['**/*.{html,js,css,woff2,png,mp3,svg,webmanifest}'],
        globIgnores: ['screenshots/**', 'img/**'],
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
