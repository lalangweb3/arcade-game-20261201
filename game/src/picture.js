// LUMEN DRIFT — one picture: the arena, the ship, the HUD and the screens.
// renderPicture(field) turns a field state into a 1280x720 pixel buffer.
// The browser and the screenshot maker call exactly this function.
import { ORBS_PER_WAVE, TOTAL_ORBS, WORLD } from "./field.js";
import {
  copyCanvas,
  createCanvas,
  drawDisc,
  drawGlowDisc,
  drawPoly,
  drawRing,
  drawStars,
  drawText,
  fillRect,
  paintBackdrop,
  textWidth,
} from "./raster.js";

const GOLD = [255, 211, 77];
const CYAN = [55, 242, 255];
const MAGENTA = [255, 77, 210];
const WHITE = [234, 246, 255];
const DIM = [148, 168, 205];
const PANEL = [3, 5, 16];

function shakeOffset(field) {
  if (field.shake <= 0) return { x: 0, y: 0 };
  return {
    x: Math.sin(field.time * 91.7) * field.shake * 0.5,
    y: Math.cos(field.time * 113.3) * field.shake * 0.5,
  };
}

function drawOrb(buf, orb, time, ox, oy) {
  const bob = Math.sin(time * 2 + orb.phase) * 3;
  const x = orb.x + ox;
  const y = orb.y + bob + oy;
  drawGlowDisc(buf, x, y, 26, GOLD, 0.55);
  drawDisc(buf, x, y, orb.r, GOLD, 1);
  drawDisc(buf, x - 3, y - 3, 3.5, WHITE, 0.95);
}

function drawRock(buf, rock, ox, oy) {
  const pts = [];
  for (let k = 0; k < rock.verts.length; k++) {
    const a = rock.rot + (k * Math.PI * 2) / rock.verts.length;
    const r = rock.r * rock.verts[k];
    pts.push([rock.x + Math.cos(a) * r + ox, rock.y + Math.sin(a) * r + oy]);
  }
  drawPoly(buf, pts, MAGENTA, 0.92);
  drawDisc(buf, rock.x + ox, rock.y + oy, rock.r * 0.42, [179, 18, 138], 0.55);
}

function drawShip(buf, ship, fluxOn, time, ox, oy) {
  const x = ship.x + ox;
  const y = ship.y + oy;
  const a = ship.angle;
  const blink = ship.invuln > 0 ? 0.55 + 0.45 * Math.sin(time * 18) : 1;
  drawGlowDisc(buf, x - Math.cos(a) * 14, y - Math.sin(a) * 14, 20, CYAN, 0.5 * blink);
  if (fluxOn) {
    drawGlowDisc(buf, x, y, 46, MAGENTA, 0.5);
    drawRing(buf, x, y, 30, 2, MAGENTA, 0.85);
  }
  if (ship.invuln > 0) {
    drawRing(buf, x, y, 26, 2, WHITE, 0.7 * blink);
  }
  const nose = [x + Math.cos(a) * 21, y + Math.sin(a) * 21];
  const left = [x + Math.cos(a + 2.55) * 15, y + Math.sin(a + 2.55) * 15];
  const right = [x + Math.cos(a - 2.55) * 15, y + Math.sin(a - 2.55) * 15];
  drawPoly(buf, [nose, left, right], CYAN, 0.95 * blink);
  const core = [x + Math.cos(a) * 8, y + Math.sin(a) * 8];
  const cLeft = [x + Math.cos(a + 2.55) * 6, y + Math.sin(a + 2.55) * 6];
  const cRight = [x + Math.cos(a - 2.55) * 6, y + Math.sin(a - 2.55) * 6];
  drawPoly(buf, [core, cLeft, cRight], WHITE, 0.9 * blink);
}

function drawHud(buf, field) {
  drawText(buf, "SCORE", 640, 12, 2, DIM, "center");
  drawText(buf, String(field.score), 640, 32, 4, GOLD, "center");
  drawText(buf, "LIVES", 24, 16, 2, DIM, "left");
  for (let i = 0; i < 3; i++) {
    const cx = 36 + i * 28;
    const cy = 52;
    const on = i < field.lives;
    drawPoly(
      buf,
      [[cx, cy - 9], [cx - 8, cy + 7], [cx + 8, cy + 7]],
      on ? CYAN : [52, 66, 96],
      on ? 0.95 : 0.8
    );
  }
  drawText(buf, "WAVE " + field.wave + "/5", 1256, 14, 3, WHITE, "right");
  drawText(
    buf,
    "ORBS " + (ORBS_PER_WAVE - field.orbsLeft) + "/" + ORBS_PER_WAVE,
    1256, 44, 2, GOLD, "right"
  );
  const barX = 490;
  const barY = 690;
  const barW = 300;
  const barH = 14;
  drawText(buf, "FLUX", barX - 12, barY - 1, 2, field.fluxOn ? MAGENTA : DIM, "right");
  fillRect(buf, barX, barY, barW, barH, [10, 16, 34], 1);
  const fillW = Math.round((barW * field.flux) / 100);
  if (fillW > 0) {
    fillRect(buf, barX, barY, fillW, barH, field.fluxOn ? MAGENTA : CYAN, 1);
  }
  drawText(buf, "SPACE = SLOW-MO", barX + barW + 12, barY - 1, 2, DIM, "left");
  if (field.combo >= 2) {
    drawText(buf, "COMBO X" + Math.min(5, field.combo), 640, 656, 3, GOLD, "center");
  }
}

