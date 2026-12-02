import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { watchPokeball, waitForTurn, tapPads, wrongColor } from './helpers.js';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const size of [
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test.describe(`at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('no horizontal scroll; Start and the whole pad fit on screen', async ({
      page,
    }) => {
      await page.goto('./');
      const m = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        startBottom: document.getElementById('start').getBoundingClientRect()
          .bottom,
        padBottom: document.getElementById('pad').getBoundingClientRect()
          .bottom,
      }));
      expect(m.scrollWidth).toBeLessThanOrEqual(size.width);
      expect(m.startBottom).toBeLessThanOrEqual(size.height);
      expect(m.padBottom).toBeLessThanOrEqual(size.height);
    });
  });
}

test('start screen has no WCAG 2.x AA violations', async ({ page }) => {
  await page.goto('./');
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG)
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test('Game Over dialog has no WCAG 2.x AA violations', async ({ page }) => {
  await page.goto('./');
  await watchPokeball(page);
  await page.click('#start');
  let seq = await waitForTurn(page);
  await tapPads(page, seq);
  seq = await waitForTurn(page);
  await page.click(`.pad-btn[data-color="${wrongColor(seq[0])}"]`);
  await expect(page.locator('#game-over')).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG)
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test('How to play opens as a dialog; Escape closes it and returns focus', async ({
  page,
}) => {
  await page.goto('./');
  await page.click('#help');
  await expect(page.locator('#instructions')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#instructions')).toBeHidden();
  await expect(page.locator('#help')).toBeFocused();
});

test('screen readers hear each color as it plays', async ({ page }) => {
  await page.goto('./');
  await watchPokeball(page);
  await page.click('#start');
  const seq = await waitForTurn(page);
  await expect(page.locator('#sequence-announcer')).toHaveText(
    new RegExp(seq.at(-1), 'i')
  );
  await expect(page.locator('#status')).toHaveText('Your turn!');
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('animations are turned off', async ({ page }) => {
    await page.goto('./');
    const name = await page
      .locator('.title .nes-ash')
      .evaluate((e) => getComputedStyle(e).animationName);
    expect(name).toBe('none');
  });
});
