# Simon App

## Description

A Simon Says application that is designed to entertain and challenge the user. Made for players that like to test their memory limits while also increasing their memorization ability.

Version 2.0.0 (2026), the third version of the game, turns it into an installable web app (PWA). You can add it to your home screen, play it offline, and every color has its own 8-bit tone.

## Challenges (2020)

- Breaking Down the big picture into smaller pieces.
- Lack of planning before hand. (root cause)
- Randomizing index's in array.
- Comparing Array index's.
- Imposter Syndrome.
- Focusing on one thing at a time.

## Methods For Resolutions (2020)

- Think about the higher level functioning.
- Write it out.
- create a FlowChart illustrating what the operation "should do".
- Google for solution.
- Seek help through peers/TA's.

## What I Learned (2020)

- Take the time to plan out first.
- Put pen to paper.
  - Do not try and hold all your ideas in your head.
- PLAN.
- PLAN.
- Positive Reinforcement goes along way.
- Take Breaks when YOU need to.
- Utilize Todoist App to stay focused.

## Notes

![Project 1 notes](https://i.imgur.com/aJbaxXe.jpg)

### WireFrame

![Project 1 WireFrame](https://i.imgur.com/nlcU2pL.jpg)

### FlowChart

![Project 1 FlowChart](https://i.imgur.com/EMEb95K.jpg)

## Short Demo

#### Version 1 (2020)

![Simon Says v1 Application](https://media.giphy.com/media/UT4YzJMRyxyNImBQ1W/giphy.gif)

#### Version 2 (2020)

![Simon Says v2 Application](https://media.giphy.com/media/locrZRkTY2PnJyjp1a/giphy.gif)

#### Version 2.0.0 (2026, PWA)

![Simon Says v2.0.0 on desktop](public/screenshots/wide-1280x800.png)

![Simon Says v2.0.0 on a phone](public/screenshots/narrow-390x844.png)

## List of Features/ User Stories

### Features

#### MVP

| Bronze                   | Silver                          | Gold                               |
| ------------------------ | ------------------------------- | ---------------------------------- |
| [x] Start Game Button    | [x] Use CSS Framework           | [] Styled to Perfection            |
| [x] Show Instructions    | [x] Added Icons                 | [] Added Remix Mode                |
| [x] Hide Instructions    | [x] Sound Effects for Main cube | [x] Sound Effects for all features |
| [x] Show Game Over Panel | [x] Minimal Animations          | [x] Bounce Animations              |
| [x] Show Game Panel      | [x] Mobile Version              |
| [x] Hide Game Panel      |
| [x] Basic Styling        |
| [x] Colors Light Up      |

#### Version 2.0.0 (2026)

- [x] Installable on phones and desktops, works offline
- [x] A tone for each color, start jingle, mute button
- [x] Chill lo-fi background music with rain (made in code), turned down while you play
- [x] Best score saved between visits
- [x] Top 5 high scores with player names (up to 12 characters), saved on the device
- [x] Playable with a keyboard and a screen reader
- [x] Colorblind mode: every color gets its own shape, plus a palette that keeps green and orange apart
- [x] Fails on the first wrong tap (classic Simon rules)

### User Stories

Players that enjoy a game of memorization & patterns who may want to put their skills to the test will enjoy this game. It also comes with a twist.

## Technologies Used

- HTML
- CSS
  - NES.css Framework
    - https://nostalgic-css.github.io/NES.css/
- JavaScript (ES modules)
  - Web Audio API for the tones (replaced Howler.JS in v2.0.0)
- Vite and vite-plugin-pwa (Workbox) for the build, manifest and service worker
- Vitest and Playwright for tests, Lighthouse CI for quality scores
- ESLint, Prettier, CodeQL, Dependency Review and OWASP ZAP in GitHub Actions

## Getting Started

Play it live: https://mysta3.github.io/simon_app/

### Run it locally

Requires Node.js 22 or newer.

1. Clone this repo.
2. `npm ci` (installs the exact versions pinned in `package-lock.json`)
3. `npm run dev`, then open the local URL it prints (it ends in `/simon_app/`).
4. Press How to play to see the rules before you start.
5. Press Start.
6. Game Over? Press OK, then Start to play again.

Opening `index.html` straight from your file system no longer works, because the game script now loads as a module through the dev server.

### Install it

- **Chrome, Edge or Android:** open the live site and press the Install button next to the score.
- **iPhone or iPad:** open the live site in Safari, tap Share, then Add to Home Screen.

After the first visit the game works with no connection. When a new version comes out you will see "A new version is ready", tap Refresh to get it.

### Useful scripts

| Command              | What it does                       |
| -------------------- | ---------------------------------- |
| `npm run dev`        | Local dev server with hot reload   |
| `npm run build`      | Production build into `dist/`      |
| `npm run preview`    | Serve the production build locally |
| `npm run lint`       | ESLint (with security rules)       |
| `npm run format`     | Prettier formatting                |
| `npm test`           | Vitest unit tests                  |
| `npm run test:e2e`   | Playwright end-to-end tests        |
| `npm run lighthouse` | Lighthouse CI scores               |
| `npm run check`      | Lint, format, unit tests and build |

Before your first `npm run test:e2e`, install the browser Playwright uses: `npx playwright install chromium`. `npm run lighthouse` needs Chrome or Chromium installed; if it can't find it, set `CHROME_PATH` to your browser's path.

## Testing

- **147 unit tests** (Vitest) for the game engine, audio, music, high scores (including hostile names and tampered saves), saved data, Trusted Types and the CSP.
- **105 end-to-end tests** (Playwright, desktop and mobile Chrome) that play the game, check the layout and accessibility (axe), go offline, walk through an update, and try 15 kinds of attacks against the page to prove the security controls block them.
- **Lighthouse:** 100 performance, 100 accessibility, 100 best practices and 100 SEO on the production build (mobile).

## Security

The game is built and shipped following a secure development lifecycle: a strict Content Security Policy with Trusted Types, no third-party code at runtime, pinned dependencies and Actions, and CodeQL, Dependency Review and `npm audit` on every pull request. An OWASP ZAP baseline scan checks the live site after every deploy. See [SECURITY.md](SECURITY.md) for the full list of controls, accepted risks, and how to report a vulnerability. Asset licenses are in [CREDITS.md](CREDITS.md).

## License

The code is released under the [MIT License](LICENSE). That covers my code only. Pokémon itself (the pokeball sound, and the pokeball and Ash pixel icons) belongs to its owners; see [CREDITS.md](CREDITS.md) for every asset and its license.

## Conclusion

Thank you to all who helped answer questions & provided guidance.

### References

- Main Repo: https://github.com/Mysta3/simon_app
- NES.css framework: https://nostalgic-css.github.io/NES.css/
- Comparing Arrays (v1 and v2): https://www.geeksforgeeks.org/how-to-compare-two-arrays-in-javascript/
- Randomizing an array's index (v1 and v2): https://medium.com/@fyoiza/how-to-randomize-an-array-in-javascript-8505942e452
- Box-shadow: https://developer.mozilla.org/en-US/docs/Web/CSS/box-shadow
- Math method clarification (v1 and v2): https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random
- Rotations: https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotate
- Page Reload (v1 and v2): https://www.w3schools.com/jsref/met_loc_reload.asp
- UpperCasing Ref: https://www.geeksforgeeks.org/how-to-make-first-letter-of-a-string-uppercase-in-javascript/
- Animation Refs:
  - https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotate
  - https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/translateX
- Browser Icon Creation: https://stackoverflow.com/questions/4888377/how-to-add-a-browser-tab-icon-favicon-for-a-website
- Pokeball Sound Effect: https://www.youtube.com/watch?v=nAaKLZF1u2U&list=PL1RS4yMUTythRU25Dry63Hkozr7YuqNmg&index=5
- Piston-3 sound effect (used in v1 and v2): https://github.com/jonobr1/Neuronal-Synchrony/tree/master/assets/C
