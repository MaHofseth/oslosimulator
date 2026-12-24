import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Aboard, SLIM } from '../src/car/aboard';
import { Walker } from '../src/car/walker';
import { CabControls } from '../src/vehicle/cab';
import { CONTROLS, FACES, RADIUS, SCREENS, spot } from '../src/vehicle/cab/layout';
import { ZONES } from '../src/vehicle/cab/model';
import { drawnAs, KINDS, kindOf, oldTimes, type TramKind } from '../src/vehicle/kinds';
import { Pantograph, TOP } from '../src/vehicle/pantograph';
import { CAPS, PAGE, type DeskPlan } from '../src/vehicle/old/desk';
import { past, printed } from '../src/vehicle/old/shell';
import { CAB_SKY, CAB_SUN, weathered } from '../src/vehicle/old/body';
import { indoors } from '../src/shade/dark';
import { DESK as SL79_DESK } from '../src/vehicle/sl79/desk';
import { DESK as SL95_DESK } from '../src/vehicle/sl95/desk';
import { DESK as MX3000_DESK } from '../src/vehicle/mx3000/desk';
import { frames, lay, opens, SEAT_HALF, SL18 } from '../src/vehicle/plan';
import { Cabin, OUTSIDE, PASS, waysOf, type Rider } from '../src/vehicle/riders/plan';
import { voiceOf } from '../src/vehicle/voice';
import { layout } from '../src/world/stops/layout';
import { Service } from '../src/sim/service';
import { Tram, TRAM } from '../src/sim/tram';
import type { Pose, RailView } from '../src/sim/types';
import { hasMap, loadMap } from './sim-shared';

const OLD = [KINDS.sl95, KINDS.sl79], ALL = Object.values(KINDS);
/** Every type built here on the old trams' parts, the metro train among them; and the trams alone. */
const OWN = [...OLD, KINDS.mx3000], TRAMS = ALL.filter((k) => k.kind !== 'mx3000');
const DESKS: Record<string, DeskPlan> = { sl79: SL79_DESK, sl95: SL95_DESK, mx3000: MX3000_DESK };
const each = (kinds: TramKind[]) => kinds.map((k) => [k.kind, k] as const);
const box = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!; };
/** Only what is between the bogies and the roof: a bogie may stand under a joint, and cables go over it. */
const above = (g: THREE.BufferGeometry) => { const a = g.attributes.position, p: number[] = []; for (let i = 0; i < a.count; i++) if (a.getY(i) > 1 && a.getY(i) < 3.3) p.push(a.getX(i), a.getY(i), a.getZ(i)); return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); };
const triangles = (g?: THREE.BufferGeometry) => (g ? (g.index?.count ?? g.attributes.position.count) / 3 : 0);

