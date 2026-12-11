// When the Mountain Calls — hand-in program (Node 22, standard library
// only). The game itself is the static site under game/ (open
// game/index.html in a desktop browser; it makes no network request).
// Running this file copies game/ and screenshots/ beside it into
// /output and writes /output/dossier.json with the vendored make.fun
// library, exactly as the grader's gate recomputes it.
//
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';
import { SCREENSHOTS } from './screenshots-data.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps the scorer enforces: at most 4 screenshots of 256 KiB each, a
// bounded game/ tree, and a dossier text budget. Refusing here, with
// the cap named, beats being refused silently by the gate.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}
// The screenshots themselves travel embedded (see screenshots-data.ts);
// decode the four real renders next to whatever screenshots/ carried.
for (const [name, base64] of Object.entries(SCREENSHOTS)) {
  writeFileSync(join(out, 'screenshots', name), Buffer.from(base64, 'base64'));
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
