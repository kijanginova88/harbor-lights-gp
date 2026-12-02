// The circuit as a dense polyline, plus the queries the car and the renderer need:
// nearest sample to a point, progress along the loop, and the track's edges.
import { TRACK_POINTS, TRACK_HALF_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the dense centreline: [{x, y, angle, dist}] with dist the metres along the loop. */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, angle: 0, dist: 0 });
    }
  }
  let total = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    if (i > 0) total += Math.hypot(a.x - samples[i - 1].x, a.y - samples[i - 1].y);
    a.dist = total;
  }
  const length = total + Math.hypot(
    samples[0].x - samples[samples.length - 1].x,
    samples[0].y - samples[samples.length - 1].y,
  );
  return { samples, length, halfWidth: TRACK_HALF_WIDTH };
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return { d: Math.hypot(px - cx, py - cy), cx, cy, t };
}

/**
 * Nearest point on the centreline to (x, y). Returns {index, dist, x, y, angle, along}
 * where along is the distance around the loop (0..length). Scans every sample: the
 * track is short (624 samples) and this runs once per step, which is fast enough.
 */
export function nearestOnTrack(track, x, y) {
  const { samples, length } = track;
  let best = null;
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    const hit = distToSegment(x, y, a.x, a.y, b.x, b.y);
    if (best === null || hit.d < best.dist) {
      const along = (a.dist + hit.t * Math.hypot(b.x - a.x, b.y - a.y)) % length;
      best = { index: i, dist: hit.d, x: hit.cx, y: hit.cy, angle: a.angle, along };
    }
  }
  return best;
}

/** A point on the centreline `ahead` px past `along`, with its heading. */
export function pointAhead(track, along, ahead) {
  const { samples, length } = track;
  const target = (along + ahead) % length;
  let lo = 0;
  let hi = samples.length - 1;
  // Binary search on the monotone dist field (samples are in loop order).
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].dist < target) lo = mid + 1;
    else hi = mid;
  }
  const s = samples[Math.max(0, lo - 1)];
  return { x: s.x, y: s.y, angle: s.angle };
}

/** True when the car is off the asphalt (beyond the half width plus a small kerb). */
export function isOffTrack(track, x, y) {
  return nearestOnTrack(track, x, y).dist > track.halfWidth + 6;
}
