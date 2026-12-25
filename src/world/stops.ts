import * as THREE from 'three';
import { afar } from '../reach';
import type { NetworkData } from '../map';
import type { Weather } from '../sim/tram';
import { Atlas, MINUTE_STEP, MINUTES } from './stops/atlas';
import { buildPlatform, Builder, Faces, type Area } from './stops/build';
import { around } from './stops/ekeberg';
import { layout, main, surface, type Item, type Platform } from './stops/layout';
import { Crowd, Folk, wardrobe } from './stops/people';
import { opens, SL18, type Plan } from '../vehicle/plan';
import type { Alighted, Riders } from '../vehicle/riders';

/** Fog hides everything beyond these distances, so areas further away need not be drawn. */
const SIGHT: Record<Weather, number> = { clear: 960, rain: 540, snow: 390 };
const AREA = 450, WALK = 1.35;
/** People start for the door this long before they count as being on board, in passengers; and the seconds between two at one door. */
const LEAD = 3, APART = 0.5;

/** Someone on the move: to the doors, or to their place on the platform. `way` is the side of the middle of the door. */
interface Walker { slot: number; x: number; y: number; z: number; yaw: number; stride: number; gx: number; gz: number; goal: 'door' | 'board' | 'place'; door: number; way: number; /** Comes from the street, and is not on the platform yet. */ street?: boolean }
/** Someone who has got off and walks away along a platform, `r` from the middle of the track. */
interface Leaver extends Alighted { p: Platform; q: number; r: number; far: number; dir: number; stride: number; speed: number }
interface Place {
  p: Platform;
  folk: Folk;
  area: Block;
  x: number; z: number;
  /** A house with walls to walk around. */
  house?: Item;
  /** Who stands where; someone walking has left their slot. */
  here: Uint8Array;
  walkers: Walker[];
  boarding: boolean;
  /** How many are really standing or walking here. */
  shown: number;
}
interface Block { group: THREE.Group; sphere: THREE.Sphere; crowd: Crowd; places: Place[]; stale: boolean }

/**
 * Every platform of the network, both directions. All of them are built at the start and stay: what is drawn depends
 * only on the view and the fog, never on the line being driven or on how a stop was served.
 */
export class Stops {
  readonly group = new THREE.Group();
  readonly platforms: Platform[];
  /** Middle of each door, metres behind the front of the tram. */
  doors = SL18.doors.map((d) => d.d);
  private plan: Plan = SL18;
  /** How far past the marker the front of the tram stands, if known. */
  overshoot = 0;
  /** The street beyond the ends of the platforms, for somebody at about height y. */
  ground: (x: number, z: number, y: number) => number | undefined = () => undefined;

  private places: Place[];
  private blocks: Block[] = [];
  private walking: Crowd;
  private leavers: Leaver[] = [];
  /** Where a tram was served last, and how long ago somebody went in at each of its doors. */
  private served?: Place;
  private since = SL18.doors.map(() => Infinity);
  /** The player drives another type of tram now, with its doors elsewhere. */
  use(plan: Plan): void { this.plan = plan; this.doors = plan.doors.map((d) => d.d); this.since = plan.doors.map(() => Infinity); }
  private car?: Riders;
  private wardrobe = wardrobe();
  private snow = { value: 0 };
  private wet = { value: 0 };
  private weather: Weather = 'clear';
  private last = new THREE.Vector3(Infinity, 0, 0);
  private clock = 0;
  /** The metro's platforms that the scenery builds by hand: people wait there too, once the ground under them is known. */
  private later: Platform[] = [];
  private tried = 0;

