import * as THREE from 'three';
import type { Weather } from '../../../sim/tram';
import { Crowd, Folk, wardrobe } from '../../stops/people';
import type { Height } from './houses';
import { along } from './line';
import { levels, pool } from './park';
import { STRETCHES, WALK } from './paving';

/** Somebody or something the strollers step aside for: a middle, the way it points and how far it reaches along that. */
/** Something people make way for, with how far it reaches back and ahead of (x, z), and how far to the side they go. */
export interface Passing { x: number; z: number; dx: number; dz: number; back?: number; ahead?: number; room?: number }
/** A round of points half a metre apart, walked for ever: up one side and back on the other. Nobody crosses a tram track. */
interface Round { x: Float32Array; y: Float32Array; z: Float32Array; n: number; from: number }
interface Walker { round: Round; at: number; v: number; who: number; px: number; pz: number }

const STEP = 0.5, SIGHT = 110, ROOM = 1.3, MANY = 230, SKATERS = 14;

function lap(line: [number, number][], y: Height): Round {
  const pts: [number, number][] = [];
  line.forEach(([x, z], i) => { const [a, b] = line[(i + 1) % line.length], l = Math.hypot(a - x, b - z), n = Math.max(1, Math.round(l / STEP)); for (let k = 0; k < n; k++) pts.push([x + ((a - x) * k) / n, z + ((b - z) * k) / n]); });
  return { x: Float32Array.from(pts, (p) => p[0]), z: Float32Array.from(pts, (p) => p[1]), y: Float32Array.from(pts, (p) => y(...p)), n: pts.length, from: 0 };
}
/** Between a and b metres along the street, round a line d metres from its middle, r to each side. */
export function roundOf(a: number, b: number, d: number, r: number): [number, number][] {
  const out: [number, number][] = [], add = (s: number, e: number): void => { const q = along(s, e); out.push([q.x, q.z]); }, n = Math.ceil((b - a - 2 * r) / 12);
  for (let i = 0; i <= n; i++) add(a + r + ((b - a - 2 * r) * i) / n, d + r); // keeping to the right on the way to the station
  for (let i = 1; i < 5; i++) { const t = (i / 5) * Math.PI; add(b - r + Math.sin(t) * r, d + Math.cos(t) * r); }
  for (let i = n; i >= 0; i--) add(a + r + ((b - a - 2 * r) * i) / n, d - r);
  for (let i = 1; i < 5; i++) { const t = (i / 5) * Math.PI; add(a + r - Math.sin(t) * r, d - Math.cos(t) * r); }
  return out;
}
/** Where people walk: both pavements while there are cars, then two lanes between the houses and the rows of lamps and benches. */
export const ROUNDS: readonly [a: number, b: number, d: number, r: number][] = STRETCHES.flatMap(([a, b]): [number, number, number, number][] => a < WALK ? [[a + 1, b - 1, -6.7, 0.6], [a + 1, b - 1, 6.5, 0.7]] : [[a + 1, b - 1, -5.6, 0.7], [a + 1, b - 1, -0.7, 1.9]]);

let wx = 0, wz = 0; // how far the stroller at hand has to step aside
function aside(x: number, z: number, room: number, sx: number, sz: number): void {
  const l = Math.hypot(x, z);
  if (l < room) { wx += (l > 0.05 ? x / l : sx) * (room - l); wz += (l > 0.05 ? z / l : sz) * (room - l); }
}

/** People strolling along the street, and skaters on the rink in snow. One draw call, the same people as at the stops. */
export class Strollers {
  readonly mesh: THREE.InstancedMesh;
  private readonly crowd: Crowd;
  private readonly folk = new Folk(Array.from({ length: MANY + SKATERS }, () => ({ sheltered: false })), 77);
  private readonly list: Walker[] = [];
  private share = 1;
  private snow = false;
  /** Further away than this there is only fog. */
  private far = SIGHT;
  private readonly reach: number;
  /** `lines` are the rounds people walk, at least 2.8 m from any rails; other streets bring their own, with fewer people and no skaters. */
  constructor(y: Height, at: THREE.Vector3, lines?: [number, number][][], many = MANY) {
    this.reach = lines ? 75 : SIGHT; this.far = this.reach;
    this.crowd = new Crowd(wardrobe(), lines ? 36 : 90, at); this.mesh = this.crowd.mesh;
    const rounds = (lines ?? ROUNDS.map((r) => roundOf(...r))).map((r) => lap(r, y)), total = rounds.reduce((s, r) => s + r.n, 0);
    let who = 0, seed = 7; const dice = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    rounds.forEach((round, i) => { const n = Math.round((many * round.n) / total); for (let k = 0; k < n && who < MANY; k++) this.list.push({ round, at: ((k + dice() * 0.7) / n) * round.n, v: (i % 2 ? 1.35 : 1.15) + dice() * 0.35, who: who++, px: 0, pz: 0 }); });
    if (lines) return;
    const [w] = levels(y), ice = lap(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return pool(19.3 + Math.cos(a) * 15, 8.8 + Math.sin(a) * 6); }), () => w - 0.04);
    for (let k = 0; k < SKATERS; k++) this.list.push({ round: ice, at: ((k + dice() * 0.8) / SKATERS) * ice.n, v: 2.6 + dice() * 0.5, who: MANY + k, px: 0, pz: 0 });
  }
  dress(w: Weather): void { this.folk.dress(w); this.share = { clear: 1, rain: 0.5, snow: 0.7 }[w]; this.snow = w === 'snow'; this.far = w === 'snow' ? Math.min(90, this.reach) : this.reach; }

  update(camera: THREE.Vector3, dt: number, passing: readonly Passing[] = []): void {
    this.crowd.begin();
    for (const p of this.list) {
      const { round: r } = p, skating = p.who >= MANY;
      p.at = (p.at + (p.v * dt) / STEP) % r.n;
      if (skating ? !this.snow : p.who % 10 >= this.share * 10) continue;
      const i = Math.floor(p.at), j = (i + 1) % r.n, k = p.at - i, x = r.x[i] + (r.x[j] - r.x[i]) * k, z = r.z[i] + (r.z[j] - r.z[i]) * k;
      if ((x - camera.x) ** 2 + (z - camera.z) ** 2 > this.far ** 2) { p.px = p.pz = 0; continue; }
      // They step aside: from whoever looks, and further from the van or a tram off its rails, along all of its length and some way ahead.
      wx = wz = 0;
      if (camera.y - r.y[i] < 3) aside(x - camera.x, z - camera.z, ROOM, 1, 0);
      for (const v of passing) {
        const ox = wx, oz = wz, t = Math.max(-(v.back ?? 3), Math.min(v.ahead ?? 9, (x - v.x) * v.dx + (z - v.z) * v.dz));
        wx = wz = 0; aside(x - v.x - v.dx * t, z - v.z - v.dz * t, v.room ?? 2.6, -v.dz, v.dx);
        if (Math.hypot(wx, wz) < Math.hypot(ox, oz)) { wx = ox; wz = oz; } // the nearest one counts, not all of them together
      }
      const ease = Math.min(1, dt * 5); p.px += (wx - p.px) * ease; p.pz += (wz - p.pz) * ease;
      const a = Math.floor(p.at + 2) % r.n, yaw = Math.atan2(-(r.x[a] - r.x[i]), -(r.z[a] - r.z[i]));
      this.crowd.add(this.folk, p.who, x + p.px, r.y[i], z + p.pz, yaw, skating ? 0.2 + Math.sin(p.at * 0.45) * 0.15 : p.at * STEP * 5.6 + 0.001);
    }
    this.crowd.end();
  }
}
