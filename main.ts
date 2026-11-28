// HomeLedger entry program (Node 22, standard library only).
//
// Copies app/ and screenshots/ from this repository into the output
// directory, then writes <output>/dossier.json with buildDossier from
// vendor/makefun-frontend.ts.
//
// The output directory comes from MAKEFUN_OUTPUT_DIR ("/output" when the
// variable is not set). The program is deterministic: the same input files
// always produce the same output bytes (no timestamps, no random values,
// directory entries copied in sorted order).

import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Copy a directory tree, entries in sorted order, files then subdirectories. */
function copyDirectory(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir).sort();
  for (const entry of entries) {
    const source = join(sourceDir, entry);
    const target = join(targetDir, entry);
    if (statSync(source).isDirectory()) {
      copyDirectory(source, target);
    } else {
      copyFileSync(source, target);
    }
  }
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  rmSync(join(OUTPUT_DIR, 'app'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'screenshots'), { recursive: true, force: true });
  rmSync(join(OUTPUT_DIR, 'dossier.json'), { force: true });
  copyDirectory(join(REPO_ROOT, 'app'), join(OUTPUT_DIR, 'app'));
  copyDirectory(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216
  });
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
}

main();
