import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { patch } from '../src/shade/chunks';
import { indoors, underground } from '../src/shade/dark';
import { Lit } from '../src/shade/lamplit';
import { CELL, HALL, NookMap, nooks, type Block } from '../src/shade/nooks';
import { Builder } from '../src/world/landmarks/builder';
import { Mesher as Town } from '../src/world/mesh';
import { Mesher } from '../src/vehicle/mesh';
import { roomlight, type Saloon } from '../src/vehicle/roomlight';
import { airAt } from '../src/shade/air';
import { under, underAll } from '../src/shade/under';
import { drawCut } from '../src/world/cuts/model';
import { Works } from '../src/world/decks/model';
import { PATH_CUT } from '../src/world/structures/west/land';

const box = (x0: number, z0: number, x1: number, z1: number, h: number): Block => ({ p: [x0, z0, x1, z0, x1, z1, x0, z1], h });

describe('the shade of streets and courtyards', () => {
  const street = [box(20, 0, 60, 200, 20), box(72, 0, 110, 200, 20)], made = nooks(street, [], 0, 0, 500), at = (n: typeof made, x: number, z: number) => n.hidden[Math.floor(z / CELL) * n.n + Math.floor(x / CELL)] / 255;
  it('is deep in a narrow street, less at a single wall, and none in the open', () => {
    expect(at(made, 66, 100)).toBeGreaterThan(0.5); expect(at(made, 112, 100)).toBeLessThan(at(made, 66, 100)); expect(at(made, 112, 100)).toBeGreaterThan(0.2); expect(at(made, 300, 300)).toBe(0);
  });
  it('is deep in a yard, but not where the hole of a house is forgotten', () => {
    const yard = nooks([{ ...box(100, 100, 150, 150, 18), o: [[120, 120, 130, 120, 130, 130, 120, 130]] }], [], 0, 0, 500);
    expect(at(yard, 125, 125)).toBeGreaterThan(0.6);
  });
  it('goes on over the seam between two chunks', () => {
    const wall = [box(480, 50, 498, 150, 15)], left = nooks(wall, [], 0, 0, 500), right = nooks(wall, [], 500, 0, 500);
    expect(at(right, 1, 100)).toBeGreaterThan(0.25); expect(Math.abs(at(right, 1, 100) - at(left, 499, 100))).toBeLessThan(0.15);
  });
  it('is there under trees', () => { const n = nooks([], [{ x: 50, z: 50, r: 5 }], 0, 0, 500); expect(at(n, 50, 50)).toBeGreaterThan(0.4); expect(at(n, 57, 50)).toBe(0); });
  it('knows where halls lie under the land', () => {
    const n = nooks([], [], 0, 0, 500, [{ x: 100, z: 100, r: 8, lamps: HALL }]).under!, k = (x: number, z: number) => n[Math.floor(z / CELL) * 250 + Math.floor(x / CELL)];
    expect(k(100, 100)).toBe(255); expect(k(120, 100)).toBe(0); expect(made.under).toBeUndefined();
  });
  it('comes to the shaders some rows at a time, and follows the eye', () => {
    const map = new NookMap(); map.set('0,0', 0, 0, made, () => 7); expect(map.middle.x).toBe(Infinity);
    for (let i = 0; i < 8; i++) map.update(66, 100);
    expect(map.middle).toEqual({ x: 66, z: 100 }); const d = map.texture.image.data as unknown as Uint16Array, mid = (128 * 256 + 128) * 4;
    expect(THREE.DataUtils.fromHalfFloat(d[mid])).toBeGreaterThan(0.5); expect(THREE.DataUtils.fromHalfFloat(d[mid + 1])).toBe(7);
    for (let i = 0; i < 8; i++) map.update(80, 100); expect(map.middle.x).toBe(66);
    for (let i = 0; i < 8; i++) map.update(300, 300); expect(map.middle.x).toBe(300); expect(THREE.DataUtils.fromHalfFloat(d[mid])).toBe(0);
  });
});

describe('light inside', () => {
  it('of a hall falls off from its lamps', () => {
    const lamps = new Town(0, 0); lamps.quad([0, 4, 0], [6, 4, 0], [6, 4, 0.2], [0, 4, 0.2], [255, 255, 255]);
    const l = Lit.from(lamps), floor = (x: number) => l.at(x, 0, 0, 0, 1, 0);
    expect(floor(3)).toBeGreaterThan(floor(9)); expect(floor(40)).toBeCloseTo(0.4); expect(floor(3)).toBeLessThanOrEqual(1);
  });
  it('of a saloon is less under the seats and in the corners, and leaves lamps alone', () => {
    const room: Saloon = { plan: { seats: [{ section: 0, x: 0.9, z: 0, facing: 1 }], floor: () => 0.4, cab: 2 }, section: 0, ceiling: 2.6, wall: 1.27, lamp: 0.62, from: -3, to: 3, back: (z) => z }, light = roomlight(room), up = new THREE.Vector3(0, 1, 0), v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    expect(light(v(0.9, 0.4, 0), up)).toBeLessThan(light(v(0.9, 0.4, 2), up)); expect(light(v(1.25, 0.4, 2), up)).toBeLessThan(light(v(0, 0.4, 2), up)); expect(light(v(0, 0.4, 5), up)).toBe(1);
    const m = new Mesher(true).box(1, 0.02, 1, '#ffffff', 0, 2.5, 0); m.shade(() => 0.1, 0, 0.93); expect(Math.min(...m.build().attributes.color.array)).toBe(1);
  });
  it('is cut finely enough without moving anything', () => {
    const m = new Mesher().box(2.4, 0.03, 6, '#808080', 0, 0, 0), area = (g: THREE.BufferGeometry) => { const p = g.attributes.position, t = new THREE.Triangle(); let a = 0; for (let i = 0; i < p.count; i += 3) { t.a.fromBufferAttribute(p, i); t.b.fromBufferAttribute(p, i + 1); t.c.fromBufferAttribute(p, i + 2); a += t.getArea(); } return a; };
    const before = area(m.build()), many = m.triangles; m.fine(0.75, 0.09); expect(area(m.build())).toBeCloseTo(before, 3); expect(m.triangles).toBeGreaterThan(many); expect(m.triangles).toBeLessThan(600);
  });
});

