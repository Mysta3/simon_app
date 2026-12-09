import { test, expect } from '@playwright/test';
import {
  watchPokeball,
  waitForTurn,
  tapPads,
  wrongColor,
  state,
  trackErrors,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await watchPokeball(page);
});

test('plays three rounds; the sequence grows by one each time', async ({
  page,
}) => {
  const problems = trackErrors(page);
  await page.click('#start');
  await expect(page.locator('#start')).toBeHidden();
  let seq = await waitForTurn(page);
  expect(seq).toHaveLength(1);
  for (let round = 1; round <= 3; round += 1) {
    await tapPads(page, seq);
    seq = await waitForTurn(page);
    expect(seq).toHaveLength(round + 1);
    await expect(page.locator('#score')).toHaveText(String(round));
  }
  expect(problems).toEqual([]);
});

test('taps during playback are ignored', async ({ page }) => {
  await page.click('#start');
  await page.click('.pad-btn[data-color="black"]', { force: true });
  await page.click('.pad-btn[data-color="green"]', { force: true });
  const seq = await waitForTurn(page);
  expect(await state(page)).toBe('awaitingInput');
  await tapPads(page, seq);
  expect(await waitForTurn(page)).toHaveLength(2);
});

test('the first wrong tap ends the game, and only Start begins a new one', async ({
  page,
}) => {
  await page.evaluate(() => (window.__marker = 'same-page'));
  await page.click('#start');
  let seq = await waitForTurn(page);
  await tapPads(page, seq);
  seq = await waitForTurn(page);
  await page.click(`.pad-btn[data-color="${wrongColor(seq[0])}"]`);
  const dialog = page.locator('#game-over');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#final-score')).toHaveText('1');
  await expect(page.locator('#new-best')).toBeVisible();
  // A first score of 1 makes the top 5: the name box has focus
  await expect(page.locator('#player-name')).toBeFocused();
  await page.keyboard.press('Enter'); // blank name saves as "Player"
  await expect(dialog).toBeHidden();
  await expect(page.locator('#scores')).toBeVisible();
  await page.keyboard.press('Escape');
  // Closing the dialog must not start a game, even a moment later
  await page.waitForTimeout(500);
  expect(await state(page)).toBe('gameOver');
  await expect(page.locator('#status')).toHaveText('Game over. Press Start');
  await expect(page.locator('#start')).toBeFocused();
  await page.keyboard.press('Enter');
  // A new game starts in place (no reload). Poll: the state changes in a
  // later task than the key press.
  await expect.poll(() => state(page)).toBe('showing');
  expect(await page.evaluate(() => window.__marker)).toBe('same-page');
});

test('the whole game can be played with the keyboard', async ({ page }) => {
  await page.focus('#start');
  await page.keyboard.press('Enter');
  let seq = await waitForTurn(page);
  for (let round = 1; round <= 2; round += 1) {
    for (const c of seq) {
      await page.focus(`.pad-btn[data-color="${c}"]`);
      await page.keyboard.press('Enter');
    }
    seq = await waitForTurn(page);
  }
  await expect(page.locator('#score')).toHaveText('2');
});

test('clicking empty areas or the pad gap never reloads or errors', async ({
  page,
}) => {
  const problems = trackErrors(page);
  await page.evaluate(() => (window.__marker = 'same-page'));
  const pad = await page.locator('#pad').boundingBox();
  await page.mouse.click(pad.x + 1, pad.y + 1);
  await page.mouse.click(pad.x + pad.width / 2, pad.y + pad.height / 2);
  await page.mouse.click(5, 300);
  expect(await page.evaluate(() => window.__marker)).toBe('same-page');
  expect(await state(page)).toBe('idle');
  expect(problems).toEqual([]);
});

test('best score, mute and colorblind settings survive a reload', async ({
  page,
}) => {
  await page.click('#start');
  let seq = await waitForTurn(page);
  await tapPads(page, seq);
  seq = await waitForTurn(page);
  await page.click(`.pad-btn[data-color="${wrongColor(seq[0])}"]`);
  await page.keyboard.press('Escape'); // Game Over
  await expect(page.locator('#scores')).toBeVisible(); // opens a task later
  await page.keyboard.press('Escape'); // High scores
  await page.click('#mute');
  await page.click('#colorblind');
  await page.reload();
  await expect(page.locator('#best')).toHaveText('1');
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#colorblind')).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect(page.locator('body')).toHaveAttribute('data-colorblind', 'on');
});

test('tampered saved data falls back to safe defaults', async ({ page }) => {
  await page.evaluate(() =>
    localStorage.setItem(
      'simon-says:v1',
      '{"best":"<img src=x onerror=alert(1)>","muted":"yes","colorblind":"yes"}'
    )
  );
  await page.reload();
  await expect(page.locator('#best')).toHaveText('0');
  await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#colorblind')).toHaveAttribute(
    'aria-pressed',
    'false'
  );
});
