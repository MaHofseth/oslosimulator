// Bench for src/world/areas/karljohan.ts and karljohansgate.ts (gate, with the street in it). In the console: at('slottet', u, v, eye, lookU, lookV, lookY, fov) in the frame of a
// building (u along its front, v into it, eye height over the ground), map(x, z, eye, toX, toZ, toY, fov) in map metres, weather('snow').
// await city(x, z) puts the real streets, houses and trees around a place; await sheet([[x, z, eye, toX, toZ, toY, fov], ...], across)
// shows several views at once.
import * as THREE from 'three';
import type { NetworkData } from '../src/map';
import type { Weather } from '../src/sim/tram';
import { KarlJohan } from '../src/world/areas/karljohan';
import { KarlJohansGate } from '../src/world/areas/karljohansgate';
import { frame } from '../src/world/landmarks/builder';
import { Terrain } from '../src/world/terrain';

const FRONTS: Record<string, number> = { slottet: 120, 'domus-media': 210, 'domus-academica': 300, 'domus-bibliotheca': 120, nasjonalgalleriet: 120, 'historisk-museum': 300 };
const SKY: Record<Weather, { haze: string; top: string; fog: [number, number]; sun: number; fill: number }> = {
  clear: { haze: '#cfdde6', top: '#4f8fc9', fog: [180, 900], sun: 2.6, fill: 1.5 }, rain: { haze: '#98a4ab', top: '#6f7d87', fog: [60, 480], sun: 0.5, fill: 1.7 }, snow: { haze: '#cdd5db', top: '#aab5be', fog: [40, 330], sun: 0.7, fill: 1.9 },
};
const net: NetworkData = await (await fetch('/map/network.json')).json();
const started = performance.now(), area = new KarlJohan(net), took = performance.now() - started;
await area.ready;
const late = performance.now() - started - took;
const gate = new KarlJohansGate(net, area); await gate.finish();
const terrain = new Terrain(net, '/');
await Promise.all(['0_0', '-1_0', '1_0', '0_-1', '-1_-1', '0_1', '1_1', '2_1'].map((k) => terrain.load(k)));
const height = (x: number, z: number): number => terrain.height(x, z) ?? 10;

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
scene.fog = new THREE.Fog('#fff', 1, 2);
const ground = new THREE.PlaneGeometry(800, 500, 80, 50).rotateX(-Math.PI / 2).translate(250, 0, 250), gp = ground.attributes.position;
for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i)));
ground.computeVertexNormals();
const floor = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ color: '#8f8c86', roughness: 1 }));
floor.receiveShadow = true;
const steel = new THREE.LineBasicMaterial({ color: '#333' }), bare = new THREE.Group();
for (const e of net.edges) if (!e.tunnel && e.p[0] > -200 && e.p[0] < 700 && e.p[1] > 0 && e.p[1] < 500) bare.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(e.y.map((y, i) => new THREE.Vector3(e.p[i * 2], y + 0.1, e.p[i * 2 + 1]))), steel));
bare.add(floor);
scene.add(fill, sun, sun.target, area.group, gate.group, bare);

let world: import('../src/world/world').World | undefined, update = (): void => {}, setCity = (_w: Weather): void => {};
function render(): string {
  update(); area.update(camera.position); gate.update(camera.position, 0.05);
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  return (document.querySelector('#info')!.textContent = `${calls} draws, ${triangles} triangles incl. shadows; built in ${took.toFixed(0)} ms, squares ${late.toFixed(0)} ms later, street ${gate.took.all.toFixed(0)} ms (longest ${gate.took.most.toFixed(0)})`);
}
const bench = {
  map(x: number, z: number, eye: number, toX: number, toZ: number, toY: number, fov = 62): string {
    camera.position.set(x, height(x, z) + eye, z); camera.fov = fov; camera.lookAt(toX, toY, toZ);
    sun.target.position.set(toX, height(toX, toZ), toZ); sun.position.copy(sun.target.position).add(new THREE.Vector3(-90, 140, 120));
    return render();
  },
  at(id: string, u: number, v: number, eye: number, lu: number, lv: number, ly: number, fov = 62): string {
    const f = frame(net.landmarks!.find((l) => l.id === id)!.p, FRONTS[id]), c = Math.cos(f.turn), s = Math.sin(f.turn);
    const to = (a: number, b: number): [number, number] => [f.x + c * a - s * b, f.z - s * a - c * b], [x, z] = to(u, v), [lx, lz] = to(lu, lv);
    return bench.map(x, z, eye, lx, lz, height(lx, lz) + ly, fov);
  },
  weather(w: Weather): string {
    const s = SKY[w];
    scene.background = new THREE.Color(w === 'clear' ? '#a9c8de' : s.haze); Object.assign(scene.fog as THREE.Fog, { near: s.fog[0], far: s.fog[1] }).color.set(s.haze);
    sun.intensity = s.sun; fill.intensity = s.fill; (floor.material as THREE.MeshStandardMaterial).color.set(w === 'snow' ? '#e6ebef' : '#8f8c86');
    area.setWeather(w); gate.setWeather(w); setCity(w);
    return render();
  },
  async city(x = 330, z = 260): Promise<string> {
    if (!world) {
      const { World } = await import('../src/world/world'), town = (world = new World(net, { anisotropy: 8, baseUrl: '/' }));
      bare.visible = false; scene.add(town.group); update = () => town.update(camera.position, 0.016); setCity = (w) => town.setWeather(w);
    }
    camera.position.set(x, 60, z); update();
    await world.ready(x, z);
    return render();
  },
  async sheet(views: [number, number, number, number, number, number, number?][], across = 2): Promise<string> {
    const board = document.querySelector<HTMLCanvasElement>('#sheet') ?? document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'sheet', style: 'position:fixed;inset:0;width:100%;height:100%' }));
    board.width = innerWidth * 2; board.height = innerHeight * 2;
    const c = board.getContext('2d')!, w = board.width / across, h = board.height / Math.ceil(views.length / across), out: string[] = [];
    for (const [i, [x, z, ...v]] of views.entries()) {
      if (world) await bench.city(x, z);
      for (let k = 0; k < 3; k++) { out[i] = bench.map(x, z, ...v); await new Promise((r) => setTimeout(r, 60)); }
      const s = Math.min(renderer.domElement.width / w, renderer.domElement.height / h), sw = w * s, sh = h * s;
      bench.map(x, z, ...v);
      c.drawImage(renderer.domElement, (renderer.domElement.width - sw) / 2, (renderer.domElement.height - sh) / 2, sw, sh, (i % across) * w, Math.floor(i / across) * h, w - 4, h - 4);
    }
    return out.join('\n');
  },
  /** Triangles per mesh. */
  counts: () => { const out: number[] = []; area.group.traverse((o) => { if (o instanceof THREE.Mesh) out.push((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3); }); return out; },
  area, gate, scene, camera, renderer, THREE,
};
Object.assign(window, bench);
addEventListener('resize', render);
bench.weather('clear');
bench.at('historisk-museum', 41, -30, 1.7, 41, 0, 9);
