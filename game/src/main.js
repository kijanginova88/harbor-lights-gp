// Boot: read ?shot= and ?seed=, wire input, and run the loop. With ?shot= the
// game stages one deterministic scene and renders it once (no animation loop),
// which is how the screenshots are taken; without it, it plays live.
import { VIEW } from './config.js';
import { makeWorld, step, PHASE_TITLE, PHASE_RACE } from './world.js';
import { render } from './render.js';
import { makeInput, attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = makeWorld(seed);
const input = makeInput();
let started = false;

attachInput(input, canvas, world, () => { started = true; });

if (shot) {
  stageShot(shot, world);
  render(ctx, world);
  document.title = `Harbor Lights GP — shot ${shot}`;
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1; // tab was in the background: don't jump the race
    if (input.paused) {
      render(ctx, world);
      return;
    }
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      if (world.phase === PHASE_RACE || world.phase === 'countdown') step(world, STEP, input);
    }
    render(ctx, world);
  }
  requestAnimationFrame(frame);
}

export { world, started, VIEW };
