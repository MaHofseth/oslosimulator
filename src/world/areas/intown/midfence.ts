/**
 * The fence of wire mesh between line 12's tracks in Kirkeveien, from Frogner plass to Frogner stadion, with openings at the crossings and at the
 * stop by Vigelandsparken. Where it begins and ends is from OpenStreetMap (ways 415270735 to 415270739); its looks, and that it stands on the
 * side of the trees where the trams come from Majorstuen, are from photographs. No graphics here but numbers: intown.ts draws it.
 */
import type { NetworkData } from '../../../map';

/** Ends of the five runs, x and z, on the way to Majorstuen. */
export const RUNS: readonly (readonly [x0: number, z0: number, x1: number, z1: number])[] = [
  [-1273.9, -487.2, -1232.4, -534.9], [-1214.8, -555.5, -1179.8, -595.4], [-1174.1, -601.8, -1152.7, -626.9], [-1074.9, -715.1, -979.9, -823], [-976.7, -826.7, -898.2, -922.9],
];
/** Height, metres from post to post, how far beside the line of the trees, and the least room to a tram that stands on either track. */
export const HIGH = 1.12, POST = 2.5, BESIDE = 0.3, ROOM = 0.4;
const TRAM = 1.325, REACH = 6;

/** Where a line across the tracks at a place meets the nearest track on either side, in metres to the left (below 0) and to the right. */
function across(near: readonly number[], x: number, z: number, nx: number, nz: number): [left: number, right: number] {
  let left = -Infinity, right = Infinity;
  for (let i = 0; i < near.length; i += 4) {
    const ax = near[i] - x, az = near[i + 1] - z, bx = near[i + 2] - x, bz = near[i + 3] - z, a = ax * -nz + az * nx, b = bx * -nz + bz * nx;
    if (a > 0 === b > 0) continue;
    const t = a / (a - b), o = (ax + (bx - ax) * t) * nx + (az + (bz - az) * t) * nz;
    if (o < 0) left = Math.max(left, o); else right = Math.min(right, o);
  }
  return [left, right];
}

/** The posts of every run, x and z after each other: along the middle of the two tracks, whatever the map makes of those, and a little to the left of it. */
export function posts(net: NetworkData): number[][] {
  const x0 = Math.min(...RUNS.map((r) => r[0])) - 30, x1 = Math.max(...RUNS.map((r) => r[2])) + 30, z0 = Math.min(...RUNS.map((r) => r[3])) - 30, z1 = Math.max(...RUNS.map((r) => r[1])) + 30, near: number[] = [];
  for (const { p, tunnel } of net.edges) if (!tunnel) for (let i = 2; i < p.length; i += 2) if (p[i] > x0 && p[i] < x1 && p[i + 1] > z0 && p[i + 1] < z1) near.push(p[i - 2], p[i - 1], p[i], p[i + 1]);
  return RUNS.flatMap(([ax, az, bx, bz]) => {
    const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, n = Math.round(l / POST), out: number[][] = []; let run: number[] | undefined;
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, [left, right] = across(near, x, z, -dz, dx), half = (right - left) / 2, beside = Math.min(BESIDE, half - TRAM - ROOM);
      if (!(half < REACH && beside >= 0)) { run = undefined; continue; } // no room for it, as where the tracks come together
      const o = (left + right) / 2 - beside; if (!run) out.push(run = []); run.push(x - dz * o, z + dx * o);
    }
    return out.filter((r) => r.length > 2);
  });
}

/** The upright faces of a run that stop a van, a bike and whoever walks, from both sides: triangles round (x0, z0), with the ground at each post. */
export function stopping(run: readonly number[], ground: readonly number[], x0: number, z0: number): number[] {
  const out: number[] = [];
  for (let i = 1; i < ground.length; i++) {
    const at = (k: number, up: number): number[] => [run[k * 2] - x0, ground[k] + up, run[k * 2 + 1] - z0], a = at(i - 1, -0.3), b = at(i, -0.3), c = at(i, HIGH), d = at(i - 1, HIGH);
    out.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c);
  }
  return out;
}
