// Keyboard and mouse, read once per frame. The game is fully playable
// with keyboard alone (W/A/D/S + Space + J), with mouse alone (aim, hold
// to thrust, laser auto-fires at what you face), or with both.
export const ACTION_SCAN = 1;
export const ACTION_FIRE = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;
export const ACTION_ANY = 16;

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  const mouse = { x: 0, y: 0, down: false, moved: false };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key.toLowerCase() === 'e') actions.bits |= ACTION_SCAN;
    if (event.key.toLowerCase() === 'j') actions.bits |= ACTION_FIRE;
    if (event.key.toLowerCase() === 'p') actions.bits |= ACTION_PAUSE;
    if (event.key.toLowerCase() === 'r') actions.bits |= ACTION_RESTART;
    actions.bits |= ACTION_ANY;
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.moved = true;
  }
  function onMouseDown(event) {
    if (event.button === 0) mouse.down = true;
    actions.bits |= ACTION_ANY;
  }
  function onMouseUp(event) {
    if (event.button === 0) mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    mouse,
    // -1 left, 0 none, 1 right, from keys. Mouse aim is read separately.
    turn() {
      const left = keys.has('a') || keys.has('arrowleft') ? 1 : 0;
      const right = keys.has('d') || keys.has('arrowright') ? 1 : 0;
      return right - left;
    },
    thrust() {
      return keys.has('w') || keys.has('arrowup') || mouse.down;
    },
    retro() {
      return keys.has('s') || keys.has('arrowdown');
    },
    // Held down, not one-shot: the laser fires while J is held.
    firing() {
      return keys.has('j');
    },
    // One-shot actions since the last take, then cleared.
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
  };
}
