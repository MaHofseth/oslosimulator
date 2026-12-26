import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
// @ts-expect-error a tool without types
import { NEEDED, missing, save } from '../tools/files.mjs';
// @ts-expect-error a tool without types
import { unproject } from '../tools/geo.mjs';

// The tools that fetch and build the map, each run in a folder of its own with a network that is made up: nothing is asked for and data/raw is not touched.
const ROOT = fileURLToPath(new URL('..', import.meta.url)), made: string[] = [];
afterAll(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

/** Counts the requests, and answers them as REPLY says for the nth: a height or an empty tile for each, unless it is `busy`, `no` or `stop`. Waits are short. */
const NETWORK = `
import { writeFileSync } from 'node:fs';
const later = globalThis.setTimeout, how = new Function('n', 'url', 'return ' + process.env.REPLY); let n = 0;
globalThis.setTimeout = (f, ms, ...a) => later(f, Math.min(ms, 1), ...a);
process.on('exit', () => writeFileSync('requests.txt', String(n)));
globalThis.fetch = async (url) => {
  const reply = how(++n, String(url)), points = new URL(url).searchParams.get('punkter');
  if (reply === 'stop') process.exit(9);
  if (reply === 'no') return new Response('', { status: 504 });
  if (reply === 'busy') return new Response('<html>Busy</html>');
  return Response.json(points ? { punkter: JSON.parse(points).map(() => ({ z: 12.5 })) } : { elements: [] });
};`;
function folder(): string {
  const dir = mkdtempSync(join(tmpdir(), 'maptools-')); made.push(dir);
  for (const f of ['src', 'public', 'tools']) symlinkSync(join(ROOT, f), join(dir, f));
  mkdirSync(join(dir, 'data/raw/tiles'), { recursive: true }); writeFileSync(join(dir, 'network.mjs'), NETWORK);
  return dir;
}
function run(dir: string, reply: string, tool: string, ...args: string[]) {
  const { MAP_OUT: _, ...env } = process.env;
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(join(dir, 'network.mjs')).href, join(ROOT, 'tools', tool), ...args], { cwd: dir, env: { ...env, REPLY: reply }, encoding: 'utf8' });
  return { status: r.status, said: r.stdout + r.stderr, requests: Number(readFileSync(join(dir, 'requests.txt'), 'utf8')) };
}
const json = (dir: string, f: string) => JSON.parse(readFileSync(join(dir, f), 'utf8'));
/** A metro line of 5 km past the first of the houses made by hand. */
function line(dir: string): void {
  const [x, z] = json(ROOT, 'public/map/network.json').landmarks[0].p as number[], at = [-2500, 0, 2500].map((d) => unproject(x + d, z) as [number, number]);
  mkdirSync(join(dir, 'data/raw/metro'), { recursive: true });
  save(join(dir, 'data/raw/metro/lines.json'), [{ type: 'relation', id: 1, tags: { ref: '1' }, members: [{ type: 'way', ref: 1, role: '' }] }, { type: 'way', id: 1, nodes: [1, 2, 3] }, ...at.map(([lat, lon], i) => ({ type: 'node', id: i + 1, lat, lon }))]);
}

describe('fetching the map', () => {
  it('keeps the heights it has when a reply is no heights, and says that some are missing', () => {
    const dir = folder(); line(dir);
    const { status, said } = run(dir, "n > 20 && n < 24 ? 'busy' : n > 30 ? 'no' : 0", 'fetch.mjs', 'elevation', 'metro');
    expect(status).toBe(1); expect(said).toMatch(/requests failed: run again/);
    expect(json(dir, 'data/raw/heights.json').grid.filter((h: number | null) => h === 12.5).length).toBeGreaterThan(1000);
    const again = run(dir, '0', 'fetch.mjs', 'elevation', 'metro'); // asks only for the rest
    expect(again.status).toBe(0); expect(again.requests).toBeGreaterThan(0); expect(again.requests).toBeLessThan(20);
  });
  it('goes on where it was stopped', () => {
    const dir = folder(), whole = folder(); line(dir); line(whole);
    expect(run(dir, "n === 35 ? 'stop' : 0", 'fetch.mjs', 'elevation', 'metro').status).toBe(9);
    expect(existsSync(join(dir, 'data/raw/heights.json'))).toBe(false);
    const all = run(whole, '0', 'fetch.mjs', 'elevation', 'metro'), rest = run(dir, '0', 'fetch.mjs', 'elevation', 'metro');
    expect(rest.status).toBe(0); expect(rest.requests).toBe(all.requests - 20);
    expect(json(dir, 'data/raw/heights.json')).toEqual(json(whole, 'data/raw/heights.json'));
    expect(readdirSync(join(dir, 'data/raw')).sort()).toEqual(['heights.json', 'metro', 'tiles']);
  });
  it('leaves the ground round finished houses out only where heights were known before', () => {
    const dir = folder(), some = folder(); line(dir); line(some);
    expect(run(dir, '0', 'fetch.mjs', 'elevation', 'metro').said).not.toMatch(/left out/);
    save(join(some, 'data/raw/heights.json'), { x0: 0, z0: 0, step: 50, nx: 1, nz: 1, grid: [3], track: [], metro: [] });
    expect(run(some, '0', 'fetch.mjs', 'elevation', 'metro').said).toMatch(/and \d+ left out/);
  });
  it('does not end well without all its tiles, or with a route that is none', () => {
    const dir = folder(); line(dir);
    const { status, said } = run(dir, "n < 9 ? 'no' : 0", 'fetch.mjs', 'osm', 'metro');
    expect(status).toBe(1); expect(said).toMatch(/\d failed: run again/);
    expect(run(dir, '0', 'fetch.mjs', 'osm', 'metro').status).toBe(0);
    expect(run(dir, "'busy'", 'fetch.mjs', 'routes').status).toBe(1); expect(readdirSync(join(dir, 'data/raw/routes'))).toEqual([]);
  });
  it('does the same for the town away from the lines', () => {
    const dir = folder(), nx = 81, nz = 81;
    save(join(dir, 'data/raw/heights.json'), { x0: -4500, z0: -500, step: 50, nx, nz, grid: Array(nx * nz).fill(null) });
    const { status, said } = run(dir, "/punkt/.test(url) ? (n % 2 ? 'busy' : 0) : 'no'", 'city.mjs', 'fetch', 'Bygdøy');
    expect(status).toBe(1); expect(said).toMatch(/[1-9]\d* tiles and \d+ requests for heights failed: run again/);
    expect(Object.keys(json(dir, 'data/raw/city/heights.json')).length).toBeGreaterThan(500);
    const lost = run(dir, "/punkt/.test(url) ? 'busy' : 0", 'city.mjs', 'fetch', 'Bygdøy'); expect(lost.status).toBe(lost.said.includes(' 0 heights in') ? 0 : 1);
    expect(run(dir, '0', 'city.mjs', 'fetch', 'Bygdøy').status).toBe(0); expect(run(dir, '0', 'city.mjs', 'fetch', 'Bygdøy').requests).toBe(0);
    expect(run(dir, "'busy'", 'city.mjs', 'yards').status).toBe(1);
  });
  it('keeps no picture of heights that is none', () => {
    const dir = folder(), { status } = run(dir, "'busy'", 'lokka.mjs');
    expect(status).toBe(1); expect(readdirSync(join(dir, 'data/raw/lokka'))).toEqual([]);
  });
  it('saves a file whole, as text, bytes or JSON', () => {
    const f = join(folder(), 'a'); for (const [data, text] of [['x', 'x'], [Buffer.from('y'), 'y'], [[1, { a: 2 }], '[1,{"a":2}]']]) { save(f, data); expect(readFileSync(f, 'utf8')).toBe(text); }
    expect(existsSync(`${f}.tmp`)).toBe(false);
  });
});

