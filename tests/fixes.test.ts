import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { MX3000 } from '../src/sim/drives';
import { MetroBlocks, metroBlocks } from '../src/sim/metroblocks';
import { Service } from '../src/sim/service';
import { Tram } from '../src/sim/tram';
import { toStop } from '../src/sim/travel';
import type { Mode, RailView } from '../src/sim/types';
import { Drivers, type TramView } from '../src/world/traffic/drivers';
import { hasMap, loadMap, toyNetwork } from './sim-shared';

// Mistakes that were in the game once, December 2026, so that they do not come back.
const toy = toyNetwork(), LINE: Mode = { kind: 'line', line: '1', dir: 0 }, FREE: Mode = { kind: 'free', depot: 'holtet' };
const until = (s: Service, done: () => boolean, max = 300) => { for (let t = 0; t < max && !done(); t += 1 / 60) s.step(1 / 60); expect(done()).toBe(true); };

describe('driving', () => {
  it('goes on by itself after the train protection has stopped it', () => {
    const s = new Service(toy, LINE, 'clear', () => 0.5);
    for (let t = 0; t < 40; t += 1 / 30) { autopilot(s); s.step(1 / 30); }
    s.tram.emergency = true; until(s, () => s.tram.v === 0);
    const at = s.tram.s; expect(s.tram.emergency).toBe(true);
    for (let t = 0; t < 40; t += 1 / 30) { autopilot(s); s.step(1 / 30); }
    expect(s.tram.s).toBeGreaterThan(at + 30);
  });
  it('comes to rest against the buffers without a bump at a crawl, but not at speed', () => {
    const track: RailView = { pose: (s) => ({ x: s, y: 0, z: 0, dx: 1, dz: 0 }), height: () => 0, grade: () => 0, curvature: () => 0, limit: () => 80, limitOver: () => 80, nextLimit: () => undefined, end: 100 };
    for (const [v, bump] of [[0.6, false], [4, true]] as const) {
      const tram = new Tram(track); tram.s = 99.995; tram.v = v; tram.setNotch(0); tram.step(1 / 60);
      expect([tram.s, tram.v]).toEqual([100, 0]); expect(Math.abs(tram.a) > 5).toBe(bump);
    }
  });
  it('holds no speed any more once it has left the tracks', () => {
    const s = new Service(toy, FREE, 'clear', () => 0.5);
    s.tram.v = 8; s.tram.setNotch(1); until(s, () => s.tram.cruise !== undefined, 5);
    s.derail({ pose: () => ({ x: 0, y: 0, z: 0, dx: 1, dz: 0 }) });
    expect([s.tram.notch, s.tram.cruise]).toEqual([0, undefined]);
  });
});

describe('the stops of a line', () => {
  it('take the bell for the stop it was rung for, and not for the next one', () => {
    const s = new Service(toy, LINE, 'clear', () => 0.5);
    s.toggleDoors(); until(s, () => s.boarding === 0); s.toggleDoors(); until(s, () => s.tram.doors === 0);
    let rung = 0; s.onStopRequest = () => { rung++; };
    s.tram.setNotch(5); until(s, () => s.tram.kmh > 28); s.tram.setNotch(1);
    until(s, () => s.stopRequested); const { name } = s.current!.site;
    until(s, () => s.current?.site.name !== name); s.step(1 / 60);
    expect(s.stopRequested).toBe(false);
    until(s, () => s.stopRequested); expect(rung).toBe(2);
  });
  it('are not over when one travels back from the last of them', () => {
    const s = new Service(toy, LINE, 'clear', () => 0.5);
    toStop(s, 2); s.toggleDoors(); expect(s.finished).toBe(true);
    toStop(s, 0); expect(s.finished).toBe(false);
    s.toggleDoors(); until(s, () => s.boarding === 0); s.toggleDoors();
    s.tram.setNotch(3); until(s, () => s.tram.s > 70);
  });
});

describe('cars', () => {
  const street = { w: 7, p: [0, 20, 400, 20] };
  const view = (from: number, dir: 1 | -1): TramView => ({ body: Array.from({ length: 20 }, (_, i) => ({ x: from - dir * i * 1.7, y: 0, z: 0 })), ahead: [], dx: dir, dz: 0, v: 0 });
  it('stay where they are when the driver only walks to the other cab', () => {
    const drivers = new Drivers({ height: () => 0, streets: () => [] } as never, () => 0.5), eye = { x: 100, z: 0 };
    drivers.step(0.02, eye, view(100, 1));
    drivers.movers.push({ kind: 'car', color: 0.5, x: 120, y: 0, z: 20, yaw: 0, pitch: 0, roll: 0, street, seg: 0, t: 120, dir: 1, side: 0, ex: 0, ez: 0, rx: 120, rz: 20, hx: 1, hz: 0, v: 0, turn: 0, wait: 0 } as never);
    drivers.step(0.02, { x: 68, z: 0 }, view(100 - 19 * 1.7, -1));
    expect(drivers.movers.length).toBe(1);
    drivers.step(0.02, { x: 900, z: 0 }, view(900, 1)); // somewhere else altogether
    expect(drivers.movers.length).toBe(0);
  });
});

describe.skipIf(!hasMap)('the metro', () => {
  it('does not put a train down in the face of one that has the signal there clear', () => {
    const network = loadMap(), { stops, edges } = network.data as NetworkData, blocks: MetroBlocks = metroBlocks(network);
    let tried = 0;
    for (const site of stops) {
      if (!edges[site.edge].third || tried >= 12) continue;
      const me = new Service(network, { kind: 'free', depot: network.data.depots[0].id, site: site.id }, 'clear', () => 0.5, MX3000);
      for (let i = 0; i < 90; i++) me.step(1 / 30);
      const signal = me.path.metro.find((m) => m.s > me.tram.s && m.s < me.tram.s + 300);
      if (!signal || blocks.seenBy(me, signal.index) !== 'clear') { blocks.watch([]); continue; }
      const [span] = blocks.signals[signal.index].spans, at = network.edge(span).length, dir = signalDir(span.edge);
      const other = new Service(network, { kind: 'free', depot: network.data.depots[0].id }, 'clear', () => 0.5, MX3000);
      other.relocate({ edge: span.edge, dir }, dir === 1 ? (span.from + span.to) / 2 : at - (span.from + span.to) / 2);
      expect(blocks.mayAppear(other), `${site.name} ${signal.index}`).toBe(false); tried++;
      blocks.watch([]);
      function signalDir(edge: number): 1 | -1 { return edges[edge].way === -1 ? -1 : 1; }
    }
    expect(tried).toBeGreaterThan(5);
  });
});
