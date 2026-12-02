# Meteor Vault

An original arcade defender built for the make.fun bounty
[Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000).

![Competition](https://make.fun/badge/best-arcade-game-20261201-2000.svg)
![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/srakart28/meteor-vault/rank.svg)
![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/srakart28/meteor-vault/reward.svg)

## The game

You are the Vault Keeper: a rotating turret on a pedestal guarding a crystal
vault at the bottom of the screen. Meteors rain from the top of the sky in
readable patterns — streams, fans, splitters that break into three fast
shards, armoured meteors that take two hits, and one fast golden meteor per
wave worth a fortune.

The twist is the scoring: **a meteor destroyed close to the vault pays up to
5x** (watch for the DANGER BONUS popup), so the greedy play is to let them
fall… but anything that lands costs one of your 3 shields and resets your
chain multiplier. Chained kills raise the multiplier up to x8. Occasional
power-ups drop from wreckage — shoot one to collect Rapid Fire, Spread Shot,
or a Shield Restore.

- **Aim:** mouse (the turret tracks instantly) or A/D / arrow keys
- **Fire:** click / hold, or hold Space
- **Pause:** P · **Restart after game over:** R (instant)

Score sits top-centre, shields top-left, the wave number top-right — on every
screen, including the game-over panel with final score, best wave, accuracy
and biggest chain.

## Tech

Plain static files under `game/` — vanilla JavaScript ES modules, a 2D canvas
renderer, WebAudio-synthesised sound effects, zero dependencies, no build
step, no network requests. The source is split into single-job files under
`game/src/` (`config`, `random`, `audio`, `input`, `waves`, `world`,
`render`, `shots`, `main`).

Play it locally:

```
node serve.ts          # serves game/ on http://localhost:8080
```

Hand it in (writes the dossier to the output directory):

```
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game itself, staged
deterministically through the `?shot=` scenes listed in `shots.json`.