describe('the types of tram', () => {
  it('each have a plan, a way to drive and numbers of their own', () => {
    expect(ALL.map((k) => k.kind).sort()).toEqual(['mx3000', 'sl18', 'sl79', 'sl95']);
    for (const k of ALL) { expect(k.plan.length).toBeCloseTo(k.drive.length, 6); expect(kindOf(k.drive)).toBe(k); }
    expect(OLD.map((k) => k.plan.length)).toEqual([33.12, 22.18]);
    expect(kindOf({ ...TRAM })).toBe(KINDS.sl18); // anything unknown is drawn as the one everybody knows
  });

  it.each([['sl79', KINDS.sl79, SL79_DESK], ['sl95', KINDS.sl95, SL95_DESK], ['mx3000', KINDS.mx3000, MX3000_DESK]] as const)('%s has nothing of its cab sticking out through the sides', (_, k, desk) => {
    const a = k.model().trim.attributes.position, v = new THREE.Vector3(), out: number[][] = [];
    for (let i = 0; i < a.count; i++) if (past(desk, v.fromBufferAttribute(a, i)) > 0.005) out.push(v.toArray());
    expect(out).toEqual([]);
  });

  it('paints the first SL79s another way on the same body', () => {
    const now = KINDS.sl79, then = drawnAs('original79'), [a, b] = [now.model(), then.model()];
    expect(then.plan).toBe(now.plan); expect(then.drive).toBe(now.drive); expect(b).not.toBe(a); expect(then.model()).toBe(b);
    expect([then.numbers[0], then.numbers[0] + then.numbers[1] - 1]).toEqual([101, 125]); // the first delivery
    a.parts.forEach((p, i) => { const [x, y] = [box(p.paint), box(b.parts[i].paint)]; for (const e of ['min', 'max'] as const) expect(x[e].distanceTo(y[e])).toBeLessThan(0.12); });
    // Its lamps shine where they are painted, in front of the nose and not inside it.
    for (const m of then.flash!()) { const p = new THREE.Vector3().setFromMatrixPosition(m); expect(p.y).toBeCloseTo(then.glow!.front[1], 1); expect(p.z).toBeLessThan(0.35); }
  });

  it('draws the shade into the flat sides of the SL79 and SL95, and keeps the sun and some of the sky out of their cabs', () => {
    // Along a side, the same paint is darker by the skirt than by the windows, and the roof is not lit as new.
    const side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0), at = (y: number) => new THREE.Vector3(1.3, y, 0);
    expect(weathered(at(0.5), side)).toBeLessThan(0.65); expect(weathered(at(2.7), side)).toBeGreaterThan(0.97); expect(weathered(at(3.4), up)).toBeLessThan(0.9);
    for (const k of OLD) {
      const { paint } = k.model().parts[1], { position: p, normal: n, color: c } = paint.attributes, blue = new THREE.Color(k.kind === 'sl95' ? '#6ea3d6' : '#5fa3da');
      const lit: [number, number][] = []; // height and brightness of every side-facing corner in the body's blue
      for (let i = 0; i < p.count; i++) if (Math.abs(n.getX(i)) > 0.97 && Math.abs(c.getX(i) / c.getZ(i) - blue.r / blue.b) < 0.01 && Math.abs(c.getY(i) / c.getZ(i) - blue.g / blue.b) < 0.01) lit.push([p.getY(i), c.getZ(i) / blue.b]);
      const low = lit.filter(([y]) => y < 0.9).map(([, b]) => b), high = lit.filter(([y]) => y > 2.4 && y < 3).map(([, b]) => b);
      expect(low.length, k.kind).toBeGreaterThan(4); expect(high.length, k.kind).toBeGreaterThan(4);
      expect(Math.max(...low) / Math.min(...high), k.kind).toBeLessThan(0.78); // 0.83 with the light of the metro train
      // The cab's shell: the SL18's colour, which its cab light turns up, but in less of the light.
      const trim = k.model().material.trim; expect(trim).not.toBe(KINDS.sl18.model().material.trim); expect(trim.color).toBe(KINDS.sl18.model().material.trim.color);
      expect(trim.customProgramCacheKey()).toBe(`indoors${CAB_SUN}/${CAB_SKY}`);
    }
    // The metro train keeps its own cab as it was, and the sky is let in in full where nothing else is asked for.
    expect(KINDS.mx3000.model().material.trim.customProgramCacheKey()).toBe('indoors0.3');
    const shader = { fragmentShader: '#include <lights_fragment_begin>' } as THREE.WebGLProgramParametersWithUniforms, m = indoors(new THREE.MeshStandardMaterial(), 0.42, 0.62);
    m.onBeforeCompile(shader, undefined as never); expect(shader.fragmentShader).toContain('0.620 * getHemisphereLightIrradiance'); expect(shader.fragmentShader).toContain('directLight.color *= 0.420');
    const all = { fragmentShader: '#include <lights_fragment_begin>' } as THREE.WebGLProgramParametersWithUniforms; indoors(new THREE.MeshStandardMaterial(), 0.3).onBeforeCompile(all, undefined as never);
    expect(all.fragmentShader).not.toContain('* getHemisphereLightIrradiance');
  });

  it.each(each(OWN))('%s is as long, wide and high as the real one, and costs no more to draw than an SL18', (_, k) => {
    const { plan } = k, m = k.model(), all = (model: typeof m) => model.parts.reduce((n, p) => n + triangles(p.paint) + triangles(p.lit) + triangles(p.glass) + triangles(p.signs), triangles(model.bellows) + triangles(model.trim)), draws = (model: typeof m) => model.parts.reduce((n, p) => n + 3 + Number(!!p.signs), 0);
    expect(m.parts.length).toBe(plan.sections.length);
    expect(all(m)).toBeLessThan(all(KINDS.sl18.model())); expect(draws(m)).toBeLessThan(draws(KINDS.sl18.model()));
    for (const g of [...m.parts.flatMap((p) => [p.paint, p.lit, p.glass]), m.trim, m.bellows]) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) throw new Error('a hole in the numbers'); }
    m.parts.forEach((p, i) => {
      const { from, to, centre } = plan.sections[i], b = box(above(p.paint)), [back, front] = p.turned ? [-b.min.z, -b.max.z] : [b.max.z, b.min.z], most = (outer: boolean) => (outer ? 0.16 : 0.08);
      if (i === 0 || !p.turned) expect(box(p.paint).max.y).toBeLessThan(3.75);
      expect(Math.abs(front + centre - from), `${i} front`).toBeLessThan(most(!i)); expect(Math.abs(back + centre - to), `${i} back`).toBeLessThan(most(i === plan.sections.length - 1));
      expect(b.max.y).toBeLessThan(3.75); expect(b.min.y).toBeGreaterThan(-0.03); // flanges reach below the top of the rail
      // What is inside stays inside.
      const l = box(p.lit); expect(Math.max(l.max.x, -l.min.x)).toBeLessThan(plan.half + 0.03);
    });
  });

  it.each(each(TRAMS))('%s has bogies and joints that keep it in its lane in the tightest bend', (kind, { plan, model }) => {
    const R = 18, lies = frames(plan), pose = (b: number): Pose => ({ x: R * Math.cos(b / R), y: 0, z: R * Math.sin(b / R), dx: Math.sin(b / R), dz: -Math.cos(b / R) });
    lay(pose, lies, plan);
    let out = 0, inward = 0, at = 0;
    model().parts.forEach((p, i) => { // the body itself, all but its mirrors
      const a = p.paint.attributes.position, f = lies[i], sin = Math.sin(f.yaw), cos = Math.cos(f.yaw), t = p.turned ? -1 : 1;
      for (let j = 0; j < a.count; j++) { const x = a.getX(j) * t, z = a.getZ(j) * t; const back = z + plan.sections[i].centre, e = Math.min(back, plan.length - back); if (Math.abs(x) > (e < 0.1 ? 1.03 : e < 0.5 ? 1.16 : plan.half + 0.01)) continue; const r = Math.hypot(f.x + cos * x + sin * z, f.z - sin * x + cos * z) - R; if (r > out) { out = r; at = back; } inward = Math.min(inward, r); }
    });
    if (process.env.SIM_REPORT) console.log(kind, out.toFixed(2), 'at', at.toFixed(1), inward.toFixed(2));
    // Every post along the tracks stands at least two metres from them.
    expect(out).toBeLessThan(1.95); expect(-inward).toBeLessThan(1.95);
  });

  it.each(each(OWN))('%s has seats, stands and poles that stand clear of each other and of the steps', (_, { plan }) => {
    const ways = waysOf(plan), { places } = ways, bad: string[] = [];
    places.forEach((p, i) => {
      places.forEach((o, j) => { if (j < i && Math.hypot(o.x - p.x, o.z - p.z) < 0.4) bad.push(`${i} and ${j}`); });
      if (!p.seat && Math.abs(p.x) - 0.14 < 0.2 && p.z > 3 && p.z < plan.length - 3) bad.push(`${i} blocks the aisle`);
      const s = plan.sections.findIndex((q) => p.z > q.from - 0.6 && p.z < q.to + 0.6); if (s < 0) bad.push(`${i} is nowhere`);
      if (p.seat) for (const d of plan.doors) if (opens(d, p.x) && Math.abs(d.d - p.z) < d.leaf + 0.28 && Math.abs(p.x) > 0.4) bad.push(`${i} in the door at ${d.d}`);
      for (const b of plan.blocks) if (Math.abs(b.x - p.x) < b.wide / 2 && Math.abs(b.d - p.z) < b.long / 2) bad.push(`${i} in a wall`);
    });
    expect(bad).toEqual([]);
    expect(ways.seated).toBeGreaterThan(64); expect(new Set(ways.ends).size).toBe(places.length);
    if (!plan.oneWay) expect(ways.other.every((o) => o >= 0)).toBe(true);
  });

  it('SL79 has single seats on the left behind the cab, and open floor with seats that tip up across from its middle doors', () => {
    const { plan } = KINDS.sl79, back = (s: (typeof plan.seats)[number]) => plan.sections[s.section].centre + s.z, rows = (side: number, a: number, b: number) => { const m = new Map<number, (typeof plan.seats)[number][]>(); for (const s of plan.seats) if (s.x * side > 0 && !s.tip && back(s) > a && back(s) < b) m.set(s.z, [...(m.get(s.z) ?? []), s]); return [...m.values()]; };
    const [, second, third] = plan.doors;
    // Up to the second door: one seat a row on the left, two on the right, and all look ahead.
    const left = rows(-1, plan.cab, second.d - 1), right = rows(1, plan.cab - 1, second.d - 1);
    expect(left.length).toBeGreaterThanOrEqual(3); expect(left.every((r) => r.length === 1 && r[0].facing < 0)).toBe(true);
    expect(right).toHaveLength(4); expect(right.every((r) => r.length === 2 && r[0].facing < 0)).toBe(true);
    // Behind it always two, but for the bench at the very back.
    expect([...rows(-1, second.d + 1, 20.5), ...rows(1, second.d + 1, 20.5)].every((r) => r.length === 2)).toBe(true);
    for (const d of [second, third]) {
      const tips = plan.seats.filter((s) => s.tip && Math.abs(back(s) - d.d) < 1.2); expect(tips).toHaveLength(4); expect(tips.every((s) => s.x < -0.9)).toBe(true);
      expect(rows(-1, d.d - 0.8, d.d + 0.8)).toEqual([]);
    }
    // Whoever sits on one looks across the car, with their back to the window, and gets there from the aisle.
    const ways = waysOf(plan); plan.seats.forEach((s, i) => { const p = ways.places[i]; if (s.tip) { expect(p.yaw).toBeCloseTo(-Math.PI / 2, 9); expect(p.across).toBeGreaterThan(p.x + 0.3); expect(p.z).toBeCloseTo(back(s), 9); } else expect(p.across).toBeUndefined(); });
    const cabin = new Cabin(() => 0.5, ways); cabin.fill(ways.seated); expect(cabin.riders).toHaveLength(ways.seated); expect(plan.seats.every((_, i) => cabin.sits(i))).toBe(true);
  });

  it('SL79 has its doors on the right only, and the SL95 the same on both sides when it is turned round', () => {
    expect(KINDS.sl79.plan.doors.filter((d) => opens(d, -1))).toEqual([]);
    expect(KINDS.sl79.plan.doors.filter((d) => opens(d, 1))).toHaveLength(4);
    const { doors, length } = KINDS.sl95.plan, at = (side: number) => doors.filter((d) => opens(d, side)).map((d) => d.d);
    expect(at(1)).toHaveLength(4);
    at(-1).map((d) => length - d).reverse().forEach((d, i) => expect(d).toBeCloseTo(at(1)[i], 9));
  });

  it.each(each(OWN))('%s can do in its cab whatever the SL18 can', (_, k) => {
    const desk = DESKS[k.kind], has = new Set([...desk.items.map((c) => c.action), ...desk.sticks.flatMap((c) => c.ways.map((w) => w.action)), 'notch', 'Space', 'KeyX']);
    // Doors have a button to open and one to close. Faults, screens and the passengers' emergency handles are only the newer one's.
    const own = /^cab:(frontLeft|frontRight|override|side|heater|bypass|tcu|aps|hvac|traction|brake|stop|dsd|view|call|tetra|times|pedal|turn)$/;
    const missing = [...CONTROLS, ...ZONES].map((c) => c.action).filter((a) => !own.test(a) && a !== 'KeyD' && !has.has(a) && !(a === 'doors:left' && k.plan.oneWay));
    expect(missing).toEqual([]);
    expect(has.has('cab:turn:left') && has.has('cab:turn:right')).toBe(true);
    const ids = [...desk.items, ...desk.sticks].map((c) => c.id); expect(new Set(ids).size).toBe(ids.length);
    // The pictures of the buttons fit on the page, below the panels, and no panel lies over another there.
    expect(CAPS.y + Math.ceil((printed(desk).length * 2) / Math.floor(PAGE[0] / CAPS.size)) * CAPS.size).toBeLessThanOrEqual(PAGE[1]);
    const art = Object.values(desk.faces).map((f) => f.art);
    for (const [i, [x, y, w, h]] of art.entries()) { expect(x + w).toBeLessThanOrEqual(PAGE[0]); expect(y + h).toBeLessThanOrEqual(CAPS.y); for (const [X, Y, W, H] of art.slice(i + 1)) expect(x < X + W && X < x + w && y < Y + H && Y < y + h).toBe(false); }
  });

  it('sound different from each other, and hum louder at work', () => {
    const said = ALL.map((k) => voiceOf(k.drive)); expect(new Set(said).size).toBe(4);
    expect(new Set(said.map((v) => v.roll.name)).size).toBe(4); // each with a recording of its own
    const loud = (v: typeof said[number], s: number, work: number) => v.tones(s, work).reduce((n, [, l]) => n + l, 0);
    for (const v of said) {
      for (let s = 0; s < 25; s += 0.5) for (const w of [-1, 0, 1]) for (const [f, g] of v.tones(s, w)) { expect(f).toBeGreaterThanOrEqual(0); expect(f).toBeLessThan(8000); expect(g).toBeGreaterThanOrEqual(0); expect(g).toBeLessThan(0.05); }
      for (let s = 0.5; s < 25; s += 0.5) { const [f] = [...v.tones(s, 1)].sort((a, b) => b[1] - a[1])[0]; expect(f).toBeGreaterThan(50); expect(f).toBeLessThan(2500); } // the strongest
      for (const s of [2, 8, 14]) { expect(loud(v, s, 1)).toBeGreaterThan(loud(v, s, 0) * 1.4); expect(loud(v, s, -1)).toBeGreaterThan(loud(v, s, 0) * 1.4); }
      expect(loud(v, 0, 0)).toBe(0);
    }
  });

  it('ring, beep and stop each in their own way, the SL18 as measured from its family', () => {
    const sl18 = voiceOf(TRAM), older = [KINDS.sl79.drive, KINDS.sl95.drive].map(voiceOf);
    // The strongest tone of the Urbos bell is the lowest, and the second is a pair that throbs.
    expect(sl18.bell.partials[0][0]).toBeCloseTo(591, -1); expect(Math.max(...sl18.bell.partials.map(([, l]) => l))).toBe(sl18.bell.partials[0][1]);
    expect(sl18.bell.partials.some(([f], i) => sl18.bell.partials.some(([g], j) => i !== j && Math.abs(f - g) > 5 && Math.abs(f - g) < 30))).toBe(true);
    for (const v of [sl18, ...older]) {
      for (const [f, l, d] of v.bell.partials) { expect(f).toBeGreaterThan(200); expect(l).toBeGreaterThan(0); expect(d).toBeGreaterThan(0.2); expect(d).toBeLessThan(6); }
      for (const b of [v.beeps.open, v.beeps.close]) expect(b.on).toBeLessThan(b.every);
      expect(v.beeps.close.every).toBeLessThan(v.beeps.open.every); // a hurry when they shut
    }
    expect(sl18.bell).not.toEqual(older[0].bell); expect(sl18.beeps).not.toEqual(older[0].beeps);
    expect(sl18.stop.hiss).toBe(0); for (const v of older) expect(v.stop.hiss).toBeGreaterThan(0);
  });

  it('mixes old and new trams on the lines as they were, the same trip always with the same type', () => {
    const trips = Array.from({ length: 200 }, (_, i) => ({ line: ['11', '12', '13', '17', '18', '19'][i % 6], key: `k${i}` })), types = trips.map(oldTimes);
    expect(types).toEqual(trips.map(oldTimes));
    const share = types.filter((t) => t === TRAM).length / 200; expect(share).toBeGreaterThan(0.35); expect(share).toBeLessThan(0.65);
    trips.forEach((t, i) => { if (types[i] !== TRAM) expect(types[i]).toBe(['13', '17', '18'].includes(t.line) ? KINDS.sl95.drive : KINDS.sl79.drive); });
  });
});

