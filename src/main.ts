import * as THREE from 'three';
import { Sound } from './audio';
import { bases } from './car/bases';
import { Company } from './car/company';
import { Aboard, type Door } from './car/aboard';
import { Around } from './car/around';
import { Fagleder } from './car/fagleder';
import { Gun } from './car/gun';
import { Loose } from './car/loose';
import { IDLE, type Controls } from './car/physics';
import { Footing, WALK, Walker } from './car/walker';
import { Hud } from './hud';
import type { NetworkData } from './map';
import { color, Menu, type CarShift, type Livery } from './menu';
import { lineFile } from './shop/lines';
import { Visit, type Offer } from './shop/visit';
import { autopilot } from './sim/autopilot';
import { Fleet, inOslo, type Runner, type Timetable } from './sim/fleet';
import { Network, pointsKey } from './sim/network';
import { Service, STOP_MARGIN } from './sim/service';
import { TRAM, type Weather } from './sim/tram';
import { toStop, toTrack } from './sim/travel';
import type { Mode } from './sim/types';
import { Travel, type Spot } from './travel';
import { Vehicle } from './vehicle';
import { Areas } from './world/areas';
import { ORIGIN as DIPPER, toPlace } from './world/areas/bigdipper/place';
import { Depots } from './world/depots';
import { Jernbanetorget } from './world/jernbanetorget';
import { Landmarks } from './world/landmarks';
import { LineSignals } from './world/linesignals';
import { realPoints } from './world/pointnumbers';
import { Traffic } from './world/traffic';
import { Trams, viewOf } from './world/trams';
import type { TramView } from './world/traffic/drivers';
import { PointSignals } from './world/pointsignals';
import { Stops } from './world/stops';
import { World } from './world/world';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const SKY: Record<Weather, { top: string; haze: string; fog: [number, number]; sun: number; fill: number }> = {
  clear: { top: '#4f8fc9', haze: '#cfdde6', fog: [180, 900], sun: 2.6, fill: 1.5 },
  rain: { top: '#6f7d87', haze: '#98a4ab', fog: [60, 480], sun: 0.5, fill: 1.7 },
  snow: { top: '#aab5be', haze: '#cdd5db', fog: [40, 330], sun: 0.7, fill: 1.9 },
};
const CAMERAS = ['cab', 'orbit', 'lineside', 'free'] as const;
/** Vertical field of view, degrees. Wider in the cab, so that the panels and the platform edge are in sight. */
/** Where the camera stands behind the menu, and what it looks at, in metres from the middle of the tram at Stortorvet. */
const HOME = { x: -41.5, y: 12, z: 35, toX: -2, toY: 3, toZ: -2 };
const FOV = { cab: 72, orbit: 62, lineside: 62, free: 62 };
/** In the van there is nothing to stand beside, so these follow each other. */
const CAR_CAMERAS = [1, 0, 3];

interface CabControl { action: string; label: string; /** Acts for as long as it is held. */ hold?: boolean }
/** What the cab can do for the mouse and show of the trip. */
interface CabHands {
  pick(ray: THREE.Raycaster): CabControl | undefined; press(action: string | undefined, down: boolean): void; hover(action: string | undefined): void;
  setLivery(l: Livery): void; setPoints(s?: { right: boolean; locked: boolean }): void; setStopRequest(on: boolean): void;
  setTrip(trip?: { time: number; late: number; stops: { name: string; at: number }[] }): void;
  renderMirrors(r: THREE.WebGLRenderer, s: THREE.Scene): void;
}

