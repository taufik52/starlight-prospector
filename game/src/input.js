// Keyboard and mouse input for STARLIGHT PROSPECTOR.
// The game reads thrust from WASD or the arrow keys, and actions from keys
// and the mouse. The tracker keeps two things: what is held right now, and
// what was pressed since the last frame (so a tap is never missed).
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'scan',
  KeyE: 'dock',
  KeyF: 'buy',
  KeyR: 'rescue',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute',
  Enter: 'start',
};

/** Create an input tracker bound to `element` (the canvas). */
export function createInput(element) {
  const held = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, down: false, clicked: false };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    if (['up', 'down', 'left', 'right', 'scan'].includes(action)) event.preventDefault();
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action !== undefined) held.delete(action);
  }
  function onMouseMove(event) {
    const rect = element.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  element.addEventListener('mousemove', onMouseMove);
  element.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** True while the action key is held down. */
    isHeld(action) {
      return held.has(action);
    },
    /** True once, for the frame after the key went down. */
    wasPressed(action) {
      return pressed.has(action);
    },
    /** True once, for the frame after a mouse click. */
    mouseClicked() {
      return mouse.clicked;
    },
    mousePosition() {
      return { x: mouse.x, y: mouse.y };
    },
    /** Thrust vector from the held movement keys, normalised. */
    thrustVector() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    /** Clear the one-frame presses. Call once per frame, after the update. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
