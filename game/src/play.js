// LUMEN DRIFT — browser bootstrap: the loop, the screen and the speakers.
// The loop steps the field at a fixed 1/60s and blits renderPicture's
// pixel buffer onto the canvas with putImageData.
import { createField, resetField, updateField } from "./field.js";
import { renderPicture } from "./picture.js";
import { consumeTaps, createControls, readInput } from "./controls.js";
import { createSound } from "./sound.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const image = ctx.createImageData(1280, 720);

const seed = (Date.now() % 2147483647) || 20261201;
const field = createField(seed);
try {
  const saved = window.localStorage.getItem("lumen-drift-best");
  if (saved) field.best = parseInt(saved, 10) || 0;
} catch (err) {
  field.best = 0;
}

const controls = createControls(canvas);
const sound = createSound();

function saveBest() {
  try {
    window.localStorage.setItem("lumen-drift-best", String(field.best));
  } catch (err) {
    // Best score is a nicety; a blocked store never stops the game.
  }
}

let prevMode = field.mode;
let prevLives = field.lives;
let prevScore = field.score;
let prevNearMiss = field.stats.nearMiss;
let prevCombo = field.combo;
let endAt = -10;
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  acc += elapsed;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    acc -= STEP;
    steps += 1;
    tick();
  }
  const buf = renderPicture(field);
  image.data.set(buf.data);
  ctx.putImageData(image, 0, 0);
}

function tick() {
  const taps = consumeTaps(controls);
  if (taps.enter || taps.click) sound.unlock();
  if (field.mode === "title") {
    if (taps.enter || taps.click) {
      sound.unlock();
      resetField(field);
    } else {
      updateField(field, { x: 0, y: 0, pointer: null, flux: false }, STEP);
    }
  } else if (field.mode === "play") {
    updateField(field, readInput(controls), STEP);
  } else if (field.mode === "clear") {
    updateField(field, { x: 0, y: 0, pointer: null, flux: false }, STEP);
  } else if (field.mode === "over" || field.mode === "win") {
    updateField(field, { x: 0, y: 0, pointer: null, flux: false }, STEP);
    if (prevMode !== "over" && prevMode !== "win") endAt = field.time;
    if (field.time - endAt > 0.6 && (taps.restart || taps.enter || taps.click)) {
      sound.unlock();
      resetField(field);
    }
  }
  if (field.mode === "play" && prevMode !== "play") {
    // Fresh run started.
  }
  if (field.mode === "clear" && prevMode === "play") sound.clear();
  if (field.mode === "win" && prevMode !== "win") {
    sound.win();
    saveBest();
  }
  if (field.mode === "over" && prevMode !== "over") {
    sound.gameOver();
    saveBest();
  }
  if (field.lives < prevLives) sound.hit();
  if (field.score > prevScore && field.combo !== prevCombo) sound.collect(field.combo);
  if (field.stats.nearMiss > prevNearMiss) sound.nearMiss();
  prevMode = field.mode;
  prevLives = field.lives;
  prevScore = field.score;
  prevNearMiss = field.stats.nearMiss;
  prevCombo = field.combo;
}

requestAnimationFrame(frame);
