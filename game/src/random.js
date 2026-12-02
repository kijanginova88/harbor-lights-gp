// A tiny seeded RNG (mulberry32) so track decorations and screenshot scenes are
// identical on every load with the same seed. No Math.random anywhere in the game.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic pick of an integer in [0, n). */
export function pickInt(rng, n) {
  return Math.floor(rng() * n);
}
