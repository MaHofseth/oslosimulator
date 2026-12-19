// Bench for src/world/areas/stortorvet.ts, with the real city around it. Add ?bare to the address to leave the city out.
// In the console: await view(x, z, above, lookX, lookZ, lookAbove, fov) in map metres with heights over the ground there,
// by('paulus-kirke', 90, 30, -22, 2, 11, 10, 22), weather('snow'), cost(), clearance().
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import type { Weather } from '../src/sim/tram';
import { Stortorvet } from '../src/world/areas/stortorvet';
import { frame } from '../src/world/landmarks/builder';
import { layout } from '../src/world/stops/layout';
import { Stops } from '../src/world/stops';
import { World } from '../src/world/world';

const SKY: Record<Weather, { haze: string; fog: [number, number]; sun: number; fill: number }> = {
  clear: { haze: '#cfdde6', fog: [180, 900], sun: 2.6, fill: 1.5 }, rain: { haze: '#98a4ab', fog: [60, 480], sun: 0.5, fill: 1.7 }, snow: { haze: '#cdd5db', fog: [40, 330], sun: 0.7, fill: 1.9 },
};
const net = (await (await fetch('/map/network.json')).json()) as NetworkData;
const started = performance.now(), area = new Stortorvet(net), took = performance.now() - started;
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.fog = new THREE.Fog('#fff', 1, 2);
const world = new World(net, { anisotropy: 8, baseUrl: '/' }), stops = new Stops(net), bare = new URLSearchParams(location.search).has('bare');
scene.add(fill, sun, sun.target, area.group);
if (!bare) scene.add(world.group, stops.group);

function render(): string {
  world.update(camera.position, 0.016); stops.update(camera.position, () => 6, undefined); area.update(camera.position);
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const text = `${renderer.info.render.calls} draws, ${renderer.info.render.triangles} triangles in all; area built in ${took.toFixed(0)} ms`;
  document.querySelector('#info')!.textContent = text;
  return text;
}
const meshes = () => area.group.children.flatMap((g) => (g.children as THREE.Mesh[]).map((m) => [g.name, m] as const));
const bench = {
  async view(x: number, z: number, above: number, lx: number, lz: number, up: number, fov = 62): Promise<string> {
    camera.position.set(x, 20, z); world.update(camera.position, 0.016); await world.ready(x, z); await world.ready(lx, lz);
    const floor = (a: number, b: number) => world.height(a, b) ?? 0;
    camera.position.set(x, floor(x, z) + above, z); camera.fov = fov;
    const target = new THREE.Vector3(lx, floor(lx, lz) + up, lz); camera.lookAt(target);
    sun.target.position.copy(target).setY(floor(lx, lz)); sun.position.copy(sun.target.position).add(new THREE.Vector3(-90, 140, 120));
    return render();
  },
  /** The same with places in the frame of one building: u along its front, v into it. */
  by(id: string, bearing: number, u: number, v: number, above: number, lu: number, lv: number, up: number, fov = 62): Promise<string> {
    const f = frame(net.landmarks!.find((l) => l.id === id)!.p, bearing), c = Math.cos(f.turn), s = Math.sin(f.turn), to = (a: number, b: number): [number, number] => [f.x + a * c - b * s, f.z - a * s - b * c];
    return bench.view(...to(u, v), above, ...to(lu, lv), up, fov);
  },
  weather(w: Weather): string {
    const s = SKY[w];
    scene.background = new THREE.Color(w === 'clear' ? '#a9c8de' : s.haze); Object.assign(scene.fog as THREE.Fog, { near: s.fog[0], far: s.fog[1] }).color.set(s.haze);
    sun.intensity = s.sun; fill.intensity = s.fill; area.setWeather(w); world.setWeather(w); stops.setWeather(w);
    return render();
  },
  cost(): Record<string, string> {
    const out: Record<string, string> = { built: `${took.toFixed(0)} ms` };
    for (const [site, m] of meshes()) out[site] = `${out[site] ?? ''} ${(m.geometry.index!.count / 3).toFixed(0)}`;
    return out;
  },
  /** Least distance in plan from a corner or edge of the models below 4.5 m to a track centre line, and corners that stand on a platform. */
  clearance(): object {
    const near = new Map<string, [number, number, number][]>(), key = (x: number, z: number) => `${Math.floor(x / 10)}_${Math.floor(z / 10)}`;
    net.edges.forEach((e) => { if (!e.tunnel) for (let j = 0; j + 1 < e.y.length; j++) for (let t = 0; t < 4; t++) { const x = e.p[j * 2] + ((e.p[j * 2 + 2] - e.p[j * 2]) * t) / 4, z = e.p[j * 2 + 1] + ((e.p[j * 2 + 3] - e.p[j * 2 + 1]) * t) / 4, k = key(x, z); near.set(k, [...(near.get(k) ?? []), [x, z, e.y[j]]]); } });
    const pads: [number, number][][] = [];
    for (const p of layout(net)) for (const run of p.runs) for (let j = 0; j + 1 < run.length; j++) { const [a, b] = [run[j], run[j + 1]]; pads.push([[a.x + a.nx * a.e, a.z + a.nz * a.e], [b.x + b.nx * b.e, b.z + b.nz * b.e], [b.x + b.nx * b.w, b.z + b.nz * b.w], [a.x + a.nx * a.w, a.z + a.nz * a.w]]); }
    const inside = (x: number, z: number, q: [number, number][]) => { let pos = false, neg = false; q.forEach(([ax, az], i) => { const [bx, bz] = q[(i + 1) % 4], c = (bx - ax) * (z - az) - (bz - az) * (x - ax); if (c > 0) pos = true; else neg = true; }); return !(pos && neg); };
    const track: Record<string, { gap: number; x: number; z: number; y: number }> = {}, onPad = new Map<string, number>();
    for (const [site, m] of meshes()) {
      const pos = m.geometry.attributes.position, idx = m.geometry.index!;
      for (let i = 0; i < idx.count; i += 3) for (let c = 0; c < 3; c++) {
        const a = idx.getX(i + c), b = idx.getX(i + ((c + 1) % 3)), l = Math.hypot(pos.getX(a) - pos.getX(b), pos.getZ(a) - pos.getZ(b)), n = Math.max(1, Math.ceil(l));
        for (let t = 0; t < n; t++) {
          const x = pos.getX(a) + ((pos.getX(b) - pos.getX(a)) * t) / n, z = pos.getZ(a) + ((pos.getZ(b) - pos.getZ(a)) * t) / n, y = pos.getY(a) + ((pos.getY(b) - pos.getY(a)) * t) / n;
          for (let dx = -10; dx <= 10; dx += 10) for (let dz = -10; dz <= 10; dz += 10) for (const [tx, tz, ty] of near.get(key(x + dx, z + dz)) ?? []) { if (y > ty + 4.5) continue; const d = Math.hypot(x - tx, z - tz); if (d < (track[site]?.gap ?? 99)) track[site] = { gap: d, x, z, y }; }
          if (y < 13 && pads.some((q) => Math.abs(q[0][0] - x) < 12 && Math.abs(q[0][1] - z) < 12 && inside(x, z, q))) onPad.set(`${site} ${x.toFixed(0)},${z.toFixed(0)}`, y);
        }
      }
    }
    return { track, onPad: [...onPad].slice(0, 40) };
  },
  height: (x: number, z: number) => world.height(x, z),
  area, world, scene, camera, renderer, THREE, net,
};
Object.assign(window, bench);
addEventListener('resize', render);
bench.weather('clear');
document.title = 'ready';
