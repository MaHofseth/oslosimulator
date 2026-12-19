/** Test page for src/world: rides a camera along a line. Try ?line=12&dir=0&s=800&v=50&weather=snow. */
import * as THREE from 'three';
import type { Link, NetworkData } from '../src/map';
import { World } from '../src/world/world';

// With &keep the page ignores edits elsewhere in the project, so that a long test is not cut short.
if (location.search.includes('keep')) import.meta.hot?.on('vite:beforeFullReload', () => { throw new Error('reload skipped'); });

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const query = new URLSearchParams(location.search);
const baseUrl = '/';
const net: NetworkData = await (await fetch(`${baseUrl}map/network.json`)).json();
type Weather = 'clear' | 'rain' | 'snow';
const SKY = {
  clear: { top: '#4f8fc9', haze: '#cfdde6', fog: [180, 900], sun: 2.6, fill: 1.5 },
  rain: { top: '#6f7d87', haze: '#98a4ab', fog: [60, 480], sun: 0.5, fill: 1.7 },
  snow: { top: '#aab5be', haze: '#cdd5db', fog: [40, 330], sun: 0.7, fill: 1.9 },
};

const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.15, 2500);
const fog = (scene.fog = new THREE.Fog('#fff', 1, 2));
const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color() }, haze: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 top, haze; varying vec3 d; void main(){ gl_FragColor = vec4(mix(haze, top, smoothstep(0., .55, d.y)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
}));
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1), sun = new THREE.DirectionalLight('#fff1da', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
const world = new World(net, { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), baseUrl });
scene.add(sky, fill, sun, sun.target, world.group);

