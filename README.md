# Simon App

## Description

A Simon Says application that is designed to entertain and challenge the user. Made for players that like to test their memory limits while also increasing their memorization ability.

## Challenges

- Breaking Down the big picture into smaller pieces.
- Lack of planning before hand. (root cause)
- Randomizing index's in array.
- Comparing Array index's.
- Imposter Syndrome.
- Focusing on one thing at a time.

## Methods For Resolutions

- Think about the higher level functioning.
- Write it out.
- create a FlowChart illustrating what the operation "should do".
- Google for solution.
- Seek help through peers/TA's.

## What I Learned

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

#### Version 1

![Simon Says v1 Application](https://media.giphy.com/media/UT4YzJMRyxyNImBQ1W/giphy.gif)

#### Version 2

![Simon Says v2 Application](https://media.giphy.com/media/locrZRkTY2PnJyjp1a/giphy.gif)

## List of Features/ User Stories

### Features

#### MVP

| Bronze                   | Silver                          | Gold                               |
| ------------------------ | ------------------------------- | ---------------------------------- |
| [x] Start Game Button    | [x] Use CSS Framework           | [] Styled to Perfection            |
| [x] Show Instructions    | [x] Added Icons                 | [] Added Remix Mode                |
| [x] Hide Instructions    | [x] Sound Effects for Main cube | [x] Sound Effects for all features |
| [x] Show Game Over Panel | [x] Minimal Animations          | [x] Bounce Animations              |
| [x] Show Game Panel      | [] Mobile Version               |
| [x] Hide Game Panel      |
| [x] Basic Styling        |
| [x] Colors Light Up      |

### User Stories

Players that enjoy a game of memorization & patterns who may want to put their skills to the test will enjoy this game. It also comes with a twist.

## Technologies Used

- HTML
- CSS
  - NES.css Framework
    - https://nostalgic-css.github.io/NES.css/
- JavaScript
  - Howler.JS
    - https://github.com/goldfire/howler.js#documentation

## Getting Started

Play it live: https://mysta3.github.io/simon_app/

### Run it locally

Requires Node.js 22 or newer.

1. Clone this repo.
2. `npm install`
3. `npm run dev`, then open the local URL it prints (it ends in `/simon_app/`).
4. Press Instructions to show before you start.
5. Press Start.
6. Game Over? Press Start again to restart game.

Opening `index.html` straight from your file system no longer works, because the game script now loads as a module through the dev server.

### Useful scripts

| Command           | What it does                       |
| ----------------- | ---------------------------------- |
| `npm run dev`     | Local dev server with hot reload   |
| `npm run build`   | Production build into `dist/`      |
| `npm run preview` | Serve the production build locally |
| `npm run lint`    | ESLint (with security rules)       |
| `npm run format`  | Prettier formatting                |
| `npm test`        | Vitest unit tests                  |
| `npm run check`   | Everything CI runs, in one command |

## Security

The game is built and shipped following a secure development lifecycle: a strict Content Security Policy with Trusted Types, no third-party code at runtime, pinned dependencies and Actions, and CodeQL, Dependency Review and `npm audit` on every pull request. See [SECURITY.md](SECURITY.md) for the full list of controls, accepted risks, and how to report a vulnerability. Asset licenses are in [CREDITS.md](CREDITS.md).

## Conclusion

Thank you to all who helped answer questions & provided guidance.

### References

- Main Repo: https://github.com/Mysta3/simon_app
- NESS.css framework: https://nostalgic-css.github.io/NES.css/
- Comparing Arrays: https://www.geeksforgeeks.org/how-to-compare-two-arrays-in-javascript/
- Randomizing an array's index: https://medium.com/@fyoiza/how-to-randomize-an-array-in-javascript-8505942e452
- Box-shadow: https://developer.mozilla.org/en-US/docs/Web/CSS/box-shadow
- Math method clarification: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random
- Rotations: https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotate
- Page Reload: https://www.w3schools.com/jsref/met_loc_reload.asp
- UpperCasing Ref: https://www.geeksforgeeks.org/how-to-make-first-letter-of-a-string-uppercase-in-javascript/
- Animation Refs:
  - https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/rotate
  - https://developer.mozilla.org/en-US/docs/Web/CSS/transform-function/translateX
- Browser Icon Creation: https://stackoverflow.com/questions/4888377/how-to-add-a-browser-tab-icon-favicon-for-a-website
- Pokeball Sound Effect: https://www.youtube.com/watch?v=nAaKLZF1u2U&list=PL1RS4yMUTythRU25Dry63Hkozr7YuqNmg&index=5
- Piston-3 sound effect: https://github.com/jonobr1/Neuronal-Synchrony/tree/master/assets/C
