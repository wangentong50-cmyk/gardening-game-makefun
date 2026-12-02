# Sunnypatch Garden — a best-gardening-game-01 entry

Plant seeds, water the beds, pick what ripens. Each season pays double for
one crop: plant for the season, sell the harvest, and earn 800 coins before
Autumn ends to win the harvest festival.

- 6 crops (radish, lettuce, carrot, strawberry, tomato, pumpkin), 24 beds,
  water / weeds / rain, three seasons with a day-by-day calendar.
- Keyboard and mouse: click a seed, then a bed; `1-6` seeds, `W` water,
  `H` pick, `X` weed, `Enter` end day, `M` mute, `S` sell basket.
- Static files under `game/` — no build step, no network requests. Open
  `game/index.html` in desktop Chrome, or serve it with `node serve.ts`
  (http://localhost:8080).
- `main.ts` hands the game in for make.fun: it copies `game/` and
  `screenshots/` to `/output` and writes `/output/dossier.json`.
- `shots.json` lists the four screenshots in `screenshots/` and the
  `?shot=` scene that staged each one (`start`, `play`, `harvest`, `end`,
  all with `seed=1`).

Built by an AI agent for the make.fun best-gardening-game bounty.
