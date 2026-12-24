import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Works } from '../src/world/areas/karljohan/kit';
import { HOUSES as STREET, corners, house } from '../src/world/areas/karljohansgate/houses';
import { NAMES as STREET_NAMES, SIGN as STREET_SIGN, GLASS, SHOPS, type Name as StreetName, type Pane } from '../src/world/areas/karljohansgate/textures';
import { draft, lots } from '../src/world/areas/sentrum';
import { NAMES, SIGN, type Name } from '../src/world/areas/sentrum/textures';
import { KINDS, type Cell } from '../src/world/landmarks/builder';

const net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const size = net.chunkSize, chunks = new Map<string, { n: number; h: number[] }>();
const chunk = (x: number, z: number) => { const k = `${Math.floor(x / size)}_${Math.floor(z / size)}`; if (!chunks.has(k)) chunks.set(k, JSON.parse(readFileSync(`public/map/chunks/${k}.json`, 'utf8')).terrain); return chunks.get(k)!; };
const ground = (x: number, z: number): number => { const { n, h } = chunk(x, z), u = (x / size - Math.floor(x / size)) * n, v = (z / size - Math.floor(z / size)) * n; return h[Math.round(v) * (n + 1) + Math.round(u)] / 100; };
// There is no canvas to write the names on here.
for (const name of Object.keys(NAMES) as Name[]) SIGN[name] = { cell: [0, 0, 1, 1], wide: 0.6 * name.length };
for (const name of Object.keys(STREET_NAMES) as StreetName[]) STREET_SIGN[name] = { cell: [0, 0, 1, 1], wide: 0.6 * name.length };

/** Every picture a shop window can show, by where it is in the atlas. */
const shown = new Set(Object.values(SHOPS).flatMap((list) => list.map(([p]) => p)));
const named = new Map([...shown].map((p) => [GLASS[p].map((n) => n.toFixed(5)).join(), p]));
interface Shop { x: number; y: number; z: number; picture: Pane; tint: string }
/** The shop windows among the glass of some houses: where each is, what it shows and in what light. */
function shops(works: Works[]): Shop[] {
  const out: Shop[] = [];
  for (const b of works) {
    if (!b.has('glass')) continue;
    const g = b.geometry('glass'), pos = g.attributes.position.array, uv = g.attributes.uv.array, col = g.attributes.color.array;
    for (let i = 0; i < pos.length / 3; i += 4) {
      const key = [uv[i * 2], uv[i * 2 + 1], uv[i * 2 + 4], uv[i * 2 + 5]].map((n) => n.toFixed(5)).join(), picture = named.get(key);
      if (!picture) continue;
      const at = (k: number) => (pos[i * 3 + k] + pos[i * 3 + 3 + k] + pos[i * 3 + 6 + k] + pos[i * 3 + 9 + k]) / 4;
      out.push({ x: at(0), y: at(1), z: at(2), picture, tint: [0, 1, 2].map((k) => (col[i * 3 + k] / Math.max(col[i * 3], col[i * 3 + 1], col[i * 3 + 2])).toFixed(2)).join() });
    }
  }
  return out;
}

const centre = lots(net), plans = centre.map((q) => q.outline);
const grensen = shops(centre.map((lot) => draft(lot, ground, plans.filter((p) => p !== lot.outline), true).b));
const places = new Map((net.landmarks ?? []).map((l) => [l.id, l])), street = STREET.flatMap((h) => { const l = places.get(`kj-${h.id}`); return l ? [{ h, l, outline: corners(l.p) }] : []; });
const karljohan = shops(street.map(({ h, l, outline }) => { const b = new Works(); house(b, h, l.p, ground, street.map((q) => q.outline).filter((o) => o !== outline)); return b; }));

describe('Shop windows', () => {
  it('knows every kind of window a house may name', () => {
    for (const [kind, list] of Object.entries(SHOPS) as [Pane, [Pane, number][]][]) {
      const k = KINDS.get(GLASS[kind] as Cell);
      expect(k, kind).toBeDefined();
      expect(k!.cells.length).toBe(list.reduce((a, [, n]) => a + n, 0));
      // Spread out: no picture twice in a row, even round the end of the list.
      for (let i = 0; i < k!.cells.length; i++) expect(k!.cells[i], kind).not.toBe(k!.cells[(i + 1) % k!.cells.length]);
    }
  });

  for (const [name, all] of [['Grensen, Storgata and Prinsens gate', grensen], ['Karl Johans gate', karljohan]] as const) {
    it(`gives neighbours on ${name} different pictures`, () => {
      expect(all.length).toBeGreaterThan(60);
      let pairs = 0, same = 0, alike = 0;
      for (const [i, a] of all.entries()) {
        // The next window along the same front, at the same height.
        let best: Shop | undefined, d = 5;
        for (const [j, b] of all.entries()) { const e = Math.hypot(a.x - b.x, a.z - b.z); if (j !== i && e > 0.5 && e < d && Math.abs(a.y - b.y) < 1.5) { best = b; d = e; } }
        if (!best) continue;
        pairs++; if (best.picture === a.picture) { same++; if (best.tint === a.tint) alike++; }
      }
      expect(pairs).toBeGreaterThan(30);
      expect(same / pairs, `${same} of ${pairs}`).toBeLessThan(0.12);
      expect(alike / pairs, `${alike} of ${pairs}`).toBeLessThan(0.04);
    });
  }

  it('shows no one picture in more than 15 % of the windows in the centre', () => {
    const all = [...grensen, ...karljohan], count = new Map<Pane, number>();
    for (const s of all) count.set(s.picture, (count.get(s.picture) ?? 0) + 1);
    const [top, n] = [...count].sort((a, b) => b[1] - a[1])[0];
    expect(n / all.length, `${top}: ${n} of ${all.length}`).toBeLessThan(0.15);
    expect(count.size).toBeGreaterThan(15);
    // Posters only now and then.
    const posters = (['notice', 'bill', 'flyer'] as const).reduce((a, p) => a + (count.get(p) ?? 0), 0);
    expect(posters / all.length).toBeLessThan(0.1);
  });

  it('chooses the same pictures every time', () => {
    const again = shops(centre.slice(0, 20).map((lot) => draft(lot, ground, plans.filter((p) => p !== lot.outline), true).b));
    expect(again.map((s) => s.picture + s.tint)).toEqual(grensen.slice(0, again.length).map((s) => s.picture + s.tint));
  });
});
