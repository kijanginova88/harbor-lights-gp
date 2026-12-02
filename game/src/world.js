// Race state and the step function: car physics, checkpoints, laps, timing.
// Phases: 'title' -> 'countdown' -> 'race' -> 'done'. The world never reads the
// clock: step(dt, input) advances it, so screenshots can stage it deterministically.
import { CAR, LAPS, RACE } from './config.js';
import { buildTrack, nearestOnTrack, pointAhead } from './track.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_DONE = 'done';

const SECTORS = 4; // checkpoints: the car must pass each quarter of the loop, in order.

export function makeWorld(seed) {
  const track = buildTrack();
  const start = track.samples[0];
  const world = {
    track,
    seed,
    phase: PHASE_TITLE,
    countdown: 0,
    time: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    totalTime: null,
    rank: null,
    car: {
      x: start.x, y: start.y, angle: start.angle,
      vx: 0, vy: 0, speed: 0, offTrack: false,
    },
    lap: 1,
    sector: 0,
    along: 0,
    lastAlong: 0,
    progress: 0, // laps completed + fraction of the current lap, for the HUD bar
  };
  return world;
}

export function resetToGrid(world) {
  const start = world.track.samples[0];
  world.car.x = start.x;
  world.car.y = start.y;
  world.car.angle = start.angle;
  world.car.vx = 0;
  world.car.vy = 0;
  world.car.speed = 0;
  world.car.offTrack = false;
  world.lap = 1;
  world.sector = 0;
  world.along = 0;
  world.lastAlong = 0;
  world.progress = 0;
  world.time = 0;
  world.lapStart = 0;
  world.lapTimes = [];
  world.bestLap = null;
  world.totalTime = null;
  world.rank = null;
}

export function startRace(world) {
  resetToGrid(world);
  world.phase = PHASE_COUNTDOWN;
  world.countdown = RACE.countdownBeat * 3;
}

function rankFor(totalSeconds) {
  if (totalSeconds <= RACE.rankS) return 'S';
  if (totalSeconds <= RACE.rankA) return 'A';
  if (totalSeconds <= RACE.rankB) return 'B';
  return 'C';
}

function finishRace(world) {
  world.phase = PHASE_DONE;
  world.totalTime = world.time;
  world.rank = rankFor(world.totalTime);
}

/** One physics + race-logic step. input: {up, down, left, right} booleans. */
export function step(world, dt, input) {
  if (world.phase === PHASE_TITLE || world.phase === PHASE_DONE) return;
  if (world.phase === PHASE_COUNTDOWN) {
    world.countdown -= dt;
    if (world.countdown <= 0) {
      world.phase = PHASE_RACE;
      world.time = 0;
      world.lapStart = 0;
    }
    return;
  }

  const car = world.car;
  const track = world.track;
  const near = nearestOnTrack(track, car.x, car.y);
  car.offTrack = near.dist > track.halfWidth + 6;

  // Steering: less lock at speed, so the car stays controllable on the straight.
  const speedAbs = Math.hypot(car.vx, car.vy);
  const steerAuthority = Math.max(0.35, 1 - speedAbs / (CAR.topSpeed * 1.6));
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const turning = steer !== 0 && speedAbs > 20;
  if (turning) {
    const dir = car.speed >= 0 ? 1 : -1;
    car.angle += steer * CAR.steerRate * steerAuthority * dir * dt;
  }

  // Longitudinal force along the heading.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let forward = car.vx * fx + car.vy * fy;
  if (input.up) forward += CAR.accel * dt;
  if (input.down) forward -= (forward > 0 ? CAR.brake : CAR.accel * 0.6) * dt;
  const top = car.offTrack ? CAR.offTrackTop : CAR.topSpeed;
  if (forward > top) forward = top;
  if (forward < -CAR.reverseMax) forward = -CAR.reverseMax;
  if (!input.up && !input.down) forward *= Math.max(0, 1 - 0.6 * dt); // coast

  // Drift: velocity eases toward the heading instead of snapping to it.
  const grip = car.offTrack ? CAR.grip * 0.45 : CAR.grip;
  const k = Math.min(1, grip * dt);
  const lateralX = car.vx - forward * fx;
  const lateralY = car.vy - forward * fy;
  car.vx = forward * fx + lateralX * (1 - k);
  car.vy = forward * fy + lateralY * (1 - k);
  if (car.offTrack) {
    car.vx *= Math.max(0, 1 - CAR.offTrackDrag * dt);
    car.vy *= Math.max(0, 1 - CAR.offTrackDrag * dt);
  }
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Keep the car inside the verge: push it back onto the track and scrub speed.
  const after = nearestOnTrack(track, car.x, car.y);
  if (after.dist > track.halfWidth + 34) {
    car.x = after.x + ((car.x - after.x) / after.dist) * (track.halfWidth + 34);
    car.y = after.y + ((car.y - after.y) / after.dist) * (track.halfWidth + 34);
    car.vx *= 0.4;
    car.vy *= 0.4;
  }

  // Progress, sectors and laps. along wraps at the start line; a lap only counts
  // when every sector was passed in order since the last crossing.
  world.lastAlong = world.along;
  world.along = after.along;
  const crossed = world.lastAlong > track.length * 0.75 && world.along < track.length * 0.25;
  const sectorSize = track.length / SECTORS;
  const sectorNow = Math.min(SECTORS - 1, Math.floor(world.along / sectorSize));
  // Remember the sector before this step: crossing the line resets it to 0,
  // and the lap only counts when every sector was passed before the crossing.
  const sectorBefore = world.sector;
  if (sectorNow === (world.sector + 1) % SECTORS) world.sector = sectorNow;
  world.time += dt;
  world.progress = (world.lap - 1) + world.along / track.length;

  if (crossed && sectorBefore === SECTORS - 1) {
    const lapTime = world.time - world.lapStart;
    world.lapTimes.push(lapTime);
    if (world.bestLap === null || lapTime < world.bestLap) world.bestLap = lapTime;
    world.lapStart = world.time;
    world.sector = 0;
    if (world.lap >= LAPS) {
      finishRace(world);
    } else {
      world.lap += 1;
    }
  }
}

/**
 * The screenshot autopilot: pure pursuit of a point ahead on the centreline,
 * braking for sharp bends. Returns the same input shape step() takes.
 */
export function autopilot(world) {
  const car = world.car;
  const look = 90 + car.speed * 0.22;
  const target = pointAhead(world.track, world.along, look);
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Brake when the bend ahead is sharp: compare the heading now with the
  // heading further ahead.
  const far = pointAhead(world.track, world.along, look + 130);
  let bend = far.angle - target.angle;
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;
  return {
    up: Math.abs(diff) < 1.2,
    down: Math.abs(bend) > 0.55 && car.speed > 260,
    left: diff < -0.06,
    right: diff > 0.06,
  };
}

/** Format seconds as M:SS.t for the HUD and the results panel. */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