describe.skipIf(!hasMap)('doors at the platforms', () => {
  const net = hasMap ? loadMap().data : undefined!;
  it.each(each(OLD))('%s stands with every door at the platform at every stop where the SL18 does', (_, { plan }) => {
    const tram = layout(net).filter((q) => !net.edges[q.site.edge].third); // the metro's island platforms are on the left, where the old trams have no doors
    const short = (p: typeof plan) => tram.flatMap((platform) => { const { s, from, to, dir } = platform.site; return p.doors.filter((d) => opens(d, platform.site.side)).filter((d) => { const at = s - dir * d.d; return at - d.leaf < from - 0.01 || at + d.leaf > to + 0.01; }).map((d) => `${platform.site.name} ${platform.site.id}: ${d.d}`); });
    const none = tram.filter((q) => !plan.doors.some((d) => opens(d, q.site.side))).map((q) => `${q.site.name} ${net.edges[q.site.edge].next[q.site.dir === 1 ? 'a' : 'b'].length}`);
    // On the way out from the two tracks that end at buffers, the platform is on the left; the menu lets an SL79 begin at the next stop (menu.test.ts).
    expect(none).toEqual(plan.oneWay ? ['Bekkestua 0', 'Bekkestua 0'] : []); expect(short(plan).length).toBeLessThanOrEqual(short(SL18).length);
  });
});

