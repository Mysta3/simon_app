import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { watchPokeball, waitForTurn, tapPads, wrongColor } from './helpers.js';

const KEY = 'simon-says:scores:v1';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const rows = (page) => page.locator('#score-list li');
const entry = (name, score) => ({ name, score, date: '2026-12-01' });

/** Saves scores straight into localStorage, the way a player could in DevTools. */
async function seed(page, data) {
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [KEY, typeof data === 'string' ? data : JSON.stringify(data)]
  );
  await page.reload();
  await watchPokeball(page);
}

/** Clears round 1, then misses in round 2: a score of 1. */
async function scoreOne(page) {
  await page.click('#start');
  let seq = await waitForTurn(page);
  await tapPads(page, seq);
  seq = await waitForTurn(page);
  await page.click(`.pad-btn[data-color="${wrongColor(seq[0])}"]`);
  await expect(page.locator('#game-over')).toBeVisible();
}

async function noViolations(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG)
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await watchPokeball(page);
});

test('a top 5 score asks for a name, saves it, and shows where it landed', async ({
  page,
}) => {
  await scoreOne(page);
  await expect(page.locator('#high-score-place')).toHaveText('High score! #1');
  await expect(page.locator('#player-name')).toBeFocused();
  await expect(
    page.locator('#game-over').getByRole('button', { name: 'Save' })
  ).toBeVisible();
  await noViolations(page);
  await page.keyboard.type('Alex');
  await page.keyboard.press('Enter');

  await expect(page.locator('#game-over')).toBeHidden();
  await expect(page.locator('#scores')).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('Alex');
  await expect(rows(page).first()).toHaveAttribute('aria-current', 'true');
  await noViolations(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#start')).toBeFocused(); // ready for the next game

  // Survives a reload, and the name is filled in next time
  await page.reload();
  await watchPokeball(page);
  await page.click('#scores-btn');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).not.toHaveAttribute('aria-current');
  await page.keyboard.press('Escape');
  await scoreOne(page);
  await expect(page.locator('#high-score-place')).toHaveText('High score! #2');
  await expect(page.locator('#player-name')).toHaveValue('Alex');
});

test('names stop at 12 characters and must be plain text', async ({ page }) => {
  await scoreOne(page);
  const input = page.locator('#player-name');
  await page.keyboard.type('ABCDEFGHIJKLMNOP');
  await expect(input).toHaveValue('ABCDEFGHIJKL'); // the box stops at 12

  // Strip the box's limit, like someone editing the page in DevTools would.
  // The code still checks the name itself.
  await input.evaluate((el) => el.removeAttribute('maxlength'));
  for (const bad of ['<b>hi</b>', 'ABCDEFGHIJKLMNOP', 'Al😀']) {
    await input.fill(bad);
    await page.keyboard.press('Enter');
    await expect(page.locator('#name-error')).toBeVisible();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#game-over')).toBeVisible(); // not saved
  }

  await input.fill("Mary-Jane O'B");
  await page.keyboard.press('Enter');
  await expect(page.locator('#name-error')).toBeVisible(); // 13 characters
  await input.fill('Mary-Jane');
  await expect(page.locator('#name-error')).toBeHidden(); // typing clears it
  await page.keyboard.press('Enter');
  await expect(rows(page).first()).toContainText('Mary-Jane');
});

test('a blank name, or closing with Escape, saves as "Player"', async ({
  page,
}) => {
  await scoreOne(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#scores')).toBeVisible();
  await expect(rows(page).first()).toContainText('Player');
});

test('a score that misses the top 5 just says OK', async ({ page }) => {
  await seed(page, {
    scores: [50, 40, 30, 20, 10].map((s, i) => entry(`P${i + 1}`, s)),
  });
  await scoreOne(page);
  await expect(page.locator('#name-entry')).toBeHidden();
  const ok = page.locator('#game-over').getByRole('button', { name: 'OK' });
  await expect(ok).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#scores')).toBeHidden();
  await expect(page.locator('#start')).toBeFocused();
  await page.click('#scores-btn');
  await expect(rows(page)).toHaveCount(5);
  await expect(rows(page).first()).toContainText('P1');
  await expect(rows(page).last()).toContainText('P5');
  await noViolations(page);
});

test('empty list says so', async ({ page }) => {
  await page.click('#scores-btn');
  await expect(page.locator('#scores-empty')).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#scores-btn')).toBeFocused();
});

test('tampered saved scores are cleaned up and never run as code', async ({
  page,
}) => {
  await seed(page, {
    scores: [
      entry('<img src=x onerror="window.__pwned=1">', 99),
      entry('<script>window.__pwned=1</script>', 98),
      entry('Hacker', 99_999_999),
      entry('Alex', 9),
    ],
    lastName: '<svg onload="window.__pwned=1">',
  });
  await page.click('#scores-btn');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('Alex');
  expect(
    await page.locator('#score-list img, #score-list script').count()
  ).toBe(0);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();

  // The tampered last name isn't offered either
  await page.keyboard.press('Escape');
  await scoreOne(page);
  await expect(page.locator('#player-name')).toHaveValue('');
});

test('junk in storage just means an empty list', async ({ page }) => {
  await seed(page, '{not json');
  await page.click('#scores-btn');
  await expect(page.locator('#scores-empty')).toBeVisible();
});
