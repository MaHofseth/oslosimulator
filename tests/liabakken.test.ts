import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ChunkData } from '../src/map';
import { Liabakken } from '../src/world/areas/liabakken';
import { block, parts } from '../src/world/areas/liabakken/blocks';
import { BLOCKS, DEEP, OWN, STOREY, onMap } from '../src/world/areas/liabakken/plan';
import { owned } from '../src/world/areas/own';
import { inside } from '../src/world/index2d';
import { geometry } from '../src/world/decks/model';
import { Mesher } from '../src/world/mesh';
import { plainOf } from '../src/world/plain';

const flatOf = (b: (typeof BLOCKS)[number]): number[] => Array.from({ length: b.p.length / 2 }, (_, i) => onMap(b, b.p[2 * i], b.p[2 * i + 1])).flat();

describe('the terrace blocks at Liabakken', () => {
  it('stand with their terraces to the valley in the west, on ground that falls that way', () => {
    expect(BLOCKS).toHaveLength(35);
    for (const b of BLOCKS) { expect(Math.hypot(...b.up)).toBeCloseTo(1, 3); expect(b.up[0], `${b.id}`).toBeGreaterThan(0.5); expect(b.high - b.low, `${b.id}`).toBeGreaterThan(3.5); }
  });
  it.each(BLOCKS.map((b) => [b.id, b] as const))('%s has its lowest terrace over the ground in the valley, and its doors above the hill', (_, b) => {
    const top = Math.max(...b.tops.map((t) => t[2])), lowest = top - 0.35 - STOREY * b.floors, v = b.p.filter((_, i) => i % 2);
    expect(lowest).toBeGreaterThan(b.low - 0.5); expect(lowest - b.low).toBeLessThan(9); expect(top - b.high).toBeGreaterThan(1.9); // the path to the doors comes in up to a metre over the floor
    expect((b.floors - 1) * b.back + DEEP).toBeLessThan(Math.max(...v) - Math.min(...v) - 6); // room for the flats behind the top terrace
    expect(parts(b)).toHaveLength(b.tops.length);
  });
  it('are drawn with sound corners, as high as they were measured', () => {
    for (const b of BLOCKS) {
      const at: [number, number] = [Math.round(b.at[0]), Math.round(b.at[1])], set = { wall: new Mesher(...at), glass: new Mesher(...at) }, walls: number[] = []; for (const _ of block(set, b, walls));
      const position = geometry(set.wall.part()!).attributes.position.array, ys = [...position].filter((_, i) => i % 3 === 1), top = Math.max(...b.tops.map((t) => t[2]));
      expect([...position].every(Number.isFinite)).toBe(true); expect(ys.reduce((a, y) => Math.max(a, y), -1e9), `${b.id}`).toBeCloseTo(top + 0.7, 1);
      expect(geometry(set.glass.part()!).attributes.position.count).toBeGreaterThan(60); expect(walls.length).toBeGreaterThan(50); expect(position.length / 9).toBeLessThan(16_000);
    }
  });
  it('are made in small pieces', () => { const a = new Liabakken(); a.finish(); expect(a.group.children).toHaveLength(4); expect(a.group.children.every((g) => g.children.length === 2)).toBe(true); expect(a.took).toBeLessThan(120); });
  it.skipIf(!existsSync('public/map/chunks/-10_-11.json'))('take the place of the houses of the map, one each', () => {
    const near = [-10, -9].flatMap((i) => [-12, -11, -10].flatMap((j) => { const f = `public/map/chunks/${i}_${j}.json`; if (!existsSync(f)) return []; const c = JSON.parse(readFileSync(f, 'utf8')) as ChunkData; return [...c.buildings, ...plainOf(c, i * 500, j * 500).buildings]; }));
    OWN.forEach((o, k) => { const at = near.filter((h) => inside(...o, h.p)); expect(at, `${BLOCKS[k].id}`).toHaveLength(1); expect(owned(at[0].p)).toBe(true); const mine = flatOf(BLOCKS[k]); for (let i = 0; i < at[0].p.length; i += 2) expect(Math.min(...mine.flatMap((v, j) => (j % 2 ? [] : [Math.hypot(v - at[0].p[i], mine[j + 1] - at[0].p[i + 1])])))).toBeLessThan(1.5); });
    expect(near.filter((h) => owned(h.p) && !OWN.some((o) => inside(...o, h.p))).length).toBe(0);
  });
});