describe.skipIf(!hasMap)('platforms in bends', () => {
  it.each(each(ALL))('%s passes every platform on every line without its sides reaching in over it, but for a corner here and there', (_, { plan, model, drive }) => {
    const net = loadMap(), grid = new Map<number, { x: number; z: number; tx: number; tz: number; nx: number; nz: number; e: number; w: number; name: string }[]>(), key = (x: number, z: number) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
    // The metro's platforms lie under the lines or away from them.
    for (const p of layout(net.data).filter((q) => !net.data.edges[q.site.edge].third)) for (const q of p.runs.flat()) { const k = key(q.x, q.z), list = grid.get(k) ?? grid.set(k, []).get(k)!; list.push({ ...q, name: `${p.site.name} ${p.site.id}` }); }
    /** How far out the skirt is, every quarter of a metre along each section. */
    const skirt = model().parts.map(({ paint, turned }) => { const m = new Map<number, number>(), a = paint.attributes.position, t = turned ? -1 : 1; for (let j = 0; j < a.count; j++) if (a.getY(j) < 0.95 && a.getY(j) > 0.2) { const z = Math.round(a.getZ(j) * t * 4) / 4; m.set(z, Math.max(m.get(z) ?? 0, Math.abs(a.getX(j)))); } return m; });
    const over = new Map<string, number>(), lies = frames(plan);
    for (const l of net.data.lines) for (const dir of [0, 1] as const) {
      const { path } = new Service(net, { kind: 'line', line: l.id, dir }, 'clear', () => 0.5, drive);
      for (let at = plan.length; at < path.end; at += 1) {
        lay((b) => path.pose(at - b), lies, plan);
        lies.forEach((f, i) => { const sin = Math.sin(f.yaw), cos = Math.cos(f.yaw); for (const [z, x] of skirt[i]) for (const e of [1, -1]) {
          const px = f.x + cos * e * x + sin * z, pz = f.z - sin * e * x + cos * z;
          for (const q of grid.get(key(px, pz)) ?? []) { const dx = px - q.x, dz = pz - q.z, out = dx * q.nx + dz * q.nz - q.e; if (Math.abs(dx * q.tx + dz * q.tz) < 0.6 && out > 0.01 && out < q.w - q.e) over.set(q.name, Math.max(over.get(q.name) ?? 0, out)); }
        } });
      }
    }
    expect([...over].filter(([, by]) => by > 0.08)).toEqual([]); expect(over.size).toBeLessThan(5);
  });
});

