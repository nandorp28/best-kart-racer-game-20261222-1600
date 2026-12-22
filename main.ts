// main.ts — hand-in entry for Emberdrift Kart Cup. Copies the playable
// game/ and the screenshots/ into the output directory and writes
// dossier.json with the kit's buildDossier, so the judge reads exactly
// the game that ships. Paths anchor to this file, not the caller's cwd.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyFreshIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  if (!existsSync(from)) throw new Error('missing hand-in directory: ' + from);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyFreshIntoOutput('game');
copyFreshIntoOutput('screenshots');

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
const gameFiles = readdirSync(join(outputDir, 'game', 'src')).length + 1;
const shotFiles = readdirSync(join(outputDir, 'screenshots')).length;
console.log(
  'emberdrift: ' + gameFiles + ' game files, ' + shotFiles +
  ' screenshots and dossier.json (' + dossier.length + ' bytes) written to ' + outputDir,
);
