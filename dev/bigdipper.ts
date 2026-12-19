/**
 * Bench for Big Dipper. `?part=house,shop,clerk,boss` shows only those (default: all but the boss), `?eye=u,y,v&look=u,y,v` places the
 * camera in the frame of place.ts, `?fov=60`, `?weather=snow`, `?door=1`. In the console: __bench.shot([u,y,v],[u,y,v],fov) and
 * __bench.parts; __bench.gift(2.5) gives the clerk flowers and stops 2.5 s into what she does, __bench.run() goes on.
 */
import * as THREE from 'three';
import { Bucket, bouquet, vase } from '../src/world/areas/bigdipper/bouquet';
import { PAVEMENT, VASE } from '../src/world/areas/bigdipper/place';

const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!, nums = (k: string, or: number[]) => (q.get(k) ?? or.join()).split(',').map(Number);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff1da', 2.6), fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5);
scene.background = new THREE.Color('#cfdde6');
sun.position.set(-20, 60, 50); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 200 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.06;
const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 30).rotateX(-Math.PI / 2).translate(10, PAVEMENT, 15), new THREE.MeshStandardMaterial({ color: '#8b8c8b' }));
road.receiveShadow = true;
scene.add(sun, fill, road);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400), parts: Record<string, any> = {};
const files = import.meta.glob(['../src/world/areas/bigdipper/house.ts', '../src/world/areas/bigdipper/shop.ts', '../src/world/areas/bigdipper/clerk.ts', '../src/world/areas/bigdipper/boss.ts']);
for (const [name, cls] of [['house', 'House'], ['shop', 'Shop'], ['clerk', 'Clerk'], ['boss', 'Boss']]) {
  const file = Object.entries(files).find(([f]) => f.endsWith(`/${name}.ts`));
  if (!file || (name === 'boss' && !q.has('part')) || (q.has('part') && !q.get('part')!.split(',').includes(name))) continue;
  const part = (parts[name] = new ((await file[1]()) as any)[cls]());
  scene.add(part.group); part.setWeather?.(q.get('weather') ?? 'clear'); part.door?.(Number(q.get('door') ?? 1));
  if (name === 'boss') { // only by name: on a chair and at a desk of boxes, in the dark behind the shop
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => part.group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), new THREE.MeshStandardMaterial({ color: '#7a5a3c' })));
    part.group.position.set(3.5, 0, -20); box(0.5, 0.06, 0.5, 0, 0.43, 0); box(0.46, 0.5, 0.05, 0, 0.8, -0.3); box(1.5, 0.04, 0.7, 0, 0.73, 0.8);
  }
}
const bucket = new Bucket(bouquet()), glass = vase(), given = new THREE.Object3D();
glass.position.set(VASE.u, VASE.y, -VASE.v); given.position.set(6.45, 1.25, -11.75);
scene.add(bucket.group, glass, given);
/** For looking at one moment of the scene at a time. */
let frozen = false;
function gift(until = Infinity): void { const { clerk } = parts; clerk.give(given); frozen = until < Infinity; for (let t = 0; frozen && t < until; t += 0.02) clerk.update(0.02); }
const at = ([u, y, v]: number[]) => new THREE.Vector3(u, y, -v);
function shot(eye: number[], look: number[], fov = 60): void { camera.position.copy(at(eye)); camera.fov = fov; camera.lookAt(at(look)); camera.updateProjectionMatrix(); }
shot(nums('eye', [6, 1.6, -7]), nums('look', [5, 2.2, 0]), Number(q.get('fov') ?? 60));
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  for (const p of Object.values(parts)) if (!frozen || p !== parts.clerk) p.update?.(dt, camera.position);
  renderer.render(scene, camera);
});
Object.assign(window, { __bench: { parts, scene, camera, renderer, shot, gift, run: () => { frozen = false; } } });