describe('building the map', () => {
  it('knows the height of a road only while the road is as long as when it was measured', () => {
    const dir = folder(); save(join(dir, 'data/raw/road-heights.json'), { roads: { 1: [20, [1000, 1000, 1000]], 2: [20, [1000, 1000, 1000]] } });
    writeFileSync(join(dir, 'ask.mjs'), `import { roadHeights } from ${JSON.stringify(pathToFileURL(join(ROOT, 'tools/roadheights.mjs')).href)};
      const h = roadHeights(); h.add(1, [[0, 0], [20, 0]]); h.add(2, [[0, 50], [25, 50]]); h.add(3, [[0, 90], [9, 90]]); console.log(JSON.stringify([[1, 2, 3].map(h.has), h.at(10, 0), h.at(10, 50) ?? null, [...h.unknown]]));`);
    expect(JSON.parse(spawnSync(process.execPath, ['ask.mjs'], { cwd: dir, encoding: 'utf8' }).stdout)).toEqual([[true, false, false], 10, null, [2, 3]]);
  });
  it('stops before anything is written when --out has no folder', () => {
    const dir = folder();
    for (const args of [['--out'], ['--out', '--partial'], ['--out=x'], ['x']]) { const { status, said } = run(dir, "'no'", 'build-map.mjs', ...args); expect(said).toMatch(/usage/); expect(status).toBe(2); }
  });
  it('stops and says which files are not there, and what makes them', () => {
    const dir = folder(), { status, said } = run(dir, "'no'", 'build-map.mjs', '--out', 'here');
    expect(status).toBe(1); expect(said).toMatch(/jar-dtm1\.json: node tools\/jar\.mjs/); expect(said).toMatch(/bekkestua-dtm1\.json: node tools\/bekkestua\.mjs/); expect(existsSync(join(dir, 'here'))).toBe(false);
    expect(missing(join(dir, 'data/raw'))).toHaveLength(NEEDED.length);
    save(join(dir, 'data/raw/tiles/1_1.json'), []); expect(missing(join(dir, 'data/raw'))).toHaveLength(NEEDED.length - 1);
  });
  it('has a command in package.json for each of them that needs no map', () => {
    const { scripts } = json(ROOT, 'package.json') as { scripts: Record<string, string> }, fetched = `${scripts['map:fetch']} && ${scripts['map:survey']} `;
    for (const [f, by] of NEEDED as [string, string][]) if (/^node [^,]*(,|$)/.test(by) && !by.includes('has been built')) expect(`${fetched} `, f).toContain(`${by.split(',')[0]} `);
    const parts = readFileSync(join(ROOT, 'tools/greenery.mjs'), 'utf8').match(/const PARTS = \{([\s\S]*?)\n\};/)![1].match(/^ {2}\w+(?=: \{)/gm)!.map((s) => s.trim());
    expect(parts.length).toBeGreaterThan(8); for (const p of parts) expect(NEEDED.map((q: string[]) => q[0])).toContain(`greenery-${p}.json`);
  });
  it('takes two maps for the same only when there are two', () => {
    const dir = folder(), a = join(dir, 'a'), b = join(dir, 'b'), same = () => run(dir, "'no'", 'verify-map.mjs', a, b).status;
    for (const d of [a, b]) mkdirSync(join(d, 'chunks'), { recursive: true });
    expect(same()).toBe(2);
    for (const d of [a, b]) save(join(d, 'network.json'), {}); expect(same()).toBe(2);
    for (const d of [a, b]) save(join(d, 'chunks/0_0.json'), {}); expect(same()).toBe(0);
    save(join(b, 'chunks/0_0.json'), [1]); expect(same()).toBe(1);
  });
});
