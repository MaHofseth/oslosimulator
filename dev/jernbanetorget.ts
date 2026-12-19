// Bench for src/world/jernbanetorget.ts, with the real city around it. Add ?bare to the address to leave the city out.
// In the console: view(x, z, height, lookX, lookZ, lookY, fov) in map metres, cab(stop, dir, back), weather('snow'), clearance().
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import type { Weather } from '../src/sim/tram';
import { Jernbanetorget } from '../src/world/jernbanetorget';
import { layout } from '../src/world/stops/layout';

const SKY: Record<Weather, { haze: string; fog: [number, number]; sun: number; fill: number }> = {
  clear: { haze: '#cfdde6', fog: [180, 900], sun: 2.6, fill: 1.5 }, rain: { haze: '#98a4ab', fog: [60, 480], sun: 0.5, fill: 1.7 }, snow: { haze: '#cdd5db', fog: [40, 330], sun: 0.7, fill: 1.9 },
};
const net = (await (await fetch('/map/network.json')).json()) as NetworkData;
const started = performance.now(), square = new Jernbanetorget(net), took = performance.now() - started;
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.fog = new THREE.Fog('#fff', 1, 2);
scene.add(fill, sun, sun.target, square.group);

const mid = new THREE.Vector3(1270, 4, 790), bare = new URLSearchParams(location.search).has('bare');
let around: { group: THREE.Group; update(): void; setWeather(w: Weather): void; height(x: number, z: number): number | undefined } | undefined;
if (bare) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2).translate(1280, 2.5, 800), new THREE.MeshStandardMaterial({ color: '#8f8c86' }));
  floor.receiveShadow = true; scene.add(floor);
} else {
  const { World } = await import('../src/world/world'), { Stops } = await import('../src/world/stops');
  const world = new World(net, { anisotropy: 8, baseUrl: '/' }), stops = new Stops(net);
  scene.add(world.group, stops.group);
  around = { group: world.group, height: (x, z) => world.height(x, z), setWeather: (w) => { world.setWeather(w); stops.setWeather(w); }, update: () => { world.update(camera.position, 0.016); stops.update(camera.position, () => 6, undefined); } };
  camera.position.copy(mid); around.update();
  await world.ready(mid.x, mid.z);
}

