import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this repo at https://mysta3.github.io/simon_app/
const BASE = '/simon_app/';

/**
 * Content Security Policy. GitHub Pages can't send response headers, so this
 * ships as a <meta> tag. In a meta tag the browser ignores frame-ancestors,
 * report-uri/report-to and sandbox; those are documented as accepted risks in
 * SECURITY.md. Every source is 'self' because the game loads nothing from any
 * other origin. img-src allows data: because NES.css draws its icons with
 * data: URLs.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "media-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
  "require-trusted-types-for 'script'",
  'trusted-types default',
].join('; ');

/**
 * Adds the security <meta> tags to production builds only. The dev server
 * injects inline styles for hot reload, which a strict CSP would block.
 */
function securityMeta() {
  const CHARSET = '<meta charset="UTF-8" />';
  return {
    name: 'security-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        // Right after <meta charset>, before every script and stylesheet the
        // policy has to cover. Fail the build rather than ship without a CSP.
        if (!html.includes(CHARSET)) {
          throw new Error(
            'security-meta: <meta charset> not found; CSP not injected'
          );
        }
        return html.replace(
          CHARSET,
          `${CHARSET}
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />
    <meta name="referrer" content="no-referrer" />`
        );
      },
    },
  };
}

export default defineConfig({
  base: BASE,
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  plugins: [
    securityMeta(),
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
    exclude: ['e2e/**', 'node_modules/**'],
  },
});
