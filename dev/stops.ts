/** Test bench for src/world/stops.ts: jump to any stop. Open /dev/stops.html. */
import * as THREE from 'three';
import type { EdgeData, NetworkData } from '../src/map';
import type { Weather } from '../src/sim/tram';
import { Stops } from '../src/world/stops';
import { behind, surface } from '../src/world/stops/layout';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const FOG: Record<Weather, [string, number, number, number, number]> = { clear: ['#cfdde6', 180, 900, 2.6, 1.5], rain: ['#98a4ab', 60, 480, 0.5, 1.7], snow: ['#cdd5db', 40, 330, 0.7, 1.9] };

const net: NetworkData = await (await fetch('/map/network.json')).json();
const t0 = performance.now(), stops = new Stops(net), built = performance.now() - t0;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fog = new THREE.Fog('#fff', 1, 2), fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
scene.fog = fog; scene.add(fill, sun, sun.target, stops.group, rails(net.edges));
const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6f7276' }));
floor.receiveShadow = true; scene.add(floor, ground(net.edges));

const tram = new THREE.Group();
scene.add(tram);
let site = 0, view = 'cab', weather: Weather = 'clear', boarding: { site: number; left: number } | undefined, opened = 0, calls = 0, cost = 0;
const gone = new Set<number>(), waiting = (id: number) => (gone.has(id) ? 0 : 4 + ((id * 7) % 18));

/** The track `back` metres behind the stopping marker. */
function poses(): (back: number) => { x: number; y: number; z: number; dx: number; dz: number } {
  const s = stops.platforms[site].site, link = { edge: s.edge, dir: s.dir };
  return (back) => {
    const at = behind(net.edges, link, s.s, back), q = net.edges[at.link.edge], i = Math.min(q.y.length - 2, Math.floor((at.s / q.length) * (q.y.length - 1)));
    const f = (at.s / q.length) * (q.y.length - 1) - i, dx = q.p[i * 2 + 2] - q.p[i * 2], dz = q.p[i * 2 + 3] - q.p[i * 2 + 1], l = Math.hypot(dx, dz);
    return { x: q.p[i * 2] + dx * f, y: q.y[i], z: q.p[i * 2 + 1] + dz * f, dx: (dx / l) * at.link.dir, dz: (dz / l) * at.link.dir };
  };
}
function aim(): void {
  const p = stops.platforms[site], s = p.site, pose = poses();
  const m = pose(0), mid = pose(Math.min(p.length / 2, 18)), c = pose(view === 'near' ? 20 : 60), n = { x: -m.dz * s.side, z: m.dx * s.side };
  floor.position.set(m.x, m.y - 12, m.z);
  if (view === 'above') { camera.position.set(mid.x - n.x * 26 - m.dx * 14, mid.y + 24, mid.z - n.z * 26 - m.dz * 14); camera.lookAt(mid.x, mid.y, mid.z); }
  else if (view === 'side') { const w = surface(p, p.marker - 3).w || 3; camera.position.set(m.x - m.dx * 3 + n.x * (w - 1.2), m.y + 1.9, m.z - m.dz * 3 + n.z * (w - 1.2)); camera.lookAt(mid.x + n.x * 2.6, mid.y + 1.2, mid.z + n.z * 2.6); }
  else if (view === 'shelter') { // from across the track, at eye height, a little behind
    const i = p.items.find((o) => o.kind === 'shelter') ?? p.items.find((o) => o.kind === 'column') ?? p.items[0], back = i.along / 2 + 3.2;
    camera.position.set(i.x - i.tx * back - i.nx * 1.5, i.y + 1.7, i.z - i.tz * back - i.nz * 1.5); camera.lookAt(i.x + i.nx * i.r, i.y + 1.45, i.z + i.nz * i.r);
  } else { camera.position.set(c.x, c.y + 2.2, c.z); const a = pose(view === 'near' ? 2 : 35); camera.lookAt(a.x, a.y + 1.6, a.z); }
  sun.target.position.set(m.x, m.y, m.z); sun.position.copy(sun.target.position).add(new THREE.Vector3(-90, 140, 120));
  tram.visible = false;
}
/** Puts the real tram model at the marker, doors open, to check clearances. */
async function showTram(): Promise<void> {
  const { Vehicle } = await import('../src/vehicle'), pose = poses(), v = new Vehicle({ pose: (s: number) => pose(100 - s) });
  v.doorSide = stops.platforms[site].site.side;
  const state = { s: 100, v: 0, notch: 0, emergency: false, doorsOpen: true, slipping: false, passengers: 0 } as never;
  for (let i = 0; i < 40; i++) v.update(state, 50, false, 0.1);
  tram.clear(); tram.add(v.group); tram.visible = true;
}
function frame(): void {
  if (boarding) {
    boarding.left = Math.max(0, Math.ceil(22 - (performance.now() - opened) / 500));
    if (performance.now() - opened > 14000) boarding = undefined;
  }
  const t = performance.now();
  stops.update(camera.position, waiting, boarding);
  cost += (performance.now() - t - cost) * 0.05;
  renderer.info.autoReset = false; renderer.info.reset();
  stops.group.visible = false; renderer.render(scene, camera); const without = renderer.info.render.calls;
  stops.group.visible = true; renderer.info.reset(); renderer.render(scene, camera);
  calls = renderer.info.render.calls - without;
  const s = stops.platforms[site];
  $('info').textContent = `#${s.site.id} edge ${s.site.edge} dir ${s.site.dir} side ${s.site.side}, ${s.length.toFixed(0)} m, ${s.runs.length} run(s), shelter ${s.site.shelter}. ${calls} draw calls with shadows, ${(renderer.info.render.triangles / 1000).toFixed(0)}k triangles, update ${cost.toFixed(2)} ms, built in ${built.toFixed(0)} ms`;
}
function setWeather(w: Weather): void {
  weather = w; const [c, near, far, s, f] = FOG[w];
  fog.color.set(c); fog.near = near; fog.far = far; scene.background = fog.color; sun.intensity = s; fill.intensity = f; stops.setWeather(w);
  (floor.material as THREE.MeshStandardMaterial).color.set(w === 'snow' ? '#dfe3e7' : '#6f7276');
}
function go(id: number): void { site = (id + stops.platforms.length) % stops.platforms.length; $<HTMLSelectElement>('site').value = String(site); aim(); }
function open(): void { boarding = { site, left: 22 }; opened = performance.now(); gone.add(site); }

