import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FADE, type BackdropData } from '../src/backdrop';
import type { NetworkData } from '../src/map';
import { boxOf, pads } from '../src/menumap';

type Point = [number, number];
const text = readFileSync('public/map/backdrop.json', 'utf8'), map: BackdropData = JSON.parse(text), net: NetworkData = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const layers = ['forest', 'park', 'water', 'river', 'road', 'street', 'lane'] as const;
/** The lines of a path: only `M x z`, then `l` with each point told from the one before, and `z`. */
const read = (d: string) => d.split('M').slice(1).map((part) => {
  const n = part.match(/-?\d+/g)!.map(Number), out: Point[] = [[n[0], n[1]]];
  for (let i = 2; i < n.length; i += 2) out.push([out.at(-1)![0] + n[i], out.at(-1)![1] + n[i + 1]]);
  return out;
});
const lines = Object.fromEntries(layers.map((l) => [l, read(map[l])])) as Record<(typeof layers)[number], Point[][]>;
/** The nonzero rule, as SVG fills. */
const inside = ([x, z]: Point, rings: Point[][]) => rings.reduce((n, ring) => n + ring.reduce((m, [a, b], i) => {
  const [c, d] = ring[(i + 1) % ring.length];
  return b > z === d > z || x >= a + ((c - a) * (z - b)) / (d - b) ? m : m + (d > b ? 1 : -1);
}, 0), 0) !== 0;
const gap = ([x, z]: Point, line: Point[]) => line.reduce((least, [a, b], i) => {
  if (!i) return least;
  const [c, d] = line[i - 1], len = (a - c) ** 2 + (b - d) ** 2, t = len ? Math.max(0, Math.min(1, ((x - c) * (a - c) + (z - d) * (b - d)) / len)) : 0;
  return Math.min(least, Math.hypot(x - c - t * (a - c), z - d - t * (b - d)));
}, Infinity);
const nearest = (p: Point, all: Point[][]) => Math.min(...all.map((l) => gap(p, l)));
const spot = (s: NetworkData['stops'][number]): Point => { const { p, length } = net.edges[s.edge], i = Math.round((s.s / length) * (p.length / 2 - 1)); return [p[i * 2], p[i * 2 + 1]]; };
const stop = (name: string) => spot(net.stops.find((s) => s.name === name)!);
const rails = net.edges.filter((e) => !e.depot).flatMap((e) => e.p.flatMap((x, i): Point[] => (i % 2 ? [] : [[x, e.p[i + 1]]])));
const fitted = net.edges.filter((e) => !e.depot && !e.metro).flatMap((e) => e.p.flatMap((x, i): Point[] => (i % 2 ? [] : [[x, e.p[i + 1]]]))); // as NetworkMap fits it
const span = (i: 0 | 1) => fitted.reduce(([a, b], p) => [Math.min(a, p[i]), Math.max(b, p[i])], [Infinity, -Infinity]);
const [west, north, east, south] = map.box;
/** What the tram map is fitted to, and the metro map. */
const fits = [{ x0: span(0)[0], x1: span(0)[1], z0: span(1)[0], z1: span(1)[1] }, boxOf(net, true)];

