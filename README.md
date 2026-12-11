# When the Mountain Calls: The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Youjin-Pixe/ascii-roguelike-mountain/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Youjin-Pixe/ascii-roguelike-mountain/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike. One adventurer (`@`) crosses
a seeded mountain pass of **nine connected regions**, one keyboard turn
at a time. Each seed sets exactly one quest — recover the relic, break
the curse, or drive out the beast. A true clue (`?`) names the region
and the gear the objective demands; the gear you find (rope, lantern,
iron spikes, blessed salt, goat bell, rations) opens the dangerous
ways: ice, meltwater and dark scree doors that stay shut without it.

Ordinary encounters are a tactical choice, not a bump: beside a wolf,
goblin or wraith you can **fight**, **throw a ration** to distract it,
**flash the lantern**, **ring the bell**, or **retreat** — and which
options exist depends on the gear you carried there. Finish the quest
and the pass changes behind you: an avalanche rubbles old doors,
meltwater rises, and wolves den on the way home. Death ends the run
and reports the outcome; so does coming home alive.

The panel always names the seed, the region (1–9), the quest, the clue
and your gear, so the run reads at a glance.

Entry for the make.fun bounty "When the Mountain Calls: The ASCII
Roguelike".

## Play

Open `game/index.html` in a desktop browser — no network, no build.
Move with arrows / WASD / hjkl; `F` fight, `T` throw ration, `L`
lantern flash, `B` bell, `E` eat, `.` wait, `N` new seed. Add
`?seed=anything` to the URL to replay a pass.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
the vendored make.fun library in `vendor/`.

## Layout

- `game/src/rng.js` — seeded randomness; one seed, one pass.
- `game/src/world.js` — nine-region generation, quest, clue, gear
  placement, and the changed pass for the return journey.
- `game/src/render.js` — the ASCII map and the seed/region/quest/clue/
  gear panel, encounter box and end-of-run report.
- `game/src/main.js` — turn rules, keyboard input, tactical encounters.

## Credits

Original ASCII art and code by Youjin-Pixe. No external assets or
libraries; system monospace font only.
