/**
 * What stands by the trams' own tracks at Jar and Bekkestua, besides platforms, wire and signals: the buffers where tracks 3 and 4 end, each with a
 * stop signal, a railing and a sign against walking on, and the red derailers with their yellow covers past the signals out. Where they are is
 * OpenStreetMap's (railway=buffer_stop, railway=derail); how they look is after photographs of 2014 to 2016 (Wikimedia Commons, looked at only). No
 * graphics but the Mesher's.
 */
import type { NetworkData } from '../../map';
import type { Pose } from '../tracks';
import { rgb, type Mesher, type RGB, type Vec } from '../mesh';

/** Beside the rails, x and z. */
export const DERAILERS: readonly (readonly [number, number])[] = [[-7611.1, 66.4], [-7614.5, 64.8], [-6208.5, -725.1], [-6217.1, -733.1], [-6252.2, -696.1], [-6243.1, -688.9]];
const CONCRETE = rgb('#a5a29b'), TOP = rgb('#bab7b0'), STEEL = rgb('#8a9196'), HEAD = rgb('#111314'), WHITE = rgb('#eceae4'), SIGN = rgb('#c22a22'), FLAP = rgb('#a02a20'), COVER = rgb('#e2a52c'), LAMP: RGB = [255, 26, 14];
/** From the end of the rails to the block, the block's own depth and height, and half of how wide it all is; the railing's height over the rails. */
const BACK = 0.35, DEEP = 0.5, HIGH = 0.5, HALF = 1.45, RAILING = 1.35, FACE = 2.45;

/** Where rails end at buffers, facing off the end. */
export function buffers(net: Pick<NetworkData, 'edges' | 'nodes'>): { x: number; y: number; z: number; dx: number; dz: number }[] {
  return net.edges.flatMap((e) => ([['a', 0, 1], ['b', e.y.length - 1, -1]] as const).flatMap(([end, k, step]) => {
    if (!net.nodes[e[end]].buffers) return [];
    const q = k + 2 * step, dx = e.p[k * 2] - e.p[q * 2], dz = e.p[k * 2 + 1] - e.p[q * 2 + 1], l = Math.hypot(dx, dz) || 1;
    return [{ x: e.p[k * 2], y: e.y[k], z: e.p[k * 2 + 1], dx: dx / l, dz: dz / l }];
  }));
}

export function drawBuffers(props: Mesher, lights: Mesher, p: { x: number; y: number; z: number; dx: number; dz: number }): void {
  const at = (r: number, u: number, f: number): Vec => [p.x - p.dz * r + p.dx * f, p.y + u, p.z + p.dx * r + p.dz * f], box = (r: number, u: number, f: number, wide: number, high: number, deep: number, c: RGB) => { const [x, y, z] = at(r, u, f); props.box(x, y, z, p.dx, p.dz, wide, high, deep, c); };
  const mid = BACK + DEEP / 2;
  box(0, -0.35, mid, 2 * HALF, 0.35 + HIGH, DEEP, CONCRETE); box(0, HIGH, mid, 2 * HALF + 0.06, 0.05, DEEP + 0.06, TOP);
  // The railing on it, open in the middle for the post.
  for (const r of [-HALF + 0.05, -0.55, 0.55, HALF - 0.05]) { const [x, y, z] = at(r, HIGH, mid); props.post(x, y, z, 0.03, RAILING - HIGH, STEEL); }
  for (const u of [0.85, RAILING]) for (const s of [-1, 1]) box((s * (HALF + 0.5)) / 2, u, mid, HALF - 0.6, 0.05, 0.05, STEEL);
  box(-1, 0.93, mid - 0.05, 0.34, 0.34, 0.02, WHITE); box(-1, 1.01, mid - 0.065, 0.2, 0.18, 0.012, SIGN);
  // The stop signal: always red, as nothing goes on from here.
  const [x, y, z] = at(0, HIGH, mid); props.post(x, y, z, 0.05, FACE - HIGH + 0.25, STEEL);
  box(0, FACE - 0.24, mid - 0.12, 0.36, 0.62, 0.18, HEAD); box(0, FACE - 0.68, mid - 0.12, 0.26, 0.3, 0.02, WHITE); box(0, FACE - 0.6, mid - 0.135, 0.09, 0.15, 0.012, HEAD);
  const lamp = at(0, FACE + 0.08, mid - 0.215); lights.box(lamp[0], lamp[1], lamp[2], p.dx, p.dz, 0.15, 0.15, 0.02, LAMP);
}

/** A flap over each rail, turned aside while the signal lets a tram past, and the machine's cover beside them. */
export function drawDerailer(props: Mesher, p: Pose, side: number): void {
  const box = (r: number, u: number, wide: number, high: number, deep: number, c: RGB) => props.box(p.x - p.dz * r, p.y + u, p.z + p.dx * r, p.dx, p.dz, wide, high, deep, c);
  for (const s of [-1, 1]) box(s * 1.02, -0.02, 0.22, 0.15, 0.4, FLAP);
  box(side * 1.72, -0.05, 0.55, 0.12, 0.32, COVER);
}
