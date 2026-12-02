// The screenshot scenes behind ?shot=start|play|clear|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (chase the nearest orb, sidestep any rock falling toward the ship, bend
// time when one gets too close), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { FIELD, ORB, ROCK, SHIP, STEP } from './config.js';
import { EVENT_OVER, EVENT_WAVE_CLEAR } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const CLEAR_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 600;

/** How far ahead, in pixels, the autopilot watches for a rock on a collision course. */
const DANGER_AHEAD = 250;
const FLUX_RANGE = 150;

/** The nearest active orb, or null when the field is empty. */
function nearestOrb(state) {
  let found = null;
  for (const orb of state.orbs) {
    if (!orb.active) continue;
    if (found === null || orb.y > found.y) found = orb;
  }
  return found;
}

/** A rock falling toward the ship's lane, or null when the way is clear. */
function threateningRock(state) {
  const ship = state.ship;
  let found = null;
  for (const rock of state.rocks) {
    if (!rock.active) continue;
    if (rock.y > ship.y + 30 || rock.y < ship.y - DANGER_AHEAD) continue;
    if (Math.abs(rock.x - ship.x) > rock.radius + 80) continue;
    if (found === null || rock.y > found.y) found = rock;
  }
  return found;
}

/**
 * The autopilot's control for one step. With `careful` false it chases orbs and never
 * dodges and never bends time, so it is caught out as a hurried player is.
 */
function autopilot(state, careful) {
  const ship = state.ship;
  const orb = nearestOrb(state);
  let target = orb === null
    ? { x: FIELD.width / 2, y: FIELD.height * 0.6 }
    : { x: orb.x, y: orb.y + orb.fall * 0.35 };
  let flux = false;
  if (careful) {
    const rock = threateningRock(state);
    if (rock !== null) {
      const away = rock.x < ship.x ? 1 : -1;
      target = {
        x: Math.min(FIELD.width - SHIP.radius, Math.max(SHIP.radius, ship.x + away * 240)),
        y: ship.y,
      };
      const gap = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (gap < FLUX_RANGE + rock.radius) flux = true;
    }
  }
  return { keys: null, target, flux };
}

function simulate(world, seconds, careful, stopOn) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, autopilot(world.state, careful), false);
    if ((events & stopOn) !== 0) return events;
    if ((events & EVENT_OVER) !== 0) return events;
  }
  return 0;
}

/**
 * Set `world` to the named scene (start, play, clear or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, PLAY_SECONDS, true, 0);
    // Freeze the frame with Flux held: the violet bend and the half-drained bar show.
    world.state.fluxActive = true;
    world.state.energy = 52;
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'clear') {
    const events = simulate(world, CLEAR_LIMIT_SECONDS, true, EVENT_WAVE_CLEAR);
    if ((events & EVENT_WAVE_CLEAR) === 0) return { screen: SCREEN_PLAY, best: world.state.score };
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS, false, EVENT_OVER);
    const over = world.state.lives === 0;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    world.step(STEP, { keys: null, target: null, flux: false }, true);
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