it.each(each(OLD))('%s has its arm on its own roof, with the head under the wire', (_, { arm, plan }) => {
  const section = new THREE.Group(), p = new Pantograph(section, new THREE.MeshBasicMaterial(), arm), v = new THREE.Vector3(), n = p.mesh.geometry.attributes.position.count;
  p.follow({ pose: (s) => ({ x: 9e4 + s, y: 0, z: 9e4, dx: 1, dz: 0 }) }, 0); section.updateMatrixWorld(true); p.mesh.skeleton.update();
  let high = -9, low = 9, from = 9, to = -9; for (let i = 0; i < n; i++) { p.mesh.getVertexPosition(i, v); high = Math.max(high, v.y); low = Math.min(low, v.y); from = Math.min(from, v.z); to = Math.max(to, v.z); }
  expect(high).toBeCloseTo(TOP + 0.0175, 2); expect(low).toBeGreaterThan(3.2); expect(low).toBeLessThan(3.7);
  const { centre, from: a, to: b } = plan.sections[0]; expect(from + centre).toBeGreaterThan(a); expect(to + centre).toBeLessThan(b);
});

describe('driving them', () => {
  const flat: RailView = { pose: (s) => ({ x: 0, y: 0, z: -s, dx: 0, dz: -1 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 99, limitOver: () => 99, nextLimit: () => undefined, end: 1e9 };
  const run = (t: Tram, until: () => boolean, max = 300) => { let s = 0; for (; !until() && s < max; s += 1 / 60) t.step(1 / 60); return s; };
  it.each(each(OLD))('%s picks up, keeps its top speed, and stops', (_, { drive }) => {
    const t = new Tram(flat, 'clear', drive); t.passengers = 60; t.setNotch(5);
    const to50 = run(t, () => t.kmh >= 50); expect(to50).toBeGreaterThan(8); expect(to50).toBeLessThan(18);
    run(t, () => false, 60); expect(t.kmh).toBeGreaterThan(76); expect(t.kmh).toBeLessThan(82);
    const from = t.s, v = t.v; t.setNotch(-5); run(t, () => t.v === 0); expect(t.s - from).toBeLessThan((v * v) / (2 * 1.35)); expect(t.s - from).toBeGreaterThan((v * v) / (2 * 2));
    t.setNotch(5); run(t, () => t.kmh >= 50); const there = t.s; t.emergency = true; run(t, () => t.v === 0); expect(t.s - there).toBeLessThan(48);
    t.emergency = false; t.setNotch(5); t.boost = true; run(t, () => t.kmh > 150, 20); expect(t.kmh).toBeGreaterThan(150); t.boost = false; t.superbrake = true; const x = t.s; run(t, () => t.v === 0, 20); expect(t.s - x).toBeLessThan(70);
  });
  it('the SL95, with a motor on every axle, pulls away better in snow than the SL79', () => {
    const [a, b] = OLD.map(({ drive }) => { const t = new Tram(flat, 'snow', drive); t.setNotch(5); run(t, () => false, 10); return t.v; });
    expect(a).toBeGreaterThan(b);
  });
});

describe('the desk', () => {
  beforeAll(() => {
    const pen: object = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => pen), set: () => true });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen, width: 1, height: 1 }) });
  });
  afterAll(() => vi.unstubAllGlobals());
  it.each(each(OWN))('of %s: everything can be pointed at from the seat, and nothing is in front of anything else', (_, k) => {
    const desk = k.desk!(new THREE.MeshBasicMaterial()) as unknown as { group: THREE.Group; frames: THREE.Matrix4[]; zones: { action: string; m: THREE.Matrix4 }[]; plan: { items: { action: string }[] }; pick(r: THREE.Ray): { action: string } | undefined };
    const eye = new THREE.Vector3(0, 2.2, 0), at = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m), pick = (to: THREE.Vector3) => desk.pick(new THREE.Ray(eye, to.sub(eye).normalize()))?.action;
    const wrong = [...desk.plan.items.map((c, i) => [c.action, pick(at(desk.frames[i].clone().invert()))]), ...desk.zones.map((z) => [z.action, pick(at(z.m))])].filter(([a, b]) => a !== b);
    expect(wrong).toEqual([]);
  });
  it('of the SL18: everything can be pointed at from the seat too, and no panel is nearer than an arm half bent', () => {
    const desk = new CabControls(new THREE.MeshBasicMaterial()), eye = new THREE.Vector3(0, 2.2, 0), at = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m), pick = (to: THREE.Vector3) => desk.pick(new THREE.Ray(eye, to.sub(eye).normalize()))?.action;
    const wrong = [...CONTROLS.filter((c) => c.kind !== 'stick').map((c) => [c.action, pick(at(spot(FACES[c.face], c.u, c.v)))]), ...ZONES.map((z) => [z.action, pick(at(z.m))])].filter(([a, b]) => a !== b);
    expect(wrong).toEqual([]);
    for (const [name, f] of Object.entries(FACES)) expect(at(f.m).distanceTo(eye), name).toBeGreaterThan(0.7);
  });
});

