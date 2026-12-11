# When the Mountain Calls — ASCII Roguelike

A single-file ASCII roguelike: climb a procedurally generated mountain to the
summit `^` before HP/food run out. Weather worsens with altitude, shops `$`
sell supplies, and the same seed always generates the same mountain.

## Play

```sh
node main.ts        # Node >= 22.6, writes game/index.html
```

Then open `game/index.html` in any browser. No dependencies, no network.

## Controls

- Move: WASD / arrow keys
- `C` camp (heal, costs 1 food)
- `B` buy supplies while standing on a shop `$` (5 gold)
- `R` retreat to base camp
- Seed box + "New climb": restart with a chosen seed (same seed = same map)

## Screenshots

See `screenshots/` (start, mid-climb, camp/shop actions, different seed).
