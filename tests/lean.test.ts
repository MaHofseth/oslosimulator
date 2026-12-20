import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { anywhere, around, extent, idle, indexed } from '../src/lean';
import { Herd } from '../src/ride/model';
import { Crowd, wardrobe } from '../src/world/stops/people';
import { car, parachute, van } from '../src/world/traffic/models';
import { gone } from '../src/world/world';

/** Every corner of every triangle in the order they are drawn, with all that belongs to it. */
const corners = (g: THREE.BufferGeometry): string => JSON.stringify(Object.keys(g.attributes).sort().map((name) => { const a = g.toNonIndexed().attributes[name]; return [name, [...a.array]]; }));
/** How far any part of a shape is from the point it is placed by. */
const reachOf = (g: THREE.BufferGeometry): number => { const p = g.attributes.position; let most = 0; for (let i = 0; i < p.count; i++) most = Math.max(most, Math.hypot(p.getX(i), p.getY(i), p.getZ(i))); return most; };
const looking = (x = 0, z = 0): THREE.PerspectiveCamera => { const c = new THREE.PerspectiveCamera(60, 1.6, 0.15, 2500); c.position.set(x, 2, z); c.updateMatrixWorld(); return c; }; // along -z

describe('drawing no more than can be seen', () => {
  it('keeps every triangle when corners are shared', () => {
    const loose = new THREE.IcosahedronGeometry(2, 2), was = corners(loose), n = loose.attributes.position.count;
    const g = indexed(loose);
    expect(corners(g)).toBe(was);
    expect(g.index!.count).toBe(n);
    const box = new THREE.BoxGeometry(1, 2, 3).toNonIndexed(), all = corners(box);
    expect(corners(indexed(box))).toBe(all);
    expect(box.attributes.position.count).toBe(24); // four to a side, as every side has its own normal
  });

  it('works out the corners of cars and bicycles once', () => {
    for (const g of [car().paint, car().trim, van().paint]) { expect(g.index).toBeTruthy(); expect(g.attributes.position.count).toBeLessThan(g.index!.count); }
    for (const g of [car().paint, van().paint]) expect(g.attributes.position.count).toBeLessThan(g.index!.count * 0.85); // what is round and not all edges
  });

  it('leaves hidden things where they were, and puts them right once they are seen', () => {
    const scene = idle(new THREE.Scene()), part = idle(new THREE.Group()), a = new THREE.Object3D(), b = new THREE.Object3D();
    a.add(b); part.add(a); scene.add(part); b.position.x = 1;
    scene.updateMatrixWorld();
    a.visible = false; a.position.x = 5; part.position.x = 100; scene.updateMatrixWorld();
    expect(b.matrixWorld.elements[12]).toBe(1);
    scene.updateMatrixWorld(); a.visible = true; scene.updateMatrixWorld();
    expect(b.matrixWorld.elements[12]).toBe(106);
    expect(b.getWorldPosition(new THREE.Vector3()).x).toBe(106);
  });

  it('never leaves out a copy that is in the picture', () => {
    const mesh = around(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.Material(), 1), 1), camera = looking(), view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    mesh.position.set(30, 0, -40); mesh.rotation.y = 2.1; mesh.updateMatrixWorld();
    let left = 0, seen = 0; const p = new THREE.Vector3();
    for (let x = -60; x <= 60; x += 7) for (let z = -60; z <= 60; z += 7) {
      mesh.setMatrixAt(0, new THREE.Matrix4().setPosition(x, 0, z));
      const drawn = anywhere(mesh, camera, 1), ball = new THREE.Sphere(p.set(x, 0, z).applyMatrix4(mesh.matrixWorld), 1);
      if (view.intersectsSphere(ball)) { seen++; expect(drawn, `${x} ${z}`).toBe(true); } else if (!drawn) left++;
    }
    expect(seen).toBeGreaterThan(20); expect(left).toBeGreaterThan(100);
    mesh.count = 0; expect(anywhere(mesh, camera, 1)).toBe(false);
  });

  it('knows how far people, cars and whoever rides reach', () => {
    for (const g of [...Object.values(car()), ...Object.values(van()), parachute()]) expect(reachOf(g)).toBeLessThan(6);
    const crowd = new Crowd(wardrobe(), 2, new THREE.Vector3());
    expect(crowd.mesh.userData.reach).toBeGreaterThan(reachOf(crowd.mesh.geometry) * 1.15 + 0.5); // tall ones, when they jump
    for (const kind of ['bike', 'scooter', 'rider', 'rack'] as const) { const { mesh } = new Herd(kind, 1); expect(mesh.userData.reach, kind).toBeGreaterThan(reachOf(mesh.geometry) + 0.5); }
  });

  it('measures a set whose copies are of different sizes, as trees are', () => {
    const g = new THREE.ConeGeometry(2, 9, 7).translate(0, 4.5, 0), mesh = new THREE.InstancedMesh(g, new THREE.Material(), 3);
    [1, 3.1, 0.6].forEach((s, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY(i).scale(new THREE.Vector3(s, s, s)).setPosition(i * 50, 0, 7)));
    expect(extent(mesh)).toBeGreaterThanOrEqual(reachOf(g) * 3.1 - 1e-3); expect(extent(mesh)).toBeLessThan(reachOf(g) * 3.1 * 1.3);
  });

  it('draws people coarsely in shadows and far away, with the same clothes and as tall', () => {
    const { mesh } = new Crowd(wardrobe(), 2, new THREE.Vector3()), g = mesh.geometry, range = () => ({ ...g.drawRange });
    const call = mesh as unknown as { onBeforeShadow(): void }, fine = range(); call.onBeforeShadow(); const rough = range();
    expect(rough.start).toBe(fine.count); expect(rough.start + rough.count).toBe(g.index!.count);
    expect(rough.count).toBeLessThan(fine.count * 0.4);
    const of = ({ start, count }: { start: number; count: number }) => { const box = new THREE.Box3(), parts = new Set<number>(), v = new THREE.Vector3(); for (let i = start; i < start + count; i++) { const k = g.index!.getX(i); box.expandByPoint(v.fromBufferAttribute(g.attributes.position, k)); parts.add(Math.round(g.attributes.part.getX(k))); } return { box, parts }; };
    const a = of(fine), b = of(rough);
    expect(b.box.min.distanceTo(a.box.min)).toBeLessThan(0.06); expect(b.box.max.distanceTo(a.box.max)).toBeLessThan(0.06);
    for (const p of b.parts) expect(a.parts.has(p), `part ${p}`).toBe(true);
  });

  it('leaves out only what is wholly beyond the fog and low on the horizon', () => {
    const box = (x: number, high: number) => new THREE.Mesh(new THREE.BoxGeometry(100, high, 100).translate(x, high / 2, 0)), eye = { x: 0, y: 2, z: 0 }, hide = (m: THREE.Mesh, fog = 900) => { m.geometry.computeBoundingSphere(); return gone(m, { x: 0, z: 0 }, eye, fog); };
    expect(hide(box(1000, 20))).toBe(true);
    expect(hide(box(940, 20))).toBe(false); // its near side is at 890
    expect(hide(box(1000, 120))).toBe(false); // stands up before the clouds
    expect(hide(box(400, 10), 330)).toBe(true); // snow
    expect(hide(box(0, 10))).toBe(false);
  });

  it('draws flat decals once and not twice', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : f.name.endsWith('.ts') ? [`${dir}/${f.name}`] : []));
    const twice = files('src/world').flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\bdecal: (?:make|paint|new THREE\.\w+)\((.*?)\}\)/gs)].filter(([, o]) => /transparent: true/.test(o) && /DoubleSide/.test(o) && !/forceSinglePass/.test(o)).map(() => f));
    expect(twice).toEqual([]);
  });
});
