import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cabbed, glassOf } from '../src/shade/cab';
import { aboard, FAR, grain, LOW, Made, mark, mirroring, roomy, ROWS, steady, TALL } from '../src/shade/cabin';
import { FIELDS, patch } from '../src/shade/chunks';
import { indoors } from '../src/shade/dark';
import { KINDS } from '../src/vehicle/kinds';
import { Mesher } from '../src/vehicle/mesh';
import { lightRoom, type Saloon } from '../src/vehicle/roomlight';
import { panesWithin, roomFor, roomPicture } from '../src/vehicle/roommap';
import { wardrobe } from '../src/world/stops/people';

const LONG = 512, room: Saloon = {
  plan: { seats: [], floor: () => 0.4, cab: 0 }, section: 0, ceiling: 2.6, wall: 1.2, lamp: 0.6, from: -4, to: 4, back: (z) => z,
  panes: [{ side: 1, z: [2, 3], y: [0.6, 2.2] }], poles: [{ x: 0, z: -3 }],
};
/** Two triangles upright along the right side, from z0 to z1. */
const pane = (x: number, z0: number, z1: number, y0: number, y1: number) => [x, y0, z0, x, y1, z0, x, y1, z1, x, y0, z0, x, y1, z1, x, y0, z1];
/** A box to sit on in the middle of the car. */
const seat = new Mesher(true).box(0.4, 0.5, 0.4, '#335577', -0.6, 0.65, 0).corners;
const { data, pane: band } = roomPicture(room, pane(1.22, -2, 0, 1.2, 2.2), seat);
const at = (z: number, row: number) => (row * LONG + Math.floor(((z + 4) / 8) * LONG)) * 4, high = (y: number) => Math.floor(((y - LOW) / (room.ceiling - LOW)) * ROWS), across = (x: number) => Math.floor(((x + room.wall) / (2 * room.wall)) * ROWS);
const shader = (lib: 'basic' | 'physical') => { const { vertexShader, fragmentShader } = THREE.ShaderLib[lib]; return { vertexShader, fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms; };

describe('the picture a room is lit by', () => {
  it('knows where the panes are, on which side, those of the doors too', () => {
    expect(data[at(-1, high(1.7))]).toBe(255); expect(data[at(-1, high(1.7)) + 1]).toBe(0); // on the right, not on the left
    expect(data[at(-1, high(0.9))]).toBe(0); expect(data[at(1, high(1.7))]).toBe(0);
    expect(data[at(2.5, high(0.9))]).toBe(255);
    expect(band[0]).toBeCloseTo(1.2, 1); expect(band[1]).toBeCloseTo(2.2, 1);
  });
  it('has the sides more open by a window than between two, and evener from further off', () => {
    const open = (z: number, off: number) => data[at(z, ROWS + off)];
    expect(open(-1, 0)).toBeGreaterThan(230); expect(open(1, 0)).toBeLessThan(25);
    expect(open(-1, FAR - 1)).toBeLessThan(open(-1, 0)); expect(open(1, FAR - 1)).toBeGreaterThan(open(1, 0));
  });
  it('is darker on the floor round what stands there, and knows how high that is', () => {
    const shade = (x: number, z: number) => data[at(z, across(x)) + 2], tall = (x: number, z: number) => (data[at(z, across(x)) + 3] / 255) * TALL;
    expect(shade(-0.6, 0.26)).toBeLessThan(shade(-0.6, 0.5)); expect(shade(-0.6, 0.5)).toBeLessThan(shade(0.6, 1.5) + 1);
    expect(shade(0.05, -3)).toBeLessThan(shade(0.6, -1.5)); // round the foot of the pole
    expect(tall(-0.6, 0)).toBeCloseTo(0.5, 1); expect(tall(0.6, 1.5)).toBe(0); expect(tall(0.01, -3)).toBeCloseTo(TALL, 1);
  });
  it('gives panes to look into from within, turned to the room', () => {
    const g = panesWithin(room, pane(1.22, -2, 0, 1.2, 2.2)), p = g.attributes.position, n = g.attributes.normal;
    expect(p.count).toBe(12);
    for (let i = 0; i < p.count; i++) { expect(n.getX(i)).toBeCloseTo(-1, 5); expect(p.getX(i)).toBeLessThan(1.2); }
  });
});

describe('what a room is made of', () => {
  it('has in every corner what the part is made of and how high it is, the same all over one triangle', () => {
    const m = lightRoom(new Mesher(true).box(2.4, 0.02, 8, '#777777', 0, 0.39, 0).rod([0, 0.4, 1], [0, 2.4, 1], 0.02, '#ffcc22').box(0.1, 0.02, 7, '#ffffff', 0.6, 2.58, 0), room), g = m.build(), uv = g.attributes.uv, made = (i: number) => Math.floor(uv.getX(i) / 16), seen = new Set<number>();
    for (let i = 0; i < uv.count; i += 3) { expect(made(i + 1)).toBe(made(i)); expect(made(i + 2)).toBe(made(i)); seen.add(made(i)); }
    expect([...seen].sort()).toEqual([Made.Plain, Made.Shining, Made.Floor, Made.Gloss]);
    expect(mark(Made.Cloth, 1.25) % 16).toBeCloseTo(3.25); expect(Math.floor(mark(Made.Cloth, -5) / 16)).toBe(Made.Cloth); expect(Math.floor(mark(Made.Cloth, 50) / 16)).toBe(Made.Cloth);
  });
  it('keeps the colours as they are, without the light once baked into them', () => {
    const g = lightRoom(new Mesher(true).box(1, 1, 1, '#808080', 0, 1.5, 0), room).build(), c = g.attributes.color, grey = new THREE.Color('#808080').r;
    for (let i = 0; i < c.count; i++) expect(c.getX(i)).toBeCloseTo(grey, 5);
  });
  it('has round bars with ten sides or more where one stands right by them', () => {
    expect(new Mesher(true).rod([0, 0, 0], [0, 1, 0], 0.02, '#fff', 6).triangles).toBe(40); expect(new Mesher().rod([0, 0, 0], [0, 1, 0], 0.02, '#fff', 6).triangles).toBe(24);
  });
  it('has cloth and floor drawn once, even as a whole and without a seam', () => {
    const n = 512, d = grain(n), mean = (c: number) => { let s = 0; for (let i = c; i < d.length; i += 4) s += d[i]; return s / (n * n); };
    for (const c of [0, 1]) {
      expect(Math.abs(mean(c) - 127.5)).toBeLessThan(5); // from afar the part has its own colour
      const step = (x: number, x1: number) => { let s = 0; for (let y = 0; y < n; y++) s += Math.abs(d[(y * n + x) * 4 + c] - d[(y * n + x1) * 4 + c]); return s / n; };
      let inside = 0; for (let x = 0; x < 64; x++) inside = Math.max(inside, step(x * 7, x * 7 + 1)); expect(step(n - 1, 0)).toBeLessThanOrEqual(inside * 1.2);
    }
    expect(grain(n)).toEqual(d);
  });
  it('gets more of the sky by a window than between two, most where it faces one, and lamplight from above', () => {
    const m = roomy(roomFor(room, pane(1.22, -2, 0, 1.2, 2.2), seat)), g = new THREE.BufferGeometry(), at = [[1, 1, -1, 1, 0, 0], [1, 1, 1, 1, 0, 0], [1, 1, -1, -1, 0, 0], [0.6, 0.4, 0, 0, 1, 0], [0.6, 0.4, 0, 0, -1, 0]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((v) => v.slice(0, 3)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap((v) => v.slice(3)), 3));
    const s = steady(g, m).attributes.slow, lamp = (i: number) => s.getX(i), sky = (i: number) => s.getY(i);
    expect(sky(0)).toBeGreaterThan(2 * sky(1)); expect(sky(0)).toBeGreaterThan(2 * sky(2)); expect(lamp(3)).toBeGreaterThan(0.5); expect(lamp(4)).toBe(0);
    for (let i = 0; i < at.length; i++) { expect(Number.isFinite(lamp(i))).toBe(true); expect(sky(i)).toBeLessThan(1); }
    const plain = new THREE.BufferGeometry(); expect(steady(plain, new THREE.MeshBasicMaterial())).toBe(plain); expect(plain.attributes.slow).toBeUndefined();
  });
  it('is lit section by section in every vehicle, with its own windows and the same switch', () => {
    for (const k of Object.values(KINDS)) {
      const { parts } = k.model(), rooms = new Set(parts.map((p) => p.room));
      expect(rooms.size).toBeGreaterThan(1);
      for (const p of parts) {
        expect(p.room).toBeInstanceOf(THREE.MeshBasicMaterial); expect((p.room as THREE.MeshBasicMaterial).color).toBe(KINDS.sl18.model().material.lit.color);
        expect(p.panes!.geometry.attributes.position.count).toBeGreaterThan(20); expect(p.panes!.material.transparent).toBe(true);
      }
    }
  });
});

describe('the shaders of rooms and cabs', () => {
  it('fit those of three.js, and what shade/chunks.ts makes of them', () => {
    const chunks = { ...THREE.ShaderChunk } as Record<string, string>; patch(chunks);
    const r = roomFor(room, pane(1.22, -2, 0, 1.2, 2.2), seat);
    for (const [m, word] of [[roomy(r), 'roomLit(vColor.rgb'], [mirroring(r), 'roomGlass(']] as const) {
      const s = shader('basic'); m.onBeforeCompile(s, undefined as never);
      expect(s.fragmentShader).toContain(`outgoingLight = ${word}`); expect(s.vertexShader).toContain('vRoom = position'); expect(s.vertexShader).toContain(`uniform vec4 air[${FIELDS}]`); expect(s.vertexShader.includes('attribute vec2 slow')).toBe(word.startsWith('roomLit'));
      expect(s.fragmentShader).toContain('vec3 roomSee('); expect(s.uniforms.roomMap.value).toBe(r.map);
    }
    const s = shader('basic'), people = aboard(wardrobe().aboard); people.onBeforeCompile(s, undefined as never);
    expect(people.defines).toHaveProperty('ABOARD'); expect(s.fragmentShader).toContain('roomDay(vSelf.x'); expect(s.vertexShader).toContain('vSelf = '); expect(wardrobe().aboard.customProgramCacheKey()).not.toBe(people.customProgramCacheKey());
  });
  it('let sun and shade glide in: the mean of several places along the way, looked up once for a dot and not at the corners', () => {
    const r = roomFor(room, pane(1.22, -2, 0, 1.2, 2.2), seat), s = shader('basic'), c = shader('physical'), cab = indoors(new THREE.MeshStandardMaterial(), 0.42, 0.62, glassOf((q, y) => new THREE.Vector3(q, y, -1), [-1, 1], [1, 2]));
    roomy(r).onBeforeCompile(s, undefined as never); cab.onBeforeCompile(c, undefined as never);
    for (const [q, call] of [[s, 'in_ *= townSun(go, false)'], [c, 'in_ *= townSun(go, ahead)']] as const) {
      expect(q.fragmentShader).toContain(call); expect(q.vertexShader).not.toContain('airShadeMap');
      const at = [...q.fragmentShader.matchAll(/airShadeMap, s \+ way \* (-?[\d.]+)/g)].map((m) => +m[1]);
      expect(at.length).toBeGreaterThanOrEqual(5); expect(at.reduce((a, b) => a + b)).toBeCloseTo(0, 3); expect(Math.max(...at)).toBeLessThan(0.5); // even about the middle
      expect(q.fragmentShader.match(/uniform mat4 modelMatrix;/g)).toHaveLength(1);
    }
  });
  it('let the sun into a cab through its panes, and the sky by how near they are', () => {
    const panes = glassOf((s, y) => new THREE.Vector3(s, y, -1), [-1, 1], [1, 2]); expect(panes).toHaveLength(2);
    expect(panes[0].at.toArray()).toEqual([-0.5, 1.5, -1]); expect(panes[1].across.x).toBeCloseTo(0.5); expect(panes[1].up.y).toBeCloseTo(0.5);
    expect(glassOf((s, y) => new THREE.Vector3(1, y, s), [0, 1], [1, 2])).toHaveLength(1);
    const m = indoors(new THREE.MeshStandardMaterial(), 0.42, 0.62, panes), s = shader('physical'); m.onBeforeCompile(s, undefined as never);
    expect(m.defines).toMatchObject({ CAB_PANES: 2 }); expect(s.fragmentShader).toContain('directLight.color *= cabSun()'); expect(s.fragmentShader).toContain('irradiance += vCabSky * getHemisphereLightIrradiance'); expect(s.vertexShader).toContain('vCabSky = cabSky(');
    expect(() => cabbed(new THREE.MeshStandardMaterial(), 'nothing', 'sun', 1, 1, panes)).toThrow();
  });
});