  constructor(net: NetworkData) {
    this.platforms = layout(net);
    const atlas = new Atlas(), solid = this.paving(), glass = this.panes();
    const groups = new Map<string, Platform[]>();
    for (const p of this.platforms) {
      if (p.site.own) { this.later.push(p); continue; } // the scenery has built this one, where it models a metro station by hand
      const m = middle(p.twin ? this.platforms.find((q) => q !== p && q.site.edge === p.site.edge)! : p), key = `${Math.floor(m.x / AREA)}_${Math.floor(m.z / AREA)}`;
      groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    const byId: Place[] = [], built: { area: Area; group: THREE.Group }[] = [];
    for (const list of groups.values()) {
      const c = middle(list[0]), origin = new THREE.Vector3(Math.round(c.x), Math.round(c.y), Math.round(c.z)), o: [number, number, number] = [origin.x, origin.y, origin.z];
      const area: Area = { solid: new Builder(o), glass: new Builder(o), faces: new Faces(o, atlas) };
      for (const p of list) buildPlatform(p, area, atlas);
      const group = new THREE.Group();
      built.push({ area, group });
      const body = new THREE.Mesh(area.solid.geometry(), solid);
      body.castShadow = body.receiveShadow = true;
      group.add(body);
      if (area.glass.idx.length) { const g = new THREE.Mesh(area.glass.geometry(), glass); g.renderOrder = 3; g.receiveShadow = true; group.add(g); }
      for (const m of group.children) m.position.copy(origin);
      const sphere = body.geometry.boundingSphere!.clone();
      sphere.radius += 1;
      const crowd = new Crowd(this.wardrobe, Math.max(1, list.reduce((n, p) => n + p.slots.length, 0)), origin, sphere);
      group.add(crowd.mesh);
      const block: Block = { group, sphere: new THREE.Sphere(sphere.center.clone().add(origin), sphere.radius), crowd, places: [], stale: true };
      for (const p of list) {
        const m = middle(p), place: Place = { p, folk: new Folk(p.slots, p.site.id), area: block, x: m.x, z: m.z, house: p.items.find((i) => i.kind === 'shelter' && i.plan), here: new Uint8Array(p.slots.length), walkers: [], boarding: false, shown: -1 };
        block.places.push(place); byId[p.site.id] = place;
      }
      this.blocks.push(block);
      this.group.add(group);
    }
    // Sign faces need the finished atlas.
    const map = atlas.texture(), signs = this.signs(map);
    for (const { area, group } of built) {
      const m = new THREE.Mesh(area.faces.geometry(), signs);
      m.position.copy(group.children[0].position);
      group.add(m);
    }
    this.places = byId.filter(Boolean);
    this.walking = new Crowd(this.wardrobe, 150, new THREE.Vector3());
    this.group.add(this.walking.mesh);
    for (const b of this.blocks) for (const m of b.group.children) { m.updateMatrix(); m.matrixAutoUpdate = false; }
    this.setWeather('clear');
  }

  setWeather(w: Weather): void {
    this.weather = w;
    this.snow.value = w === 'snow' ? 1 : 0;
    this.wet.value = w === 'rain' ? 1 : w === 'snow' ? 0.35 : 0;
    for (const p of this.places) p.folk.dress(w);
    for (const b of this.blocks) b.stale = true;
  }

  /**
   * `waiting` gives the number of passengers at a site; `boarding` the site being served and how many are left to board.
   * People near the camera never vanish: they only leave by walking into the tram. `dt` is 0 while paused. `car` has
   * those on board: it takes over whoever goes in, and hands over whoever gets off.
   */
  update(camera: THREE.Vector3, waiting: (site: number) => number, boarding: { site: number; left: number } | undefined, dt?: number, car?: Riders): void {
    const now = performance.now() / 1000;
    dt ??= Math.min(0.1, Math.max(0, now - this.clock));
    this.clock = now; this.car = car;
    this.wardrobe.time.value = (this.wardrobe.time.value + dt) % 10000;
    if (this.later.length && now >= this.tried) { this.tried = now + 1; this.later = this.later.filter((p) => !this.own(p, camera, waiting)); }
    for (let i = 0; i < this.since.length; i++) this.since[i] += dt;
    const jumped = camera.distanceTo(this.last) > 300; // a new shift somewhere else. Changing cameras moves less than this
    if (jumped) this.overshoot = 0;
    this.last.copy(camera);

    for (const b of this.blocks) { const away = b.sphere.center.distanceTo(camera) - b.sphere.radius; b.group.visible = away < afar(SIGHT[this.weather]); b.crowd.away = away; }

    this.walking.begin();
    for (const p of this.places) {
      const count = Math.min(p.here.length, Math.max(0, Math.round(waiting(p.p.site.id)) || 0));
      const near = !jumped && Math.hypot(p.x - camera.x, p.z - camera.z) < 260;
      const serving = boarding?.site === p.p.site.id && boarding.left > 0;
      if (boarding?.site === p.p.site.id) this.served = p;
      if (serving && !p.boarding && (near || jumped)) {
        if (jumped) this.fill(p, Math.min(p.here.length, 14, car?.due ?? boarding.left)); // a shift starts with the doors open and people boarding
        this.board(p);
      }
      if (p.boarding && (near || jumped)) {
        const queue = p.walkers.filter((w) => w.goal === 'door');
        if (boarding?.site !== p.p.site.id) { // doors closed: whoever is left goes back to wait
          p.boarding = false;
          // Some have counted as being on board, and may still make it.
          let late = (car?.due ?? 0) - p.walkers.filter((w) => w.goal === 'board').length;
          for (const w of queue.sort((a, b) => this.toDoor(p, a) - this.toDoor(p, b))) this.send(p, w, late-- > 0 && this.toDoor(p, w) < 1.5 ? 'board' : 'place');
        } else if (car) {
          if (car.passable && queue.length > boarding.left - LEAD) {
            let go = queue.length - Math.max(0, boarding.left - LEAD);
            for (const w of queue.sort((a, b) => this.toDoor(p, a) - this.toDoor(p, b))) {
              if (!go) break;
              if (this.since[w.door] < APART || (boarding.left > 2 && car.busy(w.door)) || !car.open(w.door)) continue;
              this.since[w.door] = 0; go--;
              this.send(p, w, 'board');
            }
          }
        } else if (queue.length > boarding.left) {
          const away = (w: Walker) => Math.hypot(w.x - w.gx, w.z - w.gz);
          queue.sort((a, b) => away(a) - away(b)).slice(0, queue.length - boarding.left).forEach((w) => this.send(p, w, 'board'));
        }
      } else if (!near) {
        p.boarding = false;
        if (p.shown !== count || p.walkers.length) this.fill(p, count);
      } else if (count > p.shown) this.arrive(p, count);
      if (p.walkers.length) this.walk(p, dt);
    }
    if (car) { for (const who of car.off) if (this.served) this.alight(this.served.p, who); car.off.length = 0; }
    if (jumped) this.leavers = [];
    this.leavers = this.leavers.filter((l) => this.walkAway(l, dt));
    this.walking.end();

    for (const b of this.blocks) if (b.stale && b.group.visible) {
      b.stale = false;
      b.crowd.begin();
      for (const p of b.places) p.p.slots.forEach((s, i) => { if (p.here[i]) b.crowd.add(p.folk, i, s.x, s.y, s.z, s.yaw); });
      b.crowd.end();
    }
  }

  /**
   * People on a platform the scenery has built: they stand where its floor is about as high as the platform would be, lifted
   * onto it. Says whether that is settled, one way or the other; not while the ground there is still being made.
   */
  private own(p: Platform, camera: THREE.Vector3, waiting: (site: number) => number): boolean {
    const m = middle(p);
    if (Math.hypot(m.x - camera.x, m.z - camera.z) > 350) return false;
    const off = p.slots.map((s) => { const g = this.ground(s.x, s.z, s.y + 0.1); return g === undefined ? undefined : g - s.y; });
    if (off.filter((d) => d === undefined).length > off.length / 3) return false;
    const near = off.filter((d): d is number => d !== undefined && Math.abs(d) < 0.3).sort((a, b) => a - b);
    if (near.length < 4) return true; // nothing there to stand on
    const lift = near[near.length >> 1], kept = p.slots.flatMap((s, i) => (off[i] !== undefined && Math.abs(off[i]! - lift) < 0.12 ? [{ ...s, y: s.y + off[i]! }] : []));
    if (kept.length < 4) return true;
    const q: Platform = { ...p, runs: p.runs.map((r) => r.map((s) => ({ ...s, h: s.h + lift }))), items: [], slots: kept };
    const origin = new THREE.Vector3(Math.round(m.x), Math.round(m.y), Math.round(m.z)), sphere = new THREE.Sphere().setFromPoints(kept.map((s) => new THREE.Vector3(s.x - origin.x, s.y - origin.y, s.z - origin.z)));
    sphere.radius += 2;
    const crowd = new Crowd(this.wardrobe, kept.length, origin, sphere), group = new THREE.Group();
    group.add(crowd.mesh);
    crowd.mesh.updateMatrix(); crowd.mesh.matrixAutoUpdate = false;
    const block: Block = { group, sphere: new THREE.Sphere(sphere.center.clone().add(origin), sphere.radius), crowd, places: [], stale: true };
    const place: Place = { p: q, folk: new Folk(kept, p.site.id), area: block, x: m.x, z: m.z, here: new Uint8Array(kept.length), walkers: [], boarding: false, shown: -1 };
    place.folk.dress(this.weather);
    this.fill(place, Math.min(kept.length, Math.max(0, Math.round(waiting(p.site.id)) || 0)));
    block.places.push(place); this.places.push(place); this.blocks.push(block);
    this.group.add(group);
    return true;
  }

  private fill(p: Place, count: number): void {
    p.walkers = []; p.shown = count; p.area.stale = true;
    p.here.fill(0); p.here.fill(1, 0, count);
  }

  /** Newcomers walk in from the rear ramp. */
  private arrive(p: Place, count: number): void {
    let more = count - p.shown;
    for (let i = 0; i < p.here.length && more > 0; i++) {
      if (p.here[i] || p.walkers.some((w) => w.slot === i)) continue;
      more--; p.shown++;
      const run = main(p.p), s = run?.[Math.min(1, run.length - 1)], slot = p.p.slots[i];
      if (!s) { p.here[i] = 1; p.area.stale = true; continue; }
      const r = (s.e + 0.6 + s.w) / 2 + ((i % 5) - 2) * 0.12, back = -1 - (i % 4) * 0.9;
      const w: Walker = { slot: i, x: s.x + s.nx * r + s.tx * back, z: s.z + s.nz * r + s.tz * back, y: s.y, yaw: Math.atan2(-s.tx, -s.tz), stride: 0.01 + i, gx: slot.x, gz: slot.z, goal: 'place', door: 0, way: 1, street: true };
      w.y = this.tread(p.p, s.q + back, w.x, w.z);
      p.walkers.push(w);
    }
  }

  /** The doors open: everyone heads for the nearest one. */
  private board(p: Place): void {
    p.boarding = true; p.area.stale = true;
    p.here.forEach((on, i) => {
      const s = p.p.slots[i];
      if (on) p.walkers.push({ slot: i, x: s.x, y: s.y, z: s.z, yaw: s.yaw, stride: i, gx: s.x, gz: s.z, goal: 'door', door: 0, way: 1 });
    });
    p.here.fill(0);
    const queue = this.doors.map(() => 0), at = (door: number) => p.p.marker + this.overshoot - this.doors[door];
    const open = this.doors.map((_, i) => i).filter((i) => opens(this.plan.doors[i], p.p.site.side));
    let doors = open.filter((i) => surface(p.p, at(i)).w > 0);
    if (!doors.length) doors = [at(0) < 0 ? open[0] : open[open.length - 1]]; // it has stopped beside the platform
    const asked = doors.filter((i) => this.car?.called(i) ?? true);
    if (asked.length) doors = asked; // with a door switch, to the doors that will open
    const q = (w: Walker) => p.p.slots[w.slot].q;
    for (const w of [...p.walkers].sort((a, b) => p.p.slots[a.slot].r - p.p.slots[b.slot].r)) {
      w.door = doors.reduce((a, b) => (Math.abs(at(b) - q(w)) + queue[b] * 0.4 < Math.abs(at(a) - q(w)) + queue[a] * 0.4 ? b : a));
      const n = queue[w.door]++;
      // Wait on both sides of the doorway, so that others can get off.
      w.way = n % 2 ? 1 : -1;
      this.send(p, w, 'door', at(w.door) - w.way * (0.95 + (n >> 2) * 0.35), 0.55 + ((n >> 1) % 2) * 0.6 + (n >> 2) * 0.25);
    }
  }

  /** `back` is the distance from the platform edge. */
  private send(p: Place, w: Walker, goal: Walker['goal'], q = 0, back = 0): void {
    w.goal = goal;
    if (goal === 'place') { w.gx = p.p.slots[w.slot].x; w.gz = p.p.slots[w.slot].z; return; }
    if (goal === 'board' && this.car) { this.car.outside(w.door, w.way, OUT); w.gx = OUT.x; w.gz = OUT.z; return; }
    const at = point(p.p, goal === 'door' ? q : p.p.marker + this.overshoot - this.doors[w.door]), r = goal === 'door' ? Math.max(at.e + 0.3, Math.min(at.e + back, at.w - 0.3)) : at.e - 0.55; // just inside the car
    w.gx = at.x + at.nx * r; w.gz = at.z + at.nz * r;
  }
  private toDoor(p: Place, w: Walker): number { const a = point(p.p, p.p.marker + this.overshoot - this.doors[w.door]); return Math.hypot(a.x + a.nx * a.e - w.x, a.z + a.nz * a.e - w.z) - 0.5; }

  /** Off the tram, and away along the platform to one of its ends. */
  private alight(p: Platform, who: Alighted): void {
    const all = flat(p), s = all.reduce((a, b) => (Math.hypot(b.x - who.x, b.z - who.z) < Math.hypot(a.x - who.x, a.z - who.z) ? b : a)), k = Math.abs(who.x * 7.3 + who.z * 3.1) % 1;
    const q = s.q + (who.x - s.x) * s.tx + (who.z - s.z) * s.tz;
    this.leavers.push({ ...who, p, q, r: (who.x - s.x) * s.nx + (who.z - s.z) * s.nz, far: 0.1 + k * 0.3, dir: q < p.length * (0.3 + k * 0.4) ? -1 : 1, stride: 1 + k * 6, speed: 1.2 + k * 0.35 });
  }
  /** The height under somebody who comes or goes: up the ramp, and of the street beyond it. */
  private tread(p: Platform, q: number, x: number, z: number): number {
    const a = point(p, q); if (q >= a.from && q <= a.to) return this.built(p, x, z, a.y);
    const h = this.ground(x, z, a.y); return h !== undefined && Math.abs(h - a.y) < 1.2 ? h : a.y;
  }
  /** On a platform the scenery has built, its own floor, which need not slope quite as the track does. */
  private built(p: Platform, x: number, z: number, y: number): number {
    if (!p.site.own) return y;
    const h = this.ground(x, z, y); return h !== undefined && Math.abs(h - y) < 0.25 ? h : y;
  }
  /** Says whether they are still to be seen. A few metres past the end of the platform they are gone. */
  private walkAway(l: Leaver, dt: number): boolean {
    const end = l.dir > 0 ? l.p.length + 7 : -7;
    if ((end - l.q) * l.dir < 0) return false;
    const a = point(l.p, l.q), near = Math.max(a.e, 1.45) + 0.35, step = l.speed * dt;
    let want = near + l.far;
    // Round whoever stands at the doors, waiting to get on.
    for (const w of this.served?.p === l.p ? this.served.walkers : []) {
      const dx = w.x - l.x, dz = w.z - l.z, ahead = (dx * a.tx + dz * a.tz) * l.dir, beside = dx * a.nx + dz * a.nz;
      if (ahead < -0.3 || ahead > 1.1 || Math.abs(l.r + beside - want) > 0.5) continue;
      want = beside > 0 && l.r + beside - 0.5 > near ? l.r + beside - 0.5 : Math.min(l.r + beside + 0.5, Math.max(near, a.w - 0.2));
    }
    const side = want - l.r;
    // Clear of the tram first, then along it.
    const out = Math.max(-step, Math.min(step, side)), on = Math.abs(side) > 0.3 ? 0.35 : 1;
    l.r += out * (on < 1 ? 1 : 0.5); l.q += l.dir * step * on;
    const b = point(l.p, l.q), past = l.q - Math.max(b.from, Math.min(b.to, l.q)), x = b.x + b.nx * l.r + b.tx * past, z = b.z + b.nz * l.r + b.tz * past;
    const dx = x - l.x, dz = z - l.z;
    if (dt) { if (dx * dx + dz * dz > 1e-8) l.yaw += turned(Math.atan2(-dx, -dz) - l.yaw) * Math.min(1, dt * 7); l.stride = (l.stride + dt * 8) % 628.3185 + 0.001; }
    l.x = x; l.z = z; l.y += (this.tread(l.p, l.q, x, z) - l.y) * Math.min(1, dt * 9);
    ONE.looks = l.looks; ONE.tall[0] = l.tall;
    this.walking.add(ONE, 0, l.x, l.y, l.z, l.yaw, l.stride);
    return true;
  }

  private walk(p: Place, dt: number): void {
    const { car } = this;
    p.walkers = p.walkers.filter((w) => {
      if (w.goal === 'board' && car && !car.open(w.door)) this.send(p, w, 'place'); // the doors are closing
      if ((w.goal === 'door' || w.goal === 'board') && car) car.hold(w.door); // and press the button at it
      const [tx, tz] = p.house ? past(p.house, w) : [w.gx, w.gz], dx = tx - w.x, dz = tz - w.z, left = Math.hypot(dx, dz), step = WALK * (w.goal === 'board' ? 1.3 : 1) * dt, slot = p.p.slots[w.slot];
      let face = w.yaw, moving = left > 0.03;
      if (moving) {
        const k = Math.min(1, step / left);
        w.x += dx * k; w.z += dz * k;
        if (w.street) {
          const run = main(p.p)!, s = run[Math.min(1, run.length - 1)], q = s.q + (w.x - s.x) * s.tx + (w.z - s.z) * s.tz;
          w.y += (this.tread(p.p, q, w.x, w.z) - w.y) * Math.min(1, dt * 9); w.street = q < s.q + 2;
        } else { // platforms slope: what counts is where they are, and not where they stood or will stand
          const s = point(p.p, slot.q), o = (w.x - slot.x) * s.tx + (w.z - slot.z) * s.tz, own = Math.hypot(w.x - slot.x, w.z - slot.z) < 1.5 ? slot.y - s.y : 0;
          w.y += (this.built(p.p, w.x, w.z, point(p.p, slot.q + o).y + own) - w.y) * Math.min(1, dt * 6);
        }
        face = Math.atan2(-dx, -dz);
        w.stride += dt * 8;
      } else if (w.goal === 'board') { // up to the tram, where somebody else sees to them
        if (car && !car.enter(w.door, w.way, p.folk, w.slot, w)) { this.send(p, w, 'place'); return true; }
        p.folk.renew(w.slot);
        p.shown--; return false;
      }
      else if (w.goal === 'place') face = slot.yaw;
      else { const a = point(p.p, p.p.marker + this.overshoot - this.doors[w.door]); face = Math.atan2(-(a.x - w.x), -(a.z - w.z)); }
      const turn = ((face - w.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      w.yaw += turn * Math.min(1, dt * 7);
      if (!moving && w.goal === 'place' && Math.abs(turn) < 0.05) { p.here[w.slot] = 1; p.area.stale = true; return false; }
      this.walking.add(p.folk, w.slot, w.x, w.y, w.z, w.yaw, moving ? w.stride % 628.3185 + 0.001 : 0);
      return true;
    });
  }

  /** Vertex-coloured surfaces with slabs, asphalt, tactile strips, boards and tiles drawn in the shader (see Finish), under snow or rain. */
  private paving(): THREE.Material {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05 });
    m.defines = { ...m.defines, AIR_GROUND: '' }; // no snow under a bridge: see shade/chunks.ts
    m.onBeforeCompile = (s) => {
      s.uniforms.uSnow = this.snow; s.uniforms.uWet = this.wet;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vSurf; uniform float uSnow, uWet;
float rnd2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd2(i), rnd2(i + vec2(1, 0)), f.x), mix(rnd2(i + vec2(0, 1)), rnd2(i + vec2(1, 1)), f.x), f.y); }
// Coverage of thin lines around whole numbers of g, blurred by distance instead of flickering.
float seam(float g, float width, float px) { float d = abs(fract(g - .5) - .5); return clamp((width + px * .5 - d) / max(px, 1e-4), 0., 1.) * min(1., width * 2. / max(px, 1e-4)); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  float kind = floor(vSurf.z + .5), top = vSurf.w;
  vec2 uv = vSurf.xy, px = fwidth(uv);
  if (kind > .5 && kind < 1.5) {
    vec2 g = uv / vec2(.6, .4); g.x += .5 * mod(floor(g.y), 2.);
    vec2 w = px / vec2(.6, .4);
    float tone = mix(rnd2(floor(g)), .5, clamp(max(w.x, w.y) * 2., 0., 1.));
    diffuseColor.rgb *= (.9 + tone * .16) * (1. - .35 * max(seam(g.x, .012, w.x), seam(g.y, .018, w.y)));
    diffuseColor.rgb *= .9 + .18 * cloud(uv * .8);
  } else if (kind > 1.5 && kind < 2.5) diffuseColor.rgb *= 1. - .4 * seam(uv.x, .008, px.x);
  else if (kind > 5.5 && kind < 6.5) diffuseColor.rgb *= .84 + .2 * cloud(uv * 1.3) + .12 * mix(rnd2(floor(uv * 60.)), .5, clamp(max(px.x, px.y) * 60., 0., 1.)); // asphalt
  else if (kind > 6.5 && kind < 7.5) { // ribs along the strip
    float far = clamp(px.y / .03, 0., 1.);
    diffuseColor.rgb *= mix(.72 + .5 * smoothstep(.3, .12, abs(fract(uv.y / .05) - .5)), .93, far) * (1. - .3 * seam(uv.x / .5, .012, px.x / .5));
  } else if (kind > 9.5 && kind < 10.5) { // sawn wood: streaks along the grain, some bleached, and a little darker in the rain
    float fine = clamp(px.x * 45., 0., 1.);
    diffuseColor.rgb *= (.86 + .2 * cloud(vec2(uv.x * 7.5, uv.y * .35)) + .14 * mix(cloud(vec2(uv.x * 90., uv.y * 1.6)), .5, fine)) * (1. - .16 * uWet);
  } else if (kind > 11.5) diffuseColor.rgb *= .8 + .2 * cloud(uv * 5.) + .24 * mix(cloud(uv * 34.), .5, clamp(max(px.x, px.y) * 30., 0., 1.)); // render
  else if (kind > 7.5 && kind < 8.5) diffuseColor.rgb *= (.94 + .12 * mix(cloud(vec2(uv.x * 90., uv.y * 1.6)), .5, clamp(px.x * 45., 0., 1.))) * (.9 + .16 * mix(rnd2(vec2(floor(uv.x / .14), 3.)), .5, clamp(px.x * 8., 0., 1.))) * (1. - .45 * seam(uv.x / .14, .05, px.x / .14));
  else if (kind > 8.5) { // rows of curved tiles; see below for how they catch the light
    if (uv.x > -50.) {
      vec2 g = uv / vec2(.21, .33), w = px / vec2(.21, .33);
      float far = clamp(max(w.x, w.y) * 1.6, 0., 1.), tone = rnd2(floor(g + vec2(.5, 0.)));
      diffuseColor.rgb *= mix((.8 + .4 * tone) * (1. - .6 * seam(g.x + .32, .035, w.x)) * (.62 + .38 * smoothstep(0., .1, fract(g.y))), .9, far);
    }
  } else if (kind > 2.5) {
    vec2 g = uv / .075; float far = clamp(max(px.x, px.y) / .05, 0., 1.);
    float stud = smoothstep(.36, .24, length(fract(g) - .5));
    diffuseColor.rgb *= mix(.74 + .3 * stud, .8, far) * (1. - .3 * seam(uv.x / .3, .02, px.x / .3));
  }
  float patches = cloud(uv * 1.7) * .65 + cloud(uv * 6.) * .35;
  float damp = uWet * step(.01, top);
  diffuseColor.rgb *= 1. - damp * (.36 + .16 * smoothstep(.5, .7, patches));
  // Trodden surfaces (top below 1) keep bare spots; roofs are white all over.
  float lying = uSnow * smoothstep(.0, .22, top - .62 * patches) * step(.01, top);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .89, .93) * (.93 + .07 * patches), lying * mix(.82, 1., step(.95, top)));
}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vSurf.z > 10.5 && vSurf.z < 11.5) roughnessFactor = mix(.3, .9, uSnow);\nroughnessFactor = mix(roughnessFactor, .38, uWet * (1. - uSnow) * step(.01, vSurf.w));')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (((vSurf.z > 8.5 && vSurf.z < 9.5) || (vSurf.z > 10.5 && vSurf.z < 11.5)) && vSurf.x > -50.) { // each tile is a wave across, and lies on the one below
  vec2 u = vSurf.xy, a = dFdx(u), b = dFdy(u); vec3 p = dFdx(vViewPosition), q = dFdy(vViewPosition);
  float turn = a.x * b.y - a.y * b.x; vec3 across = (p * b.y - q * a.y) * -sign(turn);
  float l = length(across), far = clamp(max(length(vec2(a.x, b.x)) / .21, length(vec2(a.y, b.y)) / .33) * 1.4, 0., 1.);
  if (l > 1e-9) normal = normalize(normal + across / l * cos(u.x / .21 * 6.2832) * .62 * (1. - far) * (1. - .75 * uSnow));
}`);
    };
    return m;
  }

  /**
   * Clear panes, and coloured ones that light up when the sun is behind them. Drawn after everything else that is see-through,
   * the tram's windows included, and without hiding anything, so that people and trams behind show through.
   */
  private panes(): THREE.Material {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.15, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uSnow = this.snow; s.uniforms.uWet = this.wet;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSurf; uniform float uSnow, uWet;')
        .replace('#include <color_fragment>', `#include <color_fragment>
