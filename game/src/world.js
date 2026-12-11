// World generation: one seeded mountain pass of nine connected regions
// in a 3x3 grid. Region 1 is the trailhead (top-left); the far regions
// hold the seed's single quest. Every neighbouring pair of regions is
// joined by an open door, plus a second, gear-gated shortcut door, so
// gear opens faster, safer lines but never soft-locks the run.

import { makeRng } from './rng.js';

export const MAP_W = 56;
export const MAP_H = 32;
export const REGION_W = 18;
export const REGION_H = 10;

export const REGION_NAMES = [
  'Trailhead Pines',
  'Shepherd Steps',
  'Wind Gap',
  'Meltwater Ford',
  'Stone Shepherd Hut',
  'Icefall Traverse',
  'Dark Scree Hollow',
  'Bell Rock Ridge',
  'Summit Shrine',
];

export const GEAR = {
  rope: { glyph: '=', label: 'rope (=)', use: 'cross meltwater ~ and climb to the relic' },
  lantern: { glyph: '!', label: 'lantern (!)', use: 'enter dark scree : and blind beasts' },
  spikes: { glyph: '+', label: 'iron spikes (+)', use: 'cross ice * and fight harder' },
  salt: { glyph: 's', label: 'blessed salt (s)', use: 'break the curse at the altar' },
  bell: { glyph: 'b', label: 'goat bell (b)', use: 'drive out the beast, scare wolves' },
  ration: { glyph: '%', label: 'ration (%)', use: 'throw to distract, or eat to heal' },
};

// The three quests a seed can set. Exactly one is chosen per seed, and
// each demands a different piece of gear at the objective itself.
export const QUESTS = {
  relic: {
    glyph: '&',
    verb: 'Recover the relic',
    thing: 'the Sun Relic (&)',
    gear: 'rope',
    doneText: 'You haul the Sun Relic down the cliff on your rope.',
    blocked: 'The relic hangs below a bare cliff. You need a rope (=).',
  },
  curse: {
    glyph: 'A',
    verb: 'Break the curse',
    thing: 'the cursed altar (A)',
    gear: 'salt',
    doneText: 'Blessed salt hisses on the altar; the curse breaks.',
    blocked: 'The altar repels bare hands. You need blessed salt (s).',
  },
  beast: {
    glyph: 'B',
    verb: 'Drive out the beast',
    thing: 'the pass beast (B)',
    gear: 'bell',
    doneText: 'The goat bell tolls and the great beast flees the pass.',
    blocked: 'The beast will not yield to a blade. You need a goat bell (b).',
  },
};

const HAZARDS = [
  { glyph: '*', gear: 'spikes', name: 'ice' },
  { glyph: '~', gear: 'rope', name: 'meltwater' },
  { glyph: ':', gear: 'lantern', name: 'dark scree' },
];

export function regionAt(x, y) {
  const col = x < REGION_W ? 0 : x === REGION_W ? -1 : x <= REGION_W * 2 ? 1 : x === REGION_W * 2 + 1 ? -1 : 2;
  const row = y < REGION_H ? 0 : y === REGION_H ? -1 : y <= REGION_H * 2 ? 1 : y === REGION_H * 2 + 1 ? -1 : 2;
  if (col < 0 || row < 0) return 0; // a door in a dividing wall
  return row * 3 + col + 1;
}

export function regionOrigin(region) {
  const col = (region - 1) % 3;
  const row = Math.floor((region - 1) / 3);
  return { x: col * (REGION_W + 1), y: row * (REGION_H + 1) };
}

function blankTiles() {
  const tiles = [];
  for (let y = 0; y < MAP_H; y += 1) {
    const row = [];
    for (let x = 0; x < MAP_W; x += 1) {
      const divider = x === REGION_W || x === REGION_W * 2 + 1 || y === REGION_H || y === REGION_H * 2 + 1;
      const border = x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1;
      row.push(border || divider ? '#' : '.');
    }
    tiles.push(row);
  }
  return tiles;
}

