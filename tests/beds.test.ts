import { beforeAll, describe, expect, it } from 'vitest';
import { CENTRE, OPEN, split } from '../src/world/ground';
import { Index2d, inside } from '../src/world/index2d';
import { net, terrain, tracks } from './sidewalks.town';
// @ts-expect-error a plain script
import { AREAS } from '../tools/places.mjs';

/** The bed under the trams' rails, as the ground of each chunk is painted. */
const SIZE = net.chunkSize, index = new Map<string, Index2d>();
const at = (x: number, z: number): Index2d => { const k = `${Math.floor(x / SIZE)}_${Math.floor(z / SIZE)}`; let i = index.get(k); if (!i) index.set(k, i = new Index2d(terrain.cells.get(k)?.data)); return i; };
const beds: { kind: string; p: number[]; edge: number }[] = [];
const kind = (x: number, z: number): string | undefined => beds.find((b) => { for (let i = 0; i < b.p.length; i += 2) if (Math.hypot(b.p[i] - x, b.p[i + 1] - z) < 1.5) return true; return false; })?.kind;
const name = (b: { p: number[]; edge: number }): string => `edge ${b.edge} at ${b.p[0].toFixed(0)},${b.p[1].toFixed(0)}`;

beforeAll(async () => {
  for (const key of net.chunks) await terrain.around(key);
  for (const key of net.chunks) for (const r of tracks.touching.get(key) ?? []) if (!net.edges[r.edge].depot) for (const b of split(r, tracks, (x, z) => at(x, z).street(x, z))) beds.push({ ...b, edge: r.edge });
}, 240_000);

describe('the bed under the rails', () => {
  it('knows Ring 2 as tools/places.mjs does', () => expect(CENTRE).toEqual(AREAS[0].p.flat()));

  it('has no sleepers inside Ring 2 but on the trams\' own bed from Bispegata to St. Halvards plass', () => {
    const bad: string[] = [];
    for (const b of beds) if (b.kind === 'ballast' && !net.edges[b.edge].metro) for (let i = 0; i < b.p.length - 2; i += 2) { // the last point is the first of the next piece
      const x = b.p[i], z = b.p[i + 1];
      if (inside(x, z, CENTRE) && !OPEN.some(([x0, z0, x1, z1]) => x > x0 && z > z0 && x < x1 && z < z1)) { bad.push(name(b)); break; }
    }
    expect(bad).toEqual([]);
  });

  it('has none on a square or a pedestrian area anywhere', () => {
    const bad: string[] = [];
    for (const b of beds) if (b.kind === 'ballast') for (let i = 0; i < b.p.length - 2; i += 2) if (at(b.p[i], b.p[i + 1]).square(b.p[i], b.p[i + 1])) { bad.push(name(b)); break; }
    expect(bad).toEqual([]);
  });

  it('is paving at Jernbanetorget, Rådhusplassen, Stortorvet and Solli plass', () => {
    for (const [x, z] of [[1245.1, 755.2], [1221, 805.5], [1239.2, 758.9], [450, 855], [538.9, 894], [-570, 422], [275, 435], [1790, -958]]) expect(kind(x, z), `${x},${z}`).toBe('street');
  });

  it('keeps the grass of Dronning Eufemias gate and Sognsveien, and Ekebergbanen\'s sleepers', () => {
    expect(beds.some((b) => b.kind === 'grass' && b.p[0] > 1300 && b.p[0] < 1550 && b.p[1] > 1000 && b.p[1] < 1130)).toBe(true);
    expect(kind(380, -1585)).toBe('grass');
    expect(beds.filter((b) => b.kind === 'ballast' && !net.edges[b.edge].metro).length).toBeGreaterThan(100); // Ekebergbanen, Holmenkollbanen's tram part, the line to Kjelsås
  });
});
