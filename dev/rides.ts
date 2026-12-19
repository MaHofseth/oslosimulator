/** Bench for what one rides: `row()` shows them all from the side, `eyes(make, steer)` is what the rider sees, `look(x, y, z, tx, ty, tz)` goes closer. */
import * as THREE from 'three';
import { Grip } from '../src/ride/grip';
import { Herd, seat, sit, stand } from '../src/ride/model';
import type { Make } from '../src/ride/physics';

const canvas = document.querySelector('canvas')!, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff1da', 2.6), fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5);
scene.background = new THREE.Color('#b9cad6'); sun.position.set(-9, 14, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8b8780' })); road.receiveShadow = true;
const herds = { bike: new Herd('bike', 20), scooter: new Herd('scooter', 20), rider: new Herd('rider', 20), rack: new Herd('rack', 2, [6, 0.72]) }, grip = new Grip();
scene.add(sun, fill, road, ...Object.values(herds).map((h) => h.mesh), grip.group);
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400), at = new THREE.Matrix4(), paint = new THREE.Color(), s = seat();
function size(): void { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
function put(make: Make, x: number, z: number, yaw: number, color: string, o: { steer?: number; crank?: number; city?: boolean; who?: boolean; still?: number; hard?: number; wave?: number; lean?: number; own?: boolean } = {}): void {
  at.makeRotationFromEuler(new THREE.Euler(0, yaw, -(o.lean ?? 0), 'YXZ')).setPosition(x, 0, z);
  herds[make].add(at, [o.steer ?? 0, o.crank ?? 0, o.crank ?? 0, o.city ? 1 : 0], paint.set(color).toArray());
  if (o.who) { sit(s, { make, steer: o.steer ?? 0, crank: o.crank ?? 0, still: o.still ?? 0, hard: o.hard ?? 0, wave: o.wave, own: o.own }); herds.rider.add(at, s.hip, s.feet, s.left, s.right, paint.set('#2f6f9f').toArray()); }
}
const begin = () => Object.values(herds).forEach((h) => h.begin()), end = () => Object.values(herds).forEach((h) => h.end());
function look(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov = 40): void { size(); camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); renderer.render(scene, camera); }
function row(yaw = Math.PI / 2, crank = 0.7): void {
  grip.group.visible = false; begin();
  put('bike', -3.2, 0, yaw, '#2f7f78', { city: true }); put('bike', -1.1, 0, yaw, '#b8433a', { steer: 0.4 }); put('scooter', 0.7, 0, yaw, '#28c7a0', {});
  put('bike', -3.2, -2.4, yaw, '#2f7f78', { city: true, who: true, crank }); put('bike', -1.1, -2.4, yaw, '#34506b', { who: true, crank: crank + 1.6, hard: 1, lean: 0.1 }); put('scooter', 0.7, -2.4, yaw, '#ff5a4a', { who: true });
  put('bike', 2.4, -2.4, yaw, '#34506b', { who: true, still: 1 }); put('scooter', 4, -2.4, yaw, '#ff5a4a', { who: true, wave: 1 });
  at.makeTranslation(3, 0, 0.9); herds.rack.add(at, [0, 0, 0, 0], [1, 1, 1]);
  stand(s, 1); herds.rider.add(at.makeTranslation(5.4, 0, -2.4), s.hip, s.feet, s.left, s.right, [0.8, 0.2, 0.1]);
  end(); look(0.4, 1.7, 9, 0.6, 0.7, 0, 42);
}
function eyes(make: Make, steer = 0, { pitch = -0.2, fov = 74, city = true, crank = 0.6, braking = false, busy = 0, y = make === 'bike' ? 1.66 : 1.72, z = make === 'bike' ? 0.22 : 0.16, yaw = 0 } = {}): void {
  begin(); put(make, 0, 0, 0, make === 'bike' ? '#2f7f78' : '#28c7a0', { steer, crank, city, who: true, own: true }); end();
  grip.group.visible = true; grip.update(make, steer, busy, braking);
  size(); camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(0, y, z); camera.rotation.set(pitch, yaw, 0, 'YXZ'); renderer.render(scene, camera);
}
Object.assign(window, { row, eyes, look, herds, grip, camera, scene, renderer, THREE });
row();
