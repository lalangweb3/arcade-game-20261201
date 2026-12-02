// LUMEN DRIFT's rules and state, with no drawing and no browser in it: the light-ship,
// the drifting orbs, the tumbling rocks, the five waves, the Flux slow-mo, the combo
// multiplier, score, lives and the wave-clear banner. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  BANNER_SECONDS, COMBO, FIELD, FLUX, LIVES, ORB, ORBS_PER_WAVE, ROCK,
  SHIP, TOTAL_ORBS, WAVE_CLEAR_BONUS, WAVES,
} from './config.js';
import { range } from './random.js';

export const KIND_ORB = 0;
export const KIND_ROCK = 1;

export const EVENT_COIN = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE_CLEAR = 8;
export const EVENT_NEAR_MISS = 16;

const MAX_ORBS = 40;
const MAX_ROCKS = 48;
const MAX_PARTICLES = 160;
const STAR_COUNT = 110;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const ship = { x: FIELD.width / 2, y: FIELD.height * 0.68, vx: 0, vy: 0, invulnerable: 0 };
  const orbs = [];
  for (let index = 0; index < MAX_ORBS; index += 1) {
    orbs.push({ active: false, x: 0, y: 0, radius: ORB.radius, phase: 0, fall: 0 });
  }
  const rocks = [];
  for (let index = 0; index < MAX_ROCKS; index += 1) {
    rocks.push({ active: false, x: 0, y: 0, radius: 0, rotation: 0, spin: 0, fall: 0, drift: 0, nearMissed: false, points: 0 });
  }
  const particles = [];
  for (let index = 0; index < MAX_PARTICLES; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const stars = [];
  for (let index = 0; index < STAR_COUNT; index += 1) {
    stars.push({ x: 0, y: 0, size: 1, speed: 0, layer: 0, twinkle: 0 });
  }

  const state = {
    ship, orbs, rocks, particles, stars,
    score: 0, lives: LIVES, wave: 1, endless: false,
    orbsSpawned: 0, orbsCollected: 0, orbsTotal: 0,
    combo: 0, comboTimer: 0, multiplier: 1,
    energy: 100, fluxActive: false,
    elapsed: 0, orbTimer: 0, rockTimer: 0,
    banner: '', bannerTimer: 0,
  };

  function reset() {
    ship.x = FIELD.width / 2;
    ship.y = FIELD.height * 0.68;
    ship.vx = 0;
    ship.vy = 0;
    ship.invulnerable = 0;
    for (const orb of orbs) orb.active = false;
    for (const rock of rocks) rock.active = false;
    for (const spark of particles) spark.active = false;
    for (const star of stars) {
      star.x = random() * FIELD.width;
      star.y = random() * FIELD.height;
      star.layer = Math.floor(random() * 3);
      star.size = 0.8 + star.layer * 0.7 + random() * 0.8;
      star.speed = 6 + star.layer * 14 + random() * 8;
      star.twinkle = random() * Math.PI * 2;
    }
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.endless = false;
    state.orbsSpawned = 0;
    state.orbsCollected = 0;
    state.orbsTotal = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.energy = 100;
    state.fluxActive = false;
    state.elapsed = 0;
    state.orbTimer = 0.4;
    state.rockTimer = 1.1;
    state.banner = '';
    state.bannerTimer = 0;
  }

  function freeOrb() {
    for (let index = 0; index < orbs.length; index += 1) if (!orbs[index].active) return orbs[index];
    return null;
  }

  function freeRock() {
    for (let index = 0; index < rocks.length; index += 1) if (!rocks[index].active) return rocks[index];
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) if (!particles[index].active) return particles[index];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const spark = freeParticle();
      if (spark === null) return;
      const angle = random() * Math.PI * 2;
      const push = speed * (0.35 + random() * 0.65);
      spark.active = true;
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(angle) * push;
      spark.vy = Math.sin(angle) * push;
      spark.maxLife = 0.45 + random() * 0.5;
      spark.life = spark.maxLife;
      spark.size = 1.5 + random() * 2.5;
      spark.color = color;
    }
  }

  function spawnOrb() {
    const orb = freeOrb();
    if (orb === null) return;
    orb.active = true;
    orb.x = range(random, 40, FIELD.width - 40);
    orb.y = -ORB.radius - 4;
    orb.radius = ORB.radius;
    orb.phase = random() * Math.PI * 2;
    orb.fall = range(random, ORB.fallMin, ORB.fallMax);
    state.orbsSpawned += 1;
  }

  function spawnRock() {
    const rock = freeRock();
    if (rock === null) return;
    rock.active = true;
    rock.radius = range(random, ROCK.minRadius, ROCK.maxRadius);
    rock.x = range(random, rock.radius, FIELD.width - rock.radius);
    rock.y = -rock.radius - 4;
    rock.rotation = random() * Math.PI * 2;
    rock.spin = range(random, -1.6, 1.6);
    rock.fall = range(random, ROCK.fallMin, ROCK.fallMax) + ROCK.fallPerWave * (state.wave - 1);
    rock.drift = range(random, -42, 42);
    rock.nearMissed = false;
    rock.points = 0;
  }

  function rockInterval() {
    return Math.max(ROCK.intervalMin, ROCK.intervalStart - ROCK.intervalPerWave * (state.wave - 1));
  }

  function collectOrb(orb) {
    orb.active = false;
    state.combo += 1;
    state.comboTimer = COMBO.window;
    state.multiplier = 1 + Math.min(COMBO.maxMultiplier - 1, Math.floor(state.combo / COMBO.perStep));
    let points = ORB.points * state.multiplier;
    if (state.fluxActive) points += FLUX.fluxBonus;
    state.score += points;
    // A Flux harvest refunds a little charge, so chaining orbs while time is bent
    // keeps the bend alive instead of draining it dry.
    if (state.fluxActive) state.energy = Math.min(100, state.energy + 2);
    state.orbsCollected += 1;
    state.orbsTotal += 1;
    burst(orb.x, orb.y, '#ffd34d', 14, 260);
  }

  function clearWave() {
    const bonus = WAVE_CLEAR_BONUS * state.wave;
    state.score += bonus;
    if (state.wave >= WAVES) {
      state.endless = true;
      state.banner = `SECTOR CLEAR — ENDLESS DRIFT  +${bonus}`;
    } else {
      state.wave += 1;
      state.banner = `WAVE ${state.wave - 1} CLEAR  +${bonus}`;
    }
    state.bannerTimer = BANNER_SECONDS;
    state.orbsSpawned = 0;
    state.orbsCollected = 0;
    state.orbTimer = 0.5;
    burst(ship.x, ship.y, '#37e6ff', 26, 340);
  }

  /**
   * One fixed step. `control` carries the keys ({x, y} or null), the pointer target
   * ({x, y} or null) and whether Flux is held. With `harmless` set (the title screen's
   * backdrop) things drift but nothing touches the ship and nothing scores.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }

    // Flux slow-mo: it takes a little charge to engage, then drains until it is empty.
    const wantsFlux = control.flux === true;
    if (wantsFlux && !state.fluxActive && state.energy >= FLUX.minToStart) state.fluxActive = true;
    if (state.fluxActive) {
      if (!wantsFlux || state.energy <= 0) state.fluxActive = false;
      else state.energy = Math.max(0, state.energy - FLUX.drainPerSecond * dt);
    } else {
      state.energy = Math.min(100, state.energy + FLUX.regenPerSecond * dt);
    }
    const timeScale = state.fluxActive ? FLUX.timeScale : 1;
    const worldDt = dt * timeScale;

    // The ship answers the same frame: keys accelerate it, the pointer pulls it.
    let wantVx = 0;
    let wantVy = 0;
    if (control.keys !== null) {
      const length = Math.hypot(control.keys.x, control.keys.y) || 1;
      wantVx = (control.keys.x / length) * SHIP.speed;
      wantVy = (control.keys.y / length) * SHIP.speed;
    } else if (control.target !== null) {
      const dx = control.target.x - ship.x;
      const dy = control.target.y - ship.y;
      const distanceTo = Math.hypot(dx, dy);
      if (distanceTo > 6) {
        const pull = Math.min(SHIP.speed, distanceTo * 7);
        wantVx = (dx / distanceTo) * pull;
        wantVy = (dy / distanceTo) * pull;
      }
    }
    const shipDt = dt * (state.fluxActive ? FLUX.shipScale : 1);
    const blend = Math.min(1, SHIP.accel * shipDt / SHIP.speed);
    ship.vx += (wantVx - ship.vx) * blend;
    ship.vy += (wantVy - ship.vy) * blend;
    ship.x = Math.min(FIELD.width - SHIP.radius, Math.max(SHIP.radius, ship.x + ship.vx * shipDt));
    ship.y = Math.min(FIELD.height - SHIP.radius, Math.max(SHIP.radius, ship.y + ship.vy * shipDt));
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // The starfield drifts down, slower than the game, slower still in Flux.
    for (const star of stars) {
      star.y += star.speed * worldDt * 0.6;
      if (star.y > FIELD.height + 2) {
        star.y = -2;
        star.x = random() * FIELD.width;
      }
    }

    // Spawning: orbs until the wave's dozen are out, rocks on the wave's rhythm.
    if (!harmless || state.elapsed < 6) {
      state.orbTimer -= worldDt;
      if (state.orbTimer <= 0 && state.orbsSpawned < ORBS_PER_WAVE) {
        spawnOrb();
        state.orbTimer += ORB.spawnInterval;
      }
      state.rockTimer -= worldDt;
      if (state.rockTimer <= 0) {
        spawnRock();
        state.rockTimer += rockInterval();
      }
    }

    for (const orb of orbs) {
      if (!orb.active) continue;
      orb.y += orb.fall * worldDt;
      orb.x += Math.sin(state.elapsed * 1.7 + orb.phase) * ORB.sway * worldDt;
      if (orb.y > FIELD.height + orb.radius + 4) {
        orb.active = false;
        continue;
      }
      if (harmless) continue;
      if (distance(orb.x, orb.y, ship.x, ship.y) < orb.radius + SHIP.radius) {
        collectOrb(orb);
        events |= EVENT_COIN;
        if (state.orbsCollected >= ORBS_PER_WAVE) {
          clearWave();
          events |= EVENT_WAVE_CLEAR;
        }
      }
    }

    for (const rock of rocks) {
      if (!rock.active) continue;
      rock.y += rock.fall * worldDt;
      rock.x += rock.drift * worldDt;
      rock.rotation += rock.spin * worldDt;
      if (rock.x < rock.radius) { rock.x = rock.radius; rock.drift = Math.abs(rock.drift); }
      if (rock.x > FIELD.width - rock.radius) { rock.x = FIELD.width - rock.radius; rock.drift = -Math.abs(rock.drift); }
      if (rock.y > FIELD.height + rock.radius + 4) {
        rock.active = false;
        continue;
      }
      if (harmless) continue;
      const gap = distance(rock.x, rock.y, ship.x, ship.y);
      if (gap < rock.radius + SHIP.radius) {
        if (ship.invulnerable === 0) {
          rock.active = false;
          state.lives -= 1;
          state.combo = 0;
          state.comboTimer = 0;
          state.multiplier = 1;
          ship.invulnerable = SHIP.invulnerable;
          burst(ship.x, ship.y, '#ff4d7e', 24, 380);
          events |= EVENT_HIT;
          if (state.lives === 0) {
            events |= EVENT_OVER;
            return events;
          }
        }
      } else if (!rock.nearMissed && gap < rock.radius + SHIP.radius + ROCK.nearMiss && rock.y > ship.y) {
        rock.nearMissed = true;
        state.score += ROCK.nearMissPoints;
        events |= EVENT_NEAR_MISS;
      }
    }

    for (const spark of particles) {
      if (!spark.active) continue;
      spark.life -= worldDt;
      if (spark.life <= 0) {
        spark.active = false;
        continue;
      }
      spark.x += spark.vx * worldDt;
      spark.y += spark.vy * worldDt;
      spark.vx *= 0.985;
      spark.vy *= 0.985;
    }

    return events;
  }

  reset();
  return { state, reset, step, TOTAL_ORBS };
}