async function main(): Promise<void> {
  const load = async (file: string) => (await fetch(`${import.meta.env.BASE_URL}map/${file}.json`)).json();
  const [net, timetable] = await Promise.all([load('network') as Promise<NetworkData>, (load('timetable') as Promise<Timetable>).catch((): Timetable => ({ days: [{}, {}, {}] }))]); // without one, the streets are just emptier
  const network = new Network(net);

  const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('#view'), antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#fff', 1, 2);
  const camera = new THREE.PerspectiveCamera(FOV.orbit, 1, 0.15, 2500);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color() }, haze: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 top, haze; varying vec3 d; void main(){ gl_FragColor = vec4(mix(haze, top, smoothstep(0., .55, d.y)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  }));
  const fill = new THREE.HemisphereLight('#dfeaf2', '#8a8276', 1);
  const sun = new THREE.DirectionalLight('#fff1da', 1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  scene.add(sky, fill, sun, sun.target);

  for (const edge of net.edges.keys()) for (const dir of [1, -1] as const) {
    const at = { edge, dir }, exits = network.exits(at);
    if (exits.length < 2) continue;
    const node = network.exit(at), back = realPoints(node.x, node.z)?.returns;
    if (back) network.returns.set(pointsKey(exits), back === 'left' ? 0 : 1);
  }
  let service = postcard();
  const world = new World(net, { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), baseUrl: import.meta.env.BASE_URL });
  const stops = new Stops(net), depots = new Depots(net), landmarks = new Landmarks(net), square = new Jernbanetorget(net), areas = new Areas(net), pointSignals = new PointSignals(network), lineSignals = new LineSignals(network), traffic = new Traffic(net, world);
  // Points nobody has moved lie the way their signals say.
  for (const { approach } of pointSignals.signals) world.setPoints(net.edges[approach.edge][approach.dir === 1 ? 'b' : 'a'], network.exits(approach)[network.prefer(approach)].edge);
  const fleet = new Fleet(network, timetable), trams = new Trams();
  const vehicle = new Vehicle({ pose: (s) => service.path.pose(s) });
  const fallout = precipitation();
  scene.add(world.group, stops.group, depots.group, landmarks.group, square.group, areas.group, pointSignals.group, lineSignals.group, traffic.group, trams.group, vehicle.group, fallout.points);
  const sound = new Sound(), hud = new Hud(net), menu = new Menu(net);
  const fixed = [...depots.solids, ...landmarks.solids, ...square.solids, ...areas.solids], solids = () => [...world.solids, ...fixed];
  const places = bases(net);
  /** The fagleder's van, made when first driven, and the tram it looks after. `driving` while the van is what moves. */
  let van: Fagleder | undefined, company: Company | undefined, driving = false;
  /** Whoever is at the controls, while out on foot. `driving` stays as it was: it tells which vehicle waits for them. */
  let walker: Walker | undefined, struckAt = -Infinity;
  /** Our tram's inside, for walking about in. */
  const saloon = new Aboard(), inTram = () => !!walker && !driving && saloon.inside;
  /** Walls and ground for the van and for walking, made when first needed. */
  let around: Around | undefined;
  function surroundings(): Around {
    if (around) return around;
    const parked: THREE.Matrix4[] = [];
    for (const site of depots.group.children) { const m = site.children.find((o) => o.name === 'parked') as THREE.InstancedMesh | undefined; for (let i = 0; m && i < m.count; i++) { const at = new THREE.Matrix4(); m.getMatrixAt(i, at); parked.push(at); } }
    return around = new Around(net, world, stops.platforms, fixed, parked);
  }
  const visit = new Visit(areas.dipper, {
    notice: (n) => hud.notice(n),
    say: (line, meaning) => { void sound.say(lineFile(line)); hud.notice({ text: `“${meaning}”`, tone: 'info' }); },
    sound: (what) => sound[what](),
  });
  const gun = new Gun();
  scene.add(visit.hands, gun.group);
  hud.map.marks = [{ x: DIPPER.x, z: DIPPER.z, r: 10, color: '#3fd0a4' }];

  let weather: Weather = 'clear', running = false, paused = false, auto = false, autoUsed = false, cam = 0, leaving = false, announced = -1;
  let look = { yaw: 0, pitch: 0 }, orbit = { yaw: 0.3, pitch: 0.3, dist: 38 };
  /** Camera behind the van: how far, which way it trails, and when it was last turned by hand. */
  const trail = { dist: 8.5, yaw: 0, turned: -Infinity };
  const cabin = vehicle as Vehicle & Partial<CabHands>; // being built
  const post = new THREE.Vector3(); let postAt = -Infinity;
  /** Free camera: where it looks, and the keys held down. */
  const fly = new THREE.Euler(0, 0, 0, 'YXZ'), held = new Set<string>();

  function setWeather(w: Weather): void {
    weather = fleet.weather = w;
    const s = SKY[w];
    (sky.material as THREE.ShaderMaterial).uniforms.top.value.set(s.top);
    (sky.material as THREE.ShaderMaterial).uniforms.haze.value.set(s.haze);
    Object.assign(scene.fog as THREE.Fog, { near: s.fog[0], far: s.fog[1] }).color.set(s.haze);
    sun.intensity = s.sun; fill.intensity = s.fill;
    for (const part of [world, stops, depots, landmarks, square, areas, fallout]) part.setWeather(w);
  }

  /** The doors of a tram that is driven or only looked after. */
  function doors(open: boolean): void {
    if (!open) return;
    vehicle.doorSide = platform() ?? side;
    stops.overshoot = service.atStop ? -service.toStop : 0; // passengers walk to where the doors really are
  }
  /** The side of the platform the tram stands at, if any. After the doors have closed there, the next stop is somewhere else. */
  function platform(): 1 | -1 | undefined {
    if (service.loose) return undefined;
    if (service.atStop) return service.current!.site.side;
    const off = (a: { s: number }) => Math.abs(a.s - service.tram.s);
    return service.path.stops.filter((a) => off(a) <= STOP_MARGIN).sort((a, b) => off(a) - off(b))[0]?.site.side;
  }
  /** Where the doors open away from a platform: 1 right, -1 left. */
  let side = 1;

  /** Behind the menu, a tram stands at Stortorvet. */
  function postcard(): Service {
    const s = new Service(network, { kind: 'line', line: '17', dir: 0 });
    toStop(s, s.route.findIndex((r) => r.site.name === 'Stortorvet'));
    return s;
  }
  /** True from when the menu opens until a drive has loaded: the camera then keeps to the postcard. */
  let home = true;
  function goHome(): void {
    running = driving = paused = leaving = false;
    letGo(); board();
    service = postcard();
    fleet.clear(); trams.clear();
    vehicle.setDestination('17', 'Grefsen stasjon');
    home = true;
    hud.show(false);
    menu.show();
  }

  async function begin(mode: Mode): Promise<void> {
    running = driving = false;
    boost(false); board();
    sound.start(); // must happen inside the click that got us here
    const trip = new Service(network, mode, weather), start = trip.path.pose(trip.tram.s);
    await world.ready(start.x, start.z);
    service = trip;
    home = false;
    service.onNotice = (n) => hud.notice(n);
    service.onDoors = (open) => { sound.doors(); doors(open); };
    service.onPoints = () => sound.points();
    service.onStopRequest = () => sound.request();
    service.onLeftLine = () => vehicle.setDestination('', 'Ikke i trafikk');
    const line = mode.kind === 'line' ? net.lines.find((l) => l.id === mode.line)!.dirs[mode.dir] : undefined;
    vehicle.setDestination(mode.kind === 'line' ? mode.line : '', line?.to ?? 'Ikke i trafikk');
    auto = autoUsed = paused = leaving = false; announced = -1; postAt = -Infinity; cam = 0;
    menu.hide();
    if (mode.kind === 'line') { announced = service.current?.site.id ?? -1; service.toggleDoors(); }
    hud.begin(service);
    const leaves = fleet.begin(inOslo(new Date()), mode.kind === 'line' ? mode : undefined);
    if (leaves !== undefined) hud.notice({ text: `You drive the ${new Date(leaves * 1000).toISOString().slice(11, 16)} departure`, tone: 'info' });
    running = true;
  }

  /** A shift for the fagleder: the van is driven, and a tram nearby drives itself. */
  async function patrol(from: Spot | string): Promise<void> {
    running = false;
    boost(false); board();
    const base = places.find((b) => b.id === from) ?? places[0], to = typeof from === 'string' ? { x: base.x, z: base.z, dx: 0, dz: -1 } : from;
    if (!van) {
      const parked: THREE.Matrix4[] = [];
      for (const site of depots.group.children) { const m = site.children.find((o) => o.name === 'parked') as THREE.InstancedMesh | undefined; for (let i = 0; m && i < m.count; i++) { const at = new THREE.Matrix4(); m.getMatrixAt(i, at); parked.push(at); } }
      van = new Fagleder(net, world, surroundings(), hud.map.canvas);
      van.onNotice = (text, tone) => hud.notice({ text, tone });
      van.onBump = (speed) => sound.crash(Math.min(0.9, speed / 14));
      scene.add(van.model.group);
      warm();
    }
    van.setWeather(weather);
    sound.start();
    await world.ready(to.x, to.z);
    home = false;
    company = new Company(network, to, weather);
    tend();
    auto = autoUsed = paused = leaving = false; cam = 1; look = { yaw: 0, pitch: 0 };
    van.park(to);
    van.beacon = van.horn = false;
    trail.yaw = van.car.yaw;
    menu.hide();
    hud.beginCar();
    fleet.begin(inOslo(new Date()));
    driving = running = true;
  }
  function tend(): void {
    service = company!.service;
    service.onDoors = doors;
    const { line, to } = company!.trip;
    vehicle.setDestination(line, to);
  }
  async function start(mode: Mode | CarShift): Promise<void> {
    menu.busy('Loading the streets…'); // or a second click would start all over again
    try { await (mode.kind === 'car' ? patrol(mode.from) : begin(mode)); } finally { menu.busy(); }
  }

  /** The tram while it is off its rails. */
  const loose = (): Loose | undefined => (service.loose instanceof Loose ? service.loose : undefined);
  /** Our tram as everybody else sees it. Off the rails it can back, too. */
  function ours(): TramView { const view = viewOf(service), l = loose(); return l ? { ...view, v: l.v } : view; }
  /** Off the rails, at whatever speed it has, to be driven like a car. */
  function eject(): void {
    const { tram, path } = service, at = path.pose(tram.s);
    if (net.edges[path.locate(tram.s).edge].tunnel) return hud.notice({ text: 'Not in a tunnel: there is nowhere to go', tone: 'bad' });
    const about = surroundings();
    about.gather(at, 'now');
    // Whatever is held down goes on working.
    const keep = [...down], kick = kicked;
    letGo(); auto = false;
    const l = new Loose(about.heavy, (back) => path.pose(tram.s - back), tram.v, weather);
    l.onBump = (speed) => sound.crash(Math.min(0.9, speed / 14));
    service.derail(l);
    for (const k of keep) { down.add(k); if (DRIVE.test(k)) held.add(k); }
    if (kick) boost(true);
    if (CAMERAS[cam] === 'lineside') view(1);
    stops.overshoot = 0;
    sound.crash(0.5);
    hud.notice({ text: 'Off the tracks! W and S to drive, A and D to steer, Space for the handbrake, J to get back on', tone: 'info' });
  }
  function rerail(text = 'Back on the tracks'): void {
    const at = service.path.pose(service.tram.s);
    letGo();
    toTrack(service, at);
    postAt = -Infinity;
    sound.points();
    hud.notice({ text, tone: 'info' });
    void settle(service.path.pose(service.tram.s));
  }
  /** The tram has been put down somewhere else on the tracks. */
  async function settle(to: { x: number; z: number }): Promise<void> {
    announced = service.atStop ? service.current!.site.id : -1; // it stands there already, so the next stop is the next to be announced
    stops.overshoot = 0;
    fleet.makeRoom(service);
    for (const { approach } of pointSignals.signals) world.setPoints(net.edges[approach.edge][approach.dir === 1 ? 'b' : 'a'], network.exits(approach)[service.path.lie(approach)].edge);
    await world.ready(to.x, to.z);
  }

  /** Out of the van, or up from the driver's seat into the saloon, to go on foot. The tram is left with the brakes on. */
  function alight(): void {
    if (driving ? van!.car.speed > 1 : service.tram.v > 0.05) return hud.notice({ text: driving ? 'Stop before you get out' : 'Stop before you leave the seat', tone: 'bad' });
    const about = surroundings(), w = new Walker(new Footing(about.ground, stops.platforms, [areas.dipper.floor]));
    if (driving) { if (!van!.alight(w)) return hud.notice({ text: 'No room to get out here', tone: 'bad' }); }
    else {
      const { tram, path } = service;
      about.gather(path.pose(tram.s), 'now');
      auto = tram.boost = false;
      tram.setNotch(-5);
      w.tram = saloon;
      saloon.stand((back) => path.pose(tram.s - back), vehicle.doorSide, tram.doorsOpen ? Math.max(0.01, tram.doors) : tram.doors);
      saloon.rise(w);
    }
    letGo(); point();
    walker = w; cam = 1;
    if (driving) sound.doors();
    hud.walk(true, !driving);
    hud.notice({ text: driving ? 'On foot: WASD to walk, drag to look, Shift to run, E to use things and to get back in' : 'You are in the saloon: WASD to walk, drag to look. E at a door opens and closes them, V puts you back in the seat', tone: 'info' });
  }
  /** Back in the vehicle, or out of the game altogether. */
  function board(): void {
    if (!walker) return;
    letGo(); point();
    draws(false); gun.group.visible = false;
    visit.leave();
    walker = undefined; look = { yaw: 0, pitch: 0 };
    if (van) { van.out = false; trail.yaw = van.car.yaw; }
    if (!driving) cam = 0;
    hud.walk(false, !driving);
  }
  /** What E does right now: what is in the middle of the view, the counter close by, or the van. */
  function offer(): Offer | undefined {
    if (!walker || CAMERAS[cam] === 'free') return undefined;
    // Sleeves are small and have gaps between them: if the very middle meets nothing, whatever is just beside it will do.
    for (const [x, y] of visit.inside ? [[0, 0], [0, -0.08], [0, 0.08], [-0.07, 0], [0.07, 0], [0, -0.18], [-0.14, -0.1], [0.14, -0.1], [0, 0.18]] : []) {
      pointer.setFromCamera(spot.set(x, y), camera);
      const aimed = visit.aim(pointer);
      if (aimed) return aimed;
    }
    if (visit.atCounter(walker)) return visit.counter();
    return vehicleNear();
  }

  /** Takes the gun out or puts it away. */
  function draws(out: boolean): void { gun.out = out; hud.gun(out); }
  function fire(): void {
    if (!walker || CAMERAS[cam] === 'free' || !gun.fire()) return;
    const from = camera.position.clone(), dir = camera.getWorldDirection(new THREE.Vector3());
    sight.set(from, dir); sight.far = 150;
    let far = sight.intersectObjects(solids(), false)[0]?.distance ?? 150;
    for (let d = 1; d < far; d++) if (from.y + dir.y * d < (world.height(from.x + dir.x * d, from.z + dir.z * d) ?? -1e3)) far = d;
    for (const { body } of [ours(), ...othersNear(walker)]) for (const p of body) { // trams shrug it off
      const x = p.x - from.x, y = p.y + 1.7 - from.y, z = p.z - from.z, t = x * dir.x + y * dir.y + z * dir.z;
      if (t > 0 && t < far + 1.4 && Math.hypot(x - dir.x * t, y - dir.y * t, z - dir.z * t) < 1.4) far = Math.max(0.2, Math.min(far, t - 1.4));
    }
    sound.shot();
    traffic.shoot(from, dir, far);
  }
  function vehicleNear(): Offer | undefined {
    const { x, y, z } = walker!, close = (p: { x: number; y: number; z: number }, d: number) => Math.hypot(p.x - x, p.z - z) < d && Math.abs(p.y - y) < 3;
    if (!driving) return tramNear();
    return close(van!, 3.4) ? { key: 'vehicle', label: 'Get in the van', use: () => { sound.doors(); board(); } } : undefined;
  }

  /** In the tram: the driver's seat and the doors. Outside: its doors, and where they cannot open, a way in all the same. */
  function tramNear(): Offer | undefined {
    const w = walker!, { tram } = service;
    if (saloon.atCab(w)) return { key: 'seat', label: 'Take the driver’s seat', use: board };
    if (!saloon.close(w, 3)) return undefined;
    const door = saloon.door(w), there = platform() ?? door.side, way = there === door.side ? '' : there > 0 ? ' on the right' : ' on the left';
    if (saloon.inside) {
      if (door.away > 1.2 || tram.v > 0) return undefined;
      return tram.doorsOpen ? { key: 'doors', label: 'Close the doors', use: () => push(door) } : { key: 'doors', label: `Open the doors${way}`, use: () => push(door) };
    }
    if (!tram.doorsOpen && !way && door.away < 2.5 && tram.v === 0) return { key: 'doors', label: 'Open the doors', use: () => push(door) };
    return { key: 'vehicle', label: 'Get in the tram', use: () => { saloon.climb(w, door); sound.doors(); } };
  }
  /** The button at a door. */
  function push({ side: s }: Door): void { side = s; service.toggleDoors(); }

  const keys: Record<string, () => void> = {
    KeyV: () => alight(), KeyJ: () => eject(),
    ArrowLeft: () => service.nudgePoints(-1), ArrowRight: () => service.nudgePoints(1), KeyQ: () => service.nudgePoints(-1), KeyE: () => service.nudgePoints(1),
    KeyR: () => {
      if (service.mode.kind === 'line') return hud.notice({ text: 'Changing ends is for free roam', tone: 'info' });
      if (!service.changeEnds()) return hud.notice({ text: 'Stop before changing ends', tone: 'bad' });
      auto = false; look = { yaw: 0, pitch: 0 }; postAt = -Infinity; announced = -1;
      hud.notice({ text: 'Driving from the other cab', tone: 'info' });
    },
    Escape: () => {
      if (leaving && paused) return goHome();
      letGo(); paused = leaving = true;
      hud.notice({ text: 'Paused. Esc again for the menu, P to carry on', tone: 'info' });
    },
    KeyW: () => notch(1), ArrowUp: () => notch(1), KeyS: () => { if (!kicked) notch(-1); }, ArrowDown: () => { if (!kicked) notch(-1); }, // with Shift it is the super brake
    KeyX: () => { release(); service.tram.setNotch(0); },
    KeyD: () => { auto = false; service.toggleDoors(); },
    Space: () => { auto = false; service.tram.emergency = true; service.tram.setNotch(-5); },
    KeyB: () => sound.bell(),
    KeyZ: () => { if (!service.tram.sand()) hud.notice({ text: 'No more sand for now: it needs 20 s at a standstill', tone: 'info' }); },
    KeyG: () => travel.show(),
    KeyM: () => hud.notice({ text: sound.toggleMute() ? 'Sound off' : 'Sound on', tone: 'info' }),
    KeyP: () => { letGo(); paused = !paused; leaving = false; },
    KeyT: () => { auto = !auto; autoUsed ||= auto; if (auto) service.tram.emergency = service.tram.farebrems = false; hud.notice({ text: auto ? 'Autopilot driving' : 'You have control', tone: 'info' }); },
    KeyC: () => view(cam + 1),
    KeyF: () => view(CAMERAS[cam] === 'free' ? 0 : CAMERAS.indexOf('free')),
  };
  /** The same in the van. Steering, the pedals and the horn are held, and read in `drive`. */
  const carKeys: typeof keys = {
    KeyE: () => alight(), KeyV: () => alight(),
    KeyL: () => { van!.beacon = !van!.beacon; },
    KeyR: () => { van!.recover(); trail.yaw = van!.car.yaw; hud.notice({ text: 'Back on the street', tone: 'info' }); },
    KeyC: () => view(CAR_CAMERAS[(CAR_CAMERAS.indexOf(cam) + 1) % CAR_CAMERAS.length]),
    KeyF: () => view(CAMERAS[cam] === 'free' ? 1 : CAMERAS.indexOf('free')),
    KeyM: keys.KeyM, KeyP: keys.KeyP, KeyG: keys.KeyG, Escape: keys.Escape,
  };
  /** And in the tram off its rails. */
  const looseKeys: typeof keys = {
    KeyJ: () => rerail(), KeyR: () => rerail(), KeyV: () => alight(), KeyE: () => alight(),
    KeyO: () => { if (loose()!.v) hud.notice({ text: 'Stop before you open the doors', tone: 'bad' }); else service.toggleDoors(); },
    KeyC: carKeys.KeyC, KeyF: keys.KeyF, KeyB: keys.KeyB, KeyM: keys.KeyM, KeyP: keys.KeyP, KeyG: keys.KeyG, Escape: keys.Escape,
  };
  /** And on foot. */
  const footKeys: typeof keys = {
    KeyE: () => { const o = offer(); if (o) o.use(); else hud.notice({ text: visit.inside ? 'Nothing in reach: look at a record, or go to the till' : inTram() ? 'Nothing to use here. The doors and the cab are what there is' : `Nothing to use here. Your ${driving ? 'van' : 'tram'} is where you left it`, tone: 'info' }); },
    KeyV: () => { if (driving) vehicleNear()?.use(); else if (saloon.close(walker!, 3)) board(); else hud.notice({ text: 'Your tram is too far away', tone: 'info' }); },
    KeyJ: () => { if (inTram()) { board(); handlers().KeyJ?.(); } },
    KeyQ: () => {
      if (visit.inside || inTram()) return hud.notice({ text: visit.inside ? 'Not in the shop' : 'Not in the tram', tone: 'info' });
      draws(!gun.out);
      if (gun.out) hud.notice({ text: 'Click or Space to fire, Q to put it away', tone: 'info' });
    },
    Space: () => fire(),
    KeyR: () => visit.putBack(), KeyF: carKeys.KeyF, KeyL: () => { if (driving) carKeys.KeyL(); },
    KeyM: keys.KeyM, KeyP: keys.KeyP, KeyG: keys.KeyG, Escape: keys.Escape,
  };
  const handlers = () => (walker ? footKeys : driving ? carKeys : loose() ? looseKeys : keys);
  const ALWAYS = ['KeyP', 'KeyC', 'KeyF', 'KeyM', 'KeyG', 'Escape'], LEVER = /^(Key[WS]|Arrow(Up|Down))$/;
  /** Does what a key is for, whether it was pressed, or stands on a button in the HUD or in the cab. */
  function act(code: string): void {
    if (!running || (paused && !ALWAYS.includes(code))) return;
    handlers()[code]?.();
  }
  function view(i: number): void {
    letGo(); point();
    cam = i % CAMERAS.length; look = { yaw: 0, pitch: 0 }; postAt = -Infinity;
    if (CAMERAS[cam] !== 'free') return;
    // Take off from wherever the last camera was.
    fly.setFromQuaternion(camera.quaternion, 'YXZ');
    fly.z = 0;
    hud.notice({ text: 'Free camera: WASD to fly, Q and E down and up, Shift faster, drag to look. F goes back', tone: 'info' });
  }
  /** Flies the free camera by the keys held down. Works while paused too. */
  function flyCamera(dt: number): void {
    const on = (code: string) => (held.has(code) ? 1 : 0), speed = (held.has('ShiftLeft') || held.has('ShiftRight') ? 90 : 18) * dt;
    camera.quaternion.setFromEuler(fly);
    eye.set(on('KeyD') + on('ArrowRight') - on('KeyA') - on('ArrowLeft'), 0, on('KeyS') + on('ArrowDown') - on('KeyW') - on('ArrowUp'));
    if (eye.lengthSq()) camera.position.addScaledVector(eye.normalize().applyQuaternion(camera.quaternion), speed);
    camera.position.y += (on('KeyE') - on('KeyQ')) * speed;
    camera.position.y = Math.min(400, Math.max(camera.position.y, (world.height(camera.position.x, camera.position.z) ?? -1e3) + 0.5));
  }
  /** An emergency stop must run to a standstill before the controller works again. */
  function release(): boolean {
    auto = false;
    if (service.tram.emergency && service.tram.v > 0) return false;
    service.tram.emergency = false;
    return true;
  }
  function notch(by: number): void { if (release()) service.tram.setNotch(service.tram.notch + by); }

  /** Anything that is only on while held: the horn, and the boost. */
  function horn(on: boolean): void { if (driving) van!.horn = on && !walker; else sound.horn(on && running && !paused); }

  /** Held down, like a kick from behind. Takes over from the autopilot and lets go of the brakes. */
  function boost(on: boolean): void {
    const { tram } = service;
    if (on && !running) return;
    if (on && paused) { hud.notice({ text: 'Paused. Press P to carry on', tone: 'info' }); return; }
    kicks.forEach((b) => b.classList.toggle('on', on));
    kicked = on;
    if (driving || walker || loose()) return;
    if (on && (tram.doorsOpen || tram.doors > 0)) hud.notice({ text: tram.doorsOpen ? 'Close the doors before you boost' : 'The boost starts when the doors are shut', tone: 'info' });
    if (on) { auto = false; tram.emergency = false; tram.setNotch(Math.max(0, tram.notch)); }
    tram.boost = on;
  }
  let kicked = false, clamped = false;
  /** Keys that are down, whatever they do at the moment. */
  const down = new Set<string>(), clamps = document.querySelectorAll<HTMLElement>('.superbrake');
  /** The super brake, by its button or with Shift and the brake at once. */
  const clamping = () => clamped || (kicked && ['KeyS', 'ArrowDown'].some((k) => down.has(k) || held.has(k)));
  function clamp(on: boolean): void { clamped = on && running && !paused; clamps.forEach((b) => b.classList.toggle('on', clamped)); }
  const kicks = document.querySelectorAll<HTMLElement>('.boost');
  /** A button that counts for as long as it is held, with a finger, the mouse, or the keyboard. */
  function holdable(b: HTMLElement, set: (on: boolean) => void): void {
    let on = false;
    const turn = (to: boolean) => { if (to !== on) set(on = to); };
    // Act first: capturing fails if the pointer is already gone, and must not stop anything else.
    b.addEventListener('pointerdown', (e) => { turn(true); try { b.setPointerCapture(e.pointerId); } catch { /* a very quick tap */ } });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) b.addEventListener(end, () => { turn(false); if (end !== 'blur') b.blur(); });
    b.addEventListener('keydown', (e) => { if (/^(Enter|Space)$/.test(e.code)) { e.stopPropagation(); e.preventDefault(); turn(true); } });
    b.addEventListener('keyup', () => turn(false));
  }
  kicks.forEach((b) => holdable(b, boost));
  clamps.forEach((b) => holdable(b, clamp));
  for (const b of document.querySelectorAll<HTMLElement>('[data-hold]')) holdable(b, (on) => { const code = b.dataset.hold!; if (code === 'KeyH') horn(on); else if (on) held.add(code); else held.delete(code); });

  const FLY = /^(Key[WASDQE]|Arrow\w+|Shift\w+)$/, STROLL = /^(Key[WASD]|Arrow\w+)$/, DRIVE = /^(Key[WASD]|Arrow\w+|Space)$/;
  function letGo(): void { held.clear(); down.clear(); clamp(false); boost(false); horn(false); loosen(); }
  addEventListener('keyup', (e) => {
    held.delete(e.code); down.delete(e.code);
    if (e.key === 'Shift') boost(false);
    if (e.code === 'KeyH') horn(false);
    if (!grip) cabin.press?.(undefined, false);
  });
  addEventListener('blur', letGo);
  addEventListener('keydown', (e) => {
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
    if (plain) down.add(e.code);
    if (running && plain && (CAMERAS[cam] === 'free' ? FLY : walker ? STROLL : driving || loose() ? DRIVE : /^$/).test(e.code)) { held.add(e.code); e.preventDefault(); return; }
    if (e.key === 'Shift' && !e.repeat) { boost(true); return; }
    if (!running || !plain) return;
    if (e.code === 'KeyH') { if (!e.repeat) { horn(true); cabin.press?.('horn', true); } return; }
    if (!handlers()[e.code]) return;
    e.preventDefault();
    if (e.repeat && !LEVER.test(e.code)) return;
    if (!driving && !walker && !paused && !loose()) cabin.press?.(e.code, true);
    act(e.code);
  });
  for (const nav of ['#buttons', '#car-buttons', '#loose-buttons', '#foot-buttons']) $(nav).addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b?.dataset.key) return;
    act(b.dataset.key);
    if (paused && !ALWAYS.includes(b.dataset.key)) hud.notice({ text: 'Paused. Press P to carry on', tone: 'info' });
    b.blur(); // or Space would press it again
  });

  // ---------- the buttons in the cab ----------

  /** What the pointer holds in the cab. For the controller: where it was taken, and the notch it stood at. */
  let grip: { action: string; y: number; notch: number } | undefined, hovering: PointerEvent | undefined;
  const pointer = new THREE.Raycaster(), spot = new THREE.Vector2(), PER_NOTCH = 14 / 541; // of the window's height
  function reach(e: PointerEvent): CabControl | undefined {
    if (walker && running && !paused && CAMERAS[cam] !== 'free') {
      pointer.setFromCamera(spot.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
      under = visit.aim(pointer);
      return under && { action: under.key, label: under.label };
    }
    if (!running || driving || CAMERAS[cam] !== 'cab' || !cabin.pick) return undefined;
    camera.updateMatrixWorld();
    pointer.setFromCamera(spot.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    return cabin.pick(pointer);
  }
  /** What the mouse is over in the shop. */
  let under: Offer | undefined;
  /** One step beyond full brake is farebrems. */
  const lever = () => (service.tram.farebrems ? -6 : service.tram.notch);
  function pull(to: number): void {
    to = Math.max(-6, Math.min(5, to));
    if (paused || loose() || to === lever() || !release()) return;
    service.tram.setNotch(to);
    service.tram.farebrems = to < -5;
  }
  function drag(from: { y: number; notch: number }, up: number): void {
    // The controller sits low in the window: shorter steps down, if need be, or farebrems would lie below the edge.
    const step = innerHeight * PER_NOTCH;
    pull(from.notch + Math.round(up / (up > 0 ? step : Math.max(4, Math.min(step, (innerHeight - from.y - 8) / (from.notch + 6))))));
  }
  function doorButton(which: string): void {
    const open = service.tram.doorsOpen;
    if (which === 'close') { if (open) keys.KeyD(); return; }
    if (open) return;
    const want = which === 'left' ? -1 : 1, there = service.atStop ? service.current!.site.side : undefined;
    if (which !== 'open' && there && there !== want) return hud.notice({ text: `The platform is on the ${there > 0 ? 'right' : 'left'}`, tone: 'info' });
    side = which === 'left' ? -1 : 1;
    keys.KeyD();
  }
  function use(action: string): void {
    if (action === 'boost') return boost(true);
    if (action === 'horn') return horn(true);
    if (action === 'notch' || action.startsWith('cab:')) return;
    if (keys[action]) return act(action);
    if (paused) return;
    if (action.startsWith('doors:')) return doorButton(action.slice(6));
    if (action === 'sand') return act('KeyZ');
    if (action === 'bell:fast') return sound.bell(true);
    const next = service.current?.site;
    if (action === 'announce' && next) void sound.announce(next.name, service.route.at(-1)?.site.id === next.id);
  }
  function loosen(): void {
    if (!grip) return;
    if (grip.action === 'boost') boost(false);
    if (grip.action === 'horn') horn(false);
    grip = undefined;
    cabin.press?.(undefined, false);
  }
  function point(to?: CabControl): void {
    cabin.hover?.(to?.action);
    canvas.style.cursor = to ? 'pointer' : '';
    hud.label(to?.label, hovering?.clientX, hovering?.clientY);
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => {
    const on = e.button === 0 ? reach(e) : undefined;
    if (walker) pressed = { x: e.clientX, y: e.clientY, what: on && under };
    else if (on) {
      grip = { action: on.action, y: e.clientY, notch: lever() };
      cabin.press?.(on.action, true);
      use(on.action);
    }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a very quick tap */ }
  });
  // On foot a drag looks around, wherever it starts, so things are only taken with a click.
  let pressed: { x: number; y: number; what?: Offer } | undefined;
  canvas.addEventListener('pointerup', (e) => { if (walker && pressed && !paused && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 6) { if (gun.out) fire(); else pressed.what?.use(); } pressed = undefined; });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(end, () => { pressed = undefined; loosen(); });
  canvas.addEventListener('pointerleave', () => { hovering = undefined; point(); });
  canvas.addEventListener('pointermove', (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) { hovering = e; return; } // looked into once a frame
    if (grip) { if (grip.action === 'notch') drag(grip, grip.y - e.clientY); return; }
    if (walker && running && CAMERAS[cam] !== 'free') { walker.yaw += e.movementX * 0.0035; walker.pitch = THREE.MathUtils.clamp(walker.pitch + e.movementY * 0.0035, -1.35, 1.35); return; }
    if (CAMERAS[cam] === 'free' && running) { fly.y += e.movementX * 0.003; fly.x = THREE.MathUtils.clamp(fly.x + e.movementY * 0.003, -1.5, 1.5); return; }
    trail.turned = performance.now();
    if (driving && CAMERAS[cam] !== 'cab') { look.yaw -= e.movementX * 0.005; look.pitch = THREE.MathUtils.clamp(look.pitch + e.movementY * 0.004, -0.2, 1.1); return; }
    look.yaw = THREE.MathUtils.clamp(look.yaw + e.movementX * 0.003, -2, 2);
    look.pitch = THREE.MathUtils.clamp(look.pitch + e.movementY * 0.003, -0.7, 0.6);
    orbit.yaw -= e.movementX * 0.005;
    orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + e.movementY * 0.004, 0.05, 1.4);
  });
  canvas.addEventListener('wheel', (e) => { if (driving) trail.dist = THREE.MathUtils.clamp(trail.dist * (1 + e.deltaY * 0.001), 4.5, 60); else orbit.dist = THREE.MathUtils.clamp(orbit.dist * (1 + e.deltaY * 0.001), 12, 160); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) { letGo(); paused = true; } });

  function resize(): void {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const report = $<HTMLDialogElement>('#report');
  report.addEventListener('cancel', (e) => e.preventDefault());
  menu.onWeather = setWeather;
  traffic.onSound = (what, level) => sound[what](level);
  menu.onTram = (tram) => cabin.setLivery?.(tram);
  menu.onStart = (mode, w, tram) => { if (w !== weather) setWeather(w); cabin.setLivery?.(tram); void start(mode); };
  hud.onPoints = (option) => service.setPoints(option);
  $('#again').addEventListener('click', () => { report.close(); goHome(); });

  /** Around whom the other trams are real, and what can be seen: they come and go where nobody looks. */
  function watch(at: { x: number; z: number }) {
    const e = camera.matrixWorld.elements, { x, z } = CAMERAS[cam] === 'free' ? camera.position : at;
    return { x, z, sees: (px: number, pz: number) => { const dx = px - camera.position.x, dz = pz - camera.position.z; return -(dx * e[8] + dz * e[10]) > Math.hypot(dx, dz) * 0.3; } };
  }
  const othersNear = ({ x, z }: { x: number; z: number }) => fleet.runners.filter((r: Runner) => { const p = r.service.path.pose(r.service.tram.s); return Math.hypot(p.x - x, p.z - z) < 300; }).map((r) => viewOf(r.service));

  /** The pedals and the wheel, for the van and for a tram off its rails. */
  function pedals(): Controls {
    const on = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0), hard = clamping();
    if (CAMERAS[cam] === 'free') return IDLE; // up there the keys fly
    return { gas: hard ? -1 : on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), turn: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), handbrake: !!on('Space'), boost: kicked || hard };
  }
  /** One frame of driving the van. */
  function drive(dt: number): void {
    const c = walker ? STANDING : pedals();
    for (let left = dt; left > 1e-6; left -= 0.05) { // small steps, or van and tram could pass through each other
      const t = Math.min(0.05, left);
      if (company!.step(t, walker ?? van!, fleet.ahead(service))) { tend(); fleet.makeRoom(service); }
      fleet.step(t, service, watch(walker ?? van!));
      const about = [viewOf(service), ...othersNear(walker ?? van!)];
      van!.step(t, c, ...about);
      stroll(t, about);
    }
    work += (c.gas + (c.boost && c.gas >= 0 ? 1 : 0) - work) * Math.min(1, dt * 6);
  }
  /** One step on foot, by the keys held down. */
  function stroll(t: number, about: TramView[]): void {
    if (!walker) return;
    const on = (...codes: string[]) => (CAMERAS[cam] !== 'free' && codes.some((c) => held.has(c)) ? 1 : 0), was = walker.walked;
    // With the arrow keys one can turn as well, for those without a mouse.
    walker.yaw += (on('ArrowLeft') - on('ArrowRight')) * t * 2.2;
    const struck = surroundings().stroll(walker, t, { ahead: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), side: on('KeyD') - on('KeyA'), run: kicked }, about, driving ? van!.car : undefined);
    if (struck && performance.now() - struckAt > 4000) { struckAt = performance.now(); sound.crash(0.4); hud.notice({ text: 'Hit by a tram. Look both ways: trams always win', tone: 'bad' }); }
    visit.step(t, walker);
    if ((visit.inside || inTram()) && gun.out) draws(false);
    if (Math.floor(was / 0.78) !== Math.floor(walker.walked / 0.78)) sound.footstep(visit.inside || (weather === 'snow' && !inTram()));
  }
  let work = 0;
  const STANDING = { ...IDLE, handbrake: true };

  /** One frame of the tram off its rails. It only moves with the doors shut, so they close when it is asked to. */
  function wander(l: Loose, dt: number): void {
    const { tram } = service, wants = walker ? STANDING : pedals();
    if (tram.doorsOpen && wants.gas) service.toggleDoors();
    const c = tram.doorsOpen || tram.doors > 0 ? STANDING : wants, brakes = c.gas * l.v < 0 || c.handbrake;
    surroundings().gather(l.pose(l.v < 0 ? TRAM.length : 0), dt);
    for (let left = dt; left > 1e-6; left -= 0.05) { l.step(Math.min(0.05, left), c); ram(); }
    service.drift(dt, Math.abs(l.v), brakes ? -1.5 : Math.abs(c.gas) * 1.2);
    tram.setNotch(brakes ? -5 : Math.abs(c.gas) * 5);
    tram.boost = c.boost && c.gas >= 0; tram.superbrake = c.boost && c.gas < 0;
    if (l.wet > 0.7) { sound.crash(0.3); rerail('Trams do not float. Back on the tracks'); }
  }
  /** Whoever our tram runs into goes up in the air, and it does not even slow down. */
  function ram(): void {
    const l = loose(), v = l ? l.v : service.tram.v, met = v ? fleet.hit(service) : undefined;
    if (!met) return;
    // Where the two are closest.
    const { body: mine, dx, dz } = ours(), theirs = viewOf(met.service).body;
    let best = Infinity, at = mine[0], on = mine[0];
    for (const p of mine) for (const q of theirs) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < best) { best = d; at = q; on = p; } }
    const hit = { x: (at.x + on.x) / 2, y: at.y, z: (at.z + on.z) / 2, vx: dx * v, vz: dz * v };
    fleet.remove(met);
    traffic.disaster(trams.blowUp(met, hit), hit);
    hud.notice({ text: `Line ${met.trip.line} is gone! Everybody got out by parachute`, tone: 'good' });
    jolt = 1;
  }
  /** How much the picture still shakes after an explosion. */
  let jolt = 0;

  function advance(dt: number): void {
    if (driving) return drive(dt);
    const off = loose();
    if (off) wander(off, dt); else {
      const { tram } = service, hard = clamping() && !walker;
      tram.superbrake = hard;
      if (hard) { auto = tram.boost = false; tram.setNotch(0); } else if (kicked && !walker && !tram.boost) boost(true);
    }
    const steps = Math.max(1, Math.ceil(dt * 60)), guide = auto ? fleet.ahead(service) : undefined;
    for (let i = 0; i < steps && !service.finished && !off; i++) {
      if (auto) autopilot(service, guide);
      service.step(dt / steps);
      ram();
    }
    fleet.step(dt, service, watch(walker ?? service.path.pose(service.tram.s)));
    if (walker) {
      const { tram, path } = service;
      saloon.ride(walker, (back) => path.pose(tram.s - back), vehicle.doorSide, tram.doorsOpen, dt);
      const about = [{ ...ours(), body: saloon.spine }, ...othersNear(walker)];
      for (let left = dt; left > 1e-6; left -= 0.05) stroll(Math.min(0.05, left), about);
    }
    const stop = service.current;
    if (stop && announced !== stop.site.id && !service.tram.doorsOpen && service.toStop < 170) {
      announced = stop.site.id;
      const last = service.route.at(-1)?.site.id === stop.site.id;
      void sound.announce(stop.site.name, last);
    }
    if (service.finished && running && !walker) { // whoever is out for a walk gets the report on coming back
      running = false; const done = service; setTimeout(() => { if (service === done) hud.report(done, autoUsed); }, 1800); }
  }

  const sight = new THREE.Raycaster();
  const target = new THREE.Vector3(), eye = new THREE.Vector3();
  let rush = 0, course = 0;
  function follow(dt: number): void {
    if (walker) {
      // Eyes rise and fall a little with every step.
      camera.position.set(walker.x, walker.y + WALK.eye + Math.sin(walker.walked * 8) * 0.012, walker.z);
      camera.rotation.set(walker.pitch, walker.yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
      return;
    }
    const { car, ground, model } = van!, inside = CAMERAS[cam] === 'cab';
    // Looking round by hand lasts a moment; then the road ahead comes back.
    if (car.speed > 3 && performance.now() - trail.turned > 2500) { look.yaw -= Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)) * Math.min(1, dt * 3); look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)); look.pitch *= 1 - Math.min(1, dt * 3); }
    if (inside) return model.seat(camera, look.yaw, look.pitch);
    const behind = car.yaw - trail.yaw;
    trail.yaw += Math.atan2(Math.sin(behind), Math.cos(behind)) * Math.min(1, dt * (1.5 + car.speed * 0.25));
    const a = trail.yaw + look.yaw, up = 0.2 + look.pitch, r = Math.cos(up) * trail.dist;
    target.set(car.x, car.y + 1.5, car.z);
    // Stay in front of any house between the van and the camera.
    const way = Math.max(0.28, ground.walls.clear(target.x, target.z, target.x + Math.sin(a) * r, target.z + Math.cos(a) * r, target.y + 0.5) * 0.94 - 0.03);
    camera.position.set(target.x + Math.sin(a) * r * way, target.y + 0.4 + Math.sin(up) * trail.dist * way, target.z + Math.cos(a) * r * way);
    camera.position.y = Math.max(camera.position.y, (world.height(camera.position.x, camera.position.z) ?? -1e3) + 0.7);
    camera.lookAt(target);
  }
  function aim(dt: number): void {
    const { tram, path: track } = service, mode = !home && (running || service.finished) ? CAMERAS[cam] : 'orbit';
    // The view stretches in a boost, and eases back.
    const push = mode === 'free' || walker ? 0 : driving ? (clamping() ? (van!.car.speed > 1 ? -0.5 : 0) : Number(kicked)) : tram.superbrake ? (tram.v > 1 ? -0.5 : 0) : Number(tram.boost);
    rush += (push - rush) * Math.min(1, dt * 5);
    const fov = FOV[mode] + (Math.abs(rush) > 0.01 ? rush * 16 : 0);
    const near = inTram() && mode !== 'free' ? 0.09 : 0.15; // the walls in the saloon are close
    if (camera.fov !== fov || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    if ((driving || walker) && mode !== 'free') return follow(dt);
    const mid = track.pose(tram.s - TRAM.length / 2);
    target.set(mid.x, mid.y + 1.8, mid.z);
    if (home) { camera.position.set(target.x + HOME.x, target.y + HOME.y, target.z + HOME.z); camera.lookAt(target.x + HOME.toX, target.y + HOME.toY, target.z + HOME.toZ); }
    else if (mode === 'free') flyCamera(dt);
    else if (mode === 'cab') {
      vehicle.cab.updateMatrixWorld(true);
      camera.position.copy(vehicle.cab.localToWorld(eye.set(0, 2.2, 0)));
      camera.rotation.set(vehicle.cab.rotation.x - 0.1 + look.pitch, vehicle.cab.rotation.y + look.yaw, 0, 'YXZ');
    } else if (mode === 'orbit') {
      // Off the rails it stays higher, clear of the houses, and takes its time to come round.
      const off = !!service.loose, turn = Math.atan2(-mid.dx, -mid.dz) - course, pitch = off ? Math.max(0.55, orbit.pitch) : orbit.pitch;
      course += Math.atan2(Math.sin(turn), Math.cos(turn)) * (off ? Math.min(1, dt * 3.4) : 1);
      const a = course + orbit.yaw, r = Math.cos(pitch) * orbit.dist;
      camera.position.set(target.x + Math.sin(a) * r, target.y + Math.sin(pitch) * orbit.dist, target.z + Math.cos(a) * r);
      // Pull in front of any building between the tram and the camera.
      eye.copy(camera.position).sub(target);
      sight.set(target, eye.clone().normalize());
      sight.far = eye.length();
      const wall = sight.intersectObjects(solids(), false)[0];
      if (wall) camera.position.copy(target).addScaledVector(sight.ray.direction, Math.max(6, wall.distance - 1));
      camera.position.y = Math.max(camera.position.y, (world.height(camera.position.x, camera.position.z) ?? -1e3) + 1);
      camera.lookAt(target);
    } else {
      if (tram.s > postAt + 45 || tram.s < postAt - 120) { // the tram has gone by: move up the line
        postAt = Math.min(track.end, tram.s + 60);
        const p = track.pose(postAt);
        post.set(p.x - p.dz * 4.6, p.y + 2.2, p.z + p.dx * 4.6);
      }
      camera.position.copy(post);
      const f = track.pose(tram.s - 6);
      camera.lookAt(f.x, f.y + 1.8, f.z);
    }
  }

  /** The van itself, its instruments, and the panels about it. */
  function drawCar(dt: number, still: boolean): void {
    const v = van!, { car } = v, near = v.near(), { line } = company!.trip, away = awayFrom(walker ?? car);
    v.model.update(car, { inside: CAMERAS[cam] === 'cab' && !walker, beacon: v.beacon, wet: weather !== 'clear', panel: { kmh: Math.round(car.kmh), gear: car.reversing ? 'R' : car.speed < 0.2 ? 'P' : 'D', near: near.name, tram: `Line ${line}, ${Math.round(away / 10) * 10} m` } }, still ? 0 : dt);
    drawAbout(car, car.kmh);
    beaconButton.setAttribute('aria-pressed', String(v.beacon));
  }
  /** How far the middle of the tram is from a place. */
  function awayFrom(p: { x: number; z: number }): number { const m = service.path.pose(service.tram.s - TRAM.length / 2); return Math.hypot(m.x - p.x, m.z - p.z); }
  /** The panels for whoever is off the rails: where they are, where the tram is, and what is in reach. */
  function drawAbout(vehicle: { x: number; z: number; dx: number; dz: number }, kmh: number): void {
    const who = walker ?? vehicle, { tram, path, mode } = service, trip = mode.kind === 'line' ? { line: mode.line, to: net.lines.find((l) => l.id === mode.line)!.dirs[mode.dir].to } : { line: '', to: '' };
    const note = service.finished ? 'at the terminus' : tram.doorsOpen ? (service.current && Math.abs(service.toStop) < 8 ? 'at a stop' : 'doors open') : tram.v < 0.3 ? 'standing' : 'on its way';
    hud.updateCar({ kmh, near: surroundings().near(who), tram: { ...trip, away: inTram() ? 0 : awayFrom(who), note } }, paused);
    const body: number[] = [];
    for (let d = 0; d <= TRAM.length; d += 5) { const p = path.pose(tram.s - d); body.push(p.x, p.z); }
    if (walker) {
      const o = offer();
      hud.updateWalk(paused ? '' : visit.inside ? 'Record shop, Møllergata 1' : '', paused || travel.open ? undefined : o?.label, visit.sale);
      if (!hovering) visit.point(o);
    }
    hud.map.drawCar(who, [-400, 0, 400].flatMap((x) => [-400, 0, 400].map((z) => world.streets(who.x + x, who.z + z))).filter((l, i, all) => l.length && all.indexOf(l) === i), { p: body, color: '#5aa9e6' });
  }
  const beaconButton = $('#car-buttons [data-key=KeyL]');

  /** The sections of our tram when it is off its rails, for people to get out of its way. */
  function sweeps(): { x: number; z: number; dx: number; dz: number; back: number; ahead: number; room: number }[] {
    const l = loose();
    return l ? [4, 11, 17, 23, 30].map((d) => { const p = l.pose(d), way = l.v < 0 ? -1 : 1, first = way > 0 ? d === 4 : d === 30; return { x: p.x, z: p.z, dx: p.dx * way, dz: p.dz * way, back: 5, ahead: first ? 6 + Math.abs(l.v) : 5, room: 3 }; }) : [];
  }
  function draw(dt: number): void {
    const { tram } = service, still = paused || travel.open;
    vehicle.furnish(!!walker && !driving);
    vehicle.update(tram, service.limit, !driving && CAMERAS[cam] === 'cab' && (running || service.finished), dt);
    if (van) van.model.group.visible = driving;
    const { next } = service;
    if (!driving) cabin.setTrip?.(service.mode.kind === 'line' ? { time: service.time, late: service.delay, stops: service.route.slice(next, next + 6).map((r, i) => ({ name: r.site.name, at: service.timetable[next + i] })) } : undefined);
    if (driving) drawCar(dt, still);
    else if (walker) drawAbout(walker, 0);
    aim(dt);
    if (jolt > 0.01) { // after a big bang
      if (!still) jolt *= Math.exp(-dt * 2.2);
      const k = CAMERAS[cam] === 'cab' ? 0.05 : 0.02;
      camera.rotateX((Math.random() - 0.5) * k * jolt); camera.rotateZ((Math.random() - 0.5) * k * jolt);
    }
    areas.dipper.tick(still ? 0 : dt, walker);
    visit.hands.visible = gun.group.visible = false;
    if (walker && CAMERAS[cam] !== 'free') { visit.carry(still ? 0 : dt, camera, walker); gun.update(still ? 0 : dt, camera, walker.walked); }
    traffic.walker = inTram() ? undefined : walker; // nobody brakes for those on board
    world.setSignals((i) => service.calledAspect(i) ?? fleet.aspect(i) ?? service.signalAspect(i));
    for (const r of fleet.runners) if (r.service.tram.v > 0) for (const p of r.service.path.laid(r.service.tram.s, 45)) world.setPoints(p.node, p.edge);
    for (const p of service.path.laid(tram.s, 600)) world.setPoints(p.node, p.edge);
    lineSignals.update(camera.position, (service.loose ? [] : [0, 0.5, 1]).map((part) => { const { edge, dir, s } = service.path.locate(tram.s - part * TRAM.length); return { link: { edge, dir }, s }; }));
    pointSignals.update(camera.position, (approach) => service.pointsState(approach));
    world.update(camera.position, dt);
    trams.fly(still ? 0 : dt, (x, z) => world.height(x, z), (p) => traffic.burst(p));
    trams.update(camera.position, (scene.fog as THREE.Fog).far, fleet.runners, still ? 0 : dt);
    vehicle.ride(service, still ? 0 : dt, camera, !driving && !walker && CAMERAS[cam] === 'cab' && (running || service.finished));
    traffic.update(camera.position, ours(), running && still ? 0 : dt, driving ? van : undefined, othersNear(camera.position));
    hud.map.others = fleet.runners.map((r) => ({ color: color(r.trip.line), p: [0, 11, 22, 33].flatMap((d) => { const p = r.service.path.pose(r.service.tram.s - d); return [p.x, p.z]; }) }));
    let by = { away: Infinity, v: 0 };
    for (const { service: { path: way, tram: t } } of fleet.runners) for (const d of [0, 17, 34]) { const p = way.pose(t.s - d), away = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); if (away < by.away) by = { away, v: t.v }; }
    sound.passes(by.away, by.v, !running || still, inTram());
    const at = service.tram.doorsOpen ? service.current : undefined;
    stops.update(camera.position, (id) => service.waiting(id), at && { site: at.site.id, left: Math.ceil(service.boarding / 0.5) }, still ? 0 : dt, vehicle.riders);
    depots.update(camera.position);
    landmarks.update(camera.position);
    square.update(camera.position);
    areas.update(camera.position, still ? 0 : dt, driving ? [van!] : sweeps());
    fallout.update(camera.position, dt, inTram() ? saloon : undefined);
    sky.position.copy(camera.position);
    // Snap the shadow area to whole metres so shadow edges do not shimmer as it follows the tram.
    const c = walker ? walker : driving ? { x: van!.x + van!.dx * 25, y: van!.y, z: van!.z + van!.dz * 25 } : service.path.pose(tram.s + 25);
    sun.target.position.set(Math.round(c.x), Math.round(c.y), Math.round(c.z));
    sun.position.copy(sun.target.position).add(eye.set(-90, 140, 120));
    if (walker) {
      const { u, v } = toPlace(camera.position.x, camera.position.z);
      sound.walk(visit.inside ? -1 : Math.hypot(u - 6.5, v), weather, still, driving ? undefined : { tram, inside: inTram(), near: inTram() || awayFrom(walker) < 30 });
      // Again every frame, as it is the player who moves and not only the mouse.
      if (hovering) { const to = pressed ? undefined : reach(hovering); point(to); visit.point(to ? under : offer()); }
    } else if (driving) {
      const { car } = van!;
      sound.drive({ v: car.along, vy: car.vy, work, slide: car.slide, braking: car.braking, airborne: car.airborne, inside: CAMERAS[cam] === 'cab', horn: van!.horn }, weather, still);
      if (CAMERAS[cam] === 'cab') van!.model.renderMirrors(renderer, scene);
    } else {
      sound.update(tram, service.path.curvature(tram.s), weather === 'rain', !running || still, !!service.loose);
      if (running || service.finished) { hud.update(service, auto, paused); $('#hud').classList.toggle('cab', CAMERAS[cam] === 'cab'); }
      const ahead = service.points?.s! - tram.s < 200 ? service.points : undefined;
      cabin.setPoints?.(ahead && { right: ahead.chosen > 0, locked: ahead.locked });
      cabin.setStopRequest?.(service.stopRequested);
      if (hovering && !grip) { point(hovering.buttons ? undefined : reach(hovering)); hovering = undefined; }
      if (CAMERAS[cam] === 'cab' && running) cabin.renderMirrors?.(renderer, scene);
    }
    renderer.render(scene, camera);
  }

  const travel = new Travel(net, {
    service: () => service,
    car: () => (driving ? van : undefined),
    opened: letGo,
    moved: async (to) => {
      look = { yaw: 0, pitch: 0 }; postAt = -Infinity;
      if (CAMERAS[cam] === 'free') view(driving ? 1 : 0);
      paused = leaving = false;
      board();
      if (driving) {
        await world.ready(to.x, to.z);
        van!.park(to);
        trail.yaw = van!.car.yaw;
        return;
      }
      await settle(to);
    },
  });

  setWeather('clear');
  // Shaders for parts of town that are still hidden would otherwise be compiled on sight, freezing the picture for up to
  // 2 s: once for mirrors, which are drawn to a texture, and once for the window.
  const mirror = new THREE.WebGLRenderTarget(1, 1);
  const warm = () => { for (const to of [mirror, null]) { renderer.setRenderTarget(to); void renderer.compileAsync(scene, camera); } };
  warm();
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (running && !paused && !travel.open) advance(dt);
    draw(dt);
  });
  goHome();

  if (import.meta.env.DEV) {
    // For checking things from the console: __sim.advance(60) skips a minute, __sim.camera(1) changes camera.
    Object.assign(window, { __sim: {
      get service() { return service; }, get van() { return van; }, get company() { return company; }, get driving() { return driving; }, get walker() { return walker; }, saloon, vehicle, stops, areas, visit, act, fleet, trams, held, travel, camera3d: camera, net, network, world, traffic, renderer, scene, begin, patrol, setWeather: (w: Weather) => { setWeather(w); van?.setWeather(w); },
      advance: (t: number) => { for (let i = 0; i < t * 10; i++) advance(0.1); }, draw: (dt = 0.016) => draw(dt),
      auto: (on = true) => { auto = on; autoUsed ||= on; }, camera: (i: number) => { cam = i; postAt = -Infinity; }, orbit: (o: Partial<typeof orbit>) => { orbit = { ...orbit, ...o }; },
    } });
  }
}

