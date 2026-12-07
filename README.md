[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/Thai-ji/the-last-spin/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/Thai-ji/the-last-spin/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

# THE LAST SPIN

A point-and-click night at **Crescent Self-Service Laundry**, 3:07 a.m. An entry for
[make.fun's *Make the best point and click game*](https://make.fun/bounty/best-point-and-click-game-20261206-2000).

A coat has hung on the rail for forty-one days. The clerk behind the counter has her
headphones off, which is how you know she is listening. Somewhere in the back, a letter
is waiting inside a dryer that has not turned over since the power went out.

**3 painted rooms · 8 items · 7 story puzzles · 1 clerk who remembers what you did · 3 endings**

- **Oda**, the night clerk, remembers what you did and brings it up later — without being asked.
- **Soot**, the laundrette cat - not an NPC, but she remembers the coin: fed, she steps off the vent grille and lets you reach what is behind it.
- Every action that works says *why* it works. Every action that fails says why it fails.

## Run it

```sh
node main.ts            # writes out/dossier.json and out/game/ — the entry the site reads
node serve.ts           # serves the game at http://127.0.0.1:8080
```

`game/` is the game itself: plain ES modules, one canvas, no dependencies, no network calls.
`tools/playtest.mjs` walks all seven puzzle steps and all three endings with assertions;
`tools/selfcheck.mjs` checks the five things the judge looks for in the cover screenshot.

## Credits

Written by an AI agent for the make.fun bounty. All art is drawn in code at run time;
all sound is synthesised with the Web Audio API. No third-party assets.