describe('the panels', () => {
  /** How far a spot is from the edge of an outline, in metres: less than nothing outside it. */
  const inside = (l: readonly (readonly [number, number])[], x: number, y: number): number => {
    let far = Infinity, within = false;
    l.forEach(([ax, ay], i) => {
      const [bx, by] = l[(i + 1) % l.length], ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)));
      far = Math.min(far, Math.hypot(x - ax - ux * t, y - ay - uy * t)); if (ay > y !== by > y && x < ax + (ux * (y - ay)) / uy) within = !within;
    });
    return within ? far : -far;
  };
  it('of the SL18 hold their screens with the frames round them, and their buttons', () => {
    const on = { hmi: ['centre', 0.014], dial: ['centre', 0.0045], times: ['right', 0.009], tetra: ['radio', 0.01] } as const;
    for (const [name, [face, frame]] of Object.entries(on)) {
      const f = FACES[face], s = SCREENS[name as keyof typeof on], to = f.m.clone().invert().multiply(s.m), outline = f.outline.map(([u, v]) => [u * f.w, v * f.h] as const);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = new THREE.Vector3(a * (s.w / 2 + frame), b * (s.h / 2 + frame), 0).applyMatrix4(to); expect(inside(outline, p.x + f.w / 2, f.h / 2 - p.y), `${name} ${a} ${b}`).toBeGreaterThan(name === 'dial' ? 0.012 : 0.005); } // the dial is in a rounded corner
    }
    const f = FACES.centre, dial = SCREENS.dial, d = new THREE.Vector3().setFromMatrixPosition(f.m.clone().invert().multiply(dial.m)), x = d.x + f.w / 2, y = f.h / 2 - d.y;
    for (const c of CONTROLS) if (c.face === 'centre') expect(Math.max(Math.abs(c.u * f.w - x), Math.abs(c.v * f.h - y)) - dial.w / 2 - 0.0045 - RADIUS, c.id).toBeGreaterThan(0);
  });
  it.each([['SL79', SL79_DESK], ['SL95', SL95_DESK], ['MX3000', MX3000_DESK]] as const)('of the %s hold their instruments', (_, d: DeskPlan) => {
    for (const g of d.gauges) { const f = d.faces[g.face]; expect(Math.min(g.u, 1 - g.u) * f.w - g.w / 2, `${g.show} ${g.look}`).toBeGreaterThan(0.004); expect(Math.min(g.v, 1 - g.v) * f.h - g.h / 2, `${g.show} ${g.look}`).toBeGreaterThan(0.004); }
  });
  it('of the SL95 have the round speedometer and the screen of stops side by side on the middle panel, inside the cab', () => {
    const d = SL95_DESK, f = d.faces.middle, speed = d.gauges.find((g) => g.show === 'speed')!, s = d.added!;
    expect([speed.face, speed.look, speed.round, speed.w]).toEqual(['middle', 'dial', true, speed.h]);
    // The screen lies flat on the panel, frame and all, to the right of the dial and clear of it.
    const on = f.m.clone().invert().multiply(s.m), mid = new THREE.Vector3().setFromMatrixPosition(on), normal = new THREE.Vector3(0, 0, 1).transformDirection(on);
    expect(normal.z).toBeCloseTo(1, 6);
    for (const a of [-1, 1]) { expect(f.w / 2 - Math.abs(mid.x + (a * (s.w + 0.03)) / 2)).toBeGreaterThan(0); expect(f.h / 2 - Math.abs(mid.y + (a * (s.h + 0.03)) / 2)).toBeGreaterThan(0); }
    expect(mid.x - (s.w + 0.03) / 2 - ((speed.u - 0.5) * f.w + speed.w / 2)).toBeGreaterThan(0.05);
    expect(s.w / s.h).toBeCloseTo(1.6, 2); // as wide as the picture of the stops
    // Every corner of every panel is within the body, ahead of the seat and above the floor.
    for (const [name, p] of Object.entries(d.faces)) for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const v = new THREE.Vector3((a * p.w) / 2, (b * p.h) / 2, 0).applyMatrix4(p.m);
      expect(past(d, v), name).toBeLessThan(0); expect(v.y, name).toBeGreaterThan(d.floor); expect(v.z, name).toBeLessThan(0.3);
    }
  });
});