const at = { path: [] as Link[], s: Number(query.get('s') ?? 0), v: Number(query.get('v') ?? 0), up: 2.2, side: 0, back: 0, turn: 0, pitch: 0 };
let aspect: 'stop' | 'ready' | 'go' = 'stop';
function pose(s: number) {
  for (const l of at.path) {
    const e = net.edges[l.edge];
    if (s > e.length && l !== at.path[at.path.length - 1]) { s -= e.length; continue; }
    const n = e.y.length - 1, f = Math.max(0, Math.min(n - 1e-6, ((l.dir > 0 ? s : e.length - s) / e.length) * n)), i = Math.floor(f), u = f - i;
    const x = e.p[i * 2] + (e.p[i * 2 + 2] - e.p[i * 2]) * u, z = e.p[i * 2 + 1] + (e.p[i * 2 + 3] - e.p[i * 2 + 1]) * u;
    const dx = (e.p[i * 2 + 2] - e.p[i * 2]) * l.dir, dz = (e.p[i * 2 + 3] - e.p[i * 2 + 1]) * l.dir, q = Math.hypot(dx, dz) || 1;
    return { x, y: e.y[i] + (e.y[i + 1] - e.y[i]) * u, z, dx: dx / q, dz: dz / q, edge: l.edge, dir: l.dir, s: f * e.length / n };
  }
  throw new Error('no path');
}
const length = () => at.path.reduce((a, l) => a + net.edges[l.edge].length, 0);
function line(id: string, dir = 0) { at.path = net.lines.find((l) => l.id === id)!.dirs[dir].path; }
function setWeather(w: Weather) {
  const k = SKY[w];
  sky.material.uniforms.top.value.set(k.top); sky.material.uniforms.haze.value.set(k.haze);
  Object.assign(fog, { near: k.fog[0], far: k.fog[1] }).color.set(k.haze);
  sun.intensity = k.sun; fill.intensity = k.fill;
  world.setWeather(w);
}
const eye = new THREE.Vector3();
function aim() {
  const p = pose(at.s), q = pose(at.s + 12), right = [-p.dz, p.dx];
  camera.position.set(p.x + right[0] * at.side - p.dx * at.back, p.y + at.up, p.z + right[1] * at.side - p.dz * at.back);
  camera.lookAt(eye.set(q.x, q.y + (at.up > 4 ? 0 : at.up), q.z));
  camera.rotateY(at.turn); camera.rotateX(at.pitch);
  sun.target.position.set(Math.round(p.x + p.dx * 25), Math.round(p.y), Math.round(p.z + p.dz * 25));
  sun.position.copy(sun.target.position).add(eye.set(-90, 140, 120));
  sky.position.copy(camera.position);
}
/** Frame intervals and main-thread times since the last reset, in ms. */
let frames: { gap: number; stream: number; cpu: number }[] = [];
let last = performance.now();
function frame(now: number, dt = Math.min(0.1, (now - last) / 1000)) {
  const gap = now - last; last = now;
  at.s = Math.min(length(), at.s + (at.v / 3.6) * dt);
  const t0 = performance.now();
  aim();
  world.update(camera.position, dt);
  world.setSignals(() => aspect);
  renderer.render(scene, camera);
  frames.push({ gap, stream: world.cost, cpu: performance.now() - t0 });
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const pick = $<HTMLSelectElement>('#line');
for (const l of net.lines) l.dirs.forEach((d, i) => pick.add(new Option(`${l.id} ${d.from} - ${d.to}`, `${l.id}/${i}`)));
pick.onchange = () => { const [id, d] = pick.value.split('/'); line(id, Number(d)); at.s = 0; };
$<HTMLInputElement>('#s').oninput = (e) => { at.s = (Number((e.target as HTMLInputElement).value) / 1000) * length(); };
$<HTMLInputElement>('#v').oninput = (e) => { at.v = Number((e.target as HTMLInputElement).value); };
$<HTMLSelectElement>('#weather').onchange = (e) => setWeather((e.target as HTMLSelectElement).value as Weather);

line(query.get('line') ?? net.lines[0].id, Number(query.get('dir') ?? 0));
setWeather((query.get('weather') as Weather) ?? 'clear');

const summary = () => {
  const f = [...frames], sorted = (k: 'gap' | 'stream' | 'cpu') => f.map((x) => x[k]).sort((a, b) => a - b), q = (a: number[], p: number) => +(a[Math.floor((a.length - 1) * p)] ?? 0).toFixed(2);
  const all = (k: 'gap' | 'stream' | 'cpu') => { const a = sorted(k); return { median: q(a, 0.5), p99: q(a, 0.99), max: q(a, 1) }; };
  return { frames: f.length, gap: all('gap'), stream: all('stream'), cpu: all('cpu'), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, memory: { ...renderer.info.memory }, world: world.stats, heap: Math.round(((performance as any).memory?.usedJSHeapSize ?? 0) / 1e6) };
};
setInterval(() => { const s = summary(); $('#stats').textContent = `${pose(at.s).edge}@${pose(at.s).s.toFixed(0)} s=${at.s.toFixed(0)}/${length().toFixed(0)} | gap ${s.gap.median}/${s.gap.p99} stream ${s.stream.p99} | calls ${s.calls} tris ${(s.triangles / 1e6).toFixed(2)}M | geo ${s.memory.geometries} tex ${s.memory.textures} | ${JSON.stringify(s.world)}`; if (frames.length > 4000) frames = frames.slice(-2000); }, 500);

Object.assign(window, { W: {
  world, net, at, line, pose, length, setWeather, renderer, camera, scene, THREE, summary,
  reset: () => { frames = []; }, aspect: (a: typeof aspect) => { aspect = a; },
  /** Places the camera by node or coordinates on an edge, riding just that edge. */
  edge: (edge: number, s = 0, dir: 1 | -1 = 1) => { at.path = [{ edge, dir }]; at.s = s; },
  /** Waits until a place is loaded. */
  ready: async () => { aim(); const t = performance.now(); await world.ready(camera.position.x, camera.position.z); return Math.round(performance.now() - t); },
  /** Distance along a line's path to a stop. */
  stop: (id: string, dir: number, name: string) => {
    const d = net.lines.find((l) => l.id === id)!.dirs[dir], q = net.stops[d.stops.find((i) => net.stops[i].name.includes(name))!];
    let s = 0;
    for (const l of d.path) { const e = net.edges[l.edge]; if (l.edge === q.edge) return s + (l.dir > 0 ? q.s : e.length - q.s); s += e.length; }
    return s;
  },
  go: async (id: string, dir: number, s: number, o: Partial<typeof at> = {}) => {
    line(id, dir); Object.assign(at, { s, up: 2.2, side: 0, back: 0, turn: 0, pitch: 0, v: 0 }, o);
    aim(); const t = performance.now(); await world.ready(camera.position.x, camera.position.z);
    const wait = Math.round(performance.now() - t);
    for (let i = 0; i < 12; i++) frame(performance.now(), 1 / 60);
    const p = pose(at.s);
    return `${wait} ms, edge ${p.edge} s ${p.s.toFixed(0)} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`;
  },
  /** Drives for some seconds of real time without needing the tab to be visible; the frame times include the graphics card. */
  drive: async (seconds: number, kmh: number) => {
    const channel = new MessageChannel(), gl = renderer.getContext(), pixel = new Uint8Array(4), out: { t: number; s: number; stream: number; late: number }[] = [], end = performance.now() + seconds * 1000;
    renderer.setAnimationLoop(null);
    at.v = kmh; last = performance.now();
    while (performance.now() < end) {
      const t0 = performance.now();
      frame(t0);
      const cpu = performance.now() - t0;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // waits for the graphics card
      out.push({ t: performance.now() - t0, s: cpu, stream: world.cost, late: 0 });
      do await new Promise((r) => { channel.port1.onmessage = r; channel.port2.postMessage(0); }); while (performance.now() - t0 < 16.5); // timers are slowed down in hidden tabs
      out[out.length - 1].late = Math.max(0, performance.now() - t0 - Math.max(16.5, out[out.length - 1].t));
    }
    at.v = 0;
    renderer.setAnimationLoop((now) => frame(now));
    const q = (k: 't' | 's' | 'stream' | 'late') => { const a = out.map((x) => x[k]).sort((x, y) => x - y), g = (p: number) => +a[Math.floor((a.length - 1) * p)].toFixed(1); return `median ${g(0.5)} p95 ${g(0.95)} p99 ${g(0.99)} max ${g(1)} over16: ${a.filter((v) => v > 16).length}`; };
    const s = summary();
    return { frames: out.length, s: Math.round(at.s), whole: q('t'), mainThread: q('s'), streaming: q('stream'), late: q('late'), calls: s.calls, triangles: s.triangles, memory: s.memory, world: s.world, heap: s.heap };
  },
  /** Draws frames without waiting for the screen, for when the tab is hidden. */
  run: (n: number, dt = 1 / 60) => { for (let i = 0; i < n; i++) frame(performance.now(), dt); },
} });
renderer.setAnimationLoop((now) => frame(now));
