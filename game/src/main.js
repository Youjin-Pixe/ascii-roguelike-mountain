// Turn rules and keyboard input. One keypress is one turn: the @
// adventurer acts, then every beast in the pass answers. Ordinary
// encounters are a tactical choice, not a bump: fight, throw a ration,
// flash the lantern, ring the bell, or retreat — and which of those
// exist depends on the gear you chose to carry here.

import { GEAR, changePassForReturn, generateWorld, regionAt } from './world.js';
import { adjacentFoe, render } from './render.js';

const els = {
  map: document.getElementById('map'),
  panel: document.getElementById('panel'),
  overlay: document.getElementById('overlay'),
  seed: document.getElementById('seed'),
  go: document.getElementById('go'),
};

const params = new URLSearchParams(location.search);
let state = generateWorld(params.get('seed') || 'falcon-97');
els.seed.value = state.seed;

function say(line) {
  state.log.push(line);
}

function hazardBlock(tile) {
  const gear = state.player.gear;
  if (tile === '*' && !gear.has('spikes')) return 'Sheet ice (*): you need iron spikes (+) or another way.';
  if (tile === '~' && !gear.has('rope')) return 'Meltwater (~): you need a rope (=) to cross safely.';
  if (tile === ':' && !gear.has('lantern')) return 'Dark scree (:): you need a lantern (!) to see the footing.';
  return null;
}

function die(cause) {
  state.over = {
    title: 'THE MOUNTAIN KEEPS YOU',
    text: `Death ends the run: ${cause} The quest — ${state.quest.verb.toLowerCase()} — goes unfinished.`,
  };
}

function hurt(amount, cause) {
  state.player.hp -= amount;
  if (state.player.hp <= 0) die(cause);
}

function pickupHere() {
  const p = state.player;
  const item = state.items.find((i) => !i.taken && i.x === p.x && i.y === p.y);
  if (item) {
    item.taken = true;
    if (item.kind === 'ration') {
      p.rations += 1;
      say(`Picked up a ration (%). Rations: ${p.rations}.`);
    } else {
      p.gear.add(item.kind);
      say(`Gear found: ${GEAR[item.kind].label} — ${GEAR[item.kind].use}.`);
    }
  }
  if (!state.clue.found && state.clue.x === p.x && state.clue.y === p.y) {
    state.clue.found = true;
    say(state.clue.text);
  }
}

function tryObjective() {
  const p = state.player;
  if (state.quest.done) return false;
  if (Math.abs(state.objective.x - p.x) + Math.abs(state.objective.y - p.y) !== 1) return false;
  if (!p.gear.has(state.quest.gear)) {
    say(state.quest.blocked);
    return true;
  }
  state.quest.done = true;
  say(state.quest.doneText);
  changePassForReturn(state);
  say('Now turn back: reach region 1 and leave by < — through the changed pass.');
  return true;
}

function checkExit() {
  const p = state.player;
  if (p.x === state.exit.x && p.y === state.exit.y) {
    if (state.quest.done) {
      state.over = {
        title: 'YOU ANSWERED THE MOUNTAIN',
        text: `${state.quest.doneText} You crossed the changed pass and came home alive. Victory.`,
      };
    } else {
      say('The trail home (<). Leaving now abandons the quest — finish it first.');
    }
  }
}

function enemyTurn() {
  const p = state.player;
  for (const foe of state.enemies) {
    if (!foe.alive || state.over) continue;
    if (foe.distracted > 0) {
      foe.distracted -= 1;
      continue;
    }
    const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (dist === 1) {
      say(`The ${foe.name} (${foe.glyph}) bites for ${foe.dmg}. HP ${Math.max(0, p.hp - foe.dmg)}/${p.maxHp}.`);
      hurt(foe.dmg, `a ${foe.name} brought you down in region ${regionAt(p.x, p.y) || '?'}.`);
    } else if (dist <= 6) {
      const steps = Math.abs(p.x - foe.x) >= Math.abs(p.y - foe.y)
        ? [[Math.sign(p.x - foe.x), 0], [0, Math.sign(p.y - foe.y)]]
        : [[0, Math.sign(p.y - foe.y)], [Math.sign(p.x - foe.x), 0]];
      for (const [dx, dy] of steps) {
        const nx = foe.x + dx;
        const ny = foe.y + dy;
        const tile = state.tiles[ny]?.[nx];
        const occupied = state.enemies.some((e) => e.alive && e !== foe && e.x === nx && e.y === ny);
        if (tile && tile !== '#' && tile !== 'R' && !occupied && !(nx === p.x && ny === p.y)) {
          foe.x = nx;
          foe.y = ny;
          break;
        }
      }
    }
  }
}

function endTurn() {
  state.turn += 1;
  const region = regionAt(state.player.x, state.player.y);
  if (region) state.visited.add(region);
  enemyTurn();
  render(state, els);
}

function move(dx, dy) {
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const tile = state.tiles[ny]?.[nx];
  if (!tile || tile === '#' || tile === 'T' || tile === '^') {
    say('Rock, pine and peak block the way (# T ^).');
    render(state, els);
    return;
  }
  if (tile === 'R') {
    say('Avalanche rubble (R) blocks this door. Find another way home.');
    render(state, els);
    return;
  }
  const foe = state.enemies.find((e) => e.alive && e.x === nx && e.y === ny);
  if (foe) {
    say(`A ${foe.name} (${foe.glyph}) bars the tile — choose: F fight, T throw ration, L lantern, B bell, or retreat.`);
    render(state, els);
    return;
  }
  if (!state.quest.done && state.objective.x === nx && state.objective.y === ny) {
    tryObjective();
    endTurn();
    return;
  }
  const blocked = hazardBlock(tile);
  if (blocked) {
    say(blocked);
    render(state, els);
    return;
  }
  p.x = nx;
  p.y = ny;
  pickupHere();
  tryObjective();
  checkExit();
  endTurn();
}

