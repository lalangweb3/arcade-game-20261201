// LUMEN DRIFT — keyboard, mouse and touch input for the browser.
// The simulation never sees events, only the snapshot readInput returns.
export function createControls(canvas) {
  const keys = new Set();
  const pointer = { x: 640, y: 360, down: false, rightDown: false, seen: false };
  const taps = { enter: false, restart: false, click: false };

  function toArena(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 1280,
      y: ((clientY - rect.top) / rect.height) * 720,
    };
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if (k === " " || k.startsWith("arrow")) e.preventDefault();
    if (k === "enter") taps.enter = true;
    if (k === "r") taps.restart = true;
    keys.add(k);
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  function onMouseMove(e) {
    const p = toArena(e.clientX, e.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.seen = true;
  }

  function onMouseDown(e) {
    const p = toArena(e.clientX, e.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.seen = true;
    if (e.button === 2) pointer.rightDown = true;
    if (e.button === 0) {
      pointer.down = true;
      taps.click = true;
    }
  }

  function onMouseUp(e) {
    if (e.button === 2) pointer.rightDown = false;
    if (e.button === 0) pointer.down = false;
  }

  function onTouchStart(e) {
    e.preventDefault();
    const t = e.changedTouches[0];
    const p = toArena(t.clientX, t.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    pointer.seen = true;
    taps.click = true;
  }

  function onTouchMove(e) {
    e.preventDefault();
    const t = e.changedTouches[0];
    const p = toArena(t.clientX, t.clientY);
    pointer.x = p.x;
    pointer.y = p.y;
  }

  function onTouchEnd(e) {
    e.preventDefault();
    pointer.down = false;
  }

  function onBlur() {
    keys.clear();
    pointer.down = false;
    pointer.rightDown = false;
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  canvas.addEventListener("touchstart", onTouchStart, { passive: false });
  canvas.addEventListener("touchmove", onTouchMove, { passive: false });
  canvas.addEventListener("touchend", onTouchEnd, { passive: false });
  canvas.addEventListener("contextmenu", onContextMenu);

  return { keys, pointer, taps };
}

export function readInput(controls) {
  const k = controls.keys;
  let x = 0;
  let y = 0;
  if (k.has("a") || k.has("arrowleft")) x -= 1;
  if (k.has("d") || k.has("arrowright")) x += 1;
  if (k.has("w") || k.has("arrowup")) y -= 1;
  if (k.has("s") || k.has("arrowdown")) y += 1;
  if (x !== 0 && y !== 0) {
    x *= 0.7071;
    y *= 0.7071;
  }
  const pointer = controls.pointer.down && controls.pointer.seen
    ? { x: controls.pointer.x, y: controls.pointer.y }
    : null;
  const flux = k.has(" ") || controls.pointer.rightDown;
  return { x, y, pointer, flux };
}

export function consumeTaps(controls) {
  const out = {
    enter: controls.taps.enter,
    restart: controls.taps.restart,
    click: controls.taps.click,
  };
  controls.taps.enter = false;
  controls.taps.restart = false;
  controls.taps.click = false;
  return out;
}
