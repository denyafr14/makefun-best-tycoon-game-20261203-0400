// Noodle Row: the entry program (Node 22, standard library only). The game is
// this directory's game/ folder — plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library, no network request)
// — and this program hands it in. It copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// Serve the game locally with `node serve.mjs`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: at most 4 screenshots, each at most 256 KiB; at most
// 993 files in game/ and 48 MiB of game files in all; no path under game/
// over 1000 bytes. These are the caps the grader refuses an entry over.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isImageName(name: string): boolean {
  return /\.(png|jpe?g|webp|gif|avif)$/i.test(name);
}

function walk(dir: string, out: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (entry.isFile()) out.push(path);
  }
}

/**
 * Every cap the output breaks, in plain words, so a local run shows all of
 * them at once instead of the first one buildDossier stops at.
 */
function violations(): string[] {
  const found: string[] = [];
  const gameDir = join(outDir, 'game');
  const gameFiles = existsSync(gameDir) ? walk(gameDir, []) : [];
  if (gameFiles.length > caps.game_max_files) {
    found.push(`game/: ${gameFiles.length} files, over the ${caps.game_max_files} cap`);
  }
  let gameBytes = 0;
  for (const file of gameFiles) {
    gameBytes += statSync(file).size;
    if (file.length > caps.game_path_max_bytes) found.push(`${file}: path over ${caps.game_path_max_bytes} bytes`);
  }
  if (gameBytes > caps.game_max_bytes) {
    found.push(`game/: ${gameBytes} bytes, over the ${caps.game_max_bytes} cap`);
  }
  const shotsDir = join(outDir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => isImageName(name)).map((name) => join(shotsDir, name))
    : [];
  if (shots.length > caps.screenshots.max) {
    found.push(`screenshots/: ${shots.length} images, over the ${caps.screenshots.max} cap`);
  }
  for (const file of shots) {
    const size = statSync(file).size;
    if (size > caps.screenshots.max_bytes) {
      found.push(`${file}: ${size} bytes, over the ${caps.screenshots.max_bytes} cap`);
    }
  }
  return found;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`dossier.json written to ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  for (const line of violations()) console.error(`  - ${line}`);
  process.exitCode = 1;
}
