// LUMEN DRIFT — the arena: ship, orbs, rocks, waves, Flux and scoring.
// Pure simulation, no browser calls: the same step function drives the
// live game in the browser and the deterministic screenshots in Node.
import { TAU, clamp, distanceSquared, makeRng } from "./rng.js";

export const WORLD = { w: 1280, h: 720 };
export const ORBS_PER_WAVE = 12;
export const TOTAL_WAVES = 5;
export const TOTAL_ORBS = ORBS_PER_WAVE * TOTAL_WAVES;
export const SHIP_RADIUS = 14;
export const ORB_RADIUS = 10;

const GOLD = [255, 211, 77];
const CYAN = [55, 242, 255];
const MAGENTA = [255, 77, 210];
const WHITE = [234, 246, 255];

export function createField(seed) {
  const rng = makeRng(seed);
  const sky = makeRng(seed + 999);
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: sky.range(0, WORLD.w),
      y: sky.range(0, WORLD.h),
      r: sky.range(0.6, 2.1),
      tint: sky.pick([WHITE, CYAN, GOLD]),
      tw: sky.range(0.4, 1.6),
    });
  }
  const nebulae = [
    { x: 240, y: 150, r: 320, rgb: [58, 28, 110], a: 0.5 },
    { x: 1050, y: 560, r: 360, rgb: [14, 74, 90], a: 0.5 },
    { x: 1080, y: 120, r: 260, rgb: [90, 20, 80], a: 0.42 },
    { x: 180, y: 600, r: 280, rgb: [24, 40, 110], a: 0.45 },
  ];
  const field = {
    seed,
    rng,
    mode: "title",
    score: 0,
    best: 0,
    lives: 3,
    wave: 1,
    orbsLeft: ORBS_PER_WAVE,
    orbsTotal: TOTAL_ORBS,
    orbsCollected: 0,
    combo: 0,
    comboTimer: 0,
    flux: 100,
    fluxOn: false,
    time: 0,
    timeScale: 1,
    ship: { x: WORLD.w / 2, y: WORLD.h / 2 + 60, vx: 0, vy: 0, angle: -Math.PI / 2, invuln: 0 },
    orbs: [],
    rocks: [],
    popups: [],
    sparks: [],
    banner: null,
    clearTimer: 0,
    shake: 0,
    stats: { collected: 0, nearMiss: 0 },
    stars,
    nebulae,
  };
  startWave(field, 1);
  return field;
}

function farFromShip(field, x, y, minDist) {
  return distanceSquared(x, y, field.ship.x, field.ship.y) > minDist * minDist;
}

export function startWave(field, n) {
  const rng = field.rng;
  field.wave = n;
  field.orbs = [];
  field.rocks = [];
  field.orbsLeft = ORBS_PER_WAVE;
  for (let i = 0; i < ORBS_PER_WAVE; i++) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 48; tries++) {
      x = rng.range(70, WORLD.w - 70);
      y = rng.range(90, WORLD.h - 90);
      if (!farFromShip(field, x, y, 170)) continue;
      let ok = true;
      for (const o of field.orbs) {
        if (distanceSquared(x, y, o.x, o.y) < 52 * 52) { ok = false; break; }
      }
      if (ok) break;
    }
    field.orbs.push({
      x, y,
      vx: rng.range(-9, 9),
      vy: rng.range(-7, 7),
      phase: rng.range(0, TAU),
      r: ORB_RADIUS,
    });
  }
  const rockCount = 4 + 2 * n;
  for (let i = 0; i < rockCount; i++) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 48; tries++) {
      x = rng.range(50, WORLD.w - 50);
      y = rng.range(70, WORLD.h - 70);
      if (farFromShip(field, x, y, 190)) break;
    }
    const speed = 42 + 12 * n + rng.range(0, 34);
    const heading = rng.angle();
    const verts = [];
    const points = 8;
    for (let k = 0; k < points; k++) {
      verts.push(rng.range(0.72, 1.18));
    }
    field.rocks.push({
      x, y,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      r: rng.range(17, 30),
      rot: rng.angle(),
      vr: rng.range(-1.1, 1.1),
      verts,
      nearCounted: false,
    });
  }
}

