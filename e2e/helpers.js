import { expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export const COLORS = ['black', 'green', 'orange', 'purple'];
export const TONES = { black: 209, purple: 252, orange: 310, green: 415 };
export const DIST = path.resolve('dist');

/**
 * Wait until fn (run in the page) returns truthy. Uses page.evaluate in a
 * poll instead of page.waitForFunction, which relies on eval and is blocked
 * by the app's CSP (a good sign the CSP works).
 */
export async function waitFor(page, fn, arg, timeout = 20_000) {
  await expect
    .poll(
      async () => {
        try {
          return await page.evaluate(fn, arg);
        } catch {
          return false; // page navigating
        }
      },
      { timeout }
    )
    .toBeTruthy();
}

/** Records every color the pokeball shows. */
export async function watchPokeball(page) {
  await page.evaluate(() => {
    window.__seq = [];
    const cube = document.getElementById('cube');
    new MutationObserver(() => {
      if (cube.dataset.lit) window.__seq.push(cube.dataset.lit);
    }).observe(cube, { attributes: true, attributeFilter: ['data-lit'] });
  });
}

export const state = (page) => page.evaluate(() => document.body.dataset.state);

/** Waits for the player's turn and returns the colors shown since the last call. */
export async function waitForTurn(page) {
  await waitFor(page, () => document.body.dataset.state === 'awaitingInput');
  return page.evaluate(() => {
    const seq = window.__seq;
    window.__seq = [];
    return seq;
  });
}

export async function tapPads(page, colors) {
  for (const c of colors) await page.click(`.pad-btn[data-color="${c}"]`);
}

export const wrongColor = (color) => COLORS.find((c) => c !== color);

/** Fresh visit with the service worker installed and controlling the page. */
export async function openInstalled(page) {
  await page.goto('./');
  await waitFor(page, () => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await waitFor(page, () => navigator.serviceWorker.controller !== null);
}

/** Temporarily replace a built file (e.g. sw.js) and always restore it. */
export async function withSwappedFile(relPath, contents, fn) {
  const file = path.join(DIST, relPath);
  const original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, contents(original));
  try {
    await fn();
  } finally {
    fs.writeFileSync(file, original);
  }
}

/** Fail the test on any console output or uncaught error. */
export function trackErrors(page) {
  const problems = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => problems.push(`console.${m.type()}: ${m.text()}`));
  return problems;
}