function freeSpot(rng, tiles, region, taken) {
  const o = regionOrigin(region);
  for (let tries = 0; tries < 200; tries += 1) {
    const x = o.x + rng.int(1, REGION_W - 2);
    const y = o.y + rng.int(1, REGION_H - 2);
    const key = `${x},${y}`;
    if (tiles[y][x] === '.' && !taken.has(key)) {
      taken.add(key);
      return { x, y };
    }
  }
  return { x: o.x + 2, y: o.y + 2 };
}

function scatter(rng, tiles, region, glyph, count, taken) {
  const o = regionOrigin(region);
  for (let n = 0; n < count; n += 1) {
    const x = o.x + rng.int(1, REGION_W - 2);
    const y = o.y + rng.int(1, REGION_H - 2);
    if (tiles[y][x] === '.' && !taken.has(`${x},${y}`)) tiles[y][x] = glyph;
  }
}

// Doors between neighbouring regions: one always-open pass, and one
// shortcut sealed by a hazard that only the right gear crosses.
function carveDoors(rng, tiles, state) {
  const segments = [];
  for (let row = 0; row < 3; row += 1) {
    for (const dx of [REGION_W, REGION_W * 2 + 1]) {
      segments.push({ vertical: true, fixed: dx, from: row * (REGION_H + 1) + 1, to: row * (REGION_H + 1) + REGION_H - 2 });
    }
  }
  for (let col = 0; col < 3; col += 1) {
    for (const dy of [REGION_H, REGION_H * 2 + 1]) {
      segments.push({ vertical: false, fixed: dy, from: col * (REGION_W + 1) + 1, to: col * (REGION_W + 1) + REGION_W - 2 });
    }
  }
  for (const seg of segments) {
    const openAt = rng.int(seg.from, seg.to);
    let gateAt = rng.int(seg.from, seg.to);
    if (gateAt === openAt) gateAt = seg.from === openAt ? seg.to : seg.from;
    const hazard = rng.pick(HAZARDS);
    const put = (at, glyph, gated) => {
      const x = seg.vertical ? seg.fixed : at;
      const y = seg.vertical ? at : seg.fixed;
      tiles[y][x] = glyph;
      state.doors.push({ x, y, gated, hazard: gated ? hazard : null, open: !gated });
    };
    put(openAt, '.', false);
    put(gateAt, hazard.glyph, true);
  }
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const tiles = blankTiles();
  const state = {
    seed,
    tiles,
    doors: [],
    items: [],
    enemies: [],
    turn: 0,
    visited: new Set([1]),
    changed: false,
    over: null,
    log: [],
  };

  // Exactly one quest per seed, in a far region.
  const questKind = rng.pick(Object.keys(QUESTS));
  const questRegion = rng.pick([9, 9, 7, 3, 8, 6]);
  const quest = QUESTS[questKind];
  state.quest = { kind: questKind, region: questRegion, ...quest, done: false };

  carveDoors(rng, tiles, state);

  const taken = new Set(['2,2', '1,1']);
  // Interior texture and hazard patches that gear turns into shortcuts.
  for (let region = 1; region <= 9; region += 1) {
    scatter(rng, tiles, region, 'T', rng.int(2, 5), taken);
    scatter(rng, tiles, region, '^', rng.int(1, 4), taken);
    scatter(rng, tiles, region, ',', rng.int(2, 6), taken);
    if (region > 1) scatter(rng, tiles, region, rng.pick(HAZARDS).glyph, rng.int(2, 5), taken);
  }

  // The objective, the true clue, and the gear the clue names.
  const objective = freeSpot(rng, tiles, questRegion, taken);
  state.objective = { ...objective, glyph: quest.glyph };
  const clueRegion = rng.pick([2, 4, 5].filter((r) => r !== questRegion));
  const clueSpot = freeSpot(rng, tiles, clueRegion, taken);
  state.clue = {
    ...clueSpot,
    found: false,
    text: `True clue: ${quest.thing} waits in region ${questRegion} (${REGION_NAMES[questRegion - 1]}). Bring ${GEAR[quest.gear].label} — ${GEAR[quest.gear].use}.`,
  };

  const gearRegions = rng.shuffle([2, 3, 4, 5, 6, 7, 8].filter((r) => r !== questRegion));
  const neededRegion = gearRegions.find((r) => r <= 5) ?? 2;
  const placements = [
    [quest.gear, neededRegion],
    ...Object.keys(GEAR)
      .filter((g) => g !== quest.gear && g !== 'ration')
      .map((g, i) => [g, gearRegions[(i + 1) % gearRegions.length]]),
    ['ration', 2],
    ['ration', 5],
    ['ration', rng.pick([6, 8])],
  ];
  for (const [kind, region] of placements) {
    const spot = freeSpot(rng, tiles, region, taken);
    state.items.push({ kind, ...spot, taken: false });
  }

  // Ordinary encounters: wolves and goblins spread over the middle and
  // far regions, tougher the deeper into the pass they den.
  const kinds = [
    { glyph: 'w', name: 'wolf', hp: 3, dmg: 1 },
    { glyph: 'g', name: 'goblin', hp: 4, dmg: 1 },
    { glyph: 'x', name: 'wraith', hp: 5, dmg: 2 },
  ];
  for (let region = 3; region <= 9; region += 1) {
    const count = region >= 7 ? 2 : 1;
    for (let n = 0; n < count; n += 1) {
      const base = kinds[region >= 8 ? rng.int(1, 2) : rng.int(0, 1)];
      const spot = freeSpot(rng, tiles, region, taken);
      state.enemies.push({ ...base, ...spot, maxHp: base.hp, distracted: 0, alive: true });
    }
  }

  state.player = {
    x: 2, y: 2, hp: 12, maxHp: 12,
    gear: new Set(), rations: 1,
  };
  state.exit = { x: 1, y: 1 };
  tiles[1][1] = '<';
  state.log.push(`Seed ${seed}: ${quest.verb.toLowerCase()} — somewhere in the nine regions.`);
  state.log.push('Find the clue (?), gather gear, then come back alive.');
  return state;
}

