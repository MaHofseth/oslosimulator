import { describe, expect, it } from 'vitest';
import { Aboard, SLIM } from '../src/car/aboard';
import type { Ground } from '../src/car/physics';
import { Walker } from '../src/car/walker';
import type { Pose } from '../src/sim/types';
import { CAB_END, DOORS, FLOOR, HALF, K, POLES, RAIL, SEAT_HALF, SEATS, SECTIONS, TOTAL, WHEEL_BOX } from '../src/vehicle/plan';

const R = 18, GRADE = 0.08;
/** Tracks by metres behind the nose: straight, round the tightest bend there is, through an S, and up a hill. */
const TRACKS: Record<string, (back: number) => Pose> = {
  straight: (b) => ({ x: 5, y: 2, z: b, dx: 0, dz: -1 }),
  curve: (b) => { const a = b / R; return { x: R * Math.cos(a), y: 2, z: R * Math.sin(a), dx: Math.sin(a), dz: -Math.cos(a) }; },
  bend: (b) => { const a = Math.sin(b / 12) * 0.5; return { x: 12 * Math.cos(b / 12) * 0.5, y: 2, z: b, dx: Math.sin(a), dz: -Math.cos(a) }; },
  hill: (b) => ({ x: 5, y: 20 - b * GRADE, z: b, dx: 0, dz: -1 }),
};
const open: Ground = { height: (_x, z, y) => (y > 5 ? 19.98 - z * GRADE : 1.98), touch: () => undefined };
const go = { ahead: 1, side: 0, run: false }, run = { ...go, run: true }, still = { ...go, ahead: 0 };
function aboard(track: string, side: 1 | -1 = 1, gap = 0, ground = open) { const tram = new Aboard(), w = new Walker(ground); w.tram = tram; tram.stand(TRACKS[track], side, gap); tram.rise(w); return { tram, w }; }
/** Looks towards a place in the tram and walks there. */
function to(w: Walker, tram: Aboard, x: number, back: number, seconds = 30, c = go): boolean {
  for (let t = 0; t < seconds; t += 0.05) {
    if (Math.hypot(tram.x - x, tram.back - back) < 0.12) return true;
    w.yaw = tram.at(tram.x, tram.back).yaw + Math.atan2(tram.x - x, tram.back - back);
    w.step(0.05, c);
  }
  return false;
}
/** Deeper inside anything solid than the skin of a body would allow. */
function inside(x: number, back: number): string | undefined {
  for (const s of SEATS) if (Math.abs(x - s.x) < SEAT_HALF + SLIM - 1e-6 && Math.abs(back - SECTIONS[s.section].centre * K - s.z) < 0.2 + SLIM) return 'a seat';
  for (const s of SECTIONS) if (s.bogie && Math.abs(Math.abs(x) - WHEEL_BOX.x) < WHEEL_BOX.wide / 2 && Math.abs(back - s.centre * K) < WHEEL_BOX.long / 2) return 'a wheel box';
  for (const p of POLES) if (Math.hypot(p.x - x, p.d * K - back) < SLIM) return 'a pole';
  return back < CAB_END * K + SLIM || back > (TOTAL - CAB_END) * K - SLIM ? 'a cab' : undefined;
}