describe('materials that take another light', () => {
  it('get it, as the pieces of three.js they change are there', () => {
    patch(THREE.ShaderChunk as unknown as Record<string, string>);
    const m = indoors(new THREE.MeshStandardMaterial(), 0.3, 0.5), shader = { fragmentShader: THREE.ShaderLib.standard.fragmentShader, vertexShader: '', uniforms: {} }, before = shader.fragmentShader;
    m.onBeforeCompile(shader as never, undefined as never); expect(shader.fragmentShader).not.toBe(before); expect(shader.fragmentShader).toMatch(/0\.5/); expect(shader.fragmentShader).toMatch(/0\.3/);
    expect(underground(new THREE.MeshStandardMaterial(), 2).defines).toMatchObject({ AIR_UNDER: '1.', AIR_LAMPS: '2.00' });
  });
});

describe('slopes over walls too short for them', () => {
  it('end where their sides meet, and are never turned over', () => {
    const b = new Builder(); b.quad('top', [0, 0, 0], [1, 0, 0], [-1, 2, 2], [2, 2, 2], '#fff', [0, 0, 1, 1]);
    const g = b.geometry('top'), p = g.attributes.position, idx = g.index!, t = new THREE.Triangle(), n = new THREE.Vector3(), out = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, 0);
    for (let i = 0; i < idx.count; i += 3) { t.a.fromBufferAttribute(p, idx.getX(i)); t.b.fromBufferAttribute(p, idx.getX(i + 1)); t.c.fromBufferAttribute(p, idx.getX(i + 2)); if (t.getArea() > 1e-6) expect(t.getNormal(n).dot(out)).toBeGreaterThan(0.99); }
    expect(p.getY(2)).toBeCloseTo(0.5); expect(p.getX(2)).toBeCloseTo(0.5);
  });
  it('have a direction though two corners are one', () => {
    const b = new Builder(); b.quad('top', [0, 0, 0], [0, 0, 0], [1, 1, 1], [-1, 1, 1], '#fff', [0, 0, 1, 1]); expect(Math.hypot(...b.geometry('top').attributes.normal.array.slice(0, 3))).toBeCloseTo(1);
    const m = new Town(0, 0); m.quad([0, 0, 0], [1, 0, 0], [0.5, 1, 0], [0, 0, 0], [9, 9, 9]); expect(Math.hypot(...m.nor.slice(0, 3))).toBeGreaterThan(125);
  });
});

describe('the shade right under people and vehicles', () => {
  it('goes along with every copy of a crowd, and its number', () => {
    const crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 5); crowd.count = 0; crowd.userData.reach = 4;
    const m = underAll(crowd, 0.3, 0.3); expect(m.parent).toBe(crowd); expect(m.instanceMatrix).toBe(crowd.instanceMatrix); expect(m.count).toBe(0); expect(m.userData.reach).toBe(4);
    crowd.count = 3; expect(m.count).toBe(3); expect(m.castShadow).toBe(false);
  });
  it('lies flat on the ground, a little wider than what stands on it', () => {
    const g = under(2, 5, 0.5).geometry; g.computeBoundingBox(); const { min, max } = g.boundingBox!;
    expect(max.x - min.x).toBeCloseTo(3); expect(max.z - min.z).toBeCloseTo(6); expect(max.y).toBeLessThan(0.03); expect(max.y - min.y).toBeCloseTo(0);
  });
});

describe('light in dull weather', () => {
  it('comes mostly from above, so that shade lies close round what casts it', () => {
    for (const w of ['rain', 'snow'] as const) { const { from: [x, y, z], sun } = airAt(w, 0); expect(y / Math.hypot(x, z)).toBeGreaterThan(2.5); expect(sun).toBeGreaterThan(1); expect(sun).toBeLessThan(airAt('clear', 0).sun); }
  });
});

describe('the insides of underpasses', () => {
  const to = new Works(2885, -1795), inner = new Town(2885, -1795); drawCut(to, inner, PATH_CUT);
  it('have walls that face the middle, a floor that faces up and a roof that faces down', () => {
    const { pos, nor } = inner.part()!, { stations: l } = PATH_CUT.deck, seen = { up: 0, down: 0, side: 0 };
    for (let i = 0; i < pos.length / 3; i++) {
      const n = [0, 1, 2].map((k) => nor![i * 4 + k] / 127), x = pos[i * 3] + 2885, z = pos[i * 3 + 2] - 1795; expect(Math.hypot(...n)).toBeCloseTo(1, 1);
      if (n[1] > 0.9) seen.up++; else if (n[1] < -0.9) seen.down++;
      else { seen.side++; const q = l.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b)); expect(n[0] * (q.x - x) + n[2] * (q.z - z)).toBeGreaterThan(0); }
    }
    expect(seen.up).toBe(seen.down); expect(seen.side).toBeGreaterThanOrEqual(seen.up * 2);
  });
});
