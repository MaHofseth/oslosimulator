import * as THREE from 'three';
import { Sound } from './audio';
import { bases } from './car/bases';
import { Company } from './car/company';
import { Aboard, type Door } from './car/aboard';
import { Around } from './car/around';
import { Fagleder } from './car/fagleder';
import { Loose } from './car/loose';
import { offRails, Train, type OffRails } from './car/train';
import { IDLE, type Controls } from './car/physics';
import { Footing, WALK, Walker } from './car/walker';
import { Hands } from './hands';
import { thing } from './hands/kit';
import { Hud } from './hud';
import { Look, steady, turn } from './look';
import type { NetworkData } from './map';
import { color, Menu, VIEW, type CarShift } from './menu';
import type { Livery } from './livery';
import { lineFile } from './shop/lines';
import { Visit, type Offer } from './shop/visit';
import { aheadOf } from './sim/ahead';
import { autopilot } from './sim/autopilot';
import { Caller } from './sim/caller';
import { Fleet, inOslo, type Runner, type Timetable } from './sim/fleet';
import { metroIds, metroTimetableSoon, withMetro } from './sim/metrolines';
import { Network, pointsKey } from './sim/network';
import { dark, falling, Sky } from './shade';
import { hidden, lens, support } from './world/land';
import { Tubes } from './camera/tunnel';
import { farther } from './camera/outside';
import { LIT } from './ride/model';
import { Rails, type Wants } from './ride/physics';
import { Rider } from './ride/rider';
import { FOV as RIDE_FOV, past, RideView } from './ride/view';
import { Service, startOf, STOP_MARGIN } from './sim/service';
import { DOOR_MODES, type DoorMode } from './sim/doors';
import { SHUNTING, type Weather } from './sim/tram';
import { Halls, nearest, townAt } from './sound/ear';
import { REACH, type Passer } from './sound/passing';
import { groundOf, Switches } from './sound/wheels';
import { spotOf, toTrack } from './sim/travel';
import type { Mode } from './sim/types';
import { Travel, type Spot } from './travel';
import { Vehicle } from './vehicle';
import { drawnAs, KINDS, oldTimes, type TramKind } from './vehicle/kinds';
import { carsFor, metroDrive, type Cars } from './sim/cars';
import { alongTrain } from './sim/metroblocks';
import { voiceOf } from './vehicle/voice';
import { Areas } from './world/areas';
import { covers, ZONES } from './world/areas/akershus/ground';
import { ORIGIN as DIPPER, toPlace } from './world/areas/bigdipper/place';
import { floor as oslos } from './world/areas/oslos/plan';
import { Depots } from './world/depots';
import { Jernbanetorget } from './world/jernbanetorget';
import { Landmarks } from './world/landmarks';
import { LineSignals } from './world/linesignals';
import { realPoints } from './world/pointnumbers';
import { Traffic } from './world/traffic';
import { idle, sparing } from './lean';
import { Limit, SETTINGS, sharpness, Stir, type Graphics } from './frames';
import { Trams, viewOf, type Player } from './world/trams';
import type { TramView } from './world/traffic/drivers';
import { PointSignals } from './world/pointsignals';
import { Showroom } from './showroom';
import { Shelter } from './world/shelter';
import { Stops } from './world/stops';
import { about as peopleNear } from './world/stops/manners';
import { stairFloor } from './world/decks';
import { World } from './world/world';
import { distances, reachNow, setReach } from './reach';
import { Ahead } from './ahead';
import { nookMap } from './shade/nooks';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const CAMERAS = ['cab', 'orbit', 'lineside', 'free'] as const;
/** The middle of a metro train's first car, metres behind the nose. */
const CAR_MIDDLE = 9;
/** How high the free camera may fly over the ground below it, in metres. */
const FLY_CEILING = 800;
/** Vertical field of view, degrees. Wider in the cab, so that the panels and the platform edge are in sight. */
const FOV = { cab: 72, orbit: 62, lineside: 62, free: 62 };
/** The middle of the view, and then a little to each side. */
const BESIDE = [[0, 0], [0, -0.08], [0, 0.08], [-0.07, 0], [0.07, 0], [0, -0.18], [-0.14, -0.1], [0.14, -0.1], [0, 0.18]];
/** In the van there is nothing to stand beside, so these follow each other. */
const CAR_CAMERAS = [1, 0, 3];
/** On a bicycle: with one's own eyes, from behind, and free. */
const RIDE_CAMERAS = [1, 2, 3];