// The return journey: finishing the quest shakes the pass. An avalanche
// rubbles some open doors, meltwater floods new tiles, and fresh wolves
// den on the way home. At least one ungated route home always remains:
// only shortcut doors and every second open door are blocked.
// Regions either side of a door tile, for connectivity checks.
function doorRegions(door) {
  const around = [
    regionAt(door.x - 1, door.y), regionAt(door.x + 1, door.y),
    regionAt(door.x, door.y - 1), regionAt(door.x, door.y + 1),
  ].filter((r) => r > 0);
  return [...new Set(around)];
}

// Would every region still reach region 1 through open, ungated doors
// if `skip` were rubbled? The avalanche must change the way home,
// never seal it shut.
function stillConnected(state, skip) {
  const seen = new Set([1]);
  const queue = [1];
  while (queue.length) {
    const region = queue.shift();
    for (const door of state.doors) {
      if (door === skip || door.gated || !door.open) continue;
      const [a, b] = doorRegions(door);
      const next = a === region ? b : b === region ? a : 0;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen.size === 9;
}

export function changePassForReturn(state) {
  const rng = makeRng(`${state.seed}:return`);
  state.changed = true;
  let blocked = 0;
  for (const door of rng.shuffle(state.doors)) {
    const wantBlock = door.gated ? rng.chance(0.6) : rng.chance(0.45);
    if (!wantBlock) continue;
    if (!door.gated && !stillConnected(state, door)) continue;
    state.tiles[door.y][door.x] = 'R';
    door.open = false;
    blocked += 1;
  }
  for (const region of [4, 5, 6, 8]) {
    scatter(rng, state.tiles, region, '~', 4, new Set());
    scatter(rng, state.tiles, region, 'R', 2, new Set());
  }
  const taken = new Set(state.enemies.filter((e) => e.alive).map((e) => `${e.x},${e.y}`));
  for (const region of [5, 2]) {
    const spot = freeSpot(rng, state.tiles, region, taken);
    state.enemies.push({
      glyph: 'w', name: 'wolf', hp: 4, maxHp: 4, dmg: 1,
      ...spot, distracted: 0, alive: true,
    });
  }
  state.log.push(`AVALANCHE: the pass has changed — ${blocked} doors rubbled (R), meltwater rising, wolves denning on the way home.`);
  return blocked;
}
