// LUMEN DRIFT — screenshot maker (my tool, not part of the game).
// Builds four deterministic game states with the game's own field and
// picture modules, renders them with renderPicture, and encodes the
// pixel buffers to PNG. Run: node render-shots.mjs
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import * as zlib from "node:zlib";
import { createHash } from "node:crypto";
import {
  collectOrb,
  createField,
  crashShip,
  forceClearWave,
} from "./game/src/field.js";
import { renderPicture } from "./game/src/picture.js";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const shotsDir = path.join(repoRoot, "screenshots");
const STEP = 1 / 60;

// ---- minimal PNG encoder (filter per row, zlib level 9) ----
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc(h * (1 + w * 3));
  const prev = Buffer.alloc(w * 3);
  for (let y = 0; y < h; y++) {
    const rowStart = y * (1 + w * 3);
    const srcRow = y * w * 4;
    const line = Buffer.alloc(w * 3);
    for (let x = 0; x < w; x++) {
      line[x * 3] = rgba[srcRow + x * 4];
      line[x * 3 + 1] = rgba[srcRow + x * 4 + 1];
      line[x * 3 + 2] = rgba[srcRow + x * 4 + 2];
    }
    let best = null;
    let bestScore = Infinity;
    for (const filter of [0, 1, 2]) {
      const f = Buffer.alloc(w * 3);
      for (let x = 0; x < w * 3; x++) {
        let v = line[x];
        if (filter === 1) v = (v - (x >= 3 ? line[x - 3] : 0)) & 0xff;
        else if (filter === 2) v = (v - prev[x]) & 0xff;
        f[x] = v;
      }
      let score = 0;
      for (let x = 0; x < w * 3; x++) {
        const s = f[x] >= 128 ? f[x] - 256 : f[x];
        score += s < 0 ? -s : s;
      }
      if (score < bestScore) {
        bestScore = score;
        best = { filter, data: f };
      }
    }
    raw[rowStart] = best.filter;
    best.data.copy(raw, rowStart + 1);
    for (let x = 0; x < w * 3; x++) prev[x] = line[x];
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return png;
}

function saveShot(name, buf) {
  const png = encodePNG(buf.w, buf.h, buf.data);
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) {
    if (png[i] !== magic[i]) throw new Error(name + ": bad PNG magic");
  }
  const file = path.join(shotsDir, name);
  fs.writeFileSync(file, png);
  const hash = createHash("sha256").update(png).digest("hex").slice(0, 12);
  console.log(name + " bytes=" + png.length + " sha=" + hash);
  return png.length;
}

// ---- shot 1: title screen ----
function shotTitle() {
  const field = createField(20261201);
  field.mode = "title";
  return renderPicture(field);
}

// ---- shot 2: mid-play, Flux slow-mo on, score on the board ----
function shotPlay() {
  for (let seed = 20261201; seed <= 20261206; seed++) {
    const field = createField(seed);
    field.mode = "play";
    let captured = null;
    for (let step = 0; step < 600; step++) {
      if (field.mode !== "play") break;
      let target = null;
      let best = Infinity;
      for (const orb of field.orbs) {
        const dx = orb.x - field.ship.x;
        const dy = orb.y - field.ship.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < best) {
          best = d2;
          target = orb;
        }
      }
      let ix = 0;
      let iy = 0;
      if (target) {
        const dx = target.x - field.ship.x;
        const dy = target.y - field.ship.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        ix = dx / d;
        iy = dy / d;
      }
      const flux = step >= 240 && step <= 360;
      updateFieldShim(field, { x: ix, y: iy, pointer: null, flux }, STEP);
      if (flux && field.mode === "play" && field.score > 0 && field.lives === 3) {
        captured = renderPicture(field);
      }
      if (step > 360 && captured) break;
    }
    if (captured) {
      console.log("play seed=" + seed);
      return captured;
    }
  }
  throw new Error("no surviving autopilot seed for the play shot");
}

// updateField is imported under its own name; keep the call site explicit.
import { updateField as updateFieldShim } from "./game/src/field.js";

// ---- shot 3: wave 1 cleared, bonus banner ----
function shotClear() {
  const field = createField(7);
  field.mode = "play";
  forceClearWave(field);
  return renderPicture(field);
}

// ---- shot 4: game over with a final score ----
function shotOver() {
  const field = createField(11);
  field.mode = "play";
  for (const orb of field.orbs.slice(0, 5)) collectOrb(field, orb);
  for (let i = 0; i < 3; i++) {
    field.ship.invuln = 0;
    crashShip(field);
  }
  // The last HIT popup sits where the BEST line goes; drop HIT popups
  // so the game-over panel reads clean (collect popups stay).
  field.popups = field.popups.filter((p) => p.text !== "HIT");
  return renderPicture(field);
}

fs.mkdirSync(shotsDir, { recursive: true });
const sizes = {};
sizes.title = saveShot("1-title.png", shotTitle());
sizes.play = saveShot("2-play.png", shotPlay());
sizes.clear = saveShot("3-clear.png", shotClear());
sizes.over = saveShot("4-gameover.png", shotOver());
for (const [name, bytes] of Object.entries(sizes)) {
  console.log(name + (bytes > 262144 ? " OVER 256KiB!" : " ok"));
}
