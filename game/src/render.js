// Rendering: the ASCII pass on the left, and a panel that always names
// the seed, the region (1-9), the quest, the clue and the gear, so the
// state of the run reads at a glance — in play and in a screenshot.

import { GEAR, REGION_NAMES, regionAt } from './world.js';

const TILE_CLASS = {
  '#': 'rock', T: 'pine', '^': 'peak', ',': 'grass', '.': 'floor',
  '*': 'ice', '~': 'water', ':': 'dark', R: 'rubble', '<': 'exit',
};

function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
}

function cellGlyph(state, x, y) {
  const p = state.player;
  if (p.x === x && p.y === y) return ['@', 'hero'];
  const enemy = state.enemies.find((e) => e.alive && e.x === x && e.y === y);
  if (enemy) return [enemy.glyph, enemy.distracted > 0 ? 'foe distracted' : 'foe'];
  if (!state.quest.done && state.objective.x === x && state.objective.y === y) {
    return [state.objective.glyph, 'objective'];
  }
  if (!state.clue.found && state.clue.x === x && state.clue.y === y) return ['?', 'clue'];
  const item = state.items.find((i) => !i.taken && i.x === x && i.y === y);
  if (item) return [GEAR[item.kind].glyph, 'gear'];
  const tile = state.tiles[y][x];
  return [tile, TILE_CLASS[tile] || 'floor'];
}

export function adjacentFoe(state) {
  const p = state.player;
  return state.enemies.find(
    (e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1,
  ) || null;
}

function regionStrip(state) {
  const here = regionAt(state.player.x, state.player.y);
  const cells = [];
  for (let r = 1; r <= 9; r += 1) {
    const mark = r === here ? `[${r}]` : state.visited.has(r) ? ` ${r} ` : ' . ';
    const questMark = state.clue.found && r === state.quest.region ? '!' : ' ';
    cells.push(`${mark}${questMark}`);
    if (r % 3 === 0 && r < 9) cells.push('\n');
  }
  return cells.join('');
}

function encounterBox(state) {
  const foe = adjacentFoe(state);
  if (!foe || state.over) return '';
  const p = state.player;
  const options = [
    `[F] Fight — hit for ${p.gear.has('spikes') ? 3 : 2}, it hits back for ${foe.dmg}`,
    `[T] Throw ration (${p.rations} left) — distract it for 3 turns, slip past`,
  ];
  if (p.gear.has('lantern')) options.push('[L] Lantern flash — blind it, free retreat');
  if (p.gear.has('bell')) options.push('[B] Ring goat bell — scare it off 3 tiles');
  options.push('[move] Retreat — it may pursue; [.] wait a turn');
  return `<div class="encounter"><b>ENCOUNTER: ${esc(foe.name)} (${foe.glyph}) HP ${foe.hp}/${foe.maxHp}</b>`
    + options.map((o) => `<div>${esc(o)}</div>`).join('')
    + '<div class="hint">Choose: gear decides which options exist.</div></div>';
}

export function render(state, els) {
  const rows = [];
  for (let y = 0; y < state.tiles.length; y += 1) {
    let row = '';
    for (let x = 0; x < state.tiles[y].length; x += 1) {
      const [glyph, cls] = cellGlyph(state, x, y);
      row += `<span class="${cls}">${esc(glyph)}</span>`;
    }
    rows.push(row);
  }
  els.map.innerHTML = rows.join('\n');

  const p = state.player;
  const region = regionAt(p.x, p.y);
  const gearList = [...p.gear].map((g) => GEAR[g].label).join(', ') || 'none yet';
  const questLine = state.quest.done
    ? `${state.quest.verb} — DONE. Return to region 1 and leave by &lt;.`
    : `${state.quest.verb} in region ${state.clue.found ? state.quest.region : '?'} — needs ${GEAR[state.quest.gear].label}`;
  els.panel.innerHTML = [
    `<div class="title">WHEN THE MOUNTAIN CALLS</div>`,
    `<div>Seed: <b>${esc(state.seed)}</b> &nbsp; Turn: ${state.turn}</div>`,
    `<div>Region: <b>${region || '-'} / 9</b> ${region ? esc(REGION_NAMES[region - 1]) : '(in a pass door)'}</div>`,
    `<pre class="strip">${esc(regionStrip(state))}</pre>`,
    `<div>HP: <b>${p.hp}/${p.maxHp}</b> &nbsp; Rations: ${p.rations} [E eat +4 HP]</div>`,
    `<div>Quest: ${questLine}</div>`,
    `<div>Clue: ${state.clue.found ? esc(state.clue.text) : 'not found — seek ? in the early regions'}</div>`,
    `<div>Gear: ${esc(gearList)}</div>`,
    state.changed ? '<div class="changed">THE PASS HAS CHANGED: rubble R blocks old doors, meltwater ~ rises, wolves den on the way home.</div>' : '',
    encounterBox(state),
    `<div class="log">${state.log.slice(-5).map((l) => `<div>${esc(l)}</div>`).join('')}</div>`,
    '<div class="keys">Legend: @ you · &lt; home · ? true clue · &amp;/A/B quest · w/g/x beasts · = rope ! lantern + spikes s salt b bell % ration · * ice ~ meltwater : dark scree (gear-gated) · R avalanche rubble</div>',
    '<div class="keys">Move: arrows / WASD / hjkl &nbsp; F fight &nbsp; T throw &nbsp; L lantern &nbsp; B bell &nbsp; E eat &nbsp; . wait &nbsp; N new seed</div>',
    '<div class="credits">Credits: original ASCII art and code by Youjin-Pixe; no external assets; system monospace font.</div>',
  ].join('');

  if (state.over) {
    const o = state.over;
    els.overlay.innerHTML = `<div class="card"><h1>${esc(o.title)}</h1>`
      + `<p>${esc(o.text)}</p>`
      + `<p>Seed ${esc(state.seed)} · Quest: ${esc(state.quest.verb)} · Turns: ${state.turn} · `
      + `Regions visited: ${state.visited.size}/9 · HP left: ${Math.max(0, p.hp)}/${p.maxHp}</p>`
      + `<p>Gear carried: ${esc(gearList)}</p>`
      + '<p>Press N for a new seed, R to retry this seed.</p>'
      + '<p class="credits">Credits: original ASCII art and code by Youjin-Pixe; no external assets.</p></div>';
    els.overlay.style.display = 'flex';
  } else {
    els.overlay.style.display = 'none';
  }
}