function dimScreen(buf, alpha) {
  fillRect(buf, 0, 0, WORLD.w, WORLD.h, PANEL, alpha);
}

function drawTitle(buf, field) {
  dimScreen(buf, 0.5);
  drawText(buf, "LUMEN DRIFT", 640, 168, 10, GOLD, "center");
  drawText(buf, "5 WAVES · 60 ORBS · 3 LIVES · 1 FLUX SLOW-MO", 640, 268, 2, CYAN, "center");
  drawText(buf, "WASD OR ARROWS - FLY", 640, 348, 2, WHITE, "center");
  drawText(buf, "MOUSE - STEER THE SHIP", 640, 376, 2, WHITE, "center");
  drawText(buf, "HOLD SPACE OR RIGHT CLICK - FLUX SLOW-MO", 640, 404, 2, WHITE, "center");
  drawText(buf, "COLLECT ORBS - DODGE ROCKS - CHAIN COMBOS", 640, 432, 2, DIM, "center");
  if (Math.sin(field.time * 3) > -0.4) {
    drawText(buf, "PRESS ENTER OR CLICK TO START", 640, 516, 3, GOLD, "center");
  }
}

function drawClear(buf, field) {
  const b = field.banner || { title: "WAVE CLEAR", sub: "" };
  fillRect(buf, 360, 272, 560, 150, PANEL, 0.62);
  drawText(buf, b.title, 640, 296, 6, GOLD, "center");
  if (b.sub) drawText(buf, b.sub, 640, 360, 3, CYAN, "center");
}

function drawOver(buf, field) {
  dimScreen(buf, 0.55);
  drawText(buf, "GAME OVER", 640, 216, 8, MAGENTA, "center");
  drawText(buf, "FINAL SCORE " + field.score, 640, 330, 4, WHITE, "center");
  drawText(buf, "BEST " + Math.max(field.best, field.score), 640, 388, 3, GOLD, "center");
  drawText(buf, "WAVE " + field.wave + " · " + field.orbsCollected + "/" + TOTAL_ORBS + " ORBS", 640, 436, 2, DIM, "center");
  if (Math.sin(field.time * 3) > -0.4) {
    drawText(buf, "PRESS R TO RESTART", 640, 500, 2, CYAN, "center");
  }
}

function drawWin(buf, field) {
  dimScreen(buf, 0.5);
  drawText(buf, "YOU WIN", 640, 216, 8, GOLD, "center");
  drawText(buf, "ALL 60 ORBS COLLECTED", 640, 316, 3, CYAN, "center");
  drawText(buf, "FINAL SCORE " + field.score, 640, 372, 4, WHITE, "center");
  drawText(buf, "BEST " + Math.max(field.best, field.score), 640, 428, 3, GOLD, "center");
  if (Math.sin(field.time * 3) > -0.4) {
    drawText(buf, "PRESS R TO PLAY AGAIN", 640, 492, 2, CYAN, "center");
  }
}

export function renderPicture(field) {
  if (!field.bg) {
    field.bg = createCanvas(WORLD.w, WORLD.h);
    paintBackdrop(field.bg, field);
  }
  const buf = createCanvas(WORLD.w, WORLD.h);
  copyCanvas(buf, field.bg);
  drawStars(buf, field);
  const { x: ox, y: oy } = shakeOffset(field);
  for (const orb of field.orbs) drawOrb(buf, orb, field.time, ox, oy);
  for (const rock of field.rocks) drawRock(buf, rock, ox, oy);
  for (const s of field.sparks) {
    drawDisc(buf, s.x + ox, s.y + oy, s.size, s.color, Math.max(0, s.life / s.max));
  }
  if (field.mode !== "over") {
    drawShip(buf, field.ship, field.fluxOn, field.time, ox, oy);
  }
  for (const p of field.popups) {
    const fade = Math.max(0.15, p.life / p.max);
    drawText(buf, p.text, p.x + ox, p.y + oy, p.scale, p.color, "center", fade);
  }
  drawHud(buf, field);
  if (field.mode === "title") drawTitle(buf, field);
  else if (field.mode === "clear") drawClear(buf, field);
  else if (field.mode === "over") drawOver(buf, field);
  else if (field.mode === "win") drawWin(buf, field);
  return buf;
}

export function pictureWidth(text, scale) {
  return textWidth(text, scale);
}
