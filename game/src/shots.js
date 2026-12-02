// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh grid with the autopilot steering, so the frame is what a short
// race really looks like and the same seed always gives the same frame.
import { PHASE_COUNTDOWN, PHASE_RACE, PHASE_DONE, autopilot, resetToGrid, startRace, step } from './world.js';

const STEP = 1 / 60;
const PLAY_TARGET_LAP = 2;      // the play shot is taken on lap 2
const PLAY_TARGET_ALONG = 0.55; // a little past halfway around the loop
const MAX_STEPS = 60 * 240;     // 4 simulated minutes at most

function runAutopilot(world, stopWhen) {
  for (let i = 0; i < MAX_STEPS; i += 1) {
    if (world.phase === PHASE_DONE) break;
    if (stopWhen(world)) break;
    step(world, STEP, autopilot(world));
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetToGrid(world);
  if (name !== 'play' && name !== 'end') {
    // Title screen: the kart sits on the grid under the how-to-play panel.
    world.phase = 'title';
    return { screen: 'title' };
  }
  startRace(world);
  // Drive through the countdown, then race on autopilot.
  for (let i = 0; i < 60 * 4 && world.phase === PHASE_COUNTDOWN; i += 1) {
    step(world, STEP, { up: false, down: false, left: false, right: false });
  }
  if (name === 'play') {
    runAutopilot(world, (w) => w.phase === PHASE_RACE && w.lap === PLAY_TARGET_LAP
      && w.along / w.track.length >= PLAY_TARGET_ALONG);
    return { screen: 'play' };
  }
  runAutopilot(world, (w) => w.phase === PHASE_DONE);
  return { screen: 'done' };
}

export { PHASE_COUNTDOWN, PHASE_RACE, PHASE_DONE };
