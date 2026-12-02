// Keyboard and mouse input. Keys are tracked as a held set; clicks are resolved
// against the buttons the renderer draws (title START, results RACE AGAIN).
import { START_BUTTON, RACE_AGAIN_BUTTON } from './render.js';
import { PHASE_TITLE, PHASE_DONE, startRace, resetToGrid } from './world.js';

export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    paused: false,
    pressed: new Set(), // keys pressed since the last consume
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(input, canvas, world, onPhaseChange) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const dir = KEYMAP[event.code];
    if (dir) {
      input[dir] = true;
      event.preventDefault();
    }
    input.pressed.add(event.code);
    if (event.code === 'Enter' && world.phase === PHASE_TITLE) {
      startRace(world);
      onPhaseChange();
    }
    if (event.code === 'KeyR' && (world.phase === PHASE_DONE || world.phase === PHASE_TITLE)) {
      startRace(world);
      onPhaseChange();
    }
    if (event.code === 'KeyP') input.paused = !input.paused;
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEYMAP[event.code];
    if (dir) input[dir] = false;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    if (world.phase === PHASE_TITLE && inside(START_BUTTON)) {
      startRace(world);
      onPhaseChange();
    } else if (world.phase === PHASE_DONE && inside(RACE_AGAIN_BUTTON)) {
      startRace(world);
      onPhaseChange();
    }
  });
  // Keep the kart still when the tab loses focus mid-race.
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
  });
}

/** Read and clear the pressed set (for one-shot keys the loop consumes). */
export function consumePressed(input) {
  const pressed = input.pressed;
  input.pressed = new Set();
  return pressed;
}

export { resetToGrid };
