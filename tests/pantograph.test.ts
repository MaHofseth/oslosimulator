/** The arm on the tram's roof: it folds at the elbow and keeps its head under the wire and out of bridges and tunnels. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { EdgeData, NetworkData } from '../src/map';
import { fold, Pantograph, TOP } from '../src/vehicle/pantograph';
import { roof } from '../src/world/land';
import { WIRE, wireOver, type Pose } from '../src/world/tracks';

const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')) as NetworkData;
const make = () => { const section = new THREE.Group(), p = new Pantograph(section, new THREE.MeshBasicMaterial()); return { section, p }; };
interface Track { pose(s: number): Pose }
/** Along one edge, in metres; its points lie evenly. */
function track(e: EdgeData, back: boolean): Track & { end: number } {
  const n = e.y.length - 1; let end = 0;
  for (let i = 0; i < n; i++) end += Math.hypot(e.p[2 * i + 2] - e.p[2 * i], e.p[2 * i + 3] - e.p[2 * i + 1]);
  return { end, pose(s) {
    const t = (Math.max(0, Math.min(end, back ? end - s : s)) / end) * n, i = Math.min(n - 1, Math.floor(t)), k = t - i, [ax, az, bx, bz] = e.p.slice(2 * i, 2 * i + 4), l = (Math.hypot(bx - ax, bz - az) || 1) * (back ? -1 : 1);
    return { x: ax + (bx - ax) * k, y: e.y[i] + (e.y[i + 1] - e.y[i]) * k, z: az + (bz - az) * k, dx: (bx - ax) / l, dz: (bz - az) / l };
  } };
}
/** Highest point of the mesh as the bones have it now. */
function highest(section: THREE.Group, p: Pantograph): number {
  section.updateMatrixWorld(true); p.mesh.updateMatrixWorld(true); p.mesh.skeleton.update();
  const v = new THREE.Vector3(), n = p.mesh.geometry.attributes.position.count; let y = -Infinity;
  for (let i = 0; i < n; i++) y = Math.max(y, p.mesh.getVertexPosition(i, v).y);
  return y;
}

describe('the pantograph', () => {
  it('folds at the elbow, which goes down and to the rear', () => {
    const usual = fold(TOP); let last = usual;
    expect(usual.lower).toBeCloseTo(0, 6); expect(usual.upper).toBeCloseTo(0, 6); expect(usual.y).toBeCloseTo(4.5, 6);
    for (let top = TOP - 0.05; top >= 4.8; top -= 0.05) { const f = fold(top); expect(f.y).toBeLessThan(last.y); expect(f.z).toBeGreaterThan(last.z); expect(f.y).toBeGreaterThan(3.6); last = f; }
  });
  const open: Track = { pose: (s) => ({ x: 9e4 + s, y: 0, z: 9e4, dx: 1, dz: 0 }) };
  it('stands as it always did under a wire at its usual height', () => {
    const { section, p } = make();
    p.follow(open, 0);
    expect(p.top).toBe(TOP); expect(highest(section, p)).toBeCloseTo(TOP + 0.0175, 2);
  });
  it('stays just under the wire on every track, both ways, whatever is overhead', () => {
    let low = 0, least = 9;
    for (const e of net.edges.filter((q) => !q.third)) for (const back of [false, true]) { // the metro has no wire
      const { p } = make(), t = track(e, back); let was = NaN;
      for (let s = 0; s <= t.end; s += 0.6) {
        p.follow(t, s);
        const q = t.pose(s), over = roof(q.x, q.z, q.y + 2), wire = wireOver(q, (t.pose(s + 2).y - t.pose(s - 2).y) / 4), where = `${q.x | 0} ${q.z | 0}`;
        if (p.top < TOP - 0.1) low++;
        least = Math.min(least, p.top);
        expect(p.top, where).toBeLessThan(wire - 0.02);
        expect(p.top, where).toBeGreaterThan(wire - 0.3);
        if (over !== undefined) expect(q.y + p.top, where).toBeLessThan(over - 0.1);
        if (!Number.isNaN(was)) expect(Math.abs(p.top - was), where).toBeLessThan(0.125);
        was = p.top;
      }
    }
    expect(low).toBeGreaterThan(50); expect(least).toBeGreaterThan(4.75);
  });
  it('draws the head where it says it is, and goes up again', () => {
    const { section, p } = make(), t = net.edges.map((e) => track(e, false)).find((t) => { for (let s = 0; s < t.end; s++) if (wireOver(t.pose(s)) < WIRE - 0.2) return true; return false; })!;
    for (let s = 0; s < t.end && p.top > TOP - 0.15; s += 0.6) p.follow(t, s);
    expect(p.top).toBeLessThan(TOP - 0.14); expect(highest(section, p)).toBeCloseTo(p.top + 0.0175, 2);
    p.follow(open, 0);
    expect(highest(section, p)).toBeCloseTo(TOP + 0.0175, 2);
  });
});
