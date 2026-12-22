/** The steps below Oslo S and the hotel Amerikalinjen: feet and wheels go up the steps one by one, and nobody goes through the hotel. */
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CityGround } from '../src/car/ground';
import { Car } from '../src/car/physics';
import { Walker } from '../src/car/walker';
import type { ChunkData, NetworkData } from '../src/map';
import { amerikalinjen } from '../src/world/areas/amerikalinjen';
import { GROUND, LEVELS, OUTLINE, OWN } from '../src/world/areas/amerikalinjen/plan';
import { owned } from '../src/world/areas/own';
import { inside } from '../src/world/index2d';
import { Kit, ORIGIN } from '../src/world/jernbanetorget/kit';
import { deck } from '../src/world/jernbanetorget/square';
import { DECK, EDGE, FOOT, HEAD, HIGH, LOW, STEPS } from '../src/world/jernbanetorget/steps';
import { land } from '../src/world/land';
import { FLIGHTS, across, lay, stepped } from '../src/world/steps';
import { bilinear } from '../src/world/terrain';

const read = (name: string): unknown => JSON.parse(readFileSync(new URL(`../public/map/${name}.json`, import.meta.url), 'utf8'));
const net = read('network') as NetworkData, size = net.chunkSize, chunks = new Map<string, ChunkData | undefined>(), maps = new Map<ChunkData, Float32Array>();
const chunk = (x: number, z: number): ChunkData | undefined => {
  const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`;
  if (!chunks.has(k)) chunks.set(k, existsSync(new URL(`../public/map/chunks/${k}.json`, import.meta.url)) ? read(`chunks/${k}`) as ChunkData : undefined);
  return chunks.get(k);
};
const map = (x: number, z: number): number => { const c = chunk(x, z)!; let h = maps.get(c); if (!h) maps.set(c, h = Float32Array.from(c.terrain.h, (v) => v / 100)); return bilinear(h, c.terrain.n, size, x - Math.floor(x / size) * size, z - Math.floor(z / size) * size); };
const height = (x: number, z: number): number => land(x, z, map(x, z));
/** As the game has it: the terrain, or the steps where they are higher. */
const terrain = (x: number, z: number): number => { const h = height(x, z), s = stepped(x, z); return s === undefined ? h : Math.max(h, s); };

const k = new Kit();
deck(k, undefined); amerikalinjen(k);
const ground = new CityGround(net, [], terrain);
ground.walls.addShape('square', k.collider().getAttribute('position').array, undefined, new THREE.Matrix4().makeTranslation(ORIGIN.x, 0, ORIGIN.z).elements);

const mid = (a: readonly (readonly [number, number])[]): [number, number] => [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2];
const toward = (a: [number, number], b: [number, number], s: number): [number, number] => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) / l) * s, a[1] + ((b[1] - a[1]) / l) * s]; };
const yaw = (a: [number, number], b: [number, number]): number => Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
const foot = mid(FOOT), head = mid(HEAD);

function walk(from: [number, number], to: [number, number], y: number): { w: Walker; ys: number[] } {
  const w = new Walker(ground), ys: number[] = [];
  w.place(from[0], y, from[1], yaw(from, to));
  for (let t = 0; t < 30 && Math.hypot(w.x - to[0], w.z - to[1]) > 0.5; t += 1 / 60) { w.yaw = yaw([w.x, w.z], to); w.step(1 / 60, { ahead: 1, side: 0, run: false }); ys.push(w.y); }
  return { w, ys };
}

describe('the steps below Oslo S', () => {
  it('rise tread by tread from the lower square to the deck, and the deck is level', () => {
    const f = FLIGHTS[0], rise = (DECK - STEPS.y0) / STEPS.n, seen = new Set<string>();
    let last = -Infinity;
    for (let s = 0.02; s < 1; s += 0.01) {
      const x = foot[0] + (head[0] - foot[0]) * s, z = foot[1] + (head[1] - foot[1]) * s, y = stepped(x, z)!;
      expect(across(f, x, z)! - s).toBeCloseTo(0, 2);
      expect(y, `at ${s.toFixed(2)}`).toBeGreaterThanOrEqual(last); last = y; seen.add(y.toFixed(3));
    }
    expect(seen.size).toBe(STEPS.n);
    expect(stepped(...toward(foot, head, 0.1))).toBeCloseTo(STEPS.y0 + rise, 5);
    expect(stepped(...toward(head, foot, 0.1))).toBeCloseTo(DECK, 5);
    for (const [x, z] of [[1290, 775], [1300, 770], [1275, 760]]) expect(stepped(x, z), `${x}, ${z}`).toBe(DECK);
    expect(stepped(...toward(foot, head, -3))).toBeUndefined();
    expect(stepped(...mid(LOW))).toBeLessThan(stepped(...mid(HIGH))!);
  });
  it('take steps that buildings lay at their doors, once each', () => {
    const f = { foot: [[-5000, -5000], [-4990, -5000]], head: [[-5000, -5004], [-4990, -5004]], y0: 10, y1: 12, n: 4 } as const;
    expect(stepped(-4995, -5002)).toBeUndefined();
    lay([f]); lay([f]);
    expect(stepped(-4995, -5000.1)).toBeCloseTo(10.5, 5); expect(stepped(-4995, -5003.9)).toBeCloseTo(12, 5);
  });
  it('are climbed and come down on foot, step by step, and the parapet keeps walkers on the deck', () => {
    const up = walk(toward(foot, head, -2), toward(head, foot, -4), terrain(...toward(foot, head, -2)));
    expect(up.w.y).toBeCloseTo(DECK, 1);
    const levels = new Set(up.ys.map((y) => y.toFixed(2)));
    expect(levels.size).toBeGreaterThan(STEPS.n / 2);
    for (let i = 1; i < up.ys.length; i++) expect(up.ys[i] - up.ys[i - 1]).toBeLessThan(0.6);
    const down = walk(toward(head, foot, -4), toward(foot, head, -2), DECK);
    expect(down.w.y).toBeLessThan(STEPS.y0 + 0.5);
    // Off the edge of the deck towards the trams, and off its corner by Byporten: the parapet is in the way.
    for (const to of [[1245, 768], [1280, 735]] as [number, number][]) {
      const off = walk([1280, 768], to, DECK);
      expect(inside(off.w.x, off.w.z, EDGE.flat()), `${off.w.x}, ${off.w.z}, ${off.w.y}`).toBe(true); expect(off.w.y).toBeCloseTo(DECK, 1);
    }
  });
  it('take the van up, bumping, and keep it on the deck', () => {
    const car = new Car(ground), from = toward(foot, head, -6), to = toward(head, foot, -12);
    car.place(from[0], terrain(...from), from[1], yaw(from, to));
    let top = -Infinity;
    for (let t = 0; t < 14; t += 1 / 60) {
      const off = Math.atan2(Math.sin(yaw([car.x, car.z], to) - car.yaw), Math.cos(yaw([car.x, car.z], to) - car.yaw));
      car.step(1 / 60, { gas: car.speed < 4 ? 0.6 : 0, turn: Math.max(-1, Math.min(1, -off * 3)), handbrake: false, boost: false });
      top = Math.max(top, car.y);
      expect(car.y, `at ${car.x.toFixed(1)}, ${car.z.toFixed(1)}`).toBeLessThan(DECK + 0.6);
    }
    expect(top).toBeGreaterThan(DECK - 0.3); expect(inside(car.x, car.z, EDGE.flat())).toBe(true);
  });
});

describe('Amerikalinjen', () => {
  const houses = [...new Set(OUTLINE.map(([x, z]) => chunk(x, z)).filter((c): c is ChunkData => !!c))].flatMap((c) => c.buildings);
  it('takes the place of its house on the map, and of no other', () => {
    for (const [x, z] of OWN) { const b = houses.filter((h) => inside(x, z, h.p)); expect(b.length).toBe(1); expect(owned(b[0].p)).toBe(true); }
    const near = houses.filter((h) => h.p.some((v, i) => i % 2 === 0 && Math.abs(v - 1205) < 60 && Math.abs(h.p[i + 1] - 870) < 60));
    expect(near.filter((h) => owned(h.p)).length).toBe(OWN.length);
  });
  it('stands on the ground and is as high as the hotel', () => {
    const p = new THREE.Vector3(), ys: number[] = [];
    for (const part of ['stone', 'glass', 'top'] as const) {
      const g = new Kit(); amerikalinjen(g); const a = g.geometry(part).getAttribute('position');
      for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); expect([p.x, p.y, p.z].every(Number.isFinite)).toBe(true); ys.push(p.y); }
    }
    expect(Math.min(...ys)).toBeLessThan(Math.min(...OUTLINE.map(([x, z]) => height(x, z))));
    expect(Math.max(...ys)).toBeGreaterThan(GROUND + LEVELS.ridge); expect(Math.max(...ys)).toBeLessThan(GROUND + LEVELS.ridge + 2);
    for (const [x, z] of OUTLINE) expect(Math.abs(height(x, z) - GROUND), `${x}, ${z}`).toBeLessThan(0.6);
  });
  it('stops the van at its walls', () => {
    for (const [from, to] of [[[1210, 845], [1210, 875]], [[1240, 880], [1205, 872]], [[1170, 865], [1205, 870]]] as [number, number][][]) {
      const car = new Car(ground);
      car.place(from[0], terrain(...from), from[1], yaw(from, to));
      for (let t = 0; t < 8; t += 1 / 60) {
        car.step(1 / 60, { gas: 0.7, turn: 0, handbrake: false, boost: false });
        expect(inside(car.x, car.z, OUTLINE.flat()), `from ${from}: in the hotel at ${car.x.toFixed(1)}, ${car.z.toFixed(1)}`).toBe(false);
      }
    }
  });
});