bool tinted = vSurf.z > 3.5 && vSurf.z < 4.5, spill = vSurf.z > 4.5;
float lying = 0.;
if (tinted) { // printed stripes with clearer gaps between them
  float g = vSurf.y / .3, px = fwidth(g), gap = clamp((.11 + px * .5 - abs(fract(g) - .5)) / max(px, 1e-4), 0., 1.);
  diffuseColor.a = mix(.8, .42, mix(gap, .22, clamp(px * 1.5 - .3, 0., 1.)));
  if (vSurf.w > 1.5) diffuseColor.a = .97; // ribs
  lying = uSnow * step(.5, vSurf.w) * step(vSurf.w, 1.5);
  diffuseColor = mix(diffuseColor, vec4(.86, .89, .93, .94), lying);
} else if (vSurf.w > .5) { // a glass roof: frosted, and white under snow
  diffuseColor = mix(vec4(diffuseColor.rgb, .68), vec4(.86, .89, .93, .94), uSnow);
} else if (vSurf.w < -1.5) diffuseColor.a = .62; // frosted wall`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
  if (tinted) {
    // directLight still holds the sun, dimmed by any shadow that falls here.
    float through = max(0., -dot(normal, directLight.direction)), halo = pow(max(0., -dot(normalize(vViewPosition), directLight.direction)), 12.);
    totalEmissiveRadiance += diffuseColor.rgb * (1. - lying) * (.42 + directLight.color * (through * .3 + halo * .5));
  }
  if (spill) {
    float sun = dot(directLight.color, vec3(.333));
    diffuseColor.a = .3 * smoothstep(.3, 2.2, sun) * (1. - uWet) * (1. - uSnow);
  }
