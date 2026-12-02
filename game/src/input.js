// Keyboard and pointer input. Held keys give a steering direction; the pointer steers
// the ship toward itself when it has moved recently; one-shot presses (start, restart,
// pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Flux slow-mo is held: Space, the right
// mouse button, or a finger held on the on-screen FLUX pad.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const FLUX_KEYS = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

/** How long, in seconds, the ship keeps steering toward a pointer that stopped moving. */
const POINTER_FRESH = 2.5;

export function createInput(target, toLogical) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let fluxKey = false;
  let fluxPointer = false;
  let actions = 0;
  let pointer = null;
  let pointerAge = Infinity;

  function steer(dx, dy) {
    pointer = { x: dx, y: dy };
    pointerAge = 0;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (FLUX_KEYS.has(event.code)) {
      fluxKey = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (FLUX_KEYS.has(event.code)) fluxKey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = down = left = right = fluxKey = fluxPointer = false;
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());
  target.addEventListener('pointermove', (event) => {
    const at = toLogical(event.clientX, event.clientY);
    steer(at.x, at.y);
  });
  target.addEventListener('pointerdown', (event) => {
    const at = toLogical(event.clientX, event.clientY);
    steer(at.x, at.y);
    if (event.button === 2) fluxPointer = true;
    else if (!event.repeat) actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 2) fluxPointer = false;
  });

  return {
    /** Steering -1..1 on each axis from the held keys, or null when no key is held. */
    keys() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      return x === 0 && y === 0 ? null : { x, y };
    },

    /** The pointer's logical position while it is fresh, else null. */
    pointerTarget() {
      return pointer !== null && pointerAge <= POINTER_FRESH ? pointer : null;
    },

    /** Flux is held by Space or by the right mouse button. */
    fluxHeld() {
      return fluxKey || fluxPointer;
    },

    /** Advance the pointer's age; the loop calls this once a frame. */
    agePointer(dt) {
      pointerAge += dt;
    },

    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
