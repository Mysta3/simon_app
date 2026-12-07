import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  COLORS,
  watchPokeball,
  waitForTurn,
  tapPads,
  wrongColor,
} from './helpers.js';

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

test.describe('colorblind mode', () => {
  test('is off by default: no shapes, original palette', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#colorblind')).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    for (const c of COLORS) {
      await expect(
        page.locator(`.pad-btn[data-color="${c}"] .shape`)
      ).toBeHidden();
    }
  });

  test('puts a shape on every pad button and stays WCAG AA', async ({
    page,
  }) => {
    await page.goto('./');
    const greenBefore = await page
      .locator('.pad-btn[data-color="green"]')
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    await page.click('#colorblind');
    await expect(page.locator('#colorblind')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    for (const c of COLORS) {
      await expect(
        page.locator(`.pad-btn[data-color="${c}"] .shape`)
      ).toBeVisible();
      // the label stays, so the button's accessible name doesn't change
      await expect(
        page.getByRole('button', { name: new RegExp(`^${c}$`, 'i') })
      ).toBeVisible();
    }
    const greenAfter = await page
      .locator('.pad-btn[data-color="green"]')
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(greenAfter).not.toBe(greenBefore); // colorblind-safe palette applied
    const { violations } = await new AxeBuilder({ page })
      .withTags(WCAG)
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  test('the pokeball shows the matching shape for every color it plays', async ({
    page,
  }) => {
    await page.goto('./');
    await page.click('#colorblind');
    // Record which shape is visible each time the pokeball lights up
    await page.evaluate(() => {
      window.__shapes = [];
      const cube = document.getElementById('cube');
      new MutationObserver(() => {
        const lit = cube.dataset.lit;
        if (!lit) return;
        const visible = (e) => getComputedStyle(e).display !== 'none';
        window.__shapes.push({
          lit,
          shown: [...cube.querySelectorAll('.cube-shape')]
            .filter(visible)
            .map((e) => e.dataset.shape),
          pokeball: visible(cube.querySelector('.nes-pokeball')),
          height: cube.getBoundingClientRect().height,
        });
      }).observe(cube, { attributes: true, attributeFilter: ['data-lit'] });
    });
    const box = await page.locator('#cube').boundingBox();
    await watchPokeball(page);
    await page.click('#start');
    const seq = await waitForTurn(page);
    await tapPads(page, seq);
    await waitForTurn(page);
    const shapes = await page.evaluate(() => window.__shapes);
    expect(shapes.length).toBeGreaterThanOrEqual(3); // rounds 1 and 2
    for (const { lit, shown, pokeball, height } of shapes) {
      expect(shown).toEqual([lit]);
      expect(pokeball).toBe(false);
      // the shape must not resize the pokeball box and push the pad around
      expect(height).toBeCloseTo(box.height, 0);
    }
  });

  test('turning it off again hides the shapes', async ({ page }) => {
    await page.goto('./');
    await page.click('#colorblind');
    await page.click('#colorblind');
    await expect(page.locator('body')).toHaveAttribute(
      'data-colorblind',
      'off'
    );
    await expect(page.locator('.pad-btn .shape').first()).toBeHidden();
  });
});
