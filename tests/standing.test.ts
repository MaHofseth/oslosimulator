/** Drawn steps one can stand on: Basarene, Slottsplassen, Rådhuset and the Monolith. Each rises tread by tread, and Rådhuset's stairs are climbed on foot. */
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Walker } from '../src/car/walker';
import type { ChunkData, NetworkData } from '../src/map';
import { outdoors } from '../src/world/areas/karljohan/squares';
import { basarene } from '../src/world/areas/stortorvet/basarene';
import { axis } from '../src/world/areas/frognerparken/axis';
import { Works } from '../src/world/areas/frognerparken/kit';
import { MONOLITH, park } from '../src/world/areas/frognerparken/plan';
import { locate, radhuset, standing } from '../src/world/landmarks/radhuset';
import { land } from '../src/world/land';
import { across, lay, placed, stepped, type Flight } from '../src/world/steps';
import { bilinear } from '../src/world/terrain';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData | undefined>(), maps = new Map<ChunkData, Float32Array>();
const chunk = (x: number, z: number): ChunkData | undefined => {
  const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`;
  if (!chunks.has(k)) chunks.set(k, existsSync(new URL(`../public/map/chunks/${k}.json`, import.meta.url)) ? read(`chunks/${k}`) as ChunkData : undefined);
  return chunks.get(k);
};
const map = (x: number, z: number): number => { const c = chunk(x, z); if (!c) return 0; let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z));
const terrain = (x: number, z: number): number => { const h = height(x, z), s = stepped(x, z); return s === undefined ? h : Math.max(h, s); };

type Spot = [number, number];
const mid = (a: readonly (readonly [number, number])[]): Spot => [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2];
const toward = (a: Spot, b: Spot, s: number): Spot => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) / l) * s, a[1] + ((b[1] - a[1]) / l) * s]; };

/** Up the middle of a flight from foot to head: never down, and every tread met. */
function climb(f: Flight): void {
  const a = mid(f.foot), b = mid(f.head), seen = new Set<string>();
  let last = -Infinity;
  for (let i = 2; i < 400; i++) {
    const s = i / 400, x = a[0] + (b[0] - a[0]) * s, z = a[1] + (b[1] - a[1]) * s, y = stepped(x, z);
    expect(across(f, x, z), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBeDefined();
    expect(y, `${x.toFixed(1)}, ${z.toFixed(1)}`).toBeDefined();
    expect(y!).toBeGreaterThanOrEqual(last - 1e-9); last = y!; seen.add(y!.toFixed(3));
  }
  expect(seen.size).toBeGreaterThanOrEqual(f.n);
  expect(last).toBeGreaterThanOrEqual(f.y1 - 1e-6);
}

const mark = (id: string) => net.landmarks?.find((l) => l.id === id);

describe('drawn steps to stand on', () => {
  it('at Basarene: the double flight up to the landing', () => {
    const near = (): Set<string> => { const ys = new Set<string>(); for (let x = 1078; x < 1094; x += 0.1) for (let z = 736; z < 752; z += 0.1) { const y = stepped(x, z); if (y !== undefined) ys.add(y.toFixed(3)); } return ys; };
    expect(near().size).toBe(0);
    basarene();
    const ys = [...near()].map(Number);
    expect(Math.max(...ys), 'the landing').toBeCloseTo(7.5, 5);
    expect(ys.filter((y) => y > 5.4 && y < 7.5).length, 'treads').toBe(12);
  });
  it('at Slottsplassen: from the street up to the half circle', () => {
    const [hill] = outdoors(height), flights = hill.flightsIn(new THREE.Matrix4());
    expect(flights.length).toBe(1);
    lay(flights); climb(flights[0]);
    expect(flights[0].y1 - flights[0].y0).toBeGreaterThan(0.2); // the game's ground is gentler here than the real hill
  });
  it('at Rådhuset: the terrace, the court, and the stairs and ramp to Fridtjof Nansens plass', () => {
    const at = locate(mark('radhuset')!.p), { flights, landings } = placed(at, standing(at.plan).flights, standing(at.plan).landings);
    lay(flights, landings);
    for (const f of flights) climb(f);
    for (const l of landings) { let x = 0, z = 0; for (let i = 0; i < l.p.length; i += 2) { x += l.p[i]; z += l.p[i + 1]; } expect(stepped((x * 2) / l.p.length, (z * 2) / l.p.length)).toBeCloseTo(l.y, 5); }
  });
  it('at Rådhuset: are walked, up from the square to the court and down again', () => {
    const at = locate(mark('radhuset')!.p), model = radhuset(at.plan), { flights } = placed(at, standing(at.plan).flights, standing(at.plan).landings);
    const ground = new CityGround(net, [], terrain);
    ground.walls.addShape('radhuset', model.collider().getAttribute('position').array, undefined, new THREE.Matrix4().makeRotationY(at.turn).setPosition(at.x, 0, at.z).elements);
    const stairs = flights[1], foot = mid(stairs.foot), head = mid(stairs.head), from = toward(foot, head, -2), to = toward(head, foot, -6);
    const walk = (a: Spot, b: Spot, y: number) => {
      const w = new Walker(ground), ys: number[] = [], yaw = (p: Spot, q: Spot) => Math.atan2(-(q[0] - p[0]), -(q[1] - p[1]));
      w.place(a[0], y, a[1], yaw(a, b));
      for (let t = 0; t < 40 && Math.hypot(w.x - b[0], w.z - b[1]) > 0.5; t += 1 / 60) { w.yaw = yaw([w.x, w.z], b); w.step(1 / 60, { ahead: 1, side: 0, run: false }); ys.push(w.y); }
      return { w, ys };
    };
    const up = walk(from, to, terrain(...from));
    expect(Math.hypot(up.w.x - to[0], up.w.z - to[1]), `stopped at ${up.w.x.toFixed(1)}, ${up.w.z.toFixed(1)}`).toBeLessThan(0.6);
    expect(up.w.y).toBeCloseTo(9.6, 1);
    for (let i = 1; i < up.ys.length; i++) expect(up.ys[i] - up.ys[i - 1]).toBeLessThan(0.6);
    const down = walk(to, from, up.w.y);
    expect(down.w.y).toBeLessThan(stairs.y0 + 1);
  });
  it('at the Monolith: ring by ring up to the column', () => {
    const w = new Works([-1450, -880]); for (const _ of axis(w, () => 46)) { /* made in small steps */ } lay(w.flights, w.landings);
    const ys = [22, 18, 14, 11.5, 8].map((r) => stepped(...park(MONOLITH.u + r * Math.cos(0.26), MONOLITH.v + r * Math.sin(0.26))));
    expect(ys[0]).toBeCloseTo(49, 5); expect(ys[1]).toBeCloseTo(49.85, 5); expect(ys[4]).toBeCloseTo(53, 5);
    for (let i = 1; i < ys.length; i++) expect(ys[i]!).toBeGreaterThan(ys[i - 1]!);
  });
});