#endif`);
    };
    return m;
  }

  /** Sign faces glow a little, as most are lit from inside. Minute cells count down by sliding along a strip of numbers. */
  private signs(map: THREE.Texture): THREE.Material {
    const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.32, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
    const step = MINUTE_STEP / (map.image as HTMLCanvasElement).height;
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.wardrobe.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 due; uniform float uTime; varying float vPlain;').replace('#include <uv_vertex>', `#include <uv_vertex>
vPlain = step(due.y, 0.);
if (due.x >= 0.) { float shift = min(${MINUTES - 1}., floor(mod(due.x - uTime / 60., due.y))) * ${step.toFixed(8)}; vMapUv.y += shift; vEmissiveMapUv.y += shift; }`);
      // Posters and boards have lamps behind them after dark; plain signs do not shine by themselves any more.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPlain;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef airNight\ntotalEmissiveRadiance *= mix(1., vPlain > .5 ? 0. : 2., smoothstep(0., .5, airNight));\n#endif');
    };
    return m;
  }
}

const flats = new WeakMap<Platform['runs'], Platform['runs'][number]>();
/** All of a platform's edge in one list. They never change, and everybody who walks on one asks. */
function flat({ runs }: Platform): Platform['runs'][number] { let all = flats.get(runs); if (!all) flats.set(runs, all = runs.flat()); return all; }

function middle(p: Platform): { x: number; y: number; z: number } {
  const all = flat(p);
  return all[all.length >> 1] ?? p.items[0];
}
/** Track position and platform width at a distance along the platform. */
function point(p: Platform, q: number) {
  const all = flat(p);
  let i = all.findIndex((s) => s.q >= q);
  if (i < 0) i = all.length - 1;
  const a = all[Math.max(0, i - 1)], b = all[i], f = b.q > a.q ? Math.max(0, Math.min(1, (q - a.q) / (b.q - a.q))) : 0;
  return { x: a.x + (b.x - a.x) * f, y: a.y + a.h + (b.y + b.h - a.y - a.h) * f, z: a.z + (b.z - a.z) * f, nx: b.nx, nz: b.nz, tx: b.tx, tz: b.tz, e: a.e + (b.e - a.e) * f, w: a.w + (b.w - a.w) * f, from: all[0].q, to: all[all.length - 1].q };
}
/** Where to go first on the way to the goal, so as to get in and out of a house by its opening. */
function past({ x, z, nx, nz, tx, tz, plan }: Item, w: Walker): [number, number] {
  const own = (a: number, b: number): [number, number] => [(a - x) * nx + (b - z) * nz, (a - x) * tx + (b - z) * tz], via = around(plan!, own(w.x, w.z), own(w.gx, w.gz));
  return via ? [x + nx * via[0] + tx * via[1], z + nz * via[0] + tz * via[1]] : [w.gx, w.gz];
}
const turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const OUT = new THREE.Vector3(), ONE: { looks: Float32Array; tall: Float32Array } = { looks: new Float32Array(0), tall: new Float32Array(1) };