describe('walking aboard', () => {
  const R = 18, TRACKS: Record<string, (back: number) => Pose> = { straight: (b) => ({ x: 5, y: 2, z: b, dx: 0, dz: -1 }), curve: (b) => { const a = b / R; return { x: R * Math.cos(a), y: 2, z: R * Math.sin(a), dx: Math.sin(a), dz: -Math.cos(a) }; }, hill: (b) => ({ x: 5, y: 20 - b * 0.08, z: b, dx: 0, dz: -1 }) };
  const open = { height: (_x: number, z: number, y: number) => (y > 5 ? 19.98 - z * 0.08 : 1.98), touch: () => undefined }, go = { ahead: 1, side: 0, run: false };
  const aboard = ({ plan }: TramKind, track: string, side: 1 | -1 = 1, gap = 0) => { const tram = new Aboard(plan), w = new Walker(open); w.tram = tram; tram.stand(TRACKS[track], side, gap); tram.rise(w); return { tram, w }; };

  it.each(each(OWN))('%s: one goes all the way to the back and to the front again', (_, k) => {
    for (const track of Object.keys(TRACKS)) {
      const { tram, w } = aboard(k, track); let was = { x: w.x, y: w.y, z: w.z };
      for (const [turn, done] of [[Math.PI, () => tram.back > k.plan.length - (k.plan.oneWay ? 1.1 : k.plan.cab + 0.5)], [0, () => tram.back < k.plan.cab + 0.6]] as const) {
        for (let t = 0; t < 40 && !done(); t += 0.05) { w.yaw = tram.at(tram.x, tram.back).yaw + turn; w.step(0.05, go); expect(Math.hypot(w.x - was.x, w.y - was.y, w.z - was.z)).toBeLessThan(0.2); was = { x: w.x, y: w.y, z: w.z }; }
        expect(done(), `${track} stuck ${tram.x.toFixed(2)} ${tram.back.toFixed(2)}`).toBe(true);
      }
      expect(tram.atCab(w)).toBe(true);
    }
  });
  it.each(each(OWN))('%s has only one room', (_, k) => {
    const { tram } = aboard(k, 'straight'), step = 0.02, key = (i: number, j: number) => i * 100000 + j, seen = new Set<number>(), todo: [number, number][] = [[Math.round(tram.x / step), Math.round(tram.back / step)]];
    while (todo.length) { const [i, j] = todo.pop()!; if (seen.has(key(i, j)) || !tram.free(i * step, j * step)) continue; seen.add(key(i, j)); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    const lost: string[] = [];
    for (let i = -60; i <= 60; i++) for (let j = 0; j < 1700; j++) if (tram.free(i * step, j * step) && !seen.has(key(i, j))) lost.push(`${(i * step).toFixed(2)} ${(j * step).toFixed(2)}`);
    expect(lost).toEqual([]);
  });
  it.each(each(OWN))('%s lets one out and in by every door that opens, and by no other', (_, k) => {
    const { plan } = k;
    for (const track of Object.keys(TRACKS)) for (const side of [1, -1] as const) plan.doors.forEach((d, index) => {
      const { tram, w } = aboard(k, track, side, 1);
      if (!opens(d, side)) { tram.enter(w, side * plan.inside, d.d, (-side * Math.PI) / 2); for (let t = 0; t < 2; t += 0.05) w.step(0.05, go); expect(tram.inside, `${track} ${side} ${index} shut`).toBe(true); return; }
      tram.climb(w, { index, side, away: 0 });
      let was = { x: w.x, y: w.y, z: w.z };
      const on = (seconds: number) => { for (let t = 0; t < seconds; t += 0.05) { w.step(0.05, go); expect(Math.hypot(w.x - was.x, w.z - was.z)).toBeLessThan(0.15); expect(Math.abs(w.y - was.y)).toBeLessThan(0.35); was = { x: w.x, y: w.y, z: w.z }; } };
      w.yaw += Math.PI; on(1.5); expect(tram.inside, `${track} ${side} ${index}`).toBe(false);
      w.yaw += Math.PI; on(1.5); expect(tram.inside, `${track} ${side} ${index} back`).toBe(true); expect(Math.abs(tram.x)).toBeLessThan(plan.half);
    });
  });
  it.each(each(OWN))('%s keeps one out of the seats, however one wanders about', (_, k) => {
    let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, { plan } = k, { tram, w } = aboard(k, 'curve');
    for (let i = 0; i < 1500; i++) {
      w.yaw = random() * 7; const c = { ahead: 1, side: Math.floor(random() * 3) - 1, run: random() < 0.4 };
      for (let t = 0; t < 1 + random() * 2; t += 0.05) {
        w.step(0.05, c); expect(tram.inside).toBe(true);
        const s = plan.seats.find((q) => Math.abs(tram.x - q.x) < SEAT_HALF + SLIM - 1e-6 && Math.abs(tram.back - plan.sections[q.section].centre - q.z) < 0.2 + SLIM); if (s) throw new Error(`in a seat at ${tram.x.toFixed(2)} ${tram.back.toFixed(2)}`);
        expect(Math.abs(tram.x)).toBeLessThan(plan.half - 0.1);
      }
    }
  }, 20_000);
});

describe('their passengers', () => {
  const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  it.each(each(OWN))('%s: come and go at 30 stops, through open doors only, round the seats and into places of their own', (_, { plan }) => {
    const ways = waysOf(plan), random = dice(11), cabin = new Cabin(random, ways), faults = new Set<string>(); let gap = 0, off = 0;
    const floorX = plan.half, seatIn = (r: Rider) => plan.seats.some((s) => Math.abs(s.x - r.x) < SEAT_HALF + 0.09 && Math.abs(plan.sections[s.section].centre + s.z - r.z) < 0.3), wallIn = (r: Rider) => plan.blocks.some((b) => Math.abs(b.x - r.x) < b.wide / 2 + 0.05 && Math.abs(b.d - r.z) < b.long / 2 + 0.05);
    cabin.onOff = (r) => { off++; if (Math.abs(r.x) < OUTSIDE - 0.05 || Math.sign(r.x) !== cabin.side) faults.add(`gone at ${r.x.toFixed(2)}`); };
    const run = (seconds: number, open: boolean, each = () => {}) => { for (let t = 0; t < seconds; t += 0.05) {
      gap = Math.max(0, Math.min(1, gap + (open ? 0.05 : -0.05) / 3)); each(); const before = new Map(cabin.riders.map((r) => [r, r.x])); cabin.step(0.05, gap);
      for (const r of cabin.riders) {
        const was = before.get(r); if (was !== undefined && Math.abs(was) < floorX !== Math.abs(r.x) < floorX && (gap < 0.6 || Math.sign(r.x) !== cabin.side || !plan.doors.some((d) => opens(d, cabin.side) && Math.abs(d.d - r.z) < d.leaf))) faults.add(`through the wall at ${r.z.toFixed(1)}`);
        if (!r.sit && r.state !== 'there' && seatIn(r) && !ways.places.some((p) => p.seat && Math.hypot(p.x - r.x, p.front - r.z) < 0.5)) faults.add(`in a seat at ${r.x.toFixed(2)} ${r.z.toFixed(2)}`);
        if (!r.sit && wallIn(r)) faults.add(`in a wall at ${r.x.toFixed(2)} ${r.z.toFixed(2)}`);
      }
    } };
    let on = 25; cabin.fill(on);
    for (let i = 0; i < 30; i++) {
      cabin.side = plan.oneWay || random() < 0.5 ? 1 : -1;
      const leave = Math.round(on * 0.25), come = Math.floor(random() * 18); cabin.ready(leave); run(4, false); on += come - leave; cabin.exchange(come, on);
      let queue = come, since = 1;
      run(6 + (come + leave) * 0.3, true, () => { since += 0.05; plan.doors.forEach((d, door) => { if (opens(d, cabin.side) && queue && since > 0.3 && gap >= PASS && cabin.passable() && !cabin.busy(door)) { since = 0; queue--; const p = ways.doorstep(door, cabin.side, random() < 0.5 ? 1 : -1); cabin.enter(door, 1, p.x, p.z, 0); } }); });
      run(3.2, false); cabin.due = 0; run(14, false); cabin.settle(on);
      expect(cabin.riders.length).toBe(on);
    }
    expect([...faults]).toEqual([]); expect(off).toBeGreaterThan(80);
    cabin.turn(); run(2, false); expect(cabin.riders.length).toBe(on);
  }, 30_000);
});
