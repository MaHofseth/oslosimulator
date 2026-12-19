// Bench for src/world/areas/vestbanen.ts, in world coordinates with the real streets around it.
// In the console: await view(x, z, up, toX, toZ, toY, fov), await cab('12', 0, metres, turn), weather('snow').
// `up` is metres above the terrain, `toY` above sea level. cab() is the driver's eye on a line, `turn` degrees to the left.
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import type { Weather } from '../src/sim/tram';
import { Vestbanen } from '../src/world/areas/vestbanen';
import { World } from '../src/world/world';

const SKY: Record<Weather, { haze: string; top: string; fog: [number, number]; sun: number; fill: number }> = {
  clear: { haze: '#cfdde6', top: '#4f8fc9', fog: [180, 900], sun: 2.6, fill: 1.5 }, rain: { haze: '#98a4ab', top: '#6f7d87', fog: [60, 480], sun: 0.5, fill: 1.7 }, snow: { haze: '#cdd5db', top: '#aab5be', fog: [40, 330], sun: 0.7, fill: 1.9 },
};
const net: NetworkData = await (await fetch('/map/network.json')).json();
const started = performance.now(), area = new Vestbanen(net), took = performance.now() - started;
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.fog = new THREE.Fog('#fff', 1, 2);
const world = new World(net, { anisotropy: 8, baseUrl: '/' });
scene.add(fill, sun, sun.target, area.group, world.group);

const info = document.querySelector('#info')!;
async function render(target: THREE.Vector3): Promise<string> {
  for (const p of [camera.position, target]) { world.update(p, 0.016); await world.ready(p.x, p.z); }
  world.update(camera.position, 0.016);
  sun.target.position.copy(camera.position).lerp(target, 0.5); sun.position.copy(sun.target.position).add(new THREE.Vector3(-90, 140, 120)); // the game's shadows reach 90 m
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  await area.basin.finish(); area.update(camera.position);
  world.group.visible = false; renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  world.group.visible = true; renderer.render(scene, camera);
  return (info.textContent = `${calls} draws, ${triangles} triangles for this area with shadows; built in ${took.toFixed(0)} ms`);
}
const bench = {
  async view(x: number, z: number, up: number, toX: number, toZ: number, toY: number, fov = 62): Promise<string> {
    world.update(camera.position.set(x, 0, z), 0.016); await world.ready(x, z);
    camera.position.y = (world.height(x, z) ?? 0) + up; camera.fov = fov;
    const target = new THREE.Vector3(toX, toY, toZ);
    camera.lookAt(target);
    return render(target);
  },
  async cab(line: string, dir: 0 | 1, s: number, turn = 0, fov = 62): Promise<string> {
    for (const l of net.lines.find((q) => q.id === line)!.dirs[dir].path) {
      const e = net.edges[l.edge];
      if (s > e.length) { s -= e.length; continue; }
      const n = e.y.length - 1, f = ((l.dir > 0 ? s : e.length - s) / e.length) * n, i = Math.min(n - 1, Math.floor(f)), p = (k: number) => new THREE.Vector3(e.p[k * 2], e.y[k], e.p[k * 2 + 1]), a = p(i), b = p(i + 1), way = b.clone().sub(a).multiplyScalar(l.dir);
      camera.position.copy(a.lerp(b, f - i)); camera.position.y += 2.5; camera.fov = fov;
      camera.rotation.set(0, Math.atan2(-way.x, -way.z) + (turn * Math.PI) / 180, 0, 'YXZ');
      return render(camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(60)));
    }
    throw new Error('beyond the end of the line');
  },
  /** Distance along a line where it passes closest to a place. */
  near(line: string, dir: 0 | 1, x: number, z: number): number {
    let at = 0, best = Infinity, found = 0;
    for (const l of net.lines.find((q) => q.id === line)!.dirs[dir].path) { const e = net.edges[l.edge], n = e.y.length - 1; for (let i = 0; i <= n; i++) { const d = Math.hypot(e.p[i * 2] - x, e.p[i * 2 + 1] - z); if (d < best) { best = d; found = at + (l.dir > 0 ? i / n : 1 - i / n) * e.length; } } at += e.length; }
    return Math.round(found);
  },
  weather(w: Weather): void {
    const s = SKY[w];
    scene.background = new THREE.Color(w === 'clear' ? '#a9c8de' : s.haze); Object.assign(scene.fog as THREE.Fog, { near: s.fog[0], far: s.fog[1] }).color.set(s.haze);
    sun.intensity = s.sun; fill.intensity = s.fill; area.setWeather(w); world.setWeather(w);
  },
  counts: () => area.group.children.map((g) => `${g.name}: ${g.children.map((m) => (m as THREE.Mesh).geometry.index!.count / 3).join(' + ')}`).join('\n'),
  area, world, scene, camera, renderer, THREE, net,
};
Object.assign(window, bench);
bench.weather('clear');
await bench.view(150, 840, 2.5, 40, 800, 12);
