/** Turntable for the tram: 50 m straight, then an 18 m curve. The query string sets the form, e.g. ?view=cab&s=70&doors. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Tram } from '../src/sim/tram';
import { Vehicle } from '../src/vehicle';

const STRAIGHT = 50, R = 18;
const track = {
  pose(s: number) {
    if (s < STRAIGHT) return { x: 0, y: 0, z: -s, dx: 0, dz: -1 };
    const a = (s - STRAIGHT) / R;
    return { x: R - R * Math.cos(a), y: 0, z: -STRAIGHT - R * Math.sin(a), dx: Math.sin(a), dz: -Math.cos(a) };
  },
};

const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.info.autoReset = false;
const scene = new THREE.Scene();
const sun = new THREE.DirectionalLight('#fff1da', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 420 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8b8a85', roughness: 1 }));
ground.receiveShadow = true;
const rails = [-0.7175, 0.7175].map((o) => new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 160 }, (_, i) => { const p = track.pose(i); return new THREE.Vector3(p.x - p.dz * o, 0.04, p.z + p.dx * o); })), 400, 0.03, 4),
  new THREE.MeshStandardMaterial({ color: '#555' })));
const vehicle = new Vehicle(track);
vehicle.setDestination('17', 'Rikshospitalet');
const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1.5);
scene.add(fill, sun, sun.target, ground, ...rails, vehicle.group);

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);
const orbit = new OrbitControls(camera, renderer.domElement);
const form = document.querySelector('form')!, out = document.querySelector('output')!;
for (const [k, v] of new URLSearchParams(location.search)) {
  const e = form.elements.namedItem(k) as HTMLInputElement | null;
  if (e?.type === 'checkbox') e.checked = true; else if (e) e.value = v;
}
if (new URLSearchParams(location.search).has('bare')) form.hidden = out.hidden = true;
const value = (k: string) => (form.elements.namedItem(k) as HTMLInputElement).value, ticked = (k: string) => (form.elements.namedItem(k) as HTMLInputElement).checked;

/** Camera offset and target, as distance back from the nose, height and distance to the right. */
const VIEWS: Record<string, [from: [number, number, number], to: [number, number, number], fov: number]> = {
  front: [[-9, 2.6, 8], [7, 1.6, 0], 35], rear: [[43, 3, 8], [28, 1.6, 0], 35], side: [[17, 2, 60], [17, 2, 0], 22], top: [[17, 60, 0.01], [17, 0, 0], 22],
  nose: [[-5.5, 1.9, 2.2], [1.5, 1.75, 0], 32], joint: [[7, 3, 9], [11, 1.6, 0], 35], inside: [[11, 4.5, 11], [11, 1.6, 0], 60], outside: [[5, 3, -8], [8.5, 1.6, 0], 40],
};
function aim(): void {
  const s = +value('s'), [from, to, fov] = VIEWS[value('view')] ?? VIEWS.front;
  const point = ([back, up, right]: number[]) => { const p = track.pose(s - Math.max(back, 0)), q = -Math.min(back, 0); return new THREE.Vector3(p.x - p.dz * right + p.dx * q, up, p.z + p.dx * right + p.dz * q); };
  camera.fov = fov;
  camera.position.copy(point(from)); orbit.target.copy(point(to)); orbit.update();
}
form.addEventListener('input', (e) => { if (['view', 's'].includes((e.target as HTMLInputElement).name)) aim(); });

/** In the cab, dragging looks round and clicking works the controls, as in the game. */
const look = { yaw: +(new URLSearchParams(location.search).get('yaw') ?? 0), pitch: +(new URLSearchParams(location.search).get('pitch') ?? 0) }, ray = new THREE.Raycaster(), canvas = renderer.domElement;
let held: string | undefined;
const under = (e: PointerEvent) => { ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera); return value('view') === 'cab' ? vehicle.pick(ray) : undefined; };
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons && !held) { look.yaw += e.movementX * 0.003; look.pitch += e.movementY * 0.003; }
  const c = under(e); vehicle.hover(c?.action); canvas.title = c?.label ?? ''; canvas.style.cursor = c ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', (e) => { held = under(e)?.action; if (held) vehicle.press(held, true); console.log('pressed', held); });
addEventListener('pointerup', () => { if (held) vehicle.press(held, false); held = undefined; });

let last = performance.now();
aim();
renderer.setAnimationLoop((now) => {
  const s = +value('s'), notch = +value('notch'), cab = value('view') === 'cab';
  orbit.enabled = !cab;
  const weather = value('weather') as 'clear', open = ticked('doors'), kmh = open ? 0 : +value('kmh');
  const tram = { s, v: kmh / 3.6, kmh, notch: ticked('farebrems') ? -5 : notch, doorsOpen: open, doors: open ? 1 : 0, emergency: ticked('emergency'), farebrems: ticked('farebrems'), slipping: ticked('slip'), sanding: ticked('slip'), holding: kmh === 0,
    boost: false, passengers: 57, effort: notch * 0.3, mass: 47000, weather: weather === ('dusk' as string) ? 'clear' : weather } as unknown as Tram;
  vehicle.doorSide = ticked('left') ? -1 : 1;
  const points = value('points');
  vehicle.setPoints(points === 'none' ? undefined : { right: points === 'right', locked: points === 'locked' });
  vehicle.setTrip({ time: s * 4, late: 75, stops: ['Frogner stadion', 'Vigelandsparken', 'Majorstuen', 'Bogstadveien', 'Rosenborg', 'Homansbyen'].map((name, i) => ({ name, at: 60 + i * 95 })) });
  vehicle.setStopRequest(ticked('slip'));
  vehicle.setLivery(value('livery') as 'standard' | 'christmas');
  // The same light and haze as the game uses for each weather.
  const [haze, near, far, bright, soft] = ({ clear: ['#cfdde6', 180, 900, 2.6, 1.5], rain: ['#98a4ab', 60, 480, 0.5, 1.7], snow: ['#cdd5db', 40, 330, 0.7, 1.9], dusk: ['#26323f', 60, 480, 0.05, 0.25] } as const)[value('weather') as 'clear'];
  scene.background = new THREE.Color(haze); scene.fog = new THREE.Fog(haze, near, far); sun.intensity = bright; fill.intensity = soft;
  vehicle.update(tram, 30, cab, (now - last) / 1000);
  last = now;
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (cab) {
    vehicle.cab.updateMatrixWorld(true);
    camera.fov = +(new URLSearchParams(location.search).get('fov') ?? 72); // narrow it for a closer look
    camera.position.copy(vehicle.cab.localToWorld(new THREE.Vector3(0, 2.2, 0)));
    camera.rotation.set(vehicle.cab.rotation.x - 0.1 + look.pitch, vehicle.cab.rotation.y + look.yaw, 0, 'YXZ');
  }
  camera.updateProjectionMatrix();
  const p = track.pose(s - 15);
  sun.target.position.set(p.x, 0, p.z); sun.position.set(p.x + 120, 140, p.z - 60);
  renderer.info.reset();
  renderer.shadowMap.enabled = true;
  if (cab) vehicle.renderMirrors(renderer, scene);
  renderer.render(scene, camera);
  const { calls, triangles } = renderer.info.render;
  out.textContent = `${calls} draw calls and ${triangles} triangles, with shadows and ground`;
});
Object.assign(window, { turntable: { scene, vehicle, renderer, camera, orbit } });