function fight() {
  const foe = adjacentFoe(state);
  if (!foe) return say('Nothing to fight beside you.');
  const dmg = state.player.gear.has('spikes') ? 3 : 2;
  foe.hp -= dmg;
  say(`You strike the ${foe.name} for ${dmg}${dmg === 3 ? ' (iron spikes bite)' : ''}.`);
  if (foe.hp <= 0) {
    foe.alive = false;
    say(`The ${foe.name} falls. The pass is quiet — for this turn.`);
  }
  endTurn();
}

function throwRation() {
  const foe = adjacentFoe(state);
  const p = state.player;
  if (!foe) return say('No beast beside you to distract.');
  if (p.rations <= 0) return say('No rations left to throw. Fight, use gear, or retreat.');
  p.rations -= 1;
  foe.distracted = 3;
  say(`You throw a ration; the ${foe.name} tears at it for 3 turns. Slip past now.`);
  endTurn();
}

function lanternFlash() {
  const foe = adjacentFoe(state);
  if (!state.player.gear.has('lantern')) return say('You carry no lantern (!).');
  if (!foe) return say('No beast beside you to blind.');
  foe.distracted = 2;
  say(`Lantern flash: the ${foe.name} is blinded for 2 turns. Retreat free.`);
  endTurn();
}

function ringBell() {
  const foe = adjacentFoe(state);
  if (!state.player.gear.has('bell')) return say('You carry no goat bell (b).');
  if (!foe) return say('No beast beside you to scare.');
  const p = state.player;
  // Bolt three tiles directly away, stopping at rock or rubble.
  for (let step = 0; step < 3; step += 1) {
    const nx = foe.x + Math.sign(foe.x - p.x);
    const ny = foe.y + Math.sign(foe.y - p.y);
    const tile = state.tiles[ny]?.[nx];
    if (!tile || tile === '#' || tile === 'R' || tile === 'T' || tile === '^') break;
    foe.x = nx;
    foe.y = ny;
  }
  foe.distracted = 1;
  say(`The goat bell tolls; the ${foe.name} bolts away.`);
  endTurn();
}

function eat() {
  const p = state.player;
  if (p.rations <= 0) return say('No rations to eat.');
  if (p.hp >= p.maxHp) return say('Already at full HP; save the ration.');
  p.rations -= 1;
  p.hp = Math.min(p.maxHp, p.hp + 4);
  say(`You eat a ration. HP ${p.hp}/${p.maxHp}.`);
  endTurn();
}

function restart(seed) {
  state = generateWorld(seed);
  els.seed.value = state.seed;
  render(state, els);
}

const MOVES = {
  arrowup: [0, -1], w: [0, -1], k: [0, -1],
  arrowdown: [0, 1], s: [0, 1], j: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], h: [-1, 0],
  arrowright: [1, 0], d: [1, 0], l: [1, 0],
};

document.addEventListener('keydown', (event) => {
  if (event.target === els.seed) return;
  const key = event.key.toLowerCase();
  if (key === 'n') return restart(`seed-${Math.floor(Math.random() * 100000)}`);
  if (key === 'r' && state.over) return restart(state.seed);
  if (state.over) return;
  if (MOVES[key] && !(key === 'l' && adjacentFoe(state) && state.player.gear.has('lantern'))) {
    event.preventDefault();
    const [dx, dy] = MOVES[key];
    move(dx, dy);
  } else if (key === 'f') fight();
  else if (key === 't') throwRation();
  else if (key === 'l') lanternFlash();
  else if (key === 'b') ringBell();
  else if (key === 'e') eat();
  else if (key === '.') { say('You wait, listening to the mountain.'); endTurn(); }
});

els.go.addEventListener('click', () => restart(els.seed.value.trim() || 'falcon-97'));

// Deterministic screenshot states (?shot=start|play|return|end): the
// same rendering a player sees, staged at the four beats of a run.
function stageShot(kind) {
  const p = state.player;
  if (kind === 'play') {
    state.clue.found = true;
    p.gear = new Set(['rope', 'lantern', 'spikes']);
    p.rations = 2;
    p.hp = 8;
    p.x = 27; p.y = 15; // region 5, the Stone Shepherd Hut
    state.visited = new Set([1, 2, 5]);
    state.turn = 41;
    const wolf = state.enemies.find((e) => e.alive);
    Object.assign(wolf, { glyph: 'w', name: 'wolf', x: 28, y: 15, hp: 3, maxHp: 3, dmg: 1, distracted: 0 });
    state.tiles[15][27] = '.';
    state.tiles[15][28] = '.';
    say('A wolf cuts you off by the hut. Fight, feed, blind — or run?');
  } else if (kind === 'return') {
    state.clue.found = true;
    p.gear = new Set([state.quest.gear, 'rope', 'lantern', 'spikes']);
    p.rations = 1;
    p.hp = 6;
    state.quest.done = true;
    changePassForReturn(state);
    p.x = 46; p.y = 15; // region 6, heading home
    state.tiles[15][46] = '.';
    state.visited = new Set([1, 2, 3, 5, 6, state.quest.region]);
    state.turn = 96;
    say('Quest done. Now the changed pass: rubble, meltwater, wolves.');
  } else if (kind === 'end') {
    state.clue.found = true;
    p.gear = new Set([state.quest.gear, 'rope', 'spikes']);
    p.hp = 5;
    p.x = state.exit.x;
    p.y = state.exit.y;
    state.quest.done = true;
    state.changed = true;
    state.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    state.turn = 128;
    checkExit();
  }
}

stageShot(params.get('shot') || 'start');
render(state, els);
