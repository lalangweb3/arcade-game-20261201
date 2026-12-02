// LUMEN DRIFT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many waves the run has, and how many light orbs each wave asks for. */
export const WAVES = 5;
export const ORBS_PER_WAVE = 12;
export const TOTAL_ORBS = WAVES * ORBS_PER_WAVE;

export const SHIP = {
  radius: 16,
  speed: 540,
  accel: 4200,
  drag: 6.5,
  invulnerable: 1.6,
};

export const LIVES = 3;

export const ORB = {
  radius: 11,
  fallMin: 46,
  fallMax: 78,
  sway: 34,
  spawnInterval: 0.85,
  points: 10,
};

export const ROCK = {
  minRadius: 15,
  maxRadius: 34,
  fallMin: 95,
  fallMax: 175,
  fallPerWave: 26,
  intervalStart: 0.95,
  intervalPerWave: 0.12,
  intervalMin: 0.34,
  nearMiss: 48,
  nearMissPoints: 5,
};

/** Flux slow-mo: hold to bend time. It drains while held and refills while released. */
export const FLUX = {
  timeScale: 0.35,
  shipScale: 0.9,
  drainPerSecond: 30,
  regenPerSecond: 16,
  minToStart: 12,
  fluxBonus: 5,
};

/** A combo chain survives this long without a collect; every 4 in a row raises the multiplier. */
export const COMBO = { window: 4, perStep: 4, maxMultiplier: 5 };

/** Points for clearing a wave, times the wave number. */
export const WAVE_CLEAR_BONUS = 100;

/** Seconds a wave-clear banner stays on screen. */
export const BANNER_SECONDS = 2.6;

export const PALETTE = {
  backdrop: '#050816',
  deep: '#0a1030',
  nebulaA: '#131b4d',
  nebulaB: '#2b1055',
  star: '#dfe9ff',
  ship: '#37e6ff',
  shipCore: '#eafcff',
  orb: '#ffd34d',
  orbGlow: '#ff9d00',
  rock: '#ff4d7e',
  rockDark: '#8f1d4d',
  flux: '#b26bff',
  panel: '#0d1533',
  text: '#f2f6ff',
  muted: '#93a4d6',
  danger: '#ff5d73',
};

export const FONT = '"Avenir Next", system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-drift.best';