interface CabControl { action: string; label: string; /** Acts for as long as it is held. */ hold?: boolean }
async function main(): Promise<void> {
  const load = async (file: string) => (await fetch(`${import.meta.env.BASE_URL}map/${file}.json`)).json();
  const [net, timetable] = await Promise.all([load('network') as Promise<NetworkData>, (load('timetable') as Promise<Timetable>).catch((): Timetable => ({ days: [{}, {}, {}] }))]); // without one, the streets are just emptier
  withMetro(net); // the metro's lines are laid onto its track here, as network.json has the trams' only
  const network = new Network(net);
  /** The metro's own timetables are worked out behind the start menu. */
  const timed = metroTimetableSoon(network, () => new Promise((done) => setTimeout(done, 30))).then((days) => days.forEach((day, k) => Object.assign(timetable.days[k] ??= {}, day)));

  const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('#view'), antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(sharpness(devicePixelRatio, 'balanced'));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  sparing(renderer);
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking makes the game wait for every new shader
  const scene = idle(new THREE.Scene());
  const camera = new THREE.PerspectiveCamera(FOV.orbit, 1, 0.15, 2500);
  /** How much wider than usual the player wants every view, from the field of view chosen on the start menu. */
  let widen = 0;

  const sky = new Sky(scene), ahead = new Ahead(renderer, scene, camera);

  for (const edge of net.edges.keys()) for (const dir of [1, -1] as const) {
    const at = { edge, dir }, exits = network.exits(at);
    if (exits.length < 2) continue;
    const node = network.exit(at), back = realPoints(node.x, node.z)?.returns;
    if (back) network.returns.set(pointsKey(exits), back === 'left' ? 0 : 1);
  }
  let service = new Service(network, { kind: 'free', depot: net.depots[0].id }); // stands in until the first drive
  const world = new World(net, { anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), baseUrl: import.meta.env.BASE_URL });
  // When too many pages draw at once, the browser takes the graphics card from the one drawn longest ago and gives it back later.
  renderer.domElement.addEventListener('webglcontextrestored', () => world.restored());
  const stops = new Stops(net), depots = new Depots(net), landmarks = new Landmarks(net), square = new Jernbanetorget(net), areas = new Areas(net), pointSignals = new PointSignals(network), lineSignals = new LineSignals(network), traffic = new Traffic(net, world);
  stops.ground = (x, z, y) => { const h = world.surface(x, z); return h === undefined ? undefined : support(x, y, z, h); };
  // Points nobody has moved lie the way their signals say.
  for (const approach of network.splits()) world.setPoints(net.edges[approach.edge][approach.dir === 1 ? 'b' : 'a'], network.exits(approach)[network.prefer(approach)].edge);
  const fleet = new Fleet(network, timetable), trams = new Trams();
  trams.onBell = (away) => sound.bell(false, 0.8 / (1 + away / 12)); // a driver says hello
  const drawn = (kind: TramKind) => new Vehicle({ pose: (s) => service.path.pose(s) }, kind);
  let vehicle = drawn(KINDS.sl18);
  const fallout = precipitation(), shelter = new Shelter();
  for (const o of [stops, depots, landmarks, trams]) idle(o.group);
  scene.add(world.group, stops.group, depots.group, landmarks.group, square.group, areas.group, pointSignals.group, lineSignals.group, traffic.group, trams.group, vehicle.group, fallout.points);
  const halls = new Halls(net), switches = new Switches(net), caller = new Caller(net, (m) => sound.call(m));
  const sound = new Sound(), hud = new Hud(net), menu = new Menu(net), showroom = new Showroom(renderer, menu.stage, () => matchMedia('(prefers-reduced-motion: reduce)').matches);
  for (const { id, to } of menu.pictures) showroom.picture(id, to);
  const fixed = [...depots.solids, ...landmarks.solids, ...square.solids, ...areas.solids], solids = () => [...world.solids, ...fixed];
  const places = bases(net);
  /** The fagleder's van, made when first driven, and the tram it looks after. `driving` while the van is what moves. */
  let van: Fagleder | undefined, company: Company | undefined, driving = false;
  /** Whoever is at the controls, while out on foot. `driving` stays as it was: it tells which vehicle waits for them. */
  let walker: Walker | undefined, struckAt = -Infinity;
  /** Our tram's inside, for walking about in. */
  let saloon = new Aboard(vehicle.kind.plan);
  const inTram = () => !!walker && !driving && saloon.inside;
  /** When each tram moved last, by its own clock. */
  const moved = new WeakMap<Service, number>();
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
  const hands = new Hands({
    notice: (n) => hud.notice(n), sound: (what) => sound[what](), fire: () => fire(),
    changed: (id) => hud.holds(id && thing(id)),
    greet: (kind) => trams.greet(kind, seat(new THREE.Vector3())), named: (name) => hud.picked(name),
    where: () => ({ shop: !!walker && visit.inside, tram: inTram(), full: !!walker && !rides?.ride && visit.sale.hand.length > 0 }),
    town: () => {
      if (!walker) return outside();
      const { ground } = surroundings(), feet = walker;
      return { feet, height: (x, z, y) => footing?.height(x, z, y) ?? world.height(x, z), clear: (ax, az, bx, bz, y) => ground.walls.clear(ax, az, bx, bz, y), car: (from, dir, far) => traffic.drivers.meets(from, dir, far).far, trams: [ours(), ...othersNear(feet)], roof: inTram() ? saloon : undefined };
    },
    soak: (at) => traffic.drivers.soak(at),
  });
  /** What whoever is on foot stands on. */
  let footing: Footing | undefined;
  const footed = () => new Footing(surroundings().ground, stops.platforms, [areas.dipper.floor, oslos, stairFloor]);
  /** The player's own eyes, wherever the camera is. */
  function seat(to: THREE.Vector3): THREE.Vector3 {
    if (walker) return to.set(walker.x, walker.y + WALK.eye, walker.z);
    if (driving) return to.set(van!.x, van!.y + 1.5, van!.z);
    vehicle.cab.updateMatrixWorld(true);
    return vehicle.cab.localToWorld(to.set(0, 2.2, 0));
  }
  /** What water meets that comes out of the driver's window: anything but one's own vehicle. */
  function outside(): ReturnType<ConstructorParameters<typeof Hands>[0]['town']> {
    const around = surroundings(), { ground } = around, at = driving ? van!.car : service.path.pose(service.tram.s), feet = { x: at.x, y: at.y, z: at.z };
    if (!driving && !loose()) around.gather(at, 1 / 60); // nobody else needs the walls while the tram is on its rails
    const floor = footing ??= footed();
    return { feet, height: (x, z, y) => floor.height(x, z, y) ?? world.height(x, z), clear: (ax, az, bx, bz, y) => ground.walls.clear(ax, az, bx, bz, y), car: (from, dir, far) => traffic.drivers.meets(from, dir, far).far, trams: driving ? [ours(), ...othersNear(feet)] : othersNear(feet) };
  }
  /** Bicycles and scooters in the street, for whoever is on foot. Walls come from `surroundings`, so this is made with them. */
  let rides: Rider | undefined;
  const rideView = new RideView(), /** What is ridden right now. */ ridden = () => (walker ? rides?.ride : undefined);
  function saddle(): Rider {
    if (rides) return rides;
    const { ground } = surroundings(), rails = new Rails(net);
    traffic.drivers.walls = ground.walls;
    return rides = new Rider({ ground, walls: ground.walls, rails, drivers: traffic.drivers, people: peopleNear, room: (x, z) => areas.dipper.floor(x, z) !== undefined, rough: (x, z) => ({ cobble: 1, gravel: 0.5 } as Record<string, number>)[ZONES.find((o) => covers(o, x, z))?.kind ?? ''] ?? 0 }, {
      notice: (text, tone) => hud.notice({ text, tone }), bump: (v) => sound.crash(Math.min(0.3, v / 26)), kerb: (h) => sound.thump(h), rail: (how) => sound.rail(how),
      crash: (v) => { sound.crash(Math.min(0.8, v / 12)); hud.notice({ text: 'Over the handlebar! Nobody was hurt, and it can be ridden again', tone: 'bad' }); hud.ride(); },
      changed: (on) => {
        point(); cam = CAMERAS[cam] === 'free' ? cam : 1; hud.ride(on ? rides!.thing!.kind : undefined);
        if (!on || taught === rides!.thing!.kind) return;
        taught = rides!.thing!.kind;
        hud.notice({ text: matchMedia('(pointer: coarse)').matches ? 'The arrows steer. Get off wherever you like, and it stays where you leave it' : `W to ${taught === 'bike' ? 'pedal' : 'go'}, A and D to steer, S or Space to brake, Shift for speed, B for the bell, E to get off`, tone: 'info' });
        if (visit.sale.hand.length || visit.sale.bought.length || visit.flowers.at === 'hand') hud.notice({ text: 'What you carry comes along in your bag', tone: 'info' });
      },
    });
  }
  let taught: string | undefined;
  function ring(): void { sound.ring(); rides?.bell(); }
  $('#hud').append(hands.wheel.el);
  scene.add(visit.hands, hands.group, rideView.group);
  hud.map.marks = [{ x: DIPPER.x, z: DIPPER.z, r: 10, color: '#3fd0a4' }];

  let weather: Weather = 'clear', running = false, paused = false, auto = false, autoUsed = false, cam = 0, leaving = false;
  let look = { yaw: 0, pitch: 0 }, orbit = { yaw: 0.3, pitch: 0.3, dist: 38 };
  /** Camera behind the van: how far, which way it trails, and when it was last turned by hand. */
  const trail = { dist: 8.5, yaw: 0, turned: -Infinity };
  /** The trams that have been out, each with its inside. Another type is made the first time somebody chooses it. */
  const garage = new Map<TramKind, { vehicle: Vehicle; saloon: Aboard }>([[KINDS.sl18, { vehicle, saloon }]]);
  /** Takes out the tram that was chosen. */
  function takeOut(tram: Livery, cars: Cars = 3): void {
    const kind = drawnAs(tram, cars);
    if (kind !== vehicle.kind) {
      let out = garage.get(kind);
      if (!out) { const made = drawn(kind); garage.set(kind, out = { vehicle: made, saloon: new Aboard(kind.plan) }); scene.add(made.group); }
      vehicle.group.visible = false;
      ({ vehicle, saloon } = out);
      vehicle.group.visible = true;
      stops.use(vehicle.kind.plan);
    }
    vehicle.setLivery(tram);
    // A train with a horn has no bell: its button says so.
    for (const b of document.querySelectorAll<HTMLElement>('#buttons [data-key="KeyB"]')) b.firstChild!.textContent = voiceOf(vehicle.kind.drive).horn ? 'Horn ' : 'Bell ';
    // With an older tram it is as it was while the SL18 was coming: every other tram is one of the old ones, each type on its own lines.
    // The metro train is a guest here, and the trams round it are today's.
    const trams = kind.kind === 'sl79' || kind.kind === 'sl95' ? oldTimes : () => KINDS.sl18.drive;
    fleet.drive = (trip) => (metroIds.has(trip.line) ? metroDrive(net, trip.line) : trams(trip)); // the metro's own trains are always MX3000s, of six cars or three as Ruter runs the line
  }
  const post = new THREE.Vector3(); let postAt = -Infinity;
  /** Free camera: where it looks, and the keys held down. */
  const fly = new THREE.Euler(0, 0, 0, 'YXZ'), held = new Set<string>();

  function lamps(): void { LIT.value = weather === 'clear' && !dark.value ? 0.25 : 1.3; }
  function setWeather(w: Weather): void {
    weather = fleet.weather = w;
    if (rides?.ride) rides.ride.weather = w;
    sky.setWeather(w); lamps();
    for (const part of [world, stops, depots, landmarks, square, areas, fallout]) part.setWeather(w);
    farOut();
  }
  /** The sky and the camera's far plane, as far out as the draw distance and the weather's fog let the town be loaded. */
  function farOut(): void { const d = distances(reachNow(), weather); sky.setReach(d.scale, d.dome); camera.far = d.far; camera.updateProjectionMatrix(); }

  /** The doors of a tram that is driven or only looked after. */
  function doors(open: boolean): void {
    if (!open) return;
    vehicle.doorSide = platform() ?? side;
    stops.overshoot = service.atStop ? service.shiftAt(service.current!.site) - service.toStop : 0; // passengers walk to where the doors really are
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

  /** True from when the menu opens until a drive has loaded. The menu hides everything, so nothing is drawn or driven. */
  let home = true, loading = false;
  /** What the menu stands at, and the line or the roam being driven, to do it again. */
  let choice: Mode | CarShift | undefined, trip: Mode | undefined;
  function goHome(again = false): void {
    running = driving = paused = leaving = false;
    letGo(); board(); hands.drop(); point();
    home = true;
    canvas.style.visibility = 'hidden'; // or the last picture could show through
    hud.show(false);
    menu.show(again ? 'drive' : 'vehicle');
  }
  /** Where a drive starts: at a platform, or in a depot or at a base. */
  function where(mode: Mode | CarShift): Spot {
    const dir = mode.kind === 'line' ? net.lines.find((l) => l.id === mode.line)!.dirs[mode.dir] : undefined;
    const site = mode.kind === 'line' ? net.stops[dir!.stops[startOf(mode, dir!.stops.length)]] : net.stops.find((s) => s.id === mode.site);
    if (site) return spotOf(network, site);
    if (mode.kind === 'car') { const { x, z } = places.find((b) => b.id === mode.from) ?? places[0]; return { x, z, dx: 0, dz: -1 }; }
    return spotOf(network, (net.depots.find((d) => mode.kind === 'free' && d.id === mode.depot) ?? net.depots[0]).start);
  }
  /** While the menu is open, the streets at the place chosen are fetched, so that there is less to wait for after the click. */
  function prepare(): void {
    if (!home || loading || !choice) return;
    const { x, z } = where(choice);
    world.ready(x, z).catch(failed);
  }
  /** Out from behind the menu, once the first picture is there and nothing is missing from it. */
  async function reveal(): Promise<void> {
    draw(1 / 60); await complete();
    home = false; running = true;
    advance(1 / 60); draw(1 / 60);
    await ahead.ready(); draw(1 / 60); // the cab is only fitted out once somebody drives
    canvas.style.visibility = '';
    menu.hide();
  }

  async function begin(mode: Mode): Promise<void> {
    running = driving = false;
    boost(false); board(); hands.drop();
    sound.start(); // must happen inside the click that got us here
    const start = where(mode);
    await Promise.all([world.ready(start.x, start.z), timed]);
    trip = mode;
    service = new Service(network, mode, weather, undefined, vehicle.kind.drive);
    trams.clear();
    stops.overshoot = jolt = 0;
    vehicle.update(service.tram, service.limit, false, 3); // whatever its doors did last
    service.onNotice = (n) => hud.notice(n);
    void sound.ready(vehicle.kind.drive);
    service.onDoors = (open) => { sound.doors(open); doors(open); caller.doors(service, open); };
    service.onPoints = () => sound.points();
    service.onStopRequest = () => sound.request();
    service.onLeftLine = () => vehicle.setDestination('', 'Ikke i trafikk');
    const line = mode.kind === 'line' ? net.lines.find((l) => l.id === mode.line)!.dirs[mode.dir] : undefined;
    vehicle.setDestination(mode.kind === 'line' ? mode.line : '', line?.to ?? 'Ikke i trafikk');
    side = 1; auto = autoUsed = paused = leaving = false; postAt = -Infinity; cam = 0; look = { yaw: 0, pitch: 0 };
    caller.begin(service); // nobody has to be told where they are
    if (mode.kind === 'line') service.toggleDoors();
    hud.begin(service);
    const leaves = fleet.begin(inOslo(new Date()), mode.kind === 'line' ? { ...mode, from: startOf(mode, line!.stops.length) } : undefined, service.timetable);
    if (fleet.planned) service.timetable = fleet.planned;
    await reveal();
    if (leaves !== undefined) hud.notice({ text: `You drive the ${new Date(leaves * 1000).toISOString().slice(11, 16)} departure`, tone: 'info' }); // it fades by itself, so not behind the menu
  }

  /** A shift for the fagleder: the van is driven, and a tram nearby drives itself. */
  async function patrol(from: string, site?: number): Promise<void> {
    running = false;
    boost(false); board(); hands.drop();
    const to = where({ kind: 'car', from, site });
    if (!van) {
      van = new Fagleder(net, world, surroundings(), hud.map.canvas);
      van.onNotice = (text, tone) => hud.notice({ text, tone });
      van.onBump = (speed) => sound.crash(Math.min(0.9, speed / 14));
      scene.add(van.model.group);
      ahead.look();
    }
    sound.start();
    await Promise.all([world.ready(to.x, to.z), timed]);
    van.setWeather(weather);
    trams.clear();
    stops.overshoot = jolt = 0;
    company = new Company(network, to, weather, Math.random, (line) => fleet.runs(line) && !metroIds.has(line), vehicle.kind.drive); // the van looks after trams, not the metro
    tend();
    auto = autoUsed = paused = leaving = false; cam = 1; look = { yaw: 0, pitch: 0 };
    van.park(to);
    van.beacon = van.horn = false;
    trail.yaw = van.car.yaw;
    hud.beginCar();
    fleet.begin(inOslo(new Date()));
    driving = true;
    await reveal();
  }
  function tend(): void {
    service = company!.service;
    service.onDoors = doors;
    const { line, to } = company!.trip;
    vehicle.setDestination(line, to);
  }
  async function start(mode: Mode | CarShift): Promise<void> {
    if (loading) return;
    loading = true; document.getElementById('failed')?.remove();
    menu.busy('Loading the streets…'); // or a second click would start all over again
    try { await (mode.kind === 'car' ? patrol(mode.from, mode.site) : begin(mode)); } catch (e) { failed(e); } finally { loading = false; menu.busy(); }
  }

  /** The tram while it is off its rails. */
  const loose = (): OffRails | undefined => (service.loose instanceof Loose || service.loose instanceof Train ? service.loose : undefined);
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
    // From the desk at the back it was going backwards. Off the rails it is driven from the cab, and backs if need be.
    const l = offRails(about.heavy, (back) => path.pose(tram.s - vehicle.behind(back)), vehicle.rear ? -tram.v : tram.v, weather, vehicle.kind.plan);
    tram.rear = false;
    l.onBump = (speed) => sound.crash(Math.min(0.9, speed / 14));
    service.derail(l);
    for (const k of keep) { down.add(k); if (DRIVE.test(k)) held.add(k); }
    if (kick) boost(true);
    if (CAMERAS[cam] === 'lineside') view(1);
    stops.overshoot = 0;
    sound.crash(0.5);
    hud.notice({ text: l instanceof Train ? 'Off the tracks! You drive the first car and the rest follow. W and S to drive, A and D to steer, Space for the handbrake, J to get back on' : 'Off the tracks! W and S to drive, A and D to steer, Space for the handbrake, J to get back on', tone: 'info' });
  }
  function rerail(text = 'Back on the tracks'): void {
    const { tram, path, mode } = service;
    letGo();
    toTrack(service, (back) => path.pose(tram.s - back));
    postAt = -Infinity;
    sound.points();
    if (mode.kind === service.mode.kind) hud.notice({ text, tone: 'info' }); // else it has been said that the line is left
    void settle(service.path.pose(service.tram.s));
  }
  /** The tram has been put down somewhere else on the tracks. */
  async function settle(to: { x: number; z: number }): Promise<void> {
    side = 1; sound.hush(); caller.begin(service); // it stands there already, so the next stop is the next to be announced
    stops.overshoot = 0;
    fleet.makeRoom(service);
    for (const approach of network.splits()) world.setPoints(net.edges[approach.edge][approach.dir === 1 ? 'b' : 'a'], network.exits(approach)[service.path.lie(approach)].edge);
    await world.ready(to.x, to.z).catch(failed);
    await ahead.ready();
  }
  /** Everything round the camera is as it will be, before anybody sees it. */
  async function complete(): Promise<void> {
    await built(); await ahead.ready();
    for (let i = 0; i < 2; i++) nookMap.update(camera.position.x, camera.position.z, Infinity); // twice, as it may have been in the middle of another place's
  }
  /** The special places round the camera are finished, while nobody can see the picture anyway. Not for ever: some have parts of their own to fetch. */
  async function built(): Promise<void> {
    for (const from = performance.now(); performance.now() - from < 4000;) {
      areas.update(camera.position, 0, [], 40);
      await new Promise((done) => setTimeout(done, areas.busy ? 0 : 120)); // one that has only just begun to fetch its parts asks for its turn a little later
      if (areas.busy) continue;
      areas.update(camera.position, 0, [], 40);
      if (!areas.busy) return;
    }
  }

  /** Out of the van, or up from the driver's seat into the saloon, to go on foot. The tram is left with the brakes on. */
  function alight(): void {
    if (driving ? van!.car.speed > 1 : service.tram.v > 0.05) return hud.notice({ text: driving ? 'Stop before you get out' : 'Stop before you leave the seat', tone: 'bad' });
    const about = surroundings(), w = new Walker(footing = footed());
    if (driving) { if (!van!.alight(w)) return hud.notice({ text: 'No room to get out here', tone: 'bad' }); }
    else {
      const { tram, path } = service;
      about.gather(path.pose(tram.s), 'now');
      auto = tram.boost = false;
      tram.setNotch(-5);
      w.tram = saloon;
      saloon.stand((back) => path.pose(tram.s - vehicle.behind(back)), vehicle.side, tram.doorsOpen ? Math.max(0.01, tram.doors) : tram.doors);
      saloon.rise(w, vehicle.rear);
    }
    letGo(); point();
    hands.settle(); // and what is in the hand comes along
    walker = w; cam = 1; saddle();
    if (driving) sound.doors();
    hud.walk(true, !driving);
    hud.notice({ text: driving ? `On foot: WASD to walk, ${gaze.how} to look, Shift to run, E to use things and to get back in` : `You are in the saloon: WASD to walk, ${gaze.how} to look. E at a door opens and closes them, V puts you back in the seat`, tone: 'info' });
  }
  /** Back in the vehicle, or out of the game altogether. */
  function board(): void {
    if (!walker) return;
    letGo(); point();
    hands.settle();
    rides?.end(); hud.ride(); rideView.hide();
    visit.leave();
    walker = undefined; look = { yaw: 0, pitch: 0 };
    if (van) { van.out = false; trail.yaw = van.car.yaw; }
    if (!driving) cam = 0; else if (!CAR_CAMERAS.includes(cam)) cam = 1;
    hud.walk(false, !driving);
  }
  /** What E does right now: what is in the middle of the view, the counter close by, or the van. */
  function offer(again = true): Offer | undefined {
    if (!walker || CAMERAS[cam] === 'free' || rides?.busy) return undefined;
    const to = (again ? (seen = aimed()) : seen) ?? visit.nearby(walker);
    if (to) return to;
    const ride = rideNear(), car = vehicleNear();
    return ride && (!car || ride.away < 1.3) ? ride : car;
  }
  /** What was in the middle of the view when last looked into, as that is work. */
  let seen: Offer | undefined;
  /** What is in the middle of the view, of what one has to point at. */
  function aimed(): Offer | undefined {
    // Sleeves are small and have gaps between them: if the very middle meets nothing, whatever is just beside it will do.
    for (const [x, y] of BESIDE) {
      pointer.setFromCamera(spot.set(x, y), camera);
      const there = visit.aim(pointer);
      if (there) return there;
    }
    return undefined;
  }
  /** What a click uses in first person: the same as E, but only what one looks at, as the click may be meant for what is in the hand. */
  function faced(again = true): Offer | undefined {
    if (!walker || paused || CAMERAS[cam] === 'free' || rides?.busy) return undefined;
    const what = again ? aimed() : seen, ride = what || visit.inside ? undefined : rideNear();
    if (what) return what;
    const { position: from } = camera, way = camera.getWorldDirection(eye);
    /** Does the middle of the view pass within `r` metres of a place that is ahead? */
    const past = (x: number, y: number, z: number, r: number) => { const dx = x - from.x, dy = y - from.y, dz = z - from.z, t = dx * way.x + dy * way.y + dz * way.z; return t > 0.6 * Math.hypot(dx, dy, dz) && Math.hypot(dx - way.x * t, dy - way.y * t, dz - way.z * t) < r; };
    if (ride && past(ride.x, ride.y + 0.6, ride.z, 0.8)) return ride;
    const o = visit.inside ? undefined : vehicleNear();
    if (!o) return undefined;
    if (o.key === 'seat') return Math.abs(way.y) < 0.8 ? o : undefined;
    if (driving) { const { x, y, z, dx, dz } = van!; return [-1.4, 0, 1.4].some((d) => past(x + dx * d, y + 1, z + dz * d, 1.2)) ? o : undefined; }
    if (saloon.inside) { const { index, side: on } = saloon.door(walker), at = saloon.at(on * saloon.plan.half, saloon.plan.doors[index].d); return past(at.x, at.y + 1.1, at.z, 1.1) ? o : undefined; }
    for (let d = 0.2; d < 5; d += 0.2) if (saloon.covers(from.x + way.x * d, from.y + way.y * d, from.z + way.z * d)) return o;
    return undefined;
  }

  /** Uses what is in the hand. Water runs until it is let go of; for the rest it is the press that counts. */
  function useHand(on: boolean): void {
    if (on && !handy()) return;
    if (on && hands.held && thing(hands.held).aims && !ownEyes()) return hud.notice({ text: 'Aim from the driver’s seat: C changes the camera', tone: 'info' });
    using = on;
    if (on) hands.use();
  }
  /** Waves at once, whatever is in the hand. */
  function waveHand(on: boolean): void { if (on && !handy()) return; waving = on; if (on) hands.wave(); }
  const handy = () => running && !paused && !travel.open && CAMERAS[cam] !== 'free';
  /** The picture is what the player sees from where they sit or stand. */
  const ownEyes = () => (walker ? CAMERAS[cam] !== 'free' && !(cam === 2 && ridden()) : CAMERAS[cam] === 'cab');
  let using = false, waving = false;
  /** The mouse wheel goes through the waves. A touchpad sends many small steps for each of a wheel. */
  let spun = 0, spunAt = 0;
  function spin(by: number): void {
    const now = performance.now();
    if (now - spunAt > 500) spun = 0;
    spun += by;
    if (Math.abs(spun) < 40 || now - spunAt < 160) return;
    hands.turn(Math.sign(spun)); spun = 0; spunAt = now;
  }
  /** The gun goes off. */
  function fire(): void {
    const from = camera.position.clone(), dir = camera.getWorldDirection(new THREE.Vector3());
    sight.set(from, dir); sight.far = 150;
    let far = sight.intersectObjects(solids(), false)[0]?.distance ?? 150;
    for (let d = 1; d < far; d++) { const x = from.x + dir.x * d, y = from.y + dir.y * d, z = from.z + dir.z * d, h = world.height(x, z); if (h !== undefined && y < support(x, y, z, h)) far = d; }
    for (const { body } of [...(walker || driving ? [ours()] : []), ...othersNear(from)]) for (const p of body) { // trams shrug it off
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

  /** A bicycle or a scooter that nobody sits on. */
  function rideNear(): (Offer & { x: number; y: number; z: number; away: number }) | undefined {
    const w = walker!, there = visit.inside || inTram() ? undefined : rides?.near(w);
    return there && { key: 'ride', label: rides!.label(there), x: there.x, y: there.y, z: there.z, away: Math.hypot(there.x - w.x, there.z - w.z), use: () => { hands.settle(); rides!.mount(w, there, weather); } };
  }
  /** In the tram: the driver's seat and the doors. Outside: its doors, and where they cannot open, a way in all the same. */
  function tramNear(): Offer | undefined {
    const w = walker!, { tram } = service;
    if (saloon.atCab(w, vehicle.rear)) return { key: 'seat', label: vehicle.rear ? 'Take the desk at the back' : 'Take the driver’s seat', use: board };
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
  function push({ side: s, index }: Door): void { side = s; service.toggleDoors(); if (service.tram.doorsOpen) service.tram.doorSwitch?.hold(index, 3); } // with a door switch, this door opens

  /** What is held counts for as long as the key is. A button for it only taps. */
  const whileDown = (code: string, set: (on: boolean) => void) => () => { set(true); if (!down.has(code)) set(false); };
  /** The right hand, the same on foot and at the controls. */
  const handKeys: Record<string, () => void> = { KeyQ: () => { const on = !!ridden(); if (walker && !on) letGo(); hands.toggle(quick, !walker || on); }, KeyU: whileDown('KeyU', useHand), KeyY: whileDown('KeyY', waveHand) };
  const keys: Record<string, () => void> = {
    ...handKeys,
    KeyV: () => alight(), KeyJ: () => eject(),
    ArrowLeft: () => service.nudgePoints(-1), ArrowRight: () => service.nudgePoints(1),
    KeyR: () => {
      if (service.mode.kind === 'line') return hud.notice({ text: 'Changing ends is for free roam', tone: 'info' });
      if (!service.changeEnds()) return hud.notice({ text: 'Stop before changing ends', tone: 'bad' });
      if (service.path.train) service.ownTrack(); // the metro's points lead a train that has turned out along its own track
      auto = false; look = { yaw: 0, pitch: 0 }; postAt = -Infinity; caller.begin(service);
      // A tram with a desk at the other end stays where it is, and the driver walks through to it. It only shunts from there.
      const { tram } = service, shunts = !!vehicle.kind.plan.shunt;
      if (shunts) { tram.rear = !tram.rear; side = tram.rear ? -1 : 1; } // where its doors are, seen from where one drives
      hud.notice({ text: shunts ? (tram.rear ? `Shunting from the small desk at the back: no faster than ${Math.round(SHUNTING * 3.6)} km/h` : 'Back in the cab') : vehicle.kind.plan.oneWay ? 'This tram has only one cab: it has been turned round' : 'Driving from the other cab', tone: 'info' });
    },
    Escape: () => {
      if (gaze.justLost) return; // the same press has given the cursor back
      if (leaving && paused) return goHome();
      rest();
    },
    KeyW: () => notch(1), ArrowUp: () => notch(1), KeyS: () => { if (!kicked) notch(-1); }, ArrowDown: () => { if (!kicked) notch(-1); }, // with Shift it is the super brake
    KeyX: () => { release(); service.tram.setNotch(0); },
    KeyD: () => { takeOver(); service.toggleDoors(); },
    KeyI: () => doorStep(-1), KeyK: () => doorStep(1), // the SL79's door switch up and down
    Space: () => { auto = false; const { tram } = service; if (tram.emergency) { tram.emergency = false; hud.notice({ text: tram.v > 0 ? 'Emergency brake released: full brake until you move the controller' : 'Emergency brake released', tone: 'info' }); } else { tram.emergency = true; tram.setNotch(-5); } }, // pressed, or pulled back up again, also before a standstill
    KeyB: () => sound.bell(false, 1, down.has('KeyB') || grip?.action === 'KeyB'), // the old trams' bells ping for as long as it is held
    KeyZ: () => { if (!service.tram.sand()) hud.notice({ text: 'No more sand for now: it needs 20 s at a standstill', tone: 'info' }); },
    KeyG: () => travel.show(),
    KeyN: () => gaze.toggle(),
    KeyM: () => hud.notice({ text: sound.toggleMute() ? 'Sound off' : 'Sound on', tone: 'info' }),
    KeyP: () => { letGo(); paused = !paused; leaving = false; },
    KeyT: () => { auto = !auto; autoUsed ||= auto; if (auto) service.tram.emergency = service.tram.farebrems = false; else takeOver(true); hud.notice({ text: auto ? 'Autopilot driving' : 'You have control', tone: 'info' }); },
    KeyC: () => view(cam + 1),
    KeyF: () => view(CAMERAS[cam] === 'free' ? 0 : CAMERAS.indexOf('free')),
  };
  /** Pauses, on the way to the menu. */
  function rest(): void {
    letGo(); paused = leaving = true;
    hud.notice({ text: `Paused. Esc again for the menu, P or a click to carry on`, tone: 'info' });
  }
  /** The same in the van. Steering, the pedals and the horn are held, and read in `drive`. */
  const carKeys: typeof keys = {
    ...handKeys,
    KeyE: () => alight(), KeyV: () => alight(),
    KeyL: () => { van!.beacon = !van!.beacon; },
    KeyR: () => { van!.recover(); trail.yaw = van!.car.yaw; hud.notice({ text: 'Back on the street', tone: 'info' }); },
    KeyC: () => view(CAR_CAMERAS[(CAR_CAMERAS.indexOf(cam) + 1) % CAR_CAMERAS.length]),
    KeyF: () => view(CAMERAS[cam] === 'free' ? 1 : CAMERAS.indexOf('free')),
    KeyM: keys.KeyM, KeyN: keys.KeyN, KeyP: keys.KeyP, KeyG: keys.KeyG, Escape: keys.Escape,
  };
  /** And in the tram off its rails. */
  const looseKeys: typeof keys = {
    ...handKeys,
    KeyJ: () => rerail(), KeyR: () => rerail(), KeyV: () => alight(), KeyE: () => alight(),
    KeyO: () => { if (loose()!.v) hud.notice({ text: 'Stop before you open the doors', tone: 'bad' }); else service.toggleDoors(); },
    KeyC: carKeys.KeyC, KeyF: keys.KeyF, KeyB: keys.KeyB, KeyM: keys.KeyM, KeyN: keys.KeyN, KeyP: keys.KeyP, KeyG: keys.KeyG, Escape: keys.Escape,
  };
  /** And on foot. */
  const footKeys: typeof keys = {
    ...handKeys, Space: whileDown('Space', useHand),
    KeyE: () => { const o = offer(); if (o) o.use(); else hud.notice({ text: visit.inside ? 'Nothing in reach: look at a record, or go to the till' : inTram() ? 'Nothing to use here. The doors and the cab are what there is' : `Nothing to use here. Your ${driving ? 'van' : 'tram'} is where you left it`, tone: 'info' }); },
    KeyV: () => { if (driving) { const o = vehicleNear(); if (o) o.use(); else hud.notice({ text: 'Your van is too far away', tone: 'info' }); } else if (saloon.close(walker!, 3)) board(); else hud.notice({ text: 'Your tram is too far away', tone: 'info' }); },
    KeyJ: () => { if (inTram()) { board(); handlers().KeyJ?.(); } },
    KeyR: () => visit.putBack(), KeyF: carKeys.KeyF, KeyL: () => { if (driving) carKeys.KeyL(); },
    KeyM: keys.KeyM, KeyN: keys.KeyN, KeyP: keys.KeyP, KeyG: keys.KeyG, Escape: keys.Escape,
  };
  /** And on a bicycle or a scooter. Steering, pedalling and the brake are held, and read in `stroll`. */
  const rideKeys: typeof keys = {
    ...handKeys,
    KeyE: () => rides!.getOff(walker!), KeyV: () => { if (driving ? vehicleNear() : saloon.close(walker!, 3)) { sound.doors(); board(); } else rides!.getOff(walker!); },
    KeyB: () => ring(), KeyC: () => view(RIDE_CAMERAS[(RIDE_CAMERAS.indexOf(cam) + 1) % RIDE_CAMERAS.length]),
    KeyF: carKeys.KeyF, KeyM: keys.KeyM, KeyN: keys.KeyN, KeyP: keys.KeyP, KeyG: keys.KeyG, Escape: keys.Escape,
  };
  const handlers = () => (walker ? (ridden() ? rideKeys : footKeys) : driving ? carKeys : loose() ? looseKeys : keys);
  const ALWAYS = ['KeyP', 'KeyC', 'KeyF', 'KeyM', 'KeyN', 'KeyG', 'Escape'], LEVER = /^(Key[WS]|Arrow(Up|Down))$/;
  /** Does what a key is for, whether it was pressed, or stands on a button in the HUD or in the cab. */
  function act(code: string): void {
    if (!running || (paused && !ALWAYS.includes(code))) return;
    handlers()[code]?.();
  }
  function view(i: number): void {
    const to = i % CAMERAS.length;
    if (CAMERAS[to] === 'free' || CAMERAS[cam] === 'free') letGo(); else loosen(); // the free camera is flown with the same keys
    point();
    cam = to; look = { yaw: 0, pitch: 0 }; postAt = -Infinity;
    if (CAMERAS[cam] !== 'free') return;
    // Take off from wherever the last camera was.
    fly.setFromQuaternion(camera.quaternion, 'YXZ');
    fly.z = 0;
    hud.notice({ text: `Free camera: WASD to fly, Q and E down and up, Shift faster, ${gaze.how} to look. F goes back`, tone: 'info' });
  }
  /** Flies the free camera by the keys held down. Works while paused too. */
  function flyCamera(dt: number): void {
    const on = (code: string) => (held.has(code) ? 1 : 0), speed = (held.has('ShiftLeft') || held.has('ShiftRight') ? 90 : 18) * dt;
    camera.quaternion.setFromEuler(fly);
    eye.set(on('KeyD') + on('ArrowRight') - on('KeyA') - on('ArrowLeft'), 0, on('KeyS') + on('ArrowDown') - on('KeyW') - on('ArrowUp'));
    if (eye.lengthSq()) camera.position.addScaledVector(eye.normalize().applyQuaternion(camera.quaternion), speed);
    camera.position.y += (on('KeyE') - on('KeyQ')) * speed;
    // Up to FLY_CEILING over the ground below, not over the sea: Frognerseteren alone stands some 470 m up.
    const { x, z } = camera.position, ground = world.height(x, z) ?? 0;
    camera.position.y = Math.min(ground + FLY_CEILING, held.size ? clearOf(0.5) : camera.position.y);
  }
  /** While the red button is down the controller does nothing: pull it back up (Space, or click it) first. */
  /** The player drives, not the autopilot, whose first notch pulls where the player's holds the speed. */
  function takeOver(from = auto): void { if (from) service.tram.setNotch(service.tram.notch); auto = false; }
  function release(): boolean {
    auto = false;
    if (service.tram.emergency && service.tram.v > 0) return false;
    service.tram.emergency = false; // at a standstill moving the controller lets it go, as before
    return true;
  }
  function notch(by: number): void { if (release()) service.tram.setNotch(service.tram.notch + by); }

  /** Anything that is only on while held: the horn, and the boost. */
  function horn(on: boolean): void { if (ridden()) { if (on && !paused) ring(); } else if (driving) van!.horn = on && !walker; else sound.horn(on && running && !paused); }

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
  function letGo(): void { held.clear(); down.clear(); using = waving = false; clamp(false); boost(false); horn(false); sound.pling(false); loosen(); }
  addEventListener('keyup', (e) => {
    held.delete(e.code); down.delete(e.code);
    if (e.code === 'KeyU' || (walker && e.code === 'Space')) useHand(false);
    if (e.code === 'KeyY') waveHand(false);
    if (e.key === 'Shift') boost(false);
    if (e.key === 'Meta') letGo(); // a Mac does not tell of keys that were let go while it was down
    if (e.code === 'KeyH') horn(false);
    if (e.code === 'KeyB') sound.pling(false);
    if (!grip) vehicle.press(undefined, false);
  });
  addEventListener('blur', letGo);
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' && e.target instanceof Element && e.target.matches('button:focus-visible')) return; // it presses the button that Tab has led to
    const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
    if (plain) down.add(e.code);
    if (running && plain && (CAMERAS[cam] === 'free' ? FLY : walker ? (ridden() ? DRIVE : STROLL) : driving || loose() ? DRIVE : /^$/).test(e.code)) { held.add(e.code); e.preventDefault(); return; }
    if (plain && e.key === 'Shift' && !e.repeat) { boost(true); return; } // not on the way to a screenshot
    if (!running || !plain) return;
    if (e.code === 'KeyH') { if (!e.repeat) { horn(true); vehicle.press('horn', true); } return; }
    if (!handlers()[e.code]) return;
    e.preventDefault();
    if (e.repeat && !LEVER.test(e.code)) return;
    if (!driving && !walker && !paused && !loose()) vehicle.press(e.code, true);
    quick = e.code === 'KeyQ'; act(e.code); quick = false;
  });
  /** It is a key that is pressed, which can be held, and not a button in the HUD. */
  let quick = false;
  for (const b of document.querySelectorAll<HTMLElement>('.use')) holdable(b, useHand);
  for (const b of document.querySelectorAll<HTMLElement>('.wave')) holdable(b, waveHand);
  for (const nav of ['#buttons', '#car-buttons', '#loose-buttons', '#foot-buttons', '#ride-buttons']) $(nav).addEventListener('click', (e) => {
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
  /** What is at a place in the picture, from -1 to 1 across and up. The very middle is 0, 0. */
  function reach(x: number, y: number): CabControl | undefined {
    if (walker && running && !paused && CAMERAS[cam] !== 'free' && !ridden()) {
      pointer.setFromCamera(spot.set(x, y), camera);
      under = visit.aim(pointer);
      return under && { action: under.key, label: under.label };
    }
    if (!running || driving || CAMERAS[cam] !== 'cab') return undefined;
    camera.updateMatrixWorld();
    pointer.setFromCamera(spot.set(x, y), camera);
    return vehicle.pick(pointer);
  }
  const beneath = (e: PointerEvent) => reach((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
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
  /** The SL79's door switch (sim/doors.ts), by the keys a step up or down, or by the stick on its desk. */
  function doorStep(by: number): void {
    const now = service.doorMode;
    if (!now) return hud.notice({ text: 'Only the SL79 has a door switch', tone: 'info' });
    setDoors(DOOR_MODES[Math.max(0, Math.min(DOOR_MODES.length - 1, DOOR_MODES.indexOf(now) + by))]);
  }
  function setDoors(mode: DoorMode): void {
    if (!service.doorMode || service.doorMode === mode || loose()) return;
    takeOver();
    hud.notice({ text: { off: 'Door switch up: the doors are switched off', asked: 'Door switch in the middle: passengers open the doors they want', all: 'Door switch down: all doors open' }[mode], tone: 'info' });
    service.setDoorMode(mode);
  }
  /** Dragged up or down, the door switch moves a step for every 4 % of the window from where it was taken hold of. */
  function flick(up: number): void {
    const from = DOOR_MODES.indexOf(grip!.action.slice(11) as DoorMode);
    setDoors(DOOR_MODES[Math.max(0, Math.min(DOOR_MODES.length - 1, from - Math.round(up / (innerHeight * 0.04))))]);
  }
  function doorButton(which: string): void {
    const open = service.tram.doorsOpen;
    if (which === 'close') { if (open) keys.KeyD(); return; }
    if (open) return;
    const own = vehicle.rear ? -1 : 1; // from the back, the doors on its right are on the left
    if (which !== 'open' && vehicle.kind.plan.doors.every((d) => d.side === (which === 'left' ? own : -own))) return hud.notice({ text: `This tram has doors on the ${which === 'left' ? 'right' : 'left'} only`, tone: 'info' });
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
    if (action.startsWith('doors:mode:')) return setDoors(action.slice(11) as DoorMode);
    if (action.startsWith('doors:')) return doorButton(action.slice(6));
    if (action === 'sand') return act('KeyZ');
    if (action === 'bell:fast') return sound.bell(true);
    if (action === 'announce') caller.next(service);
  }
  function loosen(): void {
    if (!grip) return;
    if (grip.action === 'boost') boost(false);
    if (grip.action === 'horn') horn(false);
    if (grip.action === 'KeyB') sound.pling(false);
    grip = undefined;
    vehicle.press(undefined, false);
  }
  function point(to?: CabControl): void {
    vehicle.hover(to?.action);
    canvas.style.cursor = to ? 'pointer' : '';
    hud.label(to?.label, hovering?.clientX ?? innerWidth / 2, hovering?.clientY ?? innerHeight / 2);
  }

  const canvas = renderer.domElement;
  /** Who has the mouse: the picture, or the player with a cursor. */
  const gaze = new Look(canvas, document, {
    wants: () => running && !paused && !travel.open,
    lost: rest,
    changed: () => { loosen(); useHand(false); hovering = pressed = undefined; point(); hud.ready(false); hud.look(gaze.first, gaze.locked); },
    tell: (text) => hud.notice({ text, tone: 'info' }),
  }, matchMedia('(hover: hover) and (pointer: fine)').matches);
  hud.look(gaze.first, false);
  function take(on: CabControl, y: number): void {
    grip = { action: on.action, y, notch: lever() }; pulled = 0;
    vehicle.press(on.action, true);
    use(on.action);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (gaze.locked) {
      if (e.button !== 0) return;
      if (hands.wheel.open) return hands.wheel.choose();
      const to = walker ? faced() : undefined, on = walker ? undefined : reach(0, 0);
      if (to) to.use(); else if (on) take(on, 0); else useHand(true);
      return;
    }
    if (e.button === 0 && e.pointerType === 'mouse' && gaze.click()) return; // it only takes the mouse
    const on = e.button === 0 ? beneath(e) : undefined;
    pressed = { x: e.clientX, y: e.clientY, what: walker && on && under, taken: !walker && !!on };
    if (!on) { if (e.button === 0 && e.pointerType === 'mouse' && hands.held === 'water') useHand(true); }
    else if (!walker) take(on, e.clientY);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a very quick tap */ }
  });
  // A drag looks around, wherever it starts on foot, so things are only taken, and what is in the hand only used, with a click. `taken`: it was for a button in the cab.
  let pressed: { x: number; y: number; what?: Offer; taken: boolean } | undefined;
  canvas.addEventListener('pointerup', (e) => {
    const still = pressed && e.button === 0 && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) < 6;
    if (still && paused && running) act('KeyP');
    else if (still && pressed && !pressed.taken && running && !paused) {
      if (pressed.what) pressed.what.use(); else if (!using) { useHand(true); if (hands.held === 'water') setTimeout(() => useHand(false), 350); else useHand(false); return void (pressed = undefined); } // a finger looks around, too, so it squirts by tapping
    }
    useHand(false); pressed = undefined;
  });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(end, () => { if (pressed) useHand(false); pressed = undefined; loosen(); });
  canvas.addEventListener('pointerleave', () => { hovering = undefined; point(); });
  canvas.addEventListener('pointermove', (e) => {
    if (gaze.locked) return;
    if (!canvas.hasPointerCapture(e.pointerId)) { hovering = e; return; } // looked into once a frame
    if (grip) { if (grip.action === 'notch') drag(grip, grip.y - e.clientY); else if (grip.action.startsWith('doors:mode:')) flick(grip.y - e.clientY); return; }
    swing(e.movementX, e.movementY, walker && CAMERAS[cam] !== 'free' ? 0.0035 : 0.003, 0.005);
  });
  // While the mouse is locked the cursor stands still, and only how far it would have gone is told.
  document.addEventListener('mousemove', (e) => {
    if (!gaze.locked) return;
    const dx = steady(e.movementX), dy = steady(e.movementY);
    if (hands.wheel.open) hands.wheel.steer(dx, dy);
    else if (!grip) swing(dx, dy, -0.0022, 0.0025);
    else if (grip.action.startsWith('doors:mode:')) flick(pulled -= dy);
    else if (grip.action === 'notch') {
      const step = innerHeight * PER_NOTCH; // no further than the controller goes, so that it turns back at once
      pulled = THREE.MathUtils.clamp(pulled - dy, (-6 - grip.notch) * step, (5 - grip.notch) * step);
      drag({ y: 0, notch: grip.notch }, pulled);
    }
  });
  /** Finding the button in the middle is some work, so it is done every third frame. A click looks again. */
  let frame = 0;
  /** How far up the controller has been pulled without a cursor. */
  let pulled = 0;
  /**
   * Turns the view by pixels of the mouse. `eyes` is radians for each where one looks from a place: more than 0 pulls the picture along,
   * less turns the way the mouse goes. `round` is the same for cameras that go round something.
   */
  function swing(dx: number, dy: number, eyes: number, round: number): void {
    const mode = CAMERAS[cam];
    if (mode === 'free') {
      if (!running) return;
      const to = { yaw: fly.y, pitch: fly.x };
      turn(to, dx * eyes, dy * eyes, -1.5, 1.5);
      fly.y = to.yaw; fly.x = to.pitch;
    } else if (walker) { rideView.turned = performance.now(); if (running) turn(walker, dx * eyes, dy * eyes, -1.35, 1.35); }
    else {
      trail.turned = performance.now();
      // With only the middle to point with, one has to look further down for the pedal and the lowest buttons.
      if (mode === 'cab') turn(look, dx * eyes, dy * eyes, eyes < 0 && !driving ? -1.2 : Math.min(-0.7, look.pitch), 0.6, 2);
      else if (driving) turn(look, -dx * round, dy * round * 0.8, -0.2, 1.1);
      else turn(orbit, -dx * round, dy * round * 0.8, 0.05, 1.4);
    }
  }
  canvas.addEventListener('wheel', (e) => { if (hands.waving && ownEyes() && handy()) spin(e.deltaY); else if (ridden()) rideView.dist = THREE.MathUtils.clamp(rideView.dist * (1 + e.deltaY * 0.001), 2.6, 12); else if (driving) trail.dist = THREE.MathUtils.clamp(trail.dist * (1 + e.deltaY * 0.001), 4.5, 60); else orbit.dist = THREE.MathUtils.clamp(orbit.dist * (1 + e.deltaY * 0.001), 12, 160); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) { letGo(); paused = true; } else if (!document.hidden && running && paused && !leaving) hud.notice({ text: 'Paused. P or a click to carry on', tone: 'info' }); });

  /** How many pictures a second, and how sharp: see frames.ts. */
  let graphics: Graphics = 'balanced';
  const limit = new Limit(SETTINGS[graphics].fps);
  function resize(): void {
    renderer.setPixelRatio(sharpness(devicePixelRatio, graphics)); // again, as the window may have gone to another screen
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  const report = $<HTMLDialogElement>('#report');
  report.addEventListener('cancel', (e) => e.preventDefault());
  report.addEventListener('close', () => { if (!home && !running) goHome(); }); // browsers let a second Esc close it all the same
  menu.onWeather = (w) => { if (w !== weather) setWeather(w); prepare(); };
  menu.onTime = (to) => { sky.setTime(to); lamps(); };
  menu.onGraphics = (g) => { graphics = g; limit.fps = SETTINGS[g].fps; resize(); };
  menu.onView = (fov) => { widen = fov - VIEW.normal; };
  // How far the world is drawn: the town, the fog, the sky and the camera's far plane together, at once.
  menu.onReach = (r) => {
    if (r === reachNow()) return;
    setReach(r); world.setReach(r); farOut();
    prepare();
  };
  menu.onChoice = (mode) => { choice = mode; prepare(); };
  traffic.onSound = (what, level) => sound[what](level);
  menu.onVehicle = (id, cars) => showroom.show(id, cars);
  // The picture behind the menu is only of use to the first page; by the second the city takes shape out of sight.
  menu.onPage = (page, dark) => { if (page === 'drive') { canvas.style.visibility = 'hidden'; sky.setTime(dark); lamps(); } };
  menu.onStart = (mode, w, tram, wish) => {
    if (w !== weather) setWeather(w);
    // The MX3000 as one unit or two: six cars only where they fit, and a word when it has to be three (sim/cars.ts).
    const { cars, note } = tram === 'mx3000' && mode.kind !== 'car' ? carsFor(net, mode, wish) : { cars: 3 as const, note: undefined };
    takeOut(tram, cars);
    void start(mode).then(() => { if (note && wish === 6 && metroOn(mode)) hud.notice({ text: note, tone: 'info' }); });
  };
  /** Whether a drive is on the metro's own track, where six cars were asked for: on tram tracks the menu says so itself. */
  const metroOn = (mode: Mode | CarShift): boolean => mode.kind === 'line' ? metroIds.has(mode.line) : mode.kind === 'free' && mode.site !== undefined && !!net.edges[net.stops.find((q) => q.id === mode.site)?.edge ?? -1]?.third;
  hud.onPoints = (option) => service.setPoints(option);
  $('#again').addEventListener('click', () => { report.close(); goHome(true); void start(trip!); });
  $('#home').addEventListener('click', () => { report.close(); goHome(); });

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
  /** The bar, the pedals and the brakes. */
  function wants(): Wants {
    const on = (...codes: string[]) => (CAMERAS[cam] !== 'free' && codes.some((c) => held.has(c)) ? 1 : 0), go = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown');
    return { go, turn: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), brake: !!on('Space') || clamping(), boost: kicked && go >= 0 && CAMERAS[cam] !== 'free' };
  }
  /** One step on foot, by the keys held down. */
  function stroll(t: number, about: TramView[]): void {
    if (!walker) return;
    if (rides?.busy) {
      surroundings().gather(walker, t);
      rides.step(t, wants(), walker, besides = driving ? [...about, parkedVan()] : about);
      visit.step(t, walker);
      return hands.step(t, using && CAMERAS[cam] !== 'free', waving);
    }
    const on = (...codes: string[]) => (CAMERAS[cam] !== 'free' && codes.some((c) => held.has(c)) ? 1 : 0), was = walker.walked;
    // With the arrow keys one can turn as well, for those without a mouse.
    walker.yaw += (on('ArrowLeft') - on('ArrowRight')) * t * 2.2;
    const struck = surroundings().stroll(walker, t, { ahead: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), side: on('KeyD') - on('KeyA'), run: kicked }, about, driving ? van!.car : undefined);
    if (struck && performance.now() - struckAt > 4000) { struckAt = performance.now(); sound.crash(0.4); hud.notice({ text: 'Hit by a tram. Look both ways: trams always win', tone: 'bad' }); }
    visit.step(t, walker);
    hands.step(t, using && CAMERAS[cam] !== 'free', waving);
    if (Math.floor(was / 0.78) !== Math.floor(walker.walked / 0.78)) sound.footstep(visit.inside || (weather === 'snow' && !inTram()));
  }
  /** The trams beside the ride, for the view from behind. */
  let besides: TramView[] = [];
  /** The van while it waits, as something to ride into. */
  function parkedVan(): TramView { const { x, y, z, dx, dz } = van!; return { body: [1.4, -1.4].map((k) => ({ x: x + dx * k, y, z: z + dz * k })), ahead: [], dx, dz, v: 0 }; }
  let work = 0;
  const STANDING = { ...IDLE, handbrake: true };

  /** One frame of the tram off its rails. It only moves with the doors shut, so they close when it is asked to. */
  function wander(l: OffRails, dt: number): void {
    const { tram } = service, wants = walker ? STANDING : pedals();
    if (tram.doorsOpen && wants.gas) service.toggleDoors();
    const c = tram.doorsOpen || tram.doors > 0 ? STANDING : wants, brakes = c.gas * l.v < 0 || c.handbrake;
    surroundings().gather(l.pose(l.v < 0 ? service.tram.type.length : 0), dt);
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
    if (!walker) hands.step(dt, using && ownEyes(), waving);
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
      saloon.ride(walker, (back) => path.pose(tram.s - vehicle.behind(back)), vehicle.side, tram.doorsOpen, dt);
      const about = [{ ...ours(), body: saloon.spine }, ...othersNear(walker)];
      for (let left = dt; left > 1e-6; left -= 0.05) stroll(Math.min(0.05, left), about);
    }
    caller.step(service);
    if (walker && !inTram() && !visit.inside) caller.stand(walker.x, walker.z, performance.now() / 1000);
    if (service.finished && running && !walker) { // whoever is out for a walk gets the report on coming back
      running = false; const done = service; setTimeout(() => { if (service === done) hud.report(done, autoUsed); }, 1800); }
  }

  const sight = new THREE.Raycaster();
  const target = new THREE.Vector3(), eye = new THREE.Vector3();
  let rush = 0, course = 0, /** Seconds the outside camera goes on following from behind. */ aside = 0;
  /** The metro's tubes and the trams', for the outside cameras underground: see camera/tunnel.ts. */
  const tubes = new Tubes(net);
  /** The height for the camera where it is now, out of the ground, tunnel roofs and bridges: see world/land.ts. In a tube with what it looks `at`, under that tube's roof. */
  const clearOf = (up: number, from?: number, at?: { x: number; y: number; z: number }): number => {
    const { x, y, z } = camera.position, t = at && tubes.after(x, y, z, at, (a, b) => world.height(a, b));
    return t ? Math.max(t.low, Math.min(t.high, y)) : lens(x, y, z, world.height(x, z) ?? -1e3, up, from);
  };
  function follow(dt: number): void {
    const ride = ridden();
    if (walker && ride) {
      const eyes = ownEyes();
      rideView.camera(paused || travel.open ? 0 : dt, camera, walker, ride, eyes, (ax, az, bx, bz, y) => Math.min(surroundings().ground.walls.clear(ax, az, bx, bz, y), past(besides, ax, az, bx, bz)));
      if (!eyes) { target.set(ride.x, ride.y + 1.25, ride.z); camera.position.y = clearOf(0.4, target.y, target); camera.lookAt(target); }
      camera.updateMatrixWorld();
      return;
    }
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
    camera.position.y = clearOf(0.7, target.y, target);
    camera.lookAt(target);
  }
  function aim(dt: number): void {
    const { tram, path: track } = service, mode = CAMERAS[cam];
    // The view stretches in a boost, and eases back.
    const riding = mode !== 'free' && ridden(), push = riding ? (kicked && riding.v > 4 ? 0.5 : 0) : mode === 'free' || walker ? 0 : driving ? (clamping() ? (van!.car.speed > 1 ? -0.5 : 0) : Number(kicked)) : tram.superbrake ? (tram.v > 1 ? -0.5 : 0) : Number(tram.boost);
    rush += (push - rush) * Math.min(1, dt * 5);
    const fov = (riding && ownEyes() ? RIDE_FOV : FOV[mode]) + widen + (Math.abs(rush) > 0.01 ? rush * 16 : 0);
    const near = riding ? 0.07 : inTram() && mode !== 'free' ? 0.09 : 0.15; // the walls in the saloon are close
    if (camera.fov !== fov || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    if ((driving || walker) && mode !== 'free') return follow(dt);
    const drawn = service.loose instanceof Train; // off the rails one drives a train's first car, so that is what the outside camera follows
    const mid = track.pose(tram.s - (drawn ? CAR_MIDDLE : tram.type.length / 2));
    target.set(mid.x, mid.y + 1.8, mid.z);
    if (mode === 'free') flyCamera(dt);
    else if (mode === 'cab') {
      vehicle.cab.updateMatrixWorld(true);
      camera.position.copy(vehicle.cab.localToWorld(eye.set(0, 2.2, 0)));
      camera.rotation.set(vehicle.cab.rotation.x - (vehicle.rear ? 0.3 : 0.1) + look.pitch, vehicle.cab.rotation.y + look.yaw, 0, 'YXZ'); // the desk at the back is low
    } else if (mode === 'orbit') {
      // Off the rails it stays higher, clear of the houses, and takes its time to come round.
      const off = !!service.loose, turn = Math.atan2(-mid.dx, -mid.dz) - course, pitch = off ? Math.max(0.55, orbit.pitch) : orbit.pitch;
      course += Math.atan2(Math.sin(turn), Math.cos(turn)) * (off ? Math.min(1, dt * 3.4) : 1);
      const a = course + orbit.yaw, dist = orbit.dist * (off ? 1 : farther(tram.type.length)), r = Math.cos(pitch) * dist;
      camera.position.set(target.x + Math.sin(a) * r, target.y + Math.sin(pitch) * dist, target.z + Math.cos(a) * r);
      // Pull in front of any building between the tram and the camera.
      eye.copy(camera.position).sub(target);
      sight.set(target, eye.clone().normalize());
      sight.far = eye.length();
      const wall = sight.intersectObjects(solids(), false)[0];
      if (wall) camera.position.copy(target).addScaledVector(sight.ray.direction, Math.max(6, wall.distance - 1));
      aside = hidden(target.x, target.y, target.z, camera.position.x, camera.position.y, camera.position.z, (x, z) => world.height(x, z)) ? 0.6 : aside - dt;
      if (aside > 0) { // in a tunnel or under a bridge it is followed along the track, where there is always room
        const back = track.pose(tram.s - (drawn ? CAR_MIDDLE * 2 : tram.type.length) - 9);
        camera.position.set(back.x, back.y + 4.6, back.z); target.y = mid.y + 2.6;
      } else camera.position.y = clearOf(1);
      // Underground, and on the way to a portal, it follows the train along the tube instead.
      const under = service.loose ? undefined : tubes.view(track, tram.s - tram.type.length, tram.type.length, Math.min(20, Math.max(5, orbit.dist * 0.25 + 2)), { eye: camera.position, look: target }, dt, (x, z) => world.height(x, z));
      if (under) { camera.position.set(under.eye.x, under.eye.y, under.eye.z); target.set(under.look.x, under.look.y, under.look.z); }
      camera.lookAt(target);
    } else {
      if (tram.s > postAt + 45 || tram.s < postAt - 120) { // the tram has gone by: move up the line
        postAt = Math.min(track.end, tram.s + 60);
        const ground = (x: number, z: number) => world.height(x, z), { s, eye } = tubes.lineside(track, tram.s, postAt, ground) ?? Tubes.trackside(track, tram.s, postAt, ground); // in a tube, under its roof
        postAt = s; post.set(eye.x, eye.y, eye.z);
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
  function awayFrom(p: { x: number; z: number }): number { const m = service.path.pose(service.tram.s - service.tram.type.length / 2); return Math.hypot(m.x - p.x, m.z - p.z); }
  /** The panels for whoever is off the rails: where they are, where the tram is, and what is in reach. */
  function drawAbout(vehicle: { x: number; z: number; dx: number; dz: number }, kmh: number): void {
    const who = walker ?? vehicle, { tram, path, mode } = service, trip = mode.kind === 'line' ? { line: mode.line, to: net.lines.find((l) => l.id === mode.line)!.dirs[mode.dir].to } : { line: '', to: '' };
    const note = service.finished ? 'at the terminus' : tram.doorsOpen ? (service.current && Math.abs(service.toStop) < 8 ? 'at a stop' : 'doors open') : tram.v < 0.3 ? 'standing' : 'on its way';
    hud.updateCar({ kmh: ridden()?.kmh ?? kmh, near: surroundings().near(who), tram: { ...trip, away: inTram() ? 0 : awayFrom(who), note } }, paused);
    const body: number[] = [];
    for (let d = 0; d <= tram.type.length; d += 5) { const p = path.pose(tram.s - d); body.push(p.x, p.z); }
    if (walker) {
      const o = offer();
      hud.updateWalk(paused ? '' : visit.inside ? 'Record shop, Møllergata 1' : '', paused || travel.open ? undefined : o?.label, visit.sale);
      if (!hovering) visit.point(o);
    }
    hud.map.drawCar(who, [-400, 0, 400].flatMap((x) => [-400, 0, 400].map((z) => world.roads(who.x + x, who.z + z))).filter((l, i, all) => l.length && all.indexOf(l) === i), { p: body, color: '#5aa9e6' });
  }
  const beaconButton = $('#car-buttons [data-key=KeyL]');

  /** The sections of our tram when it is off its rails, for people to get out of its way. */
  function sweeps(): { x: number; z: number; dx: number; dz: number; back: number; ahead: number; room: number }[] {
    const l = loose();
    const { length } = service.tram.type, n = Math.round(length / 7), parts = Array.from({ length: n }, (_, i) => 4 + (i * (length - 8)) / (n - 1));
    return l ? parts.map((d, i) => { const p = l.pose(d), way = l.v < 0 ? -1 : 1, first = i === (way > 0 ? 0 : n - 1); return { x: p.x, z: p.z, dx: p.dx * way, dz: p.dz * way, back: 5, ahead: first ? 6 + Math.abs(l.v) : 5, room: 3 }; }) : [];
  }
  /** The player as the drivers of other trams see them. Nobody makes out who walks about in our own tram. */
  function met(): Player | undefined {
    if (walker) return inTram() ? undefined : { x: walker.x, y: walker.y + WALK.eye, z: walker.z, dx: -Math.sin(walker.yaw), dz: -Math.cos(walker.yaw), kind: 'foot' };
    if (driving) { const { x, y, z, dx, dz } = van!.car; return { x, y: y + 1.5, z, dx, dz, kind: 'van' }; }
    const { position: p, rotation: r } = vehicle.cab;
    return { x: p.x, y: p.y + 2.2, z: p.z, dx: -Math.sin(r.y), dz: -Math.cos(r.y), kind: 'tram' };
  }
  /** How the points lie in this picture, by node. */
  const lie = new Map<number, number>();
  function draw(dt: number): void {
    const { tram } = service, still = paused || travel.open;
    vehicle.furnish(!!walker && !driving);
    // The trip first, so that the cab's screens have it from the first frame of a run (WEST: they said "Ikke på linje" till the next).
    const { next } = service;
    if (!driving) vehicle.setTrip(service.mode.kind === 'line' ? { time: service.time, late: service.delay, stops: service.route.slice(next, next + 6).map((r, i) => ({ name: r.site.name, at: service.timetable[next + i] })) } : undefined);
    if (!driving && CAMERAS[cam] === 'cab') vehicle.setAhead(service.loose ? undefined : aheadOf(service, auto, paused));
    vehicle.update(tram, service.limit, !driving && CAMERAS[cam] === 'cab' && (running || service.finished), dt);
    if (van) van.model.group.visible = driving;
    if (driving) drawCar(dt, still);
    else if (walker) drawAbout(walker, 0);
    aim(dt);
    if (jolt > 0.01) { // after a big bang
      if (!still) jolt *= Math.exp(-dt * 2.2);
      const k = CAMERAS[cam] === 'cab' ? 0.05 : 0.02;
      camera.rotateX((Math.random() - 0.5) * k * jolt); camera.rotateZ((Math.random() - 0.5) * k * jolt);
    }
    areas.dipper.tick(still ? 0 : dt, walker);
    if (hands.wheel.open && !handy()) hands.wheel.close();
    visit.hands.visible = hands.group.visible = false;
    const ride = ridden(), thing = rides?.thing, off = walker && rides?.flight;
    if (ride && thing) rideView.update(still ? 0 : dt, ride, { eyes: ownEyes(), busy: !!hands.held || hands.waving, waves: hands.waving, color: traffic.tint(thing), city: !!thing.city, since: rides!.since }); else rideView.hide();
    traffic.flyer = off && walker ? { x: walker.x, y: walker.y, z: walker.z, yaw: walker.yaw, age: off.age, seen: !ownEyes() } : undefined;
    if (walker && !ride && CAMERAS[cam] !== 'free') visit.carry(still ? 0 : dt, camera, walker);
    if (CAMERAS[cam] !== 'free') hands.update(still ? 0 : dt, camera, { walked: walker?.walked ?? 0, seat: !walker || !!ride, eyes: ownEyes() });
    hud.eyes(ownEyes());
    traffic.walker = inTram() ? undefined : walker; // nobody brakes for those on board
    world.setSignals((i) => service.calledAspect(i) ?? fleet.aspect(i) ?? service.signalAspect(i));
    // The way ahead of the player, but where another tram is about to pass first, its way.
    lie.clear();
    for (const p of service.path.laid(tram.s, 600)) lie.set(p.node, p.edge);
    for (const r of fleet.runners) if (r.service.tram.v > 0) for (const p of r.service.path.laid(r.service.tram.s, 45)) lie.set(p.node, p.edge);
    for (const p of service.path.laid(tram.s, 45)) lie.set(p.node, p.edge);
    for (const [node, edge] of lie) world.setPoints(node, edge);
    const rest = (o: Service): boolean => { // standing with open doors, or for long
      if (o.tram.v > 0.05 || !moved.has(o)) moved.set(o, o.time);
      return o.tram.v <= 0.05 && (o.tram.doorsOpen || o.time - moved.get(o)! > 20);
    };
    const along = (o: Service, rests = rest(o)) => (o.loose ? [] : alongTrain(o.tram.type.length)).map((part) => { const { edge, dir, s } = o.path.locate(o.tram.s - part * o.tram.type.length); return { link: { edge, dir }, s, rests }; });
    lineSignals.update(camera.position, along(service), () => fleet.runners.flatMap((r) => along(r.service)));
    if (walker ?? (driving ? van : undefined)) areas.crossings.bar(surroundings().ground.walls, walker ?? van!.car);
    pointSignals.update(camera.position, service.pointsShown(fleet.runners.map((r) => r.service)));
    world.update(camera.position, dt);
    trams.fly(still ? 0 : dt, (x, z, y) => { const h = world.height(x, z); return h === undefined ? h : support(x, y, z, h); }, (p) => traffic.burst(p));
    trams.update(camera.position, (scene.fog as THREE.Fog).far, fleet.runners, still ? 0 : dt, met());
    vehicle.ride(service, still ? 0 : dt, camera, !driving && !walker && CAMERAS[cam] === 'cab' && (running || service.finished));
    traffic.update(camera.position, ours(), running && still ? 0 : dt, driving ? van : undefined, othersNear(camera.position));
    hud.map.others = fleet.runners.map((r) => ({ color: color(r.trip.line), p: [0, 1, 2, 3].flatMap((k) => { const { tram: t } = r.service, p = r.service.path.pose(t.s - (k * Math.floor(t.type.length - 1)) / 3); return [p.x, p.z]; }) }));
    const heard = listen();
    sound.passes(heard.others, !running || still, inTram() || (!walker && CAMERAS[cam] === 'cab'));
    sound.crossing(areas.crossings.ringing, !running || still, !walker || inTram());
    const at = service.tram.doorsOpen ? service.current : undefined;
    stops.update(camera.position, (id) => service.waiting(id), at && { site: at.site.id, left: service.toBoard }, still ? 0 : dt, vehicle.riders);
    depots.update(camera.position);
    landmarks.update(camera.position);
    square.update(camera.position);
    areas.update(camera.position, still ? 0 : dt, [...(driving ? [van!] : sweeps()), ...hands.wetting, ...(ride ? rides!.passing : [])]);
    fallout.update(camera.position, dt, inTram() ? saloon : undefined, shelter.around(camera.position.x, camera.position.z));
    const c = walker ? walker : driving ? { x: van!.x + van!.dx * 25, y: van!.y, z: van!.z + van!.dz * 25 } : service.path.pose(tram.s + 25);
    if (driving) sky.beam({ x: van!.x + van!.dx * 2, y: van!.y, z: van!.z + van!.dz * 2, dx: van!.dx, dz: van!.dz }, 1);
    else sky.beam((service.loose ?? service.path).pose(service.loose ? 0 : tram.s), [0, 1, 1.8][vehicle.beam]);
    sky.update(camera.position, c, still ? 0 : dt, roofed(), running ? dt * Math.min(1, (limit.fps || 60) / 60) : 0); // a picture held back on purpose is not a slow one
    if (walker) {
      const { u, v } = toPlace(camera.position.x, camera.position.z);
      sound.walk(visit.inside ? -1 : Math.hypot(u - 6.5, v), weather, still, driving ? undefined : { tram, inside: inTram(), near: inTram() || awayFrom(walker) < 30 }, heard);
      sound.ride(ride && { make: ride.make, v: ride.v, work: ride.work, pedalling: ride.pedalling, braking: ride.braking, airborne: ride.airborne, slide: ride.slide, rough: ride.rough }, weather, still);
      // Again every frame, as it is the player who moves and not only the mouse.
      if (gaze.locked) hud.ready(!!faced(false), CAMERAS[cam] !== 'free'); else if (hovering) { const to = pressed ? undefined : beneath(hovering); point(to); visit.point(to ? under : offer(false)); }
    } else if (driving) {
      const { car } = van!;
      sound.drive({ v: car.along, vy: car.vy, work, slide: car.slide, braking: car.braking, airborne: car.airborne, inside: CAMERAS[cam] === 'cab', horn: van!.horn }, weather, still);
      if (CAMERAS[cam] === 'cab') { hands.group.visible = false; van!.model.renderMirrors(renderer, scene); hands.group.visible = true; }
      hud.ready(false, CAMERAS[cam] === 'cab');
    } else {
      sound.update(tram, service.path.curvature(tram.s), weather === 'rain', !running || still, !!service.loose, service.loose ? 0 : [0, 0.5, 1].filter((k) => net.edges[service.path.locate(tram.s - k * tram.type.length).edge].tunnel).length / 3, !service.loose && !!net.edges[service.path.locate(tram.s).edge].third, heard);
      if (running || service.finished) { hud.update(service, auto, paused); $('#hud').classList.toggle('cab', CAMERAS[cam] === 'cab'); $('#hud').classList.toggle('told', vehicle.tells && !service.loose); }
      const ahead = service.points?.s! - tram.s < 200 ? service.points : undefined;
      vehicle.setPoints(ahead && { right: ahead.chosen > 0, locked: ahead.locked });
      vehicle.setStopRequest(service.stopRequested);
      if (gaze.locked) { if (!grip && !(frame = (frame + 1) % 3)) { const on = reach(0, 0); point(on); hud.ready(!!on, CAMERAS[cam] === 'cab'); } } else if (hovering && !grip) { point(hovering.buttons ? undefined : beneath(hovering)); hovering = undefined; }
      if (CAMERAS[cam] === 'cab' && running) { hands.group.visible = false; vehicle.renderMirrors(renderer, scene); hands.group.visible = true; }
    }
    ahead.look();
    renderer.render(scene, camera);
  }

  /** How far round the eyes everything is indoors: a whole tram, the shop, or a cab. */
  /** Where the ear is, for src/audio.ts: next to the tram being driven, and to the others near by. */
  function listen() {
    const eye = camera.position, m = camera.matrixWorld.elements, right = { x: m[0], z: m[2] }, { tram, path, loose } = service, out = !!walker || CAMERAS[cam] !== 'cab';
    const body = (o: Service) => [0, 0.25, 0.5, 0.75, 1].map((k) => (o.loose ?? o.path).pose(o.loose ? k * o.tram.type.length : o.tram.s - k * o.tram.type.length));
    const under = (world.height(eye.x, eye.z) ?? -Infinity) > eye.y + 2.5, edge = net.edges[path.locate(tram.s).edge], others: Passer[] = [];
    for (const r of fleet.runners) {
      const { service: o } = r, t = o.tram, p = o.path.pose(t.s - t.type.length / 2), tube = !!net.edges[o.path.locate(t.s).edge].tunnel;
      if (Math.hypot(p.x - eye.x, p.z - eye.z) > REACH + t.type.length / 2 || tube !== under) continue; // the hill is in between
      others.push({ id: o, type: t.type, v: t.v, work: t.effort / t.type.maxAccel, ...nearest(body(o), eye, right) });
      if (running && out && !inTram()) caller.other(r, () => nearest(body(o), camera.position, right).away);
    }
    return {
      others, ear: inTram() ? { place: 'saloon' as const } : out ? { place: 'out' as const, ...nearest(body(service), eye, right) } : { place: 'cab' as const },
      ground: groundOf(edge), gaps: loose ? [] : switches.passed(path, tram.s, tram.type.length), snow: weather === 'snow', under, hall: under ? halls.at(eye) : 0, town: townAt(eye.x, eye.z),
    };
  }
  function roofed(): number {
    if (CAMERAS[cam] === 'free') return 0;
    if (walker) return visit.inside ? 20 : inTram() ? 36 : 0;
    return CAMERAS[cam] === 'cab' ? (driving ? 1.8 : 2.6) : 0;
  }

  const travel = new Travel(net, {
    service: () => service,
    car: () => (driving ? van : undefined),
    opened: letGo,
    drawn: complete,
    moved: async (to) => {
      sound.hush();
      look = { yaw: 0, pitch: 0 }; postAt = -Infinity;
      if (CAMERAS[cam] === 'free') view(driving ? 1 : 0);
      paused = leaving = false;
      board(); hands.settle();
      if (driving) {
        await world.ready(to.x, to.z).catch(failed);
        van!.park(to);
        trail.yaw = van!.car.yaw;
        return;
      }
      await settle(to);
    },
  });

  setWeather('clear');
  // Shaders for what is still hidden would otherwise be made on sight, with the picture standing still.
  ahead.look();
  let last = performance.now();
  const stir = new Stir(window);
  renderer.setAnimationLoop((now) => {
    gaze.update();
    if (!limit.due(now)) return;
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); // the first can be from before now, in a tab that was hidden
    last = now;
    if (home) { if (menu.choosing) { showroom.frame(dt); canvas.style.visibility = ''; } sound.passes([], true); return sound.update(service.tram, 0, false, true); } // until it has died away
    if (running && !paused && !travel.open) advance(dt);
    // Under the map nothing shows, and in a pause nothing moves unless the player moves it: the last picture stays up meanwhile.
    if (travel.covers) { sound.passes([], true); return sound.update(service.tram, 0, false, true); }
    if (paused && stir.still(1000)) return sound.rest();
    draw(dt);
  });
  goHome();

  if (import.meta.env.DEV) {
    // For checking things from the console: __sim.advance(60) skips a minute, __sim.camera(1) changes camera.
    Object.assign(window, { __sim: {
      get service() { return service; }, get van() { return van; }, get company() { return company; }, get driving() { return driving; }, get walker() { return walker; }, get saloon() { return saloon; }, get vehicle() { return vehicle; }, takeOut, showroom, menu, stops, areas, visit, hands, rideView, get rides() { return rides; }, useHand, waveHand, act, gaze, faced, fleet, trams, held, travel, camera3d: camera, net, network, world, traffic, renderer, scene, sky, begin, patrol, setWeather: (w: Weather) => { setWeather(w); van?.setWeather(w); },
      advance: (t: number) => { for (let i = 0; i < t * 10; i++) advance(0.1); }, draw: (dt = 0.016) => draw(dt),
      auto: (on = true) => { auto = on; autoUsed ||= on; }, camera: (i: number) => { cam = i; postAt = -Infinity; }, aim: (from: number[], to: number[]) => { cam = CAMERAS.indexOf('free'); camera.position.set(from[0], from[1], from[2]); camera.lookAt(to[0], to[1], to[2]); fly.setFromQuaternion(camera.quaternion, 'YXZ'); }, orbit: (o: Partial<typeof orbit>) => { orbit = { ...orbit, ...o }; },
    } });
  }
}

/** Rain or snow in a box that wraps around the camera. */
function precipitation() {
  const N = 5000, R = 28, pos = new Float32Array(N * 6), geo = new THREE.BufferGeometry();
  const seed = Float32Array.from({ length: N * 3 }, () => Math.random() * 2 * R);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = falling(new THREE.LineBasicMaterial({ color: '#c6d3da', transparent: true, opacity: 0.35, fog: false }));
  const snow = falling(new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, fog: false }));
  const points = new THREE.LineSegments(geo, rain);
  points.frustumCulled = false;
  let kind: Weather = 'clear', t = 0;
  const wrap = (v: number) => ((v % (2 * R)) + 2 * R) % (2 * R) - R;
  return {
    points,
    setWeather(w: Weather) { kind = w; points.visible = w !== 'clear'; points.material = w === 'snow' ? snow : rain; },
    update(c: THREE.Vector3, dt: number, roof?: { covers(x: number, y: number, z: number): boolean }, bridges?: Shelter) {
      if (kind === 'clear') return;
      t += dt;
      const fall = kind === 'snow' ? 1.6 : 11, len = kind === 'snow' ? 0.07 : 0.4;
      for (let i = 0; i < N; i++) {
        const drift = kind === 'snow' ? Math.sin(t + i) * 0.5 : 0;
        const x = wrap(seed[i * 3] + drift - c.x), y = wrap(seed[i * 3 + 1] - t * fall - c.y), z = wrap(seed[i * 3 + 2] - c.z);
        // Keep the weather outside the cab, and the saloon.
        const near = x * x + z * z < 5 || roof?.covers(c.x + x, c.y + y, c.z + z) || bridges?.covers(c.x + x, c.y + y, c.z + z) ? 1e4 : 0;
        const o = i * 6; // one by one, as 5000 little lists in every picture are half a millisecond
        pos[o] = c.x + x + near; pos[o + 1] = c.y + y; pos[o + 2] = pos[o + 5] = c.z + z; pos[o + 3] = pos[o] + (kind === 'snow' ? len : 0); pos[o + 4] = pos[o + 1] + len;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

function failed(e: unknown): void {
  console.error(e);
  if (!document.getElementById('failed')) document.body.insertAdjacentHTML('beforeend', '<p id="failed">Could not load Oslo. Reload to try again.</p>');
}
main().catch(failed);
