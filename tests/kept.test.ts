import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: a tool of the map's, in plain JavaScript
import { NAMES, keep } from '../tools/kept.mjs';

// The tests read Kartverket's heights from data/raw where it is, and from tests/ground elsewhere, as on GitHub: the two must agree.
type Way = { id: number };
type Kept = { tracks?: (Way | unknown[])[]; ways?: Way[]; tunnels?: unknown[] };
const read = (file: string) => readFileSync(file, 'utf8'), ids = (k: Kept) => (k.ways ?? k.tracks ?? []).map((w, i) => (w as Way).id ?? i);

describe('the heights kept for the tests', () => {
  it('has the tunnels at Jar, which the rails there need', () => {
    const jar: Kept = JSON.parse(read('tests/ground/jar-dtm1.json'));
    expect(jar.tunnels).toHaveLength(jar.tracks!.length);
  });

  for (const name of NAMES as string[]) it.skipIf(!existsSync(`data/raw/${name}`))(`${name} is as fetched (if not: node tools/kept.mjs)`, () => {
    const kept: Kept = JSON.parse(read(`tests/ground/${name}`)), now: Kept = JSON.parse(keep(read(`data/raw/${name}`)));
    expect(ids(kept)).toEqual(ids(now));
    expect(JSON.stringify(kept) === JSON.stringify(now), 'the heights differ').toBe(true);
  });
});