function render(): string {
  around?.update(); square.update(camera.position);
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const text = `${renderer.info.render.calls} draws, ${renderer.info.render.triangles} triangles in all; square built in ${took.toFixed(0)} ms`;
  document.querySelector('#info')!.textContent = text;
  return text;
}
const bench = {
  view(x: number, z: number, y: number, lx = 1265, lz = 800, ly = 12, fov = 62): string {
    camera.position.set(x, y, z); camera.fov = fov;
    const target = new THREE.Vector3(lx, ly, lz); camera.lookAt(target);
    sun.target.position.copy(target).setY(3); sun.position.copy(sun.target.position).add(new THREE.Vector3(-90, 140, 120));
    return render();
  },
  /** From the cab, `back` metres before the front of the tram stands at platform `i` of the stop. */
  cab(i: number, back = 0, side = 0): string {
    const site = net.stops.filter((s) => s.name === 'Jernbanetorget')[i], e = net.edges[site.edge], n = e.y.length;
    const s = Math.max(0, Math.min(e.length, site.s - site.dir * back)), j = Math.min(n - 2, Math.floor((s / e.length) * (n - 1)));
    const x = e.p[j * 2], z = e.p[j * 2 + 1], dx = (e.p[j * 2 + 2] - x) * site.dir, dz = (e.p[j * 2 + 3] - z) * site.dir, l = Math.hypot(dx, dz), a = Math.atan2(dz, dx) + side;
    bench.view(x, z, e.y[j] + 2.6, x + Math.cos(a) * 30, z + Math.sin(a) * 30, e.y[j] + 4.5, 62);
    return `${site.lines.join('/')} heading ${((Math.atan2(dx, -dz) * 180) / Math.PI).toFixed(0)} deg, ${l.toFixed(1)}`;
  },
  weather(w: Weather): string {
    const s = SKY[w];
    scene.background = new THREE.Color(w === 'clear' ? '#a9c8de' : s.haze); Object.assign(scene.fog as THREE.Fog, { near: s.fog[0], far: s.fog[1] }).color.set(s.haze);
    sun.intensity = s.sun; fill.intensity = s.fill; square.setWeather(w); around?.setWeather(w);
    return render();
  },
  cost: () => square.group.children.map((m) => (m as THREE.Mesh).geometry.index!.count / 3),
  /** Distance in plan from every triangle, at any height, to every surface track centre line, and any overlap with a platform. */
  clearance(): object {
    const points: [number, number, number][] = [];
    net.edges.forEach((e, i) => {
      if (e.tunnel) return;
      for (let j = 0; j + 1 < e.y.length; j++) for (let t = 0; t < 4; t++) {
        const x = e.p[j * 2] + ((e.p[j * 2 + 2] - e.p[j * 2]) * t) / 4, z = e.p[j * 2 + 1] + ((e.p[j * 2 + 3] - e.p[j * 2 + 1]) * t) / 4;
        if (x > 1150 && x < 1550 && z > 650 && z < 1000) points.push([x, z, i]);
      }
    });
    const ground: [number, number][][] = [];
    for (const p of layout(net)) for (const run of p.runs) for (let j = 0; j + 1 < run.length; j++) { const [a, b] = [run[j], run[j + 1]]; ground.push([[a.x + a.nx * a.e, a.z + a.nz * a.e], [b.x + b.nx * b.e, b.z + b.nz * b.e], [b.x + b.nx * b.w, b.z + b.nz * b.w], [a.x + a.nx * a.w, a.z + a.nz * a.w]]); }
    const quads = ground.filter(([[x, z]]) => x > 1150 && x < 1550 && z > 650 && z < 1000);
    const toSegment = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
    const within = (x: number, z: number, t: [number, number][]) => { let pos = false, neg = false; t.forEach(([ax, az], i) => { const [bx, bz] = t[(i + 1) % t.length], c = (bx - ax) * (z - az) - (bz - az) * (x - ax); if (c > 1e-9) pos = true; if (c < -1e-9) neg = true; }); return !(pos && neg); };
    const gap = (x: number, z: number, t: [number, number][]) => (within(x, z, t) && Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0])) > 1e-6 ? 0 : Math.min(...t.map(([ax, az], i) => toSegment(x, z, ax, az, ...t[(i + 1) % t.length]))));
    let track = { gap: 99, x: 0, z: 0, y: 0, edge: -1 }, platform = { gap: 99, x: 0, z: 0, y: 0 }, checked = 0;
    for (const mesh of square.group.children as THREE.Mesh[]) {
      const pos = mesh.geometry.attributes.position, idx = mesh.geometry.index!, { x: ox, z: oz } = square.group.position;
      for (let i = 0; i < idx.count; i += 3) {
        const v = [0, 1, 2].map((j) => idx.getX(i + j)), t = v.map((j): [number, number] => [pos.getX(j) + ox, pos.getZ(j) + oz]), y = pos.getY(v[0]);
        const r = Math.max(...t.map(([x, z]) => Math.hypot(x - t[0][0], z - t[0][1])));
        checked++;
        for (const [x, z, edge] of points) { if (Math.hypot(x - t[0][0], z - t[0][1]) - r > track.gap) continue; const d = gap(x, z, t); if (d < track.gap) track = { gap: d, x, z, y, edge }; }
        for (const q of quads) {
          if (Math.hypot(q[0][0] - t[0][0], q[0][1] - t[0][1]) - r - 8 > platform.gap) continue;
          const d = Math.min(...q.map(([x, z]) => gap(x, z, t)), ...t.map(([x, z]) => gap(x, z, q)));
          if (d < platform.gap) platform = { gap: d, x: t[0][0], z: t[0][1], y };
        }
      }
    }
    return { track, platform, triangles: checked, trackPoints: points.length, platformPieces: quads.length };
  },
  height: (x: number, z: number) => around?.height(x, z),
  square, scene, camera, renderer, THREE,
};
Object.assign(window, bench);
addEventListener('resize', render);
bench.weather('clear');
bench.view(1205, 850, 24, 1262, 790, 12);
