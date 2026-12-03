// Word Cascade — entrypoint.
//
// This file is what the bounty runs. It does three things, in order:
//
//   1. Stage — copy the playable game (game/) and its screenshots
//      (screenshots/) into /output, the directory the graders read.
//   2. Describe — ask the kit's dossier builder to turn the staged
//      directory into a single text dossier (output/dossier.json) that
//      lists the game, its files, its screenshots and the limits it
//      was held to. The dossier is what the judges read first.
//   3. Show — print that dossier to stdout, so a local run shows
//      exactly what the judges will see.
//
// If the staged directory breaks a limit, the builder refuses: this file
// then prints a short report naming the cap or the file at fault and
// exits 1 instead of writing a dossier.
//
// Run it from the repository root: node main.ts
import * as fs from 'node:fs';
import { fileURLToPath as urlToPath } from 'node:url';
import {
  buildDossier as buildGameDossier,
  DossierError as GameDossierError,
} from './vendor/makefun-game.ts';

// The repository root: the directory this file lives in.
const here = urlToPath(new URL('./', import.meta.url));
const staged = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The limits the dossier is held to (the competition's own gates).
const caps = {
  text_max_bytes: 160 * 1024,
  game_max_files: 993, // files and directories under game/, summed
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000, // a path under game/ stays under 1 KiB
  screenshots: { max: 4, max_bytes: 256 * 1024 },
};

// Copy the game and its screenshots into /output.
function stage(): void {
  fs.mkdirSync(staged, { recursive: true });
  fs.cpSync(`${here}game`, `${staged}/game`, { recursive: true });
  fs.cpSync(`${here}screenshots`, `${staged}/screenshots`, { recursive: true });
}

// A short report for a refused dossier: which cap broke, which screenshots
// are staged and how big they are, and whether the game entrypoint is there.
function refusalReport(err: GameDossierError): void {
  console.error(`dossier refused: ${err.message}`);
  if (err.limit !== null) console.error(`limit broken: ${err.limit}`);
  const shotDir = `${staged}/screenshots`;
  if (fs.existsSync(shotDir)) {
    for (const name of fs.readdirSync(shotDir).sort()) {
      const bytes = fs.statSync(`${shotDir}/${name}`).size;
      console.error(`  screenshot ${name}: ${bytes} bytes`);
    }
  } else {
    console.error('  screenshots: directory missing');
  }
  const entry = `${staged}/game/index.html`;
  console.error(`  game entrypoint: ${fs.existsSync(entry) ? 'present' : 'MISSING'}`);
}

function main(): void {
  stage();
  try {
    const dossier = buildGameDossier(staged, caps);
    fs.writeFileSync(`${staged}/dossier.json`, dossier);
    console.log(new TextDecoder('utf-8').decode(dossier));
  } catch (err) {
    if (err instanceof GameDossierError) {
      refusalReport(err);
      process.exit(1);
    }
    throw err;
  }
}

main();
