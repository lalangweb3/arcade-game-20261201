# LUMEN DRIFT — 5 waves, 60 orbs, 3 lives, 1 Flux slow-mo

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/lalangweb3/arcade-game-20261201/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/lalangweb3/arcade-game-20261201/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original neon arcade game for the [make.fun best arcade game bounty](https://make.fun/c/best-arcade-game-20261201-2000). Pilot a light-ship through a dark nebula, harvest 60 golden orbs across 5 waves, and dodge the tumbling rocks. One rule to learn, a hundred runs to master.

## The twist: Flux slow-mo

Hold **Space** (or the right mouse button) to bend time to 35% speed. Your ship keeps almost full speed while the rocks crawl — but Flux drains energy, and it only refills when you let go. Spend it to thread a rock field, or to line up a risky orb chain. Orbs collected mid-Flux pay a bonus.

## How it plays

- **Move:** WASD / arrow keys, or steer with the mouse. Touch: drag to steer.
- **Flux:** hold Space or right-click. **Pause:** P or Esc.
- **Score:** 10 points per orb × a combo multiplier (up to ×5 for chains), +5 Flux bonus per orb, +5 for a near miss, +100 × wave for every wave cleared.
- **Lives:** 3. A hit costs one life, breaks the combo, and grants brief invulnerability. Lose all three and the run ends.
- **Waves:** 5 waves of 12 orbs each. Rocks fall faster and thicker every wave; clear wave 5 and the drift goes endless.

## Screenshots

1. Title screen — the pitch, the controls, the best score.
2. Mid-play, Flux held — ship, orbs, rocks, the bent-time vignette.
3. Wave clear — the banner and the bonus.
4. Game over — the final score and the instant restart.

All four are real renders of the game's own code, staged deterministically with `?shot=start|play|clear|end&seed=7` (see `shots.json`).

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Vanilla JavaScript + canvas, no libraries, no network requests, no build step. Sound is synthesised with WebAudio — no audio files. The game runs fully offline from static files under `game/`.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning numbers and the palette
- `game/src/random.js` — the seeded generator behind repeatable scenes
- `game/src/audio.js` — synthesised sound effects
- `game/src/input.js` — keyboard and pointer input
- `game/src/world.js` — the rules: ship, orbs, rocks, waves, Flux, combo, score
- `game/src/render.js` — the canvas painter: starfield, HUD, screens
- `game/src/shots.js` — the deterministic screenshot scenes and their autopilot
- `game/src/main.js` — boot, the fixed-step loop, the screens
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

## License

MIT — see `LICENSE`.
