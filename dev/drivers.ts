/** Bench for the drivers of the other trams. `sheet([[person, act, seconds, view, options], …], columns)` in the console draws several beside each other. */
import * as THREE from 'three';
import { Vehicle } from '../src/vehicle';
import { hire } from '../src/vehicle/driver';
import { CAST } from '../src/vehicle/driver/cast';
import type { Act, Seen } from '../src/vehicle/driver/greet';

const canvas = document.querySelector('canvas')!, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff1da', 2.6), fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5);
scene.background = new THREE.Color('#b9cad6'); sun.position.set(-90, 140, 120);
const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8b8780' }));
const tram = new Vehicle({ pose: (s) => ({ x: 0, y: 0, z: -s, dx: 0, dz: -1 }) }), ride = { s: 0, v: 8, kmh: 29, notch: 2, doorsOpen: false, weather: 'clear' } as never;
tram.setDestination('12', 'Majorstuen');
scene.add(sun, fill, road, tram.group);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
interface Opts { w?: number; h?: number; hand?: 1 | -1; joy?: number; bare?: boolean; seen?: Partial<Seen>; from?: [number, number, number]; to?: [number, number, number]; fov?: number }
/** Places of the camera and what it looks at, in the cab's frame: x to the right, z backwards. */
const VIEWS: Record<string, [[number, number, number], [number, number, number], number]> = {
  face: [[0.12, 2.25, -0.62], [0.02, 2.18, 0], 40], bust: [[0.25, 2.2, -1.3], [0.02, 2.05, 0], 42], player: [[-3.4, 2.2, -8], [0.02, 2, 0], 14], near: [[-3.4, 2.2, -3], [0.02, 2, 0], 26],
  side: [[-3.4, 2.2, -0.4], [0.02, 2, -0.1], 30], right: [[1.1, 2.3, -1], [0.02, 1.9, 0], 45], left: [[-1.05, 2.4, -0.5], [0.02, 1.85, -0.2], 60], nose: [[0.3, 1.9, -6], [0, 1.9, 0], 20], far: [[-3.4, 2.2, -20], [0, 1.8, 0], 12],
};
function show(person: number, act?: Act, t = 1, view = 'bust', o: Opts = {}): void {
  const { w = innerWidth, h = innerHeight, hand = 1, joy = 0.3, bare = false } = o, { pilot } = tram, [from, to, fov] = VIEWS[view];
  tram.update(ride, 50, false, 0.016);
  pilot.relieve(person); const g = pilot.greeter;
  const a = new THREE.Vector3(...(o.from ?? from)), b = new THREE.Vector3(...(o.to ?? to)), m = { kind: 'tram', ahead: -a.z, side: a.x, up: a.y - 2.24, facing: -1, ...o.seen } as Seen;
  g.act = undefined;
  for (let i = 0; i < 90; i++) pilot.update(1 / 60, 2, false);
  if (act) { g.act = act; g.hand = hand; g.joy = joy; g.long = 3; for (g.t = 0; g.t < t; g.t += 1 / 60) { g.yaw = Math.atan2(m.side, m.ahead); g.pitch = Math.atan2(m.up, Math.hypot(m.ahead, m.side)); pilot.update(1 / 60, 2, false); } }
  for (const c of tram.group.children) if (c !== tram.cab) c.visible = !bare;
  renderer.setSize(w, h, false); canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  scene.updateMatrixWorld(true);
  camera.position.copy(tram.cab.localToWorld(a)); camera.lookAt(tram.cab.localToWorld(b)); camera.fov = o.fov ?? fov; camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
function sheet(list: [number, Act?, number?, string?, Opts?][], cols = 4): void {
  document.querySelector('#sheet')?.remove();
  const out = document.createElement('canvas'), g = out.getContext('2d')!, w = Math.floor(innerWidth / cols), h = Math.floor(innerHeight / Math.ceil(list.length / cols));
  out.id = 'sheet'; out.width = innerWidth; out.height = innerHeight; out.style.cssText = 'position:fixed;inset:0;z-index:5';
  list.forEach(([p, act, t, view, o], i) => { show(p, act, t, view, { w, h, ...o }); g.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h); });
  document.body.append(out);
}
/** The light of each weather, as in the game. */
function light(weather: 'clear' | 'rain' | 'snow'): void {
  const [haze, bright, soft] = ({ clear: ['#cfdde6', 2.6, 1.5], rain: ['#98a4ab', 0.5, 1.7], snow: ['#cdd5db', 0.7, 1.9] } as const)[weather];
  scene.background = new THREE.Color(haze); sun.intensity = bright; fill.intensity = soft;
}
Object.assign(window, { tram, show, sheet, light, camera, scene, renderer, CAST });
hire();
sheet(CAST.map((_, i) => [i, undefined, 1, 'face', { bare: true }]), 6);
