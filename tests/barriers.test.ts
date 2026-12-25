import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { ChunkData, NetworkData } from '../src/map';
import { closed, Crossings, CROSSINGS, shut } from '../src/world/crossings';
import { driven } from '../src/world/street/roads';
import { Drivers, small, type Street } from '../src/world/traffic/drivers';

const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData, size = net.chunkSize, kept = new Map<string, Street[]>();
const streets = (x: number, z: number): Street[] => {
  const key = `${Math.floor(x / size)}_${Math.floor(z / size)}`, file = `public/map/chunks/${key}.json`;
  if (!kept.has(key)) kept.set(key, existsSync(file) ? ((JSON.parse(readFileSync(file, 'utf8')) as ChunkData).roads ?? []).filter(driven).map(({ w, p }) => ({ w, p })) as Street[] : []);
  return kept.get(key)!;
};

/** Lets cars and bicycles loose on the real streets round a crossing, shuts it after a while, and counts those that go over the rails before and after. */
function watch(crossing: number, down: boolean): { before: number; after: number; waiting: number } {
  const c = CROSSINGS[crossing], l = Math.hypot(c.dx, c.dz), dx = c.dx / l, dz = c.dz / l, eye = new THREE.Vector3(c.x, 5, c.z), arms = new Crossings(net);
  let seed = 11 + crossing; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const k of c.of) closed.set(k, false);
  const drivers = new Drivers({ streets, height: () => 0, blocked: () => false, barriers: shut, tracks: [] }, random), tram = { body: [{ x: 9e5, y: 0, z: 0 }], ahead: [], dx: 1, dz: 0, v: 0 };
  const was = new Map<object, number>(); let before = 0, after = 0;
  for (let t = 0; t < 150; t += 0.05) {
    if (down && t >= 60) for (const k of c.of) closed.set(k, true);
    arms.update(eye, 0.05);
    drivers.step(0.05, { x: c.x + 40 * Math.sin(t), z: c.z }, tram as never);
    for (const m of drivers.movers) {
      const x = m.x - c.x, z = m.z - c.z, d = x * dx + z * dz, last = was.get(m);
      if (last !== undefined && d * last < 0 && Math.abs(d - last) < 5 && Math.abs(x * dz - z * dx) < c.w / 2 + 1.5) { if (t < 60) before++; else if (t > 67) after++; } // those already between the arms get out first
      was.set(m, d);
    }
  }
  const waiting = drivers.movers.filter((m) => !small(m.kind) && m.v < 0.3 && Math.hypot(m.x - c.x, m.z - c.z) < 40).length;
  for (const k of c.of) closed.set(k, false);
  arms.update(eye, 0);
  return { before, after, waiting };
}

it('nobody drives over a level crossing that is closed, on the real streets', () => {
  const over: string[] = []; let passed = 0, waiting = 0;
  CROSSINGS.forEach((c, i) => {
    if (c.by) return;
    const n = watch(i, true); passed += n.before; waiting += n.waiting;
    if (process.env.SAY) process.stderr.write(`${c.of[0]} ${JSON.stringify(n)}\n`);
    if (n.after) over.push(`${c.of[0]}: ${n.after}`);
  });
  expect(over).toEqual([]);
  expect(passed).toBeGreaterThan(20); expect(waiting).toBeGreaterThan(5); // so there was somebody to stop
}, 120000);
