// Meteor Vault's hand-in program (Node 22, standard library only).
//
// What it does, in order:
//   1. Audits the entry as it stands beside this file: game/ must hold an
//      index.html and stay inside the dossier's file/byte budgets, and
//      screenshots/ must hold 3 or 4 real PNG/JPEG renders, none over 256 KiB.
//      A failed audit stops the run with every problem listed, before a single
//      byte is copied — the grader keeps a run's output from you, so this
//      local audit is where a bad hand-in gets caught.
//   2. Empties the output directory's contents (never the directory itself)
//      so a re-run can never ship stale files from an earlier build.
//   3. Copies game/ and screenshots/ across and writes dossier.json with the
//      vendored make.fun library, then prints a one-line summary of what was
//      handed in.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const SHOT_MIN = 3;
const SHOT_MAX = 4;
const SHOT_MAX_BYTES = 262144;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Every file under `dir`, as paths relative to it, in stable (sorted) order. */
function listFiles(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...listFiles(join(dir, entry.name), rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found;
}

function isRealImage(path: string): boolean {
  const head = readFileSync(path).subarray(0, 8);
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return true; // JPEG
  return head.length >= 8 && PNG_MAGIC.every((byte, i) => head[i] === byte);
}

/** The pre-copy audit: returns every problem found, or an empty list for a clean entry. */
function auditEntry(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing — the page a browser opens must sit at game/ root');
    return problems;
  }
  const gameFiles = listFiles(gameDir);
  let gameBytes = 0;
  for (const rel of gameFiles) {
    gameBytes += lstatSync(join(gameDir, rel)).size;
    if (Buffer.byteLength(rel) > (caps.game_path_max_bytes ?? 1000)) {
      problems.push(`game/${rel}: path is ${Buffer.byteLength(rel)} bytes (max ${caps.game_path_max_bytes})`);
    }
    if (/^https?:\/\//.test(rel)) problems.push(`game/${rel}: remote files are not allowed`);
  }
  if (gameFiles.length > (caps.game_max_files ?? 993)) problems.push(`game/ holds ${gameFiles.length} files (max ${caps.game_max_files})`);
  if (gameBytes > (caps.game_max_bytes ?? 50331648)) problems.push(`game/ totals ${gameBytes} bytes (max ${caps.game_max_bytes})`);

  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < SHOT_MIN || shots.length > SHOT_MAX) {
    problems.push(`screenshots/ holds ${shots.length} images (need ${SHOT_MIN} to ${SHOT_MAX}; the first by name is the cover)`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    const size = lstatSync(path).size;
    if (size > SHOT_MAX_BYTES) problems.push(`screenshots/${name} is ${size} bytes (max ${SHOT_MAX_BYTES})`);
    else if (!isRealImage(path)) problems.push(`screenshots/${name} is neither a PNG nor a JPEG render`);
  }
  return problems;
}

/** Remove everything inside `dir` but keep `dir` itself; create it when absent. */
function emptyOutputDir(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

const problems = auditEntry();
if (problems.length > 0) {
  console.error(`main.ts: entry audit failed (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

emptyOutputDir(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exit(1);
}

const handedGame = listFiles(join(out, 'game'));
const handedShots = readdirSync(join(out, 'screenshots')).sort();
console.log(`Meteor Vault handed in: ${handedGame.length} game files, ${handedShots.length} screenshots (${handedShots.join(', ')}), dossier.json written to ${out}`);
