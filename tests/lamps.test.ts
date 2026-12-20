import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { patch } from '../src/shade/chunks';
import { atDusk, dark, darken, duskOn } from '../src/shade/dark';
import { flood } from '../src/shade/flood';
import { dusk, GLOW, Kind, LAMP, Lamps, Moving, POOL, Rows } from '../src/shade/lamps';
import { Posts } from '../src/shade/posts';
import { rooms } from '../src/shade/rooms';

const lists = () => ({ pools: new Rows(POOL, 2), glows: new Rows(GLOW, 2), posts: new Rows(LAMP, 2), hung: new Rows(LAMP, 2) });
const street = (...at: [x: number, z: number, kind?: Kind][]): Float32Array => Float32Array.from(at.flatMap(([x, z, kind = Kind.post]) => [x, 8, z, 1, 0, kind, kind === Kind.shop ? 4 : 8, 1.6]));

describe('lamps after dark', () => {
  it('come on one by one, all of them in the evening', () => {
    const on = Array.from({ length: 400 }, (_, i) => dusk(i * 13.7, i * -7.1));
    expect(Math.min(...on)).toBeGreaterThanOrEqual(0.32); expect(Math.max(...on)).toBeLessThan(0.5); expect(new Set(on.map((v) => v.toFixed(2))).size).toBeGreaterThan(10);
  });
  it('are gathered near the eye, light further than they are drawn, and go with their piece of town', () => {
    const l = new Lamps(), to = lists(); l.set('a', street([0, 0], [100, 0], [400, 0], [2000, 0])); const was = l.version;
    l.gather(0, 0, 300, 900, 50, to);
    expect([to.pools.count, to.glows.count, to.posts.count]).toEqual([2, 3, 1]);
    l.drop('a'); expect(l.version).toBeGreaterThan(was); l.gather(0, 0, 300, 900, 50, to); expect(to.pools.count + to.glows.count + to.posts.count).toBe(0);
  });
  it('of the street leave out places where a model has its own, but not shops or stops', () => {
    const l = new Lamps(), to = lists(); l.set('a', street([2, 0], [60, 0], [4, 3, Kind.shop])); l.add(0, 5, 0); l.add(0, 5, 0);
    l.gather(0, 0, 300, 900, 300, to); expect([to.pools.count, to.posts.count]).toEqual([3, 1]);
    const stop = new Lamps(), all = lists(); stop.set('a', street([2, 0])); stop.add(0, 3, 0, { kind: Kind.stop }); stop.gather(0, 0, 300, 900, 300, all); expect(all.posts.count).toBe(1);
  });
  it('shine in tunnels from the start, and everywhere else not by day', () => {
    const l = new Lamps(), to = lists(); l.set('a', street([0, 0, Kind.tunnel], [50, 0])); l.gather(0, 0, 300, 900, 300, to);
    expect(to.pools.data[8]).toBeLessThan(0); expect(to.pools.data[POOL + 8]).toBeGreaterThan(0.3); expect(to.glows.count).toBe(1);
  });
  it('of vehicles are counted anew in every picture, and not at all by day', () => {
    const m = new Moving(); m.car(0, 0, 0, 0, -1, 4.2, 0.7); m.bike(0, 0, 0, 1, 0); m.front(0, 0, 0, 1, 0, true); expect(m.glows.count + m.pools.count).toBe(0);
    m.dark = 1; m.car(0, 0, 0, 0, -1, 4.2, 0.7); expect([m.glows.count, m.pools.count]).toEqual([4, 1]);
    const { data } = m.glows; expect(data[2]).toBeCloseTo(-2.1); expect(data[5]).toBeGreaterThan(0.5); // white in front
    expect(data[GLOW + 2]).toBeCloseTo(2.1); expect(data[GLOW + 5]).toBeLessThan(0.1); // and red behind
    expect(m.pools.data[2]).toBeLessThan(-4); m.clear(); expect(m.glows.count).toBe(0);
  });
  it('find room however many there are', () => {
    const r = new Rows(3, 1); for (let i = 0; i < 50; i++) r.data[r.next() + 2] = i;
    expect(r.count).toBe(50); expect(r.data[49 * 3 + 2]).toBe(49); expect(r.data[2]).toBe(0);
  });
  it('stand with their head where the light is, the foot on the ground', () => {
    const posts = new Posts(), one = new Rows(LAMP, 1), none = new Rows(LAMP, 1), i = one.next(); one.data.set([10, 20, 30, 0, 1, Kind.post, 8, 1.6], i); posts.set(one, none);
    const mesh = posts.group.children[0] as THREE.InstancedMesh, m = new THREE.Matrix4(); expect(mesh.count).toBe(1); mesh.getMatrixAt(0, m);
    expect(new THREE.Vector3(0, 0, 0).applyMatrix4(m).toArray()).toEqual([10, 20, 30]); expect(m.determinant()).toBeCloseTo(1);
    const foot = new THREE.Vector3(-1.6, -8, 0).applyMatrix4(m); expect(foot.x).toBeCloseTo(10); expect(foot.y).toBeCloseTo(12); expect(foot.z).toBeCloseTo(28.4); // the arm reaches along (0, 1)
  });
});

describe('what shines at night', () => {
  const compiled = (m: THREE.MeshStandardMaterial): string => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s as never, undefined as never); return s.fragmentShader; };
  it('lights landmarks only near them, only in the dark, and keeps their windows', () => {
    const m = flood(rooms(new THREE.MeshStandardMaterial()), 'opera'), code = compiled(m);
    expect(code).toMatch(/if \(airNight > \.3\)/); expect(code).toContain('1380.0, 1227.0'); expect(code).not.toContain('318.0, 718.0'); expect(code).toContain('roomLight(vRoom)');
    expect(flood(new THREE.MeshStandardMaterial(), 'radhuset').customProgramCacheKey()).not.toBe(flood(new THREE.MeshStandardMaterial(), 'slottet').customProgramCacheKey());
  });
  it('shows what is in shop windows', () => {
    const with_ = rooms(new THREE.MeshStandardMaterial(), { shown: 'vMapUv.x' }), without = rooms(new THREE.MeshStandardMaterial());
    expect(compiled(with_)).toContain('(vMapUv.x)'); expect(compiled(without)).not.toContain('vMapUv.x'); expect(with_.customProgramCacheKey()).not.toBe(without.customProgramCacheKey());
  });
  it('falls on all that takes light, behind a switch that is off by day', () => {
    const copy = { ...(THREE.ShaderChunk as unknown as Record<string, string>) }; patch(copy);
    expect(copy.lights_fragment_begin).toMatch(/if \(airPoolAt\.w > 0\.\) irradiance \+= airPool\(/); expect(Object.values(copy).join('\n')).toMatch(/if \(airPoolAt\.w > 0\. && rough/);
  });
  it('tells whoever follows the time of day, also those who come later', () => {
    const seen: number[] = [], m = duskOn({ envMapIntensity: 2 }, 0.1); atDusk((d) => seen.push(d)); darken(0.5); darken(1);
    expect(seen).toEqual([0, 0.5, 1]); expect(m.envMapIntensity).toBeCloseTo(0.2); const late = duskOn({ envMapIntensity: 1 }, 0.5); expect(late.envMapIntensity).toBe(0.5);
    darken(0); expect(dark.value).toBe(0); expect(m.envMapIntensity).toBe(2);
  });
});
