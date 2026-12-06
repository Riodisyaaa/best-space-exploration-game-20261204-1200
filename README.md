# Starward Drift — Chart the Vela Reach

[![Bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Riodisyaaa/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Riodisyaaa/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original 2D space exploration game for [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200):
you are the survey ship *Drift*, charting the nine sites of the Vela Reach —
a lava world, a crystal world, an ice world with fuel to mine, a ringed giant,
an asteroid reef, a singing derelict, a chain of ancient beacons, and the
sunless rogue planet at the far edge.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No build step, no network requests, no libraries — plain canvas and
WebAudio beeps synthesized in code.

- **W / ↑** thrust (burns fuel) · **A D** steer · **S** brake
- **E** scan a site in range — a scan writes its discovery into the ship's log
- **Click** a site to set a course, or empty space to drop a waypoint
- **M** sound on/off · **R** restart

Fuel makes every route a decision: thrust is expensive, the tanks hold 100,
and only Port Meridian refuels for free — or cracked ice on Marrow Deep.
Survey all eight far sites to complete the chart; run dry and adrift, and the
Reach keeps its secrets.

## Files

- `game/index.html` — page shell and HUD
- `game/style.css` — the ship's instruments, styled
- `game/main.js` — boot, game loop, input, camera, scanning, win/lose
- `game/map.js` — the Vela Reach: starfield, sites, salvage, discovery text
- `game/ship.js` — survey-ship physics (thrust, drift, brake) and silhouette
- `game/ui.js` — HUD, ship's log, nav target, banners, end card
- `game/audio.js` — WebAudio beeps: scan ping, discovery chime, engine hum