describe('the map of Oslo behind the tram network', () => {
  it('is a small file of whole, simple paths', () => {
    expect(text.length).toBeLessThan(110_000); // 61 kB until it was widened for the metro out to Vestli and given the whole T-bane (the user had both downloaded)
    for (const l of layers) expect(map[l], l).toMatch(/^(M-?\d+ -?\d+l-?\d+[ -]\d+(?:[ -]-?\d+)*z?)+$/);
  });
  it('has nothing beyond its box, where the fade ends', () => {
    for (const l of layers) for (const [x, z] of lines[l].flat()) expect(x >= west && x <= east && z >= north && z <= south, `${l} ${x} ${z}`).toBe(true);
  });
  // The size of the map and how far in it is zoomed, as in NetworkMap.draw. Beside the choices the land goes on 34 px below it, under the credits.
  const seen = (w: number, h: number, zoom: number, dragged: boolean, fit = fits[0]) => {
    const { x0, x1, z0, z1 } = fit, [px, pz] = pads(w, h), k = zoom * Math.min((w - 2 * px) / (x1 - x0), (h - 2 * pz) / (z1 - z0)), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    return [(dragged ? x0 : mx) - w / 2 / k, (dragged ? z0 : mz) - h / 2 / k, (dragged ? x1 : mx) + w / 2 / k, (dragged ? z1 : mz) + (h / 2 + (w > 440 ? 34 : 0)) / k];
  };
  const whole = ([a, b, c, d]: number[]) => a >= west + FADE && b >= north + FADE && c <= east - FADE && d <= south - FADE;
  it('fills the window before it begins to fade, also when dragged to a corner once zoomed in', () => {
    // The trams' map on any screen; the metro's, the whole T-bane, on desktop windows (the user does not mind phones).
    const desktop = [[908, 686], [1510, 1046], [1068, 866], [2150, 1406]];
    for (const fit of fits) for (const [w, h] of fit === fits[0] ? [...desktop, [375, 469], [650, 950], [396, 734], [396, 495]] : desktop) {
      expect(whole(seen(w, h, 1, false, fit)), `${w}x${h}`).toBe(true);
      for (const zoom of [3, 8]) expect(whole(seen(w, h, zoom, true, fit)), `${w}x${h} at ${zoom}`).toBe(true);
    }
  });

  it('lies where the tram network lies', () => {
    for (const s of net.stops) expect(inside(spot(s), lines.water), s.name).toBe(false);
    expect(nearest(stop('Aker brygge'), lines.water)).toBeLessThan(200);
    expect(nearest(stop('Majorstuen'), lines.road)).toBeLessThan(40); // Kirkeveien
    expect(nearest(stop('Frogner plass'), lines.park)).toBeLessThan(60);
    // The tram bridge over Akerselva is at Nybrua.
    const river = lines.river.flatMap((l) => l.slice(1).map((p, i) => [l[i], p]));
    expect(Math.min(...rails.filter((p) => Math.hypot(p[0] - stop('Nybrua')[0], p[1] - stop('Nybrua')[1]) < 200).map((p) => nearest(p, river)))).toBeLessThan(8);
  });
  it('has sea, islands, lakes, parks and forest in the right places', () => {
    // From their positions on the globe, with the same projection as tools/geo.mjs.
    const at = (lat: number, lon: number): Point => [(lon - 10.728) * 111_320 * Math.cos((59.9185 * Math.PI) / 180) * 1.00251, -(lat - 59.9185) * 111_412];
    for (const [name, p] of Object.entries({ Pipervika: at(59.9085, 10.7275), Maridalsvannet: at(59.985, 10.775), Sognsvann: at(59.9745, 10.7275), Bunnefjorden: at(59.84, 10.735) })) expect(inside(p, lines.water), name).toBe(true);
    for (const [name, p] of Object.entries({ Hovedøya: at(59.895, 10.731), Bygdøy: at(59.903, 10.685), Nesodden: at(59.85, 10.66), slottet: at(59.917, 10.7275) })) expect(inside(p, lines.water), name).toBe(false);
    for (const [name, p] of Object.entries({ Slottsparken: at(59.9175, 10.7255), Frognerparken: at(59.926, 10.703), 'St. Hanshaugen': at(59.9275, 10.7415), Ekeberg: at(59.896, 10.766) })) expect(inside(p, lines.park), name).toBe(true);
    expect(inside(at(60.0, 10.7), lines.forest)).toBe(true);
    expect(inside(stop('Majorstuen'), lines.forest)).toBe(false);
  });

  it('leaves everything in front of it its contrast', () => {
    const css = readFileSync('src/style.css', 'utf8'), vars = Object.fromEntries([...css.matchAll(/(--[\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
    const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const value = (rule: RegExp) => { const v = css.match(rule)![1]; return v.startsWith('#') ? v : vars[v.slice(4, -1)]; };
    const grounds = [vars['--solid'], ...['forest', 'park', 'water'].map((c) => value(new RegExp(`\\.backdrop \\.${c} \\{ fill: ([^;]+)`)))];
    const names = [vars['--dim'], ...['main', 'stop', 'other', 'sea'].map((c) => value(new RegExp(`#menu \\.map \\.${c} \\{[^}]*?fill: ([^;]+)`))), value(/:is\(\.sea, \.land\) \{[^}]*?fill: ([^;]+)/)];
    for (const g of grounds) {
      expect(contrast(g, vars['--solid']), g).toBeLessThan(1.4); // quiet
      for (const n of names) expect(contrast(n, g), `${n} on ${g}`).toBeGreaterThan(4.5);
      expect(contrast(value(/\.map \.base \{ stroke: ([^;]+)/), g), `the lines on ${g}`).toBeGreaterThan(1.5);
    }
  });
});