/** Rain or snow in a box that wraps around the camera. */
function precipitation() {
  const N = 5000, R = 28, pos = new Float32Array(N * 6), geo = new THREE.BufferGeometry();
  const seed = Float32Array.from({ length: N * 3 }, () => Math.random() * 2 * R);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = new THREE.LineBasicMaterial({ color: '#c6d3da', transparent: true, opacity: 0.35, fog: false });
  const snow = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, fog: false });
  const points = new THREE.LineSegments(geo, rain);
  points.frustumCulled = false;
  let kind: Weather = 'clear', t = 0;
  const wrap = (v: number) => ((v % (2 * R)) + 2 * R) % (2 * R) - R;
  return {
    points,
    setWeather(w: Weather) { kind = w; points.visible = w !== 'clear'; points.material = w === 'snow' ? snow : rain; },
    update(c: THREE.Vector3, dt: number, roof?: { covers(x: number, y: number, z: number): boolean }) {
      if (kind === 'clear') return;
      t += dt;
      const fall = kind === 'snow' ? 1.6 : 11, len = kind === 'snow' ? 0.07 : 0.4;
      for (let i = 0; i < N; i++) {
        const drift = kind === 'snow' ? Math.sin(t + i) * 0.5 : 0;
        const x = wrap(seed[i * 3] + drift - c.x), y = wrap(seed[i * 3 + 1] - t * fall - c.y), z = wrap(seed[i * 3 + 2] - c.z);
        // Keep the weather outside the cab, and the saloon.
        const near = x * x + z * z < 5 || roof?.covers(c.x + x, c.y + y, c.z + z) ? 1e4 : 0;
        pos.set([c.x + x + near, c.y + y, c.z + z, c.x + x + near + (kind === 'snow' ? len : 0), c.y + y + len, c.z + z], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

main().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', '<p id="failed">Could not load Oslo. Reload to try again.</p>');
});
