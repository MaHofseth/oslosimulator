import { describe, expect, it } from 'vitest';
import { DOOR_MODES, DoorSwitch, LINGER, PRESS, SL79_DOORS, switchFor } from '../src/sim/doors';
import { SL79, SL95 } from '../src/sim/drives';
import { Service } from '../src/sim/service';
import { TRAM } from '../src/sim/tram';
import { WAYS } from '../src/vehicle/old/desk';
import { Cabin } from '../src/vehicle/riders/plan';
import { DESK } from '../src/vehicle/sl79/desk';
import { SL79 as SL79_PLAN } from '../src/vehicle/sl79/plan';
import { hasMap, loadMap } from './sim-shared';

const DOORS = [0, 1, 2, 3];

describe('the door switch of the SL79', () => {
  it('has three positions, up, middle and down, on the stick right of the speedometer, and only the SL79 has one', () => {
    expect(DOOR_MODES).toEqual(['off', 'asked', 'all']);
    expect(SL79_DOORS).toBe(SL79_PLAN.doors.length);
    expect(switchFor(SL79)?.mode).toBe('asked'); // where it stands in service
    expect([switchFor(SL95), switchFor(TRAM)]).toEqual([undefined, undefined]);
    const stick = DESK.sticks.find((s) => s.keeps === 'doors')!;
    expect([stick.u, stick.v, stick.ways]).toEqual([0.664, 0.55, WAYS.doors]);
    expect(stick.ways.map((w) => w.action)).toEqual(DOOR_MODES.map((m) => `doors:mode:${m}`));
    expect(stick.ways.map((w) => w.label.split(':')[0])).toEqual(['Dørvelger opp', 'Dørvelger midt', 'Dørvelger ned']);
    // The points are still set from the cab, by two buttons marked as not on the real tram, and by the arrow keys.
    const points = DESK.items.filter((k) => k.action === 'ArrowLeft' || k.action === 'ArrowRight');
    expect(points.map((k) => [k.face, k.label.endsWith('Not on the real tram')])).toEqual([['extra', true], ['extra', true]]);
  });

  it('opens nothing when up, only the doors somebody asks for in the middle, and every door when down', () => {
    const sw = new DoorSwitch(4);
    // Two people: two doors, from the one picked; each takes a second there.
    expect(sw.ask(2, 1, () => 0.5)).toBe(PRESS + 1 + LINGER);
    expect(DOORS.map((i) => sw.open(i, true))).toEqual([false, false, true, true]);
    expect(sw.any(false)).toBe(false); // not before the driver has released them
    sw.step(1, true);
    expect(DOORS.map((i) => sw.open(i, true))).toEqual([false, false, true, true]);
    sw.step(PRESS + LINGER, true);
    expect(sw.any(true)).toBe(false); // and shut again by themselves, still released
    // Nine: every door, and the busiest of them sets how long the stop takes.
    expect(sw.ask(9, 1, () => 0)).toBe(PRESS + 3 + LINGER);
    expect(DOORS.every((i) => sw.open(i, true))).toBe(true);
    sw.mode = 'off';
    expect(sw.any(true)).toBe(false);
    sw.mode = 'all';
    sw.step(60, false); // closed: forgotten
    expect(DOORS.every((i) => sw.open(i, true))).toBe(true);
    // Somebody at a door keeps it open only in the middle position.
    sw.mode = 'asked'; sw.hold(1, 0.5);
    expect(DOORS.map((i) => sw.open(i, true))).toEqual([false, true, false, false]);
    sw.mode = 'off'; sw.hold(2);
    expect(sw.any(true)).toBe(false);
  });

  it('lets people through only the doors that are open', () => {
    const cabin = new Cabin(() => 0.5);
    cabin.step(0.1, 1, undefined, [0, 1, 0, 0]);
    expect([cabin.passable(0), cabin.passable(1), cabin.passable(2), cabin.passable()]).toEqual([false, true, false, true]);
  });
});

describe.skipIf(!hasMap)('the door switch at a stop', () => {
  const network = hasMap ? loadMap() : undefined!;
  const start = () => {
    const service = new Service(network, { kind: 'line', line: '12', dir: 0 }, 'clear', () => 0.5, SL79), notes: string[] = [];
    service.onNotice = (n) => notes.push(n.text);
    expect(service.atStop).toBe(true);
    return { service, notes, sw: service.tram.doorSwitch!, open: () => DOORS.filter((i) => service.tram.doorSwitch!.open(i, service.tram.doorsOpen)) };
  };
  const run = (service: Service, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 20) service.step(1 / 20); };

  it('up: no door opens, neither by the doors button nor by passengers, and open doors close', () => {
    const { service, notes, open } = start();
    service.setDoorMode('off');
    service.toggleDoors();
    expect([service.tram.doorsOpen, open(), service.boarding]).toEqual([false, [], 0]);
    expect(notes).toContain('The door switch is up: the doors are switched off');
    service.tram.doorSwitch!.hold(0); run(service, 2);
    expect(open()).toEqual([]);
    service.setDoorMode('asked'); service.toggleDoors();
    expect(service.tram.doorsOpen).toBe(true);
    service.setDoorMode('off');
    expect([service.tram.doorsOpen, open()]).toEqual([false, []]);
  });

  it('middle: only the doors with people at them open, boarding goes by the busiest, and they close by themselves', () => {
    const { service, sw, open } = start(), flow = { ...service.flow };
    service.toggleDoors();
    const people = service.flow.on - flow.on + service.flow.off - flow.off;
    expect(people).toBeGreaterThan(0);
    expect(open()).toHaveLength(Math.min(4, people));
    expect(service.boarding).toBeCloseTo(Math.max(...sw.calls), 6);
    expect(service.boarding).toBeCloseTo(PRESS + LINGER + Math.ceil(people / 4) * 4 * SL79.boardTime, 6);
    const first = open();
    run(service, service.boarding + 0.1);
    expect([service.tram.doorsOpen, service.boarding, open()]).toEqual([true, 0, []]); // released, but every door shut again
    expect(first.length).toBeGreaterThan(0);
  });

  it('middle: opening the doors again carries on with the boarding', () => {
    const { service, open, notes } = start();
    service.toggleDoors();
    run(service, 1);
    service.toggleDoors(); // early: some are left behind
    expect(notes.some((t) => t.startsWith('Doors closed early'))).toBe(true);
    run(service, 1);
    service.toggleDoors();
    expect(service.boarding).toBeGreaterThan(0);
    expect(open().length).toBeGreaterThan(0);
  });

  it('down: all doors open on the platform side', () => {
    const { service, open } = start();
    service.setDoorMode('all');
    expect([service.tram.doorsOpen, open()]).toEqual([true, DOORS]);
  });

  it('none opens while moving, whatever the switch says', () => {
    const { service, open, notes } = start();
    service.setDoorMode('all'); service.toggleDoors(); // closed again
    run(service, 4);
    service.tram.setNotch(3); run(service, 4);
    expect(service.tram.v).toBeGreaterThan(1);
    for (const mode of DOOR_MODES) {
      service.setDoorMode(mode); service.toggleDoors(); service.tram.doorSwitch!.hold(0);
      expect([mode, service.tram.doorsOpen, open()]).toEqual([mode, false, []]);
    }
    expect(notes).toContain('Stop before opening the doors');
  });
});
