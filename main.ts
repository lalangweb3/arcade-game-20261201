// LUMEN DRIFT — hand-in program (program/v1, Node 22, stdlib only).
// Copies game/ and screenshots/ from this repository to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from vendor/makefun-game.ts. Deterministic: the same
// bytes in give the same bytes out on every run.
import { buildDossier } from "./vendor/makefun-game.ts";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyTree(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isDirectory()) copyTree(src, dst);
    else if (entry.isFile()) fs.copyFileSync(src, dst);
  }
}

function main() {
  fs.mkdirSync(outDir, { recursive: true });
  copyTree(path.join(repoRoot, "game"), path.join(outDir, "game"));
  copyTree(path.join(repoRoot, "screenshots"), path.join(outDir, "screenshots"));
  const dossier = buildDossier(repoRoot, {
    text_max_bytes: 163840,
    max_bytes: 4194304,
    max_images: 8,
  });
  fs.writeFileSync(path.join(outDir, "dossier.json"), dossier);
  console.log(
    "lumen-drift: wrote " + outDir + " (dossier.json " + dossier.length + " bytes)"
  );
}

main();