stops.platforms.forEach((p, i) => $('site').append(new Option(`${p.site.name} (${p.site.lines.join(', ')}) ${p.calls[0] ? `to ${p.calls[0].to}` : ''} #${i}`, String(i))));
$('site').onchange = (e) => go(Number((e.target as HTMLSelectElement).value));
$('next').onclick = () => go(site + 1); $('back').onclick = () => go(site - 1);
$('pair').onclick = () => { const all = stops.platforms.map((p, i) => ({ p, i })).filter((o) => o.p.site.name === stops.platforms[site].site.name); go(all[(all.findIndex((o) => o.i === site) + 1) % all.length].i); };
$('view').onchange = (e) => { view = (e.target as HTMLSelectElement).value; aim(); };
$('weather').onchange = (e) => setWeather((e.target as HTMLSelectElement).value as Weather);
$('board').onclick = open; $('tram').onclick = () => void showTram();
addEventListener('resize', resize);
function resize(): void { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
resize(); setWeather('clear'); go(0);
renderer.setAnimationLoop(frame);
Object.assign(window, { __stops: { net, stops, go, setWeather, open, showTram, frame, camera, renderer, scene, view: (v: string) => { view = v; aim(); }, named: (n: string) => stops.platforms.filter((p) => p.site.name.includes(n)).map((p) => p.site.id), get cost() { return cost; }, get calls() { return calls; } } });

/** Level ground 14 m to both sides of every track. */
function ground(edges: EdgeData[]): THREE.Object3D {
  const v: number[] = [], idx: number[] = [];
  for (const e of edges) for (let i = 0; i < e.y.length; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(e.y.length - 1, i + 1) * 2, dx = e.p[b] - e.p[a], dz = e.p[b + 1] - e.p[a + 1], l = Math.hypot(dx, dz) || 1, n = v.length / 3;
    for (const k of [-14, 14]) v.push(e.p[i * 2] - (dz / l) * k, e.y[i] - 0.03, e.p[i * 2 + 1] + (dx / l) * k);
    if (i) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
  const m = floor.material;
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true;
  return mesh;
}
function rails(edges: EdgeData[]): THREE.Object3D {
  const v: THREE.Vector3[] = [];
  for (const e of edges) for (let i = 1; i < e.y.length; i++) {
    const x = e.p[i * 2 - 2], z = e.p[i * 2 - 1], X = e.p[i * 2], Z = e.p[i * 2 + 1], l = Math.hypot(X - x, Z - z) || 1, a = (-(Z - z) / l) * 0.72, b = ((X - x) / l) * 0.72;
    for (const k of [-1, 1]) v.push(new THREE.Vector3(x + a * k, e.y[i - 1] + 0.04, z + b * k), new THREE.Vector3(X + a * k, e.y[i] + 0.04, Z + b * k));
  }
  return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({ color: '#e8edf0' }));
}

// Other files change all the time while several people work on the game; only reload by hand.
import.meta.hot?.on('vite:beforeFullReload', () => { throw new Error('Reload skipped'); });
