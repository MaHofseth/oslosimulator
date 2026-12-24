import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NetworkData } from '../src/map';
import { Network } from '../src/sim/network';
import { Index2d } from '../src/world/index2d';
import { placeLineSignals } from '../src/world/linesignals';
import type { Part } from '../src/world/mesh';
import { onPlatform, placePointSignals, toTrack } from '../src/world/pointsignals';
import { layout } from '../src/world/stops/layout';
import { beside, platformPoints, Tracks } from '../src/world/tracks';

const REAL = 'public/map/network.json', hasMap = existsSync(REAL);
/** Posts, poles and signs beside the real track. */
describe.skipIf(!hasMap)('beside the track', () => {
  const network = hasMap ? new Network(JSON.parse(readFileSync(REAL, 'utf8')) as NetworkData) : undefined!, size = 500;
  const gap = hasMap ? toTrack(network) : undefined!, platform = hasMap ? onPlatform(network) : undefined!;
  it('leaves room for the trams at every signal, and keeps them off the platforms where it can', () => {
    const points = placePointSignals(network), lines = placeLineSignals(network);
    // Track and platforms count at the signal's own level: the metro runs under the streets.
    expect([...points, ...lines].filter((s) => gap(s.x, s.z, s.y) < 1.6).map((s) => `${s.x.toFixed(0)}, ${s.z.toFixed(0)}`)).toEqual([]);
    expect([...points, ...lines].filter((s) => platform(s.x, s.z, s.y)).length).toBeLessThan(10); // squeezed in where tracks and platforms leave nothing else
  });
  it('puts up signals, signs and poles clear of the trams, the platforms and every other post', () => {
    const others = [...placePointSignals(network), ...placeLineSignals(network)].flatMap((s) => [s.x, s.z]), platforms = layout(network.data), tracks = new Tracks(network.data, others, platformPoints(platforms)), bad: string[] = [];
    // Every post finds its place in the same method.
    type Spot = { p: Parameters<typeof beside>[0]; side: number } | undefined;
    const open = tracks as unknown as { spot(...a: unknown[]): Spot }, spot = open.spot.bind(tracks), found: [number, number, number][] = [];
    open.spot = (...a) => { const at = spot(...a); if (at) { const [x, y, z] = beside(at.p, at.side); found.push([x, y, z]); } return at; };
    let signals = 0;
    for (const key of network.data.chunks) {
      const [i, j] = key.split('_').map(Number), index = new Index2d(JSON.parse(readFileSync(`public/map/chunks/${key}.json`, 'utf8')));
      const built = tracks.build(key, i * size, j * size, { road: (x, z) => index.road(x, z), building: (x, z, least) => index.building(x, z, least), height: () => 0 });
      for (const s of built.signals) {
        signals++;
        const y = s.y - 3.1; // the rails, under the head
        if (gap(s.x, s.z, y) < 2) bad.push(`signal ${s.index} is ${gap(s.x, s.z, y).toFixed(2)} m from a track`);
        for (let k = 0; k < others.length; k += 2) if (Math.hypot(others[k] - s.x, others[k + 1] - s.z) < 0.6) bad.push(`signal ${s.index} stands in another post`);
      }
      for (const part of [built.rails, built.props, built.wires, built.points?.open] as (Part | undefined)[]) if (part?.pos.some((v) => !Number.isFinite(v))) bad.push(`${key} has broken geometry`);
    }
    // A post stands on a platform where it is inside its outline and level with it. One more than 3 m above or below the surface
    // is somewhere else: in the metro's tunnel under Stortorvet, say, 16 m down.
    const standsOn = (px: number, py: number, pz: number) => {
      for (const { site, runs } of platforms) for (const { x, y, z, tx, tz, nx, nz, e, w, h } of runs.flat()) {
        const dx = px - x, dz = pz - z, out = dx * nx + dz * nz;
        if (Math.abs(dx * tx + dz * tz) < 0.8 && out > e && out < w && Math.abs(py - (y + h)) <= 3) return site.name;
      }
      return undefined;
    };
    for (const [px, py, pz] of found) { const on = standsOn(px, py, pz); if (on) bad.push(`a post at ${px.toFixed(0)}, ${pz.toFixed(0)} stands on the platform of ${on}`); }
    // The same place at the platform's own level still counts.
    const stortorvet = platforms.find((p) => p.site.name === 'Stortorvet' && p.runs.flat().some((r) => Math.hypot(r.x - 960, r.z - 615) < 15))!.runs.flat().sort((a, b) => Math.hypot(a.x - 960, a.z - 615) - Math.hypot(b.x - 960, b.z - 615))[0];
    const middle = (stortorvet.e + stortorvet.w) / 2;
    expect(standsOn(stortorvet.x + stortorvet.nx * middle, stortorvet.y + stortorvet.h, stortorvet.z + stortorvet.nz * middle)).toBe('Stortorvet');
    expect(standsOn(stortorvet.x + stortorvet.nx * middle, stortorvet.y + stortorvet.h - 16, stortorvet.z + stortorvet.nz * middle)).toBeUndefined();
    expect(found.length).toBeGreaterThan(2000);
    expect(bad).toEqual([]);
    expect(signals).toBe(network.data.signals.length);
  });
});
