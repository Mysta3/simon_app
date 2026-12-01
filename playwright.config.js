import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;
const PORT = 4173;

// End-to-end tests run against the production build (vite preview), so they
// exercise the real CSP, Trusted Types and service worker.
export default defineConfig({
  testDir: 'e2e',
  // One worker: some tests swap dist/sw.js to simulate an update or the kill
  // switch, which would disturb tests running alongside them.
  workers: 1,
  retries: CI ? 1 : 0,
  timeout: 60_000,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/simon_app/`,
    trace: 'retain-on-failure',
    launchOptions: {
      // Local runs can point at an installed Chrome; CI uses Playwright's Chromium.
      executablePath: process.env.PW_CHROMIUM_PATH || undefined,
      args: ['--autoplay-policy=no-user-gesture-required'],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/simon_app/`,
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
});
