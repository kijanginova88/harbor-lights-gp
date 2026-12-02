// Everything the player sees: the harbour circuit, the kart, the HUD and the screens.
// All drawing is plain Canvas 2D, no images, so the game needs no network at all.
import { VIEW, COLORS, LAPS, RACE } from './config.js';
import { PHASE_TITLE, PHASE_COUNTDOWN, PHASE_RACE, PHASE_DONE, formatTime } from './world.js';
import { makeRng } from './random.js';

export const START_BUTTON = { x: 490, y: 560, w: 300, h: 64 };
const RACE_AGAIN_BUTTON = { x: 490, y: 636, w: 300, h: 56 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Track curvature per sample, used to paint red/white kerbs on the bends. */
function curvatureAt(samples, i) {
  const a = samples[(i - 2 + samples.length) % samples.length];
  const b = samples[(i + 2) % samples.length];
  let d = b.angle - a.angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function drawGrass(ctx, world) {
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const rng = makeRng(world.seed * 7919 + 13);
  // Mown stripes across the infield, then trees and containers kept off the asphalt.
  ctx.fillStyle = COLORS.grassDark;
  for (let y = 0; y < VIEW.height; y += 80) {
    if ((y / 80) % 2 === 0) ctx.fillRect(0, y, VIEW.width, 40);
  }
  for (let i = 0; i < 46; i += 1) {
    const x = 40 + rng() * (VIEW.width - 80);
    const y = 40 + rng() * (VIEW.height - 80);
    if (world.track && nearestDist(world, x, y) < 130) continue;
    if (rng() < 0.55) {
      ctx.fillStyle = '#0f3d1e';
      ctx.beginPath(); ctx.arc(x, y, 13 + rng() * 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a7a3e';
      ctx.beginPath(); ctx.arc(x - 3, y - 3, 9 + rng() * 6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = ['#b3541e', '#2e6fb0', '#c9a227', '#7a4a9e'][Math.floor(rng() * 4)];
      ctx.fillRect(x - 14, y - 8, 28, 16);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeRect(x - 14, y - 8, 28, 16);
    }
  }
  // The lighthouse on the headland, top right of the loop.
  ctx.fillStyle = '#e8e2d2';
  ctx.fillRect(1152, 96, 18, 52);
  ctx.fillStyle = '#d43d2a';
  ctx.fillRect(1152, 96, 18, 12);
  ctx.fillStyle = '#ffd23d';
  ctx.beginPath(); ctx.arc(1161, 92, 7, 0, Math.PI * 2); ctx.fill();
}

// Distance from a point to the centreline, for keeping decorations off the road.
function nearestDist(world, x, y) {
  let best = Infinity;
  const { samples } = world.track;
  for (let i = 0; i < samples.length; i += 4) {
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

function strokeCentreline(ctx, track, width, color) {
  const { samples } = track;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
  ctx.stroke();
}

function drawTrack(ctx, world) {
  const { track } = world;
  const { samples } = track;
  // Kerb base, then asphalt, then the pale edge lines.
  strokeCentreline(ctx, track, track.halfWidth * 2 + 14, COLORS.kerbWhite);
  strokeCentreline(ctx, track, track.halfWidth * 2, COLORS.asphalt);
  // Red/white kerb blocks on the bends, on both edges.
  for (let i = 0; i < samples.length; i += 6) {
    if (curvatureAt(samples, i) < 0.055) continue;
    const s = samples[i];
    const nx = Math.cos(s.angle + Math.PI / 2);
    const ny = Math.sin(s.angle + Math.PI / 2);
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? COLORS.kerbRed : COLORS.kerbWhite;
    for (const side of [-1, 1]) {
      const cx = s.x + nx * side * (track.halfWidth + 4);
      const cy = s.y + ny * side * (track.halfWidth + 4);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(232,232,232,0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Start/finish: a checkered band across the road at the start line.
  const s0 = samples[0];
  const nx = Math.cos(s0.angle + Math.PI / 2);
  const ny = Math.sin(s0.angle + Math.PI / 2);
  const cell = 14;
  for (let row = -2; row < 2; row += 1) {
    for (let col = 0; col < Math.floor((track.halfWidth * 2) / cell); col += 1) {
      const across = -track.halfWidth + col * cell;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.save();
      ctx.translate(s0.x + nx * across + Math.cos(s0.angle) * row * cell, s0.y + ny * across + Math.sin(s0.angle) * row * cell);
      ctx.rotate(s0.angle);
      ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow, body, nose stripe, cockpit, spoiler, wheels.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -17, -8, 36, 20, 6);
  ctx.fill();
  ctx.fillStyle = COLORS.carBody;
  roundRect(ctx, -19, -10, 38, 20, 6);
  ctx.fill();
  ctx.fillStyle = COLORS.carDark;
  ctx.fillRect(-19, -10, 6, 20);
  ctx.fillStyle = COLORS.carGlass;
  roundRect(ctx, -4, -7, 12, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#f2f5ff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('7', 2, 0);
  ctx.fillStyle = '#1c1c22';
  ctx.fillRect(-21, -13, 8, 4);
  ctx.fillRect(-21, 9, 8, 4);
  ctx.fillRect(13, -13, 8, 4);
  ctx.fillRect(13, 9, 8, 4);
  ctx.restore();
}

function drawHud(ctx, world) {
  const car = world.car;
  const kmh = Math.round(car.speed * 0.55);
  ctx.fillStyle = COLORS.hud;
  roundRect(ctx, 16, 14, 1248, 58, 10);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`LAP ${Math.min(world.lap, LAPS)}/${LAPS}`, 36, 44);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${kmh} km/h`, 250, 44);
  ctx.font = '20px sans-serif';
  const lapShown = world.phase === PHASE_DONE
    ? (world.lapTimes.length > 0 ? world.lapTimes[world.lapTimes.length - 1] : 0)
    : (world.phase === PHASE_RACE ? world.time - world.lapStart : 0);
  ctx.fillText(`LAP ${formatTime(lapShown)}`, 480, 44);
  ctx.fillText(`BEST ${formatTime(world.bestLap)}`, 700, 44);
  ctx.fillText(`TOTAL ${formatTime(world.time)}`, 920, 44);
  if (car.offTrack && world.phase === PHASE_RACE) {
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('OFF TRACK — SLOW!', 1080, 44);
  }
  // Lap progress bar.
  const barX = 36;
  const barY = 742;
  const barW = 1208;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, barX, barY, barW, 14, 7);
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  const frac = Math.min(1, world.progress / LAPS);
  roundRect(ctx, barX, barY, Math.max(14, barW * frac), 14, 7);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RACE PROGRESS', barX, barY - 12);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(5, 10, 24, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('HARBOR LIGHTS GP', VIEW.width / 2, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = '28px sans-serif';
  ctx.fillText('A tiny top-down racer around the docks — 3 laps, beat the clock.', VIEW.width / 2, 220);
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, 290, 260, 700, 260, 14);
  ctx.fill();
  ctx.fillStyle = '#e8ecff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    'HOW TO PLAY',
    '↑ / W — accelerate      ↓ / S — brake & reverse',
    '← → / A D — steer (the kart drifts a little)',
    'Stay on the asphalt: the grass and the verge slow you down.',
    'Pass every quarter of the track, then cross the chequered',
    'line to count the lap. 3 laps — your rank is your total time.',
    'R — restart          P — pause          Click START or press Enter.',
  ];
  lines.forEach((line, i) => {
    ctx.font = i === 0 ? 'bold 22px sans-serif' : '19px sans-serif';
    ctx.fillStyle = i === 0 ? COLORS.accent : '#e8ecff';
    ctx.fillText(line, 320, 296 + i * 30);
  });
  ctx.fillStyle = COLORS.accent;
  roundRect(ctx, START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1a1200';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START RACE', VIEW.width / 2, START_BUTTON.y + 42);
  ctx.fillStyle = '#9fb0d8';
  ctx.font = '16px sans-serif';
  ctx.fillText('No install, no network — just this page and your keyboard.', VIEW.width / 2, 668);
}

function drawCountdown(ctx, world) {
  const beat = Math.ceil(world.countdown / RACE.countdownBeat);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5, 10, 24, 0.35)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 150px sans-serif';
  ctx.fillText(beat > 0 ? String(beat) : 'GO!', VIEW.width / 2, VIEW.height / 2 + 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText('Hold ↑ to launch — the clock starts on GO', VIEW.width / 2, VIEW.height / 2 + 110);
}

function drawResults(ctx, world) {
  ctx.fillStyle = 'rgba(5, 10, 24, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, 340, 130, 600, 470, 16);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('RACE COMPLETE', VIEW.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px sans-serif';
  ctx.fillText(`RANK ${world.rank}`, VIEW.width / 2, 300);
  ctx.font = '24px sans-serif';
  ctx.fillText(`TOTAL TIME  ${formatTime(world.totalTime)}`, VIEW.width / 2, 360);
  ctx.fillText(`BEST LAP  ${formatTime(world.bestLap)}`, VIEW.width / 2, 398);
  world.lapTimes.forEach((t, i) => {
    ctx.fillStyle = '#c8d2ea';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Lap ${i + 1}:  ${formatTime(t)}`, VIEW.width / 2, 440 + i * 28);
  });
  ctx.fillStyle = COLORS.accent;
  roundRect(ctx, RACE_AGAIN_BUTTON.x, RACE_AGAIN_BUTTON.y, RACE_AGAIN_BUTTON.w, RACE_AGAIN_BUTTON.h, 10);
  ctx.fill();
  ctx.fillStyle = '#1a1200';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('RACE AGAIN (R)', VIEW.width / 2, RACE_AGAIN_BUTTON.y + 37);
}

/** Draw one frame for the current phase. */
export function render(ctx, world) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGrass(ctx, world);
  drawTrack(ctx, world);
  drawCar(ctx, world.car);
  if (world.phase === PHASE_RACE || world.phase === PHASE_DONE || world.phase === PHASE_COUNTDOWN) {
    drawHud(ctx, world);
  }
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE_COUNTDOWN) drawCountdown(ctx, world);
  if (world.phase === PHASE_DONE) drawResults(ctx, world);
}

export { RACE_AGAIN_BUTTON };
