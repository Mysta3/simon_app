import { test, expect } from '@playwright/test';
import {
  watchPokeball,
  waitForTurn,
  tapPads,
  waitFor,
  openInstalled,
  withSwappedFile,
} from './helpers.js';

test('manifest has everything needed to install, and every icon exists at its size', async ({
  page,
  request,
}) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (
    await request.get(new URL(href, page.url()).href)
  ).json();
  expect(manifest).toMatchObject({
    name: 'Simon Says',
    short_name: 'Simon',
    display: 'standalone',
    scope: '/simon_app/',
    id: '/simon_app/',
  });
  expect(manifest.start_url.startsWith('/simon_app/')).toBe(true);
  expect(manifest.icons.some((i) => i.purpose === 'maskable')).toBe(true);
  for (const asset of [...manifest.icons, ...manifest.screenshots]) {
    const res = await request.get(asset.src);
    expect(res.ok(), asset.src).toBe(true);
    const [w, h] = asset.sizes.split('x').map(Number);
    const buf = await res.body();
    // PNG width/height live at bytes 16-23 of the IHDR chunk
    expect([buf.readUInt32BE(16), buf.readUInt32BE(20)], asset.src).toEqual([
      w,
      h,
    ]);
  }
});

test('first visit says it is ready to play offline', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#toast-text')).toHaveText(/offline/i, {
    timeout: 20_000,
  });
});

test('only ever talks to its own origin', async ({ page }) => {
  const hosts = new Set();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  await openInstalled(page);
  await watchPokeball(page);
  await page.click('#start');
  await waitForTurn(page);
  expect([...hosts]).toEqual(['localhost:4173']);
});

test('works fully offline: styles, fonts and a full round', async ({
  page,
  context,
}) => {
  await openInstalled(page);
  await context.setOffline(true);
  await expect(page.locator('#toast-text')).toHaveText(/offline/i);
  await page.reload();
  await expect(page).toHaveTitle('Simon Says');
  await expect(page.locator('#toast-text')).toHaveText(/still works/);
  const fonts = await page.evaluate(async () => {
    await document.fonts.load('16px "Press Start 2P"');
    await document.fonts.load('16px "Pixelify Sans"');
    return [
      document.fonts.check('16px "Press Start 2P"'),
      document.fonts.check('16px "Pixelify Sans"'),
    ];
  });
  expect(fonts).toEqual([true, true]);
  const nes = await page
    .locator('#start')
    .evaluate((e) => getComputedStyle(e).borderImageSource);
  expect(nes).not.toBe('none');
  await watchPokeball(page);
  await page.click('#start');
  const seq = await waitForTurn(page);
  await tapPads(page, seq);
  await waitForTurn(page);
  await expect(page.locator('#score')).toHaveText('1');
});

test.describe('updates', () => {
  test.skip(
    ({ isMobile }) => isMobile,
    'swaps dist/sw.js; desktop run covers it'
  );

  test('a new version waits for the player to tap Refresh, then takes over', async ({
    page,
  }) => {
    await openInstalled(page);
    await watchPokeball(page);
    await page.click('#start');
    await waitForTurn(page);
    await withSwappedFile(
      'sw.js',
      (sw) => `${sw}\n// e2e: new version\n`,
      async () => {
        await page.evaluate(() =>
          navigator.serviceWorker.getRegistration().then((r) => r.update())
        );
        await expect(page.locator('#toast-text')).toHaveText(/new version/i, {
          timeout: 20_000,
        });
        // still mid-game: nothing was swapped out from under the player
        await expect(page.locator('body')).toHaveAttribute(
          'data-state',
          'awaitingInput'
        );
        const toast = await page.locator('#toast').boundingBox();
        const pad = await page.locator('#pad').boundingBox();
        expect(toast.y + toast.height).toBeLessThanOrEqual(pad.y);
        await Promise.all([
          page.waitForEvent('load'),
          page.click('#toast-action'),
        ]);
        await waitFor(page, () => navigator.serviceWorker.controller !== null);
        await expect(page.locator('body')).toHaveAttribute(
          'data-state',
          'idle'
        );
      }
    );
  });
});
