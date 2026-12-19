/** Bench for the van. `?view=front|rear|left|right|top|inside|mirror` shows one view, otherwise four; `&beacon` flashes, `&steer=0.4` turns the wheel. */
import * as THREE from 'three';
import { CarModel } from '../src/car/model';
import { Car } from '../src/car/physics';

const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff1da', 2.6), fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5);
scene.background = new THREE.Color('#b9cad6');
sun.position.set(-9, 14, -10); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sun.shadow.mapSize.set(2048, 2048);
const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6b6d6e' }));
road.receiveShadow = true;
for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(8, 9, 8), new THREE.MeshStandardMaterial({ color: i % 2 ? '#c98f6b' : '#d9c7a3' })); b.position.set(i % 2 ? 12 : -12, 4.5, (i >> 1) * 16 - 48); scene.add(b); }
const screen = document.createElement('canvas');
screen.width = 300; screen.height = 214;
const car = new Car({ height: () => 0, touch: () => undefined }), model = new CarModel(screen);
scene.add(sun, fill, road, model.group);
car.steer = Number(q.get('steer') ?? 0);
const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 400);
const views: Record<string, [number, number, number]> = { front: [-5.4, 2.2, -6.2], rear: [5.6, 2.6, 6.4], left: [-9, 1.4, 0], right: [9, 1.4, 0], top: [0.1, 11, 0] };
function draw(): void {
  const list = q.get('view') ? [q.get('view')!] : ['front', 'rear', 'left', 'inside'], n = list.length > 1 ? 2 : 1, w = innerWidth / n, h = innerHeight / n;
  renderer.setSize(innerWidth, innerHeight, false);
  list.forEach((v, i) => {
    const inside = v === 'inside' || v === 'mirror';
    model.update(car, { inside, beacon: q.has('beacon'), wet: false, panel: { kmh: 47, gear: 'D', near: 'Storgata', tram: 'Line 12, 340 m' } }, 0.1);
    camera.aspect = w / h; camera.fov = inside ? 72 : 36; camera.updateProjectionMatrix();
    if (inside) { model.renderMirrors(renderer, scene); model.renderMirrors(renderer, scene); model.seat(camera, v === 'mirror' ? 0.75 : 0, v === 'mirror' ? -0.1 : 0); if (v === 'mirror') { camera.fov = 30; camera.updateProjectionMatrix(); } }
    else { camera.position.set(...views[v]); camera.lookAt(0, 0.9, 0); }
    renderer.setScissorTest(true);
    renderer.setViewport((i % n) * w, (n - 1 - Math.floor(i / n)) * h, w, h); renderer.setScissor((i % n) * w, (n - 1 - Math.floor(i / n)) * h, w, h);
    renderer.render(scene, camera);
  });
}
draw();
Object.assign(window, { draw, car, model });