function addPopup(field, x, y, text, color, scale) {
  field.popups.push({ x, y, text, color, scale: scale || 2, life: 1.15, max: 1.15 });
  if (field.popups.length > 14) field.popups.shift();
}

function burst(field, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = field.rng.angle();
    const s = field.rng.range(speed * 0.3, speed);
    field.sparks.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: field.rng.range(0.35, 0.7),
      max: 0.7,
      color,
      size: field.rng.range(1.5, 3.2),
    });
  }
  if (field.sparks.length > 220) field.sparks.splice(0, field.sparks.length - 220);
}

export function collectOrb(field, orb) {
  field.combo += 1;
  field.comboTimer = 2.5;
  const mult = clamp(field.combo, 1, 5);
  const gained = 10 * mult;
  field.score += gained;
  field.orbsLeft -= 1;
  field.orbsCollected += 1;
  field.stats.collected += 1;
  if (field.fluxOn) field.flux = clamp(field.flux + 2, 0, 100);
  burst(field, orb.x, orb.y, GOLD, 9, 150);
  addPopup(field, orb.x, orb.y - 18, "+" + gained, GOLD, 2);
  const at = field.orbs.indexOf(orb);
  if (at >= 0) field.orbs.splice(at, 1);
}

export function crashShip(field) {
  const ship = field.ship;
  if (ship.invuln > 0 || field.mode !== "play") return false;
  field.lives -= 1;
  field.combo = 0;
  field.comboTimer = 0;
  ship.invuln = 2;
  ship.vx = 0;
  ship.vy = 0;
  field.shake = 15;
  burst(field, ship.x, ship.y, MAGENTA, 26, 260);
  addPopup(field, ship.x, ship.y - 30, "HIT", MAGENTA, 3);
  if (field.lives <= 0) {
    field.mode = "over";
    field.best = Math.max(field.best, field.score);
    field.banner = null;
  }
  return true;
}

function triggerClear(field) {
  const bonus = 100 * field.wave;
  field.score += bonus;
  field.mode = "clear";
  field.clearTimer = 2.4;
  field.banner = {
    title: "WAVE " + field.wave + " CLEAR",
    sub: "+" + bonus + " BONUS",
    timer: 2.4,
  };
}

export function forceClearWave(field) {
  const left = field.orbs.slice();
  for (const orb of left) collectOrb(field, orb);
  if (field.mode === "play") triggerClear(field);
}

function advanceWave(field) {
  field.banner = null;
  if (field.wave >= TOTAL_WAVES) {
    field.mode = "win";
    field.best = Math.max(field.best, field.score);
    return;
  }
  startWave(field, field.wave + 1);
  field.mode = "play";
}

export function resetField(field) {
  field.score = 0;
  field.lives = 3;
  field.wave = 1;
  field.orbsCollected = 0;
  field.combo = 0;
  field.comboTimer = 0;
  field.flux = 100;
  field.fluxOn = false;
  field.timeScale = 1;
  field.ship.x = WORLD.w / 2;
  field.ship.y = WORLD.h / 2 + 60;
  field.ship.vx = 0;
  field.ship.vy = 0;
  field.ship.angle = -Math.PI / 2;
  field.ship.invuln = 0;
  field.popups = [];
  field.sparks = [];
  field.banner = null;
  field.shake = 0;
  field.stats = { collected: 0, nearMiss: 0 };
  startWave(field, 1);
  field.mode = "play";
}

function driftBodies(field, sdt) {
  for (const orb of field.orbs) {
    orb.x += orb.vx * sdt;
    orb.y += orb.vy * sdt;
    if (orb.x < 30 || orb.x > WORLD.w - 30) orb.vx *= -1;
    if (orb.y < 60 || orb.y > WORLD.h - 30) orb.vy *= -1;
  }
  for (const rock of field.rocks) {
    rock.x += rock.vx * sdt;
    rock.y += rock.vy * sdt;
    rock.rot += rock.vr * sdt;
    if (rock.x < rock.r || rock.x > WORLD.w - rock.r) rock.vx *= -1;
    if (rock.y < rock.r + 40 || rock.y > WORLD.h - rock.r) rock.vy *= -1;
  }
}

