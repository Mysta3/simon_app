import { test, expect } from '@playwright/test';
import {
  watchPokeball,
  waitForTurn,
  tapPads,
  wrongColor,
  TONES,
} from './helpers.js';

const MENU = 0.7; // MUSIC_LEVELS in src/music.js
const GAME = 0.18;

// Record every oscillator the game starts live, the background music loop and
// its volume changes, and fake Safari's audioSession API.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__osc = [];
    window.__music = { loops: [], levels: [] };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      // The music renders its notes offline; only count live game sounds
      if (!(this.context instanceof OfflineAudioContext)) {
        window.__osc.push(Math.round(this.frequency.value));
      }
      return start.apply(this, args);
    };
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop)
        window.__music.loops.push(Math.round(this.buffer.duration));
      return play.apply(this, args);
    };
    // Only gains made by the live context, so the offline render is ignored
    const live = new WeakSet();
    const createGain = BaseAudioContext.prototype.createGain;
    BaseAudioContext.prototype.createGain = function (...args) {
      const node = createGain.apply(this, args);
      if (!(this instanceof OfflineAudioContext)) live.add(node.gain);
      return node;
    };
    const target = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, ...rest) {
      if (live.has(this))
        window.__music.levels.push(Math.round(value * 100) / 100);
      return target.call(this, value, ...rest);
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

const music = (page) => page.evaluate(() => window.__music);
const lastLevel = async (page) => (await music(page)).levels.at(-1);

test('background music waits for the first tap, then loops', async ({
  page,
}) => {
  await page.waitForTimeout(500);
  expect((await music(page)).loops).toEqual([]); // browsers block sound before a tap
  await page.click('#help'); // any first tap works, not just Start
  await expect.poll(async () => (await music(page)).loops).toEqual([25]);
  await expect.poll(() => lastLevel(page)).toBe(MENU);
});

test('music drops while playing and comes back after Game Over', async ({
  page,
}) => {
  await page.click('#start');
  const seq = await waitForTurn(page);
  await expect.poll(() => lastLevel(page)).toBe(GAME);
  await page.click(`.pad-btn[data-color="${wrongColor(seq[0])}"]`);
  await expect.poll(() => lastLevel(page)).toBe(MENU);
  expect((await music(page)).loops).toHaveLength(1); // never starts twice
});
