// Harbor Lights GP — track layout, car tuning and palette. One clear job: constants.
export const VIEW = { width: 1280, height: 800 };

// The circuit: control points of a closed loop, smoothed with Catmull-Rom in track.js.
// A harbour-side loop: long back straight, a hairpin at the docks, an S through the
// container yard, then a sweeping curve home past the lighthouse.
export const TRACK_POINTS = [
  [250, 210], [470, 155], [740, 150], [990, 185], [1120, 300],
  [1105, 500], [985, 640], [790, 685], [610, 630], [470, 690],
  [270, 665], [160, 520], [150, 330],
];
export const TRACK_HALF_WIDTH = 56;
export const LAPS = 3;

// Car tuning: px, px/s, px/s^2, radians. A light kart that drifts a little.
export const CAR = {
  length: 36,
  width: 20,
  accel: 460,
  brake: 760,
  reverseMax: 170,
  topSpeed: 540,
  grip: 6.5,        // how fast velocity aligns with heading (lower = more drift)
  steerRate: 2.9,   // rad/s at full lock, scaled down with speed
  offTrackDrag: 2.6,
  offTrackTop: 210,
};

// Race timing: countdown beats, and the rank cutoffs (total time, seconds) for 3 laps.
export const RACE = {
  countdownBeat: 0.75,
  rankS: 36,
  rankA: 45,
  rankB: 60,
};

export const COLORS = {
  grass: '#1d5c33',
  grassDark: '#17492a',
  asphalt: '#33373d',
  asphaltEdge: '#e8e8e8',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2ede2',
  line: '#f5c542',
  hud: '#0d1526',
  hudText: '#f2f5ff',
  accent: '#ffd23d',
  carBody: '#ff5a3c',
  carDark: '#c22f1c',
  carGlass: '#bfe6ff',
  title: '#ffd23d',
  panel: 'rgba(8, 14, 30, 0.88)',
};
