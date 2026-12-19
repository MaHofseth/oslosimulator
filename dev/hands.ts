/**
 * Bench for what the player can hold. `show(id, t, opts)` in the console draws one of them `t` seconds after it was used, `sheet` draws many, and
 * `wave(i)` goes through one of the waves from start to end. `near` looks at the hand alone, `back` from the other side.
 */
import * as THREE from 'three';
import { Hands } from '../src/hands';
import type { ThingId } from '../src/hands/kit';
import { WAVES } from '../src/hands/waves';

const canvas = document.querySelector('canvas')!, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff1da', 2.6), fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5);
scene.background = new THREE.Color('#b9cad6'); sun.position.set(-90, 140, 120);
const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8b8780' }));
const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 9, 4), new THREE.MeshStandardMaterial({ color: '#c98f6b' })); wall.position.set(-6, 4.5, -14);
const hands = new Hands({ notice: (n) => console.log(n.text), sound: () => {}, fire: () => {}, changed: () => {}, soak: () => {}, greet: () => {}, named: () => {}, where: () => ({ shop: false, tram: false }), town: () => ({ feet: { x: 0, y: 0, z: 0 }, height: () => 0, clear: () => 1, car: (_a, _b, far) => far, trams: [] }) });
scene.add(sun, fill, road, wall, hands.group); document.body.append(hands.wheel.el);
const camera = new THREE.PerspectiveCamera(62, 1, 0.15, 400); camera.position.set(0, 1.65, 0);
interface Opts { w?: number; h?: number; left?: number; pitch?: number; hold?: boolean; fov?: number; gesture?: number; seat?: boolean; near?: boolean; back?: boolean }
const eye = new THREE.PerspectiveCamera();
function show(id: ThingId, t?: number, { w = innerWidth, h = innerHeight, left, pitch = 0, hold = false, fov = 62, gesture, seat = false, near = false, back = false }: Opts = {}): void {
  renderer.setSize(w, h, false); canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  camera.aspect = w / h; camera.fov = fov; camera.rotation.x = pitch; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  hands.drop(); hands.take(id); hands.waves.chosen = gesture;
  const run = (s: number) => { for (; s > 0; s -= 1 / 60) { hands.step(1 / 60, hold); hands.update(1 / 60, camera, { walked: 0, seat, eyes: true }); } };
  run(0.6); if (left !== undefined) { hands.kit.water = left; hands.kit.beer = left; hands.kit.cigarette = left; run(0.02); }
  if (t !== undefined) { hands.use(); run(t); } else run(1);
  eye.copy(camera);
  if (near || back) {
    const at = new THREE.Vector3(seat ? 0.36 : 0.17, 1.65 - 0.06, -0.47);
    if (back) eye.position.set(at.x - 0.12, at.y + 0.02, -1.15); else eye.position.set(at.x, at.y, 0.02);
    eye.fov = back ? 34 : 42; eye.lookAt(at); eye.updateProjectionMatrix();
  }
  renderer.render(scene, eye);
}
/** Several beside each other, in one picture. */
function sheet(list: [ThingId, number?, Opts?][], cols = 3): void {
  document.querySelector('#sheet')?.remove();
  const out = document.createElement('canvas'), g = out.getContext('2d')!, w = Math.floor(innerWidth / cols), h = Math.floor(innerHeight / Math.ceil(list.length / cols));
  out.id = 'sheet'; out.width = innerWidth; out.height = innerHeight; out.style.cssText = 'position:fixed;inset:0;z-index:5';
  list.forEach(([id, t, o], i) => { show(id, t, { w, h, ...o }); g.drawImage(canvas, (i % cols) * w, Math.floor(i / cols) * h, w, h); });
  document.body.append(out);
}
/** One wave in `n` pictures. */
function wave(i: number, n = 15, cols = 5, o: Opts = {}): string { sheet(Array.from({ length: n }, (_, k) => ['wave', ((k + 0.5) / n) * (WAVES[i].long + 0.15), { gesture: i, near: true, ...o }]), cols); return WAVES[i].name; }
Object.assign(window, { hands, show, sheet, wave, camera, WAVES });
show('finger');
