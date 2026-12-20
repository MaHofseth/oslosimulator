// What the map has to know about the junction at Storo (src/world/areas/storo/), and what OpenStreetMap says differently or not at all.

/** Ring 3 in its cutting and its tunnel. They lie below the streets of the same place, so they are kept apart from them: cars drive there, but nothing is painted or built along them on top. */
export const LOW = new Set([8127593, 27467426, 27467428, 27467430]);
/** Modelled by hand: Storogården, the shopping centre, and the office block at the bend of Vitaminveien. */
export const STORO = { way: [32608885, 32608981, 713001956], relation: [] };
/** Widths that OpenStreetMap has not: the ramps lie close beside the walls of the cutting. */
const WIDTHS = { 8127593: 9, 27467426: 9, 27467428: 9, 27467430: 9, 27467427: 9, 70287958: 9, 4243017: 5.6, 4243016: 7, 881130722: 7, 4252354: 7.5, 311606470: 5.6 };
/** Walls of the houses round the junction, after photographs, and heights over the ground after Kartverket where the map's are the heights above the sea or wrong. */
const WALLS = { 38732345: '#e6e4dc', 32609281: '#8a5a45', 32609292: '#96644b', 32609296: '#8f5d46', 146643321: '#a9744f', 38732356: '#c39a67', 38732378: '#c39a67', 249647676: '#55575a', 106970382: '#e9dfc6', 106970390: '#8fa0ab', 106970385: '#e3d3a6', 106970388: '#d8d2c4', 32608955: '#e9e9e4' };
const HEIGHTS = { 38732345: 30.5, 38732356: 33.5, 38732378: 32.5, 32608955: 10 };

export function storo(index) {
  const set = (id, tags) => { const w = index.get(`way/${id}`); if (w) w.tags = { ...w.tags, ...tags }; };
  for (const [id, w] of Object.entries(WIDTHS)) set(id, { width: `${w}` });
  for (const [id, c] of Object.entries(WALLS)) set(id, { 'building:colour': c });
  for (const [id, h] of Object.entries(HEIGHTS)) set(id, { height: `${h}` });
}

/**
 * Storo bru is a hump over the railway, and the survey's points have the rails on it up to 0.9 m lower than its road, as they were taken from the
 * ground beside it. The two tracks on the bridge, and only they, are raised by at most `RISE`, without a step or a bend at the ends, so that every
 * other track stays as it is. That leaves them up to 0.35 m under the true height, as more would be too steep between ends that do not move.
 */
const RISE = 0.65, BRIDGE = [2790, -2995, 2850, -2965];
export function hump(edges) {
  for (const e of edges) if (e.bridge && e.xz.every(([x, z]) => x > BRIDGE[0] && z > BRIDGE[1] && x < BRIDGE[2] && z < BRIDGE[3])) e.y = e.y.map((y, i) => Math.round((y + RISE * Math.sin((Math.PI * i) / (e.y.length - 1)) ** 2) * 100) / 100);
}
