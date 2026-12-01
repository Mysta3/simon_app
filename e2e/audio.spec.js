import { test, expect } from '@playwright/test';
import { watchPokeball, waitForTurn, tapPads, TONES } from './helpers.js';

// Record every oscillator the game starts, and fake Safari's audioSession API.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__osc = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.__osc.push(Math.round(this.frequency.value));
      return start.apply(this, args);
    };
    if (!navigator.audioSession) {
      Object.defineProperty(navigator, 'audioSession', {
        value: { type: 'auto' },
      });
    }
  });
  await page.goto('./');
  await watchPokeball(page);
});

const tones = (page) => page.evaluate(() => window.__osc.splice(0));

test('Start plays the jingle, then each color plays its own tone', async ({
  page,
}) => {
  await page.click('#start');
  const seq = await waitForTurn(page);
  const played = await tones(page);
  expect(played.slice(0, 4)).toEqual([523, 659, 784, 1047]);
  for (const c of seq) expect(played).toContain(TONES[c]);
});

test('tapping a pad plays that color tone', async ({ page }) => {
  await page.click('#start');
  const seq = await waitForTurn(page);
  await tones(page);
  await tapPads(page, seq);
  expect((await tones(page))[0]).toBe(TONES[seq[0]]);
});

test('iPhone: Start switches the audio session to playback (plays on silent)', async ({
  page,
}) => {
  await page.click('#start');
  expect(await page.evaluate(() => navigator.audioSession.type)).toBe(
    'playback'
  );
});

test('Mute silences everything', async ({ page }) => {
  await page.click('#mute');
  await page.click('#start');
  await waitForTurn(page);
  expect(await tones(page)).toEqual([]);
});