describe('walking in the tram', () => {
  for (const track of Object.keys(TRACKS)) it(`goes all the way to the back and to the front again: ${track}`, () => {
    const { tram, w } = aboard(track), last = (TOTAL - CAB_END) * K - 0.5;
    expect(tram.atCab(w)).toBe(false); // looking down the car
    let was = { x: w.x, y: w.y, z: w.z };
    // Simply holding the key down, always looking along the tram.
    for (const [turn, done] of [[Math.PI, () => tram.back > last], [0, () => tram.back < CAB_END * K + 0.5]] as const) {
      for (let t = 0; t < 30 && !done(); t += 0.05) {
        w.yaw = tram.at(tram.x, tram.back).yaw + turn; w.step(0.05, go);
        expect(Math.hypot(w.x - was.x, w.y - was.y, w.z - was.z)).toBeLessThan(0.2); // never jumps
        was = { x: w.x, y: w.y, z: w.z };
      }
      expect(done(), `stuck ${tram.x.toFixed(2)} ${tram.back.toFixed(2)}`).toBe(true);
    }
    expect(tram.atCab(w)).toBe(true);
    expect(w.y).toBeCloseTo(TRACKS[track](tram.back).y + RAIL + FLOOR, 1);
  });

  it('has only one room: from anywhere one can stand one can walk anywhere else', () => {
    const { tram } = aboard('straight'), step = 0.02, key = (i: number, j: number) => i * 100000 + j, seen = new Set<number>(), todo: [number, number][] = [[0, Math.round(tram.back / step)]];
    while (todo.length) { const [i, j] = todo.pop()!; if (seen.has(key(i, j)) || !tram.free(i * step, j * step)) continue; seen.add(key(i, j)); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    const lost: string[] = [];
    for (let i = -60; i <= 60; i++) for (let j = 0; j < 1700; j++) if (tram.free(i * step, j * step) && !seen.has(key(i, j))) lost.push(`${(i * step).toFixed(2)} ${(j * step).toFixed(2)}`);
    expect(lost).toEqual([]);
  });

  it('lets nobody out while the doors are shut, or on the other side', () => {
    for (const [side, gap] of [[1, 0], [1, 0.5], [-1, 1]] as const) for (const track of ['straight', 'curve']) {
      const { tram, w } = aboard(track, side, gap);
      for (const d of DOORS) { tram.enter(w, 0.6, Math.max(2.8, Math.min(TOTAL - 2.8, d.d)) * K, -Math.PI / 2); for (let t = 0; t < 2; t += 0.1) w.step(0.1, run); expect(tram.inside).toBe(true); expect(tram.x).toBeLessThan(HALF - SLIM); }
    }
  });

  it('lets one out and in by every open door, without a jump', () => {
    for (const track of Object.keys(TRACKS)) for (const side of [1, -1] as const) DOORS.forEach((_, index) => {
      const { tram, w } = aboard(track, side, 1);
      tram.climb(w, { index, side, away: 0 });
      let was = { x: w.x, y: w.y, z: w.z };
      const on = (seconds: number) => { for (let t = 0; t < seconds; t += 0.05) { w.step(0.05, go); expect(Math.hypot(w.x - was.x, w.z - was.z)).toBeLessThan(0.15); expect(Math.abs(w.y - was.y)).toBeLessThan(0.3); was = { x: w.x, y: w.y, z: w.z }; } };
      w.yaw += Math.PI; on(1.5);
      expect(tram.inside, `${track} ${side} ${index}`).toBe(false);
      if (track !== 'hill') expect(w.y).toBeCloseTo(1.98, 1);
      w.yaw += Math.PI; on(1.5);
      expect(tram.inside, `${track} ${side} ${index} back`).toBe(true);
      expect(Math.abs(tram.x)).toBeLessThan(HALF);
      expect(tram.door(w).index).toBe(index);
    });
  });

  it('walks past an open door outside without being drawn in', () => {
    const { tram, w } = aboard('straight', 1, 1);
    tram.inside = false; w.place(5 + 1.615, 1.98, 14, 0);
    for (let t = 0; t < 5; t += 0.05) { w.step(0.05, go); expect(tram.inside).toBe(false); }
  });

  it('leaves one in or out when the doors close in the doorway, never in between', () => {
    for (let x = 1.02; x < 1.66; x += 0.04) for (const room of [true, false]) {
      const { tram, w } = aboard('curve', 1, 1, room ? open : { ...open, touch: () => ({ nx: 1, nz: 0, depth: 0.1 }) });
      tram.enter(w, x, DOORS[1].d * K, 0);
      for (let t = 0; t < 3; t += 0.05) { tram.ride(w, TRACKS.curve, 1, false, 0.05); w.step(0.05, still); }
      if (tram.inside) expect(tram.x).toBeLessThanOrEqual(1.001); else expect(Math.hypot(w.x - tram.at(0, DOORS[1].d * K).x, w.z - tram.at(0, DOORS[1].d * K).z)).toBeGreaterThan(1.6);
      expect(tram.inside).toBe(x < HALF || !room);
    }
  });

  it('goes along when the tram moves, and turns with it', () => {
    const { tram, w } = aboard('curve'); to(w, tram, 0, 11, 20);
    const { x, back } = tram, turn = w.yaw - tram.at(x, back).yaw;
    for (let s = 0; s <= 15; s += 0.25) { tram.ride(w, (b) => TRACKS.curve(b - s), 1, false, 0.05); w.step(0.05, still); }
    const now = tram.at(tram.x, tram.back);
    expect(tram.x).toBeCloseTo(x, 1); expect(tram.back).toBeCloseTo(back, 0);
    expect(Math.hypot(now.x - w.x, now.z - w.z)).toBeLessThan(1e-6);
    expect(Math.sin(w.yaw - now.yaw - turn)).toBeCloseTo(0, 5);
  });

  it('never ends up in a seat, in a wall or outside, however one wanders about, and never gets stuck', () => {
    let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const { tram, w } = aboard('bend'); let been = [Infinity, -Infinity];
    for (let i = 0; i < 4000; i++) {
      w.yaw = random() * 7; const c = { ahead: 1, side: Math.floor(random() * 3) - 1, run: random() < 0.4 }, dt = random() < 0.5 ? 0.016 : 0.1;
      for (let t = 0; t < 1 + random() * 2; t += dt) {
        w.step(dt, c);
        expect(tram.inside).toBe(true);
        const bad = inside(tram.x, tram.back); if (bad) throw new Error(`in ${bad} at ${tram.x.toFixed(3)} ${tram.back.toFixed(3)}`);
        expect(Math.abs(tram.x)).toBeLessThan(HALF - 0.3);
      }
      been = [Math.min(been[0], tram.back), Math.max(been[1], tram.back)];
      if (i % 500 === 499) { w.step(1, still); const x = tram.back > 17 ? 4 : 30; expect(to(w, tram, 0, x), `stuck at ${tram.x.toFixed(2)} ${tram.back.toFixed(2)}`).toBe(true); }
    }
    expect(been[1] - been[0]).toBeGreaterThan(20);
  }, 20_000);
});
