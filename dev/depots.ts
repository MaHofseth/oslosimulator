import * as THREE from 'three';
import type { DepotId, NetworkData } from '../src/map';
import { Depots } from '../src/world/depots';
import { World } from '../src/world/world';

// Tries the depots without the game, on plain ground, or in the real city with ?world. From the console: view('grefsen', 'air' | 'start' | 'out' | [x,y,z, tx,ty,tz]).
const load = async (url: string): Promise<NetworkData> => {
  const r = await fetch(url);
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(url);
  return r.json();
};
const net = await load('/map/network.json');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
scene.background = new THREE.Color('#b9cfdf');
scene.fog = new THREE.Fog('#cfdde6', 180, 900);
const sun = new THREE.DirectionalLight('#fff1da', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.add(new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5), sun, sun.target);

const before = performance.now(), depots = new Depots(net), built = performance.now() - before;
scene.add(depots.group);
const world = location.search === '?world' ? new World(net, { anisotropy: 8, baseUrl: '/' }) : undefined;
if (world) scene.add(world.group);
// Rails and ground near the depots.
const steel = new THREE.MeshStandardMaterial({ color: '#b7bcc0' }), land = new THREE.MeshStandardMaterial({ color: '#a39d92' });
if (!world) for (const d of net.depots) {
  const s = net.edges[d.start.edge], i = Math.round((d.start.s / s.length) * (s.y.length - 1)), [cx, cz] = [s.p[i * 2], s.p[i * 2 + 1]];
  const pos: number[] = [], idx: number[] = [];
  let low = Infinity;
  net.edges.forEach((e) => {
    for (const side of [-0.7175, 0.7175]) for (let k = 0; k < e.y.length; k++) {
      const [x, z] = [e.p[k * 2], e.p[k * 2 + 1]];
      if (Math.hypot(x - cx, z - cz) > 350) continue;
      if (e.depot) low = Math.min(low, e.y[k]);
      const j = k ? k - 1 : k + 1, sg = k ? 1 : -1, l = Math.hypot(x - e.p[j * 2], z - e.p[j * 2 + 1]) * sg || 1, dx = (x - e.p[j * 2]) / l, dz = (z - e.p[j * 2 + 1]) / l, n = pos.length / 3;
      for (const w of [-0.035, 0.035]) pos.push(x - dz * (side + w), e.y[k] + 0.07, z + dx * (side + w));
      if (k) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), land);
  ground.position.set(cx, low - 0.02, cz); ground.receiveShadow = true;
  steel.side = THREE.DoubleSide;
  scene.add(new THREE.Mesh(g, steel), ground);
}

const at = (id: DepotId, ahead: number, up: number) => {
  const d = net.depots.find((q) => q.id === id)!;
  let { edge, dir, s } = d.start, left = ahead;
  for (;;) {
    const e = net.edges[edge], room = dir === 1 ? e.length - s : s;
    if (left <= room || !e.next[dir === 1 ? 'b' : 'a'].length) { s = Math.max(0, Math.min(e.length, s + dir * left)); break; }
    left -= room;
    const n = e.next[dir === 1 ? 'b' : 'a'][0];
    edge = n.edge; dir = n.dir; s = dir === 1 ? 0 : net.edges[edge].length;
  }
  const e = net.edges[edge], n = e.y.length - 1, f = Math.min(n - 1e-6, (s / e.length) * n), i = Math.floor(f), t = f - i;
  const v = (j: number) => new THREE.Vector3(e.p[j * 2], e.y[j], e.p[j * 2 + 1]), a = v(i), b = v(i + 1);
  return { eye: a.clone().lerp(b, t).add(new THREE.Vector3(0, up, 0)), way: b.sub(a).normalize().multiplyScalar(dir) };
};
function view(id: DepotId, what: 'air' | 'start' | 'out' | number[] = 'air', ahead = 0): void {
  if (Array.isArray(what)) { camera.position.set(what[0], what[1], what[2]); camera.lookAt(what[3], what[4], what[5]); }
  else {
    const p = at(id, what === 'air' ? 0 : ahead, what === 'air' ? 0 : 2.2);
    if (what === 'air') { camera.position.copy(p.eye).add(new THREE.Vector3(-120, 90, 120)); camera.lookAt(p.eye); }
    else { camera.position.copy(p.eye); camera.lookAt(p.eye.clone().add(p.way)); }
  }
  draw();
}
/** Waits for the streets around a place. */
async function settle(id: DepotId): Promise<void> {
  const d = net.depots.find((q) => q.id === id)!, p = net.edges[d.start.edge].p;
  const timer = setInterval(() => world?.update(new THREE.Vector3(p[0], 115, p[1]), 0.1), 16);
  await world?.ready(p[0], p[1]);
  await new Promise((r) => setTimeout(r, 1500));
  clearInterval(timer);
}
function weather(w: 'clear' | 'rain' | 'snow'): void { depots.setWeather(w); world?.setWeather(w); for (let i = 0; i < 60; i++) world?.update(camera.position, 0.1); draw(); }
function draw(): void {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  camera.getWorldDirection(sun.target.position).multiplyScalar(45).add(camera.position);
  sun.position.copy(sun.target.position).add(new THREE.Vector3(-90, 140, 120));
  depots.update(camera.position);
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  document.querySelector('#info')!.textContent = `${calls} calls, ${triangles} triangles (with shadows), built in ${built.toFixed(0)} ms`;
}
addEventListener('resize', draw);
/** Meshes and triangles per depot. */
const count = () => depots.group.children.map((g) => {
  const out: Record<string, number> = {};
  let calls = 0;
  g.traverse((o) => { if (o instanceof THREE.Mesh) { calls++; out[o.name] = (out[o.name] ?? 0) + (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o instanceof THREE.InstancedMesh ? o.count : 1); } });
  return { name: g.name, calls, total: Object.values(out).reduce((a, b) => a + b, 0), ...out };
});
Object.assign(window, { settle, weather, world, view, count, net, depots, camera, scene, draw, THREE });
view('grefsen');
