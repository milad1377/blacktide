// main.ts — Blacktide's hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the kit's vendored library. The grader runs it
// twice; both runs write the same bytes because the inputs never change.
//
// Permissions: every file under /output is left 0644 and every folder
// 0755, so the scorer — which collects the outputs as another user — can
// read them. Only entries created inside /output are chmodded; /output
// itself belongs to the grader and is never touched (chmodding it fails
// the run with EPERM).
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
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

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  cpSync(src, dst, { recursive: true });
}

function fixPermissions(dir: string): void {
  // Walk only what this program created inside /output: files 0644, folders 0755.
  // The /output directory itself is the grader's mount and is left exactly as found.
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      fixPermissions(path);
      chmodSync(path, 0o755);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

function main(): void {
  copyTree(join(here, 'game'), join(out, 'game'));
  if (existsSync(join(here, 'screenshots'))) {
    copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
  }
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(out, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
  fixPermissions(out);
  console.log(`main.ts: wrote ${out}/dossier.json (${dossier.length} bytes)`);
}

main();