function ageEffects(field, dt) {
  for (let i = field.popups.length - 1; i >= 0; i--) {
    const p = field.popups[i];
    p.life -= dt;
    p.y -= 34 * dt;
    if (p.life <= 0) field.popups.splice(i, 1);
  }
  for (let i = field.sparks.length - 1; i >= 0; i--) {
    const s = field.sparks[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vx *= 1 - 2.4 * dt;
    s.vy *= 1 - 2.4 * dt;
    if (s.life <= 0) field.sparks.splice(i, 1);
  }
  if (field.shake > 0) field.shake = Math.max(0, field.shake - 42 * dt);
}

export function updateField(field, input, dt) {
  field.time += dt;
  ageEffects(field, dt);
  if (field.mode === "title") {
    driftBodies(field, dt * 0.4);
    return;
  }
  if (field.mode === "over" || field.mode === "win") return;
  if (field.mode === "clear") {
    driftBodies(field, dt * 0.5);
    field.clearTimer -= dt;
    if (field.banner) field.banner.timer -= dt;
    if (field.clearTimer <= 0) advanceWave(field);
    return;
  }
  // play mode
  if (field.comboTimer > 0) {
    field.comboTimer -= dt;
    if (field.comboTimer <= 0) field.combo = 0;
  }
  if (input.flux && field.flux > 0) {
    field.fluxOn = true;
    field.flux = clamp(field.flux - 30 * dt, 0, 100);
  } else {
    field.fluxOn = false;
    field.flux = clamp(field.flux + 16 * dt, 0, 100);
  }
  field.timeScale = field.fluxOn ? 0.35 : 1;
  const sdt = dt * field.timeScale;
  const ship = field.ship;
  if (ship.invuln > 0) ship.invuln -= sdt;
  let ax = 0;
  let ay = 0;
  if (input.pointer) {
    const dx = input.pointer.x - ship.x;
    const dy = input.pointer.y - ship.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 10) {
      const pull = Math.min(1, d / 130);
      ax = (dx / d) * pull;
      ay = (dy / d) * pull;
    }
  } else {
    ax = input.x || 0;
    ay = input.y || 0;
  }
  ship.vx += ax * 1500 * sdt;
  ship.vy += ay * 1500 * sdt;
  const damp = Math.max(0, 1 - 2.4 * sdt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > 440) {
    ship.vx = (ship.vx / speed) * 440;
    ship.vy = (ship.vy / speed) * 440;
  }
  ship.x += ship.vx * sdt;
  ship.y += ship.vy * sdt;
  if (ship.x < 22) { ship.x = 22; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.w - 22) { ship.x = WORLD.w - 22; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 62) { ship.y = 62; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.h - 22) { ship.y = WORLD.h - 22; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (speed > 40) ship.angle = Math.atan2(ship.vy, ship.vx);
  driftBodies(field, sdt);
  for (const orb of field.orbs.slice()) {
    if (distanceSquared(ship.x, ship.y, orb.x, orb.y) < 28 * 28) {
      collectOrb(field, orb);
    }
  }
  for (const rock of field.rocks) {
    const d2 = distanceSquared(ship.x, ship.y, rock.x, rock.y);
    const hitR = SHIP_RADIUS + rock.r * 0.8;
    if (d2 < hitR * hitR) {
      if (crashShip(field)) break;
    } else if (d2 < (hitR + 24) * (hitR + 24)) {
      if (!rock.nearCounted) {
        rock.nearCounted = true;
        field.score += 5;
        field.stats.nearMiss += 1;
        addPopup(field, ship.x, ship.y - 26, "NEAR MISS +5", CYAN, 2);
      }
    } else if (d2 > (hitR + 78) * (hitR + 78)) {
      rock.nearCounted = false;
    }
  }
  if (field.mode === "play" && field.orbsLeft <= 0) triggerClear(field);
}
