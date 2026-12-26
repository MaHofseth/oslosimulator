// The bed of every car road: smooth along it and level across it, with the land shaped to meet its edges. Kartverket's finer heights
// near the lines (jar.mjs, roabanen.mjs, metro.mjs's roadland and the like) are point heights every 10 m, and they catch kerbs, ditches,
// walls and parked cars; a road laid on them as they are goes up and down and leans. Here each road gets a profile of its own from the land
// under it, smoothed along it, the roads that meet agree where they meet, and the map's 10 m grid is fitted to it as to the rails: where the
// land is Kartverket's finer one, or by the metro in the open, and not where things made by hand stand on the map's land (KEEP).
import { underground } from './osm.mjs';
import { WIDTH, aside } from './widths.mjs';

/** Metres: between the samples of a profile, half the stretch it is smoothed over, and how far a meeting of roads is eased along each. */
const STEP = 2, COARSE = 24, EASE = 24, /** And half the stretch for one whose own heights are known (tools/roadheights.mjs), which are true: only their steps are taken off, or a dip under a bridge would fill up. */ FINE = 12;
/**
 * Metres: spots every so far along; a road this near rails in the open is on them, at their height; and nearer them than RAILS a spot is
 * only put where it agrees with them within AGREE, as they keep the height they have.
 */
const EVERY = 4, ON = 2, RAILS = 4, AGREE = 0.25, /** And a road that really lies so much higher than the rails goes over them. */ ABOVE = 3;
/** How much more a sample on the rails counts in a profile than one off them. */
const PIN = 40;
/**
 * Across a slope steeper than LEVEL a road is laid less than level, and across one steeper than STEEP it lies as the hill does, as the 10 m grid
 * would make a stair of it (on Ekeberg's, where the roads climb in hairpins); nor is the middle of one fitted that lies within CLOSE metres
 * of another APART metres higher or lower.
 */
const LEVEL = 0.12, STEEP = 0.25, CLOSE = 9, APART = 0.6;
/** Carriageways side by side, no further apart than TWIN metres between their edges and running the same way, are one road where they lie within TWIN_APART metres of the same height. */
const TWIN = 3, TWIN_APART = 1.5;
/**
 * Metres a road is laid at most above or below the land under it: the kerbs, ditches and cars that it is laid over are no higher, and what is
 * higher is a bank or a wall that the map's land has as well. And metres the land is moved at most for a road, up or down: under it, and beside it.
 */
const LIFT = 3, UNDER = 3, CAP = 1;
/**
 * Where the land stays as the map has it, as things made by hand stand on it: x0, z0, x1, z1. The bridges at Gaustad (BOX in
 * areas/gaustad/plan.ts), Majorstuen, whose metro runs out on the map's land past its cutting (areas/majorstuen/plan.ts, to END), and the
 * places that draw finer land of their own (SITES in src/world/land.ts, Akerselva's in one box), which meets the map's at their edges;
 * tests/roads.test.ts sees that each of those is here. KEEP_BY metres round each is kept too, or as many as its fifth number says.
 */
export const KEEP = [[-1760, -1800, -1690, -1730], [-680, -3102, -500, -2968], [-1000, -1600, -630, -1170], [1340, -1120, 1910, 680], [2990, -2430, 3290, -1980], [2740, -3290, 2960, -2760], [-460, -2880, -320, -2740], [-140, -2950, -80, -2880], [3910, 6360, 4010, 6490], [-2400, 0, -2120, 100], [-1230, 850, -880, 960], [1510, 1060, 1625, 1245], [-2850, -820, -2770, -610], [-4060, -430, -3990, -350], [-3970, -660, -3880, -570], [2830, -1840, 2950, -1740], [-6020, -975, -5910, -875], [-1130, -1875, -960, -1580], [3840, -990, 4170, -690], [2910, -2350, 3030, -2230], [800, -3680, 880, -3600], [1230, -3740, 1330, -3640], [1320, -3900, 1420, -3800], [1230, -4230, 1310, -4150], [1000, -4480, 1080, -4400], [450, -4840, 530, -4760], [5220, -1580, 5300, -1500], [5720, -2070, 5840, -1950], [6570, -2930, 6670, -2830], [7230, -3710, 7330, -3610], [7680, -4030, 7800, -3910], [8390, -4840, 8490, -4740], [10350, -4900, 10490, -4760], [-4450, -3130, -4330, -3010], [-4520, -3130, -4420, -3030], [-5310, -3710, -5170, -3570], [-1090, -2010, -970, -1890], [4560, -1200, 4680, -1080], [5520, -1750, 5640, -1630], [5900, -2360, 6040, -2220], [6180, -2610, 6310, -2480], [10590, -4880, 10710, -4760], [-5140, -3580, -5040, -3480], [1320, -3780, 1400, -3700], [340, -5120, 420, -5040], [600, -4760, 670, -4690], [780, -4610, 860, -4530], [8210, -4720, 8320, -4610], [-1730, -1810, -1650, -1730], [-3480, -3150, -3390, -3060],
  // The metro's bridges over roads and roads over it, on lines 1, 3, 4 and 5 (src/world/metro/bridges/survey.ts).
  [-1030, -3170, -930, -3070], [-2530, -4820, -2450, -4740], [-3210, -4410, -3110, -4310], [-3860, -5380, -3780, -5300], [-4210, -5490, -4110, -5390], [-4550, -6410, -4470, -6330], [-4090, -7080, -4010, -7000], [-3180, -6830, -3100, -6750], [4870, 1100, 5010, 1240], [5040, 1270, 5120, 1350], [4090, 3020, 4170, 3100], [3960, 3440, 4160, 3640], [4130, 3800, 4210, 3880], [4300, 4270, 4400, 4370], [4440, 4660, 4520, 4740], [5040, 1210, 5180, 1350], [5700, 870, 5800, 970], [6000, 1270, 6080, 1350], [6010, 1450, 6110, 1550], [6030, 1950, 6130, 2050], [6040, 2050, 6120, 2130], [6100, 2610, 6200, 2710], [6280, 3880, 6440, 4040], [6300, 5320, 6400, 5420], [6180, 6240, 6360, 6420], [5930, 6810, 6050, 6930], [7250, -790, 7350, -690], [7470, -1000, 7610, -860], [8790, -1870, 8890, -1770], [-2300, -4910, -2170, -4780], [-3600, -4660, -3510, -4570], [-3620, -6930, -3530, -6840], [5020, 1800, 5160, 1940], [4870, 2030, 4950, 2110], [4670, 2270, 4760, 2360], [4650, 2270, 4790, 2410], [4660, 2280, 4780, 2400], [4650, 2290, 4770, 2410], [4270, 2490, 4380, 2600], [4260, 2460, 4410, 2610], [4260, 2460, 4420, 2620], [4250, 2470, 4400, 2620], [4170, 2500, 4300, 2630], [4160, 2510, 4280, 2630], [4120, 2520, 4280, 2680], [4530, 4910, 4620, 5000], [4540, 4960, 4670, 5090], [4540, 4970, 4670, 5100], [4550, 4970, 4670, 5090], [4560, 5010, 4650, 5100], [4620, 5330, 4770, 5480], [-1040, -3090, -950, -3000], [-3700, -4690, -3620, -4610],
  // WEST: the sites by Kolsåsbanen and Røabanen past Røa (the metro's bridges, and the roads and paths over and under it).
  [-3040, -2400, -2960, -2320], [-3080, -2380, -3000, -2300], [-3360, -2020, -3260, -1920], [-3930, -1710, -3770, -1550], [-5020, -1010, -4920, -910], [-8520, 230, -8440, 310], [-8610, 200, -8530, 280], [-9370, 330, -9270, 430], [-9610, 210, -9530, 290], [-10020, 500, -9940, 580], [-11960, 970, -11880, 1050], [-5600, -3450, -5500, -3350], [-6200, -2750, -6080, -2630], [-12210, 780, -12090, 900], [-11590, 1320, -11480, 1430], [-10810, 960, -10670, 1100], [-10190, 600, -10070, 720], [-8790, 170, -8690, 270], [-8230, 390, -8110, 510], [-7770, 80, -7650, 200], [-7810, 120, -7720, 210], [-8370, 310, -8290, 390], [-6840, -210, -6770, -140], [-7110, -230, -7010, -130], [-6220, -800, -6140, -720], [-5570, -920, -5450, -800], [-4600, -1210, -4500, -1110], [-3510, -1910, -3340, -1740], [-5910, -3220, -5810, -3120], [-12420, 680, -12330, 770], [-11130, 1100, -11050, 1180], [-9540, 220, -9440, 320], [-9280, 360, -9190, 450], [-6630, -290, -6550, -210], [-5340, -870, -5270, -800], [-5740, -960, -5640, -860], [-5160, -1000, -5080, -920], [-4080, -1470, -3990, -1380], [-3520, -1810, -3450, -1740], [-6240, -2630, -6170, -2560],
  // ROAD2: sites added or grown since (the metro's bridges, src/world/metro/bridges/survey.ts), each with 20 m to spare.
  [-5610, -920, -5450, -800, 2], [230, -3260, 370, -3120], [10700, -4910, 10990, -4770], [-2280,  -4950,  -2160,  -4830], [4000,  3450,  4120,  3570], [3200,  440,  3350,  590], [4650,  970,  4800,  1120], [4700,  960,  4840,  1100], [6090,  750,  6240,  900], [6090,  720,  6260,  890], [6060,  750,  6210,  900], [6730,  -30,  6900,  140], [7030,  -510,  7230,  -310], [6460,  3730,  6670,  3940], [6460,  3740,  6670,  3950], [6580,  3730,  6710,  3860], [6710,  3130,  6870,  3290], [6220,  5530,  6390,  5700], [6220,  5520,  6390,  5690], [-3640,  -4680,  -3490,  -4530], [-3650,  -6950,  -3500,  -6800], [4970,  1780,  5190,  2000], [4830,  1990,  5000,  2160], [4640,  2230,  4810,  2400], [4620,  2250,  4800,  2430], [4140,  2480,  4310,  2650], [4090,  2490,  4310,  2710], [4490,  4880,  4660,  5050], [4530,  4980,  4700,  5150],
  // The footways under the metro found since (tools/metrobridges.mjs).
  [-12420, 680, -12320, 780], [-6640, -290, -6560, -210], [-5740, -960, -5630, -850], [-5180, -980, -5110, -910], [-3520, -1800, -3440, -1720], [-6240, -2620, -6170, -2550], [-1030, -3080, -940, -2990],
  // Frognerparken: the ponds, the terraces, the pavilion's hill and the baths (BANDS in src/world/areas/frognerparken/survey.ts).
  [-1550, -1300, -1500, -1250], [-1600, -1250, -1500, -1200], [-1800, -1200, -1750, -1150], [-1600, -1200, -1550, -1150], [-1800, -1150, -1550, -1100], [-1850, -1100, -1550, -1050], [-1250, -1100, -1200, -1050], [-1750, -1050, -1500, -1000], [-1300, -1050, -1200, -1000], [-1680, -1000, -1450, -950], [-1350, -1000, -1150, -950], [-1650, -950, -1150, -900], [-1800, -900, -1750, -850], [-1550, -900, -1150, -850], [-1500, -850, -1250, -800], [-1200, -850, -1100, -800], [-1500, -800, -1300, -750], [-1550, -750, -1300, -700], [-1600, -700, -1400, -650], [-1300, -600, -1270, -510],
  // Røa: the station, and the land over the tunnel (src/world/areas/roa/land.ts).
  [-4790, -3230, -4590, -3090],
  // Where one metro track dives under two others (src/world/metro/bridges/flyovers.ts).
  [4320, 915, 4640, 1050], [5790, 890, 6000, 1000],
];
const KEEP_BY = 12, kept = (x, z) => KEEP.some(([x0, z0, x1, z1, by = KEEP_BY]) => x > x0 - by && x < x1 + by && z > z0 - by && z < z1 + by);
/** The land lies level with a road this far beyond its edges, under the walks. */
const SHOULDERS = [2];
const NARROW = 5.5;

/** The ways that the game drives cars on (`driven` in src/world/street/roads.ts), as world.mjs lays them, but those on bridges, in tunnels or in `low`. */
export function carRoads({ index, geo, ways, low, near }) {
  const out = [];
  for (const e of index.values()) {
    const t = e.tags;
    if (e.type !== 'way' || !t?.highway || low.has(e.id) || underground(t) || t.area === 'yes') continue;
    if (/footway|path|cycleway|steps|pedestrian|crossing/.test(t.highway) || t.footway === 'crossing') continue;
    const lane = ways.get(e.id), w = lane?.w ?? (parseFloat(t.width) || WIDTH[t.highway.replace('_link', '')]);
    if (!w) continue;
    const kerbed = lane && w < NARROW, one = t.oneway === 'yes' || t.oneway === '-1' || t.junction === 'roundabout' || t.junction === 'circular';
    if (!(w >= NARROW || (kerbed && (one || w >= 5)))) continue;
    const pts = lane ? aside(geo.line(e), lane) : geo.line(e);
    if (pts.length < 2 || !near(e, pts)) continue;
    // Bridges are laid too, on the land, for where the game has no deck for them (where it has, the deck counts), but they neither move the
    // land nor are pulled down to rails under them (ROAD2).
    out.push({ id: e.id, nodes: e.nodes, marks: e.nodes.map((n) => [n, ...geo.pos(n)]), pts, w, ...(t.bridge && t.bridge !== 'no' && { bridge: true }) });
  }
  return out;
}

/** Joins ways end to end where just two meet, so that a street is smoothed as one and not ended at every change of its tags. */
function chains(roads) {
  const touch = new Map(), count = (n) => touch.set(n, (touch.get(n) ?? 0) + 1);
  for (const r of roads) for (const n of new Set(r.nodes)) count(n);
  const ends = new Map(), add = (n, r) => { if (!ends.has(n)) ends.set(n, []); ends.get(n).push(r); };
  for (const r of roads) if (r.nodes[0] !== r.nodes.at(-1)) { add(r.nodes[0], r); add(r.nodes.at(-1), r); }
  const used = new Set(), out = [];
  const other = (n, r) => (touch.get(n) === 2 ? ends.get(n)?.find((q) => !used.has(q) && !q.bridge === !r.bridge) : undefined); // a bridge is a chain of its own
  for (const r of roads) {
    if (used.has(r)) continue;
    used.add(r);
    let nodes = [...r.nodes], pts = [...r.pts], w = r.pts.map(() => r.w), marks = [...r.marks], ids = new Set([r.id]), over = r.pts.map(() => !!r.bridge); // over: of the piece that ends at each point
    for (const dir of [1, -1]) for (;;) { // on from the last node, then back from the first
      const n = dir > 0 ? nodes.at(-1) : nodes[0], q = other(n, r);
      if (!q || nodes[0] === nodes.at(-1)) break;
      used.add(q); ids.add(q.id);
      const fwd = dir > 0 ? q.nodes[0] === n : q.nodes.at(-1) === n, qn = fwd ? q.nodes : [...q.nodes].reverse(), qp = fwd ? q.pts : [...q.pts].reverse();
      if (dir > 0) { nodes.push(...qn.slice(1)); pts.push(...qp.slice(1)); w.push(...qp.slice(1).map(() => q.w)); over.push(...qp.slice(1).map(() => !!q.bridge)); }
      else { nodes = [...qn.slice(0, -1), ...nodes]; pts = [...qp.slice(0, -1), ...pts]; w = [...qp.slice(0, -1).map(() => q.w), ...w]; over = [false, ...qp.slice(0, -1).map(() => !!q.bridge), ...over.slice(1)]; }
      marks.push(...q.marks);
    }
    out.push({ marks, pts, w, ids, over });
  }
  return out;
}

/** A chain every STEP metres: where, how far along, how wide, and at which samples its nodes lie. */
function resample({ marks, pts, w, over }) {
  const out = [], at = new Map();
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / STEP));
    if (i === 1) out.push({ x: a[0], z: a[1], s: 0, w: w[0], ...(over[1] && { bridge: true }) });
    if (l < 1e-6) continue;
    for (let k = 1; k <= n; k++) out.push({ x: a[0] + ((b[0] - a[0]) * k) / n, z: a[1] + ((b[1] - a[1]) * k) / n, s: s + (l * k) / n, w: Math.min(w[i - 1], w[i]), ...(over[i] && { bridge: true }) });
    s += l;
  }
  // Each node at the sample nearest it (the lanes of a street may lie a little aside of its nodes).
  for (const [n, x, z] of marks) {
    let best = -1, d = 6;
    for (let k = 0; k < out.length; k++) { const e = Math.hypot(out[k].x - x, out[k].z - z); if (e < d) { d = e; best = k; } }
    if (best >= 0 && !at.has(n)) at.set(n, best);
  }
  return { p: out, at };
}

/** A bridge less than so many metres over the ground has no street under it. */
const BROOK = 1.6;
/** So many metres lower at once than it came, a street has the hole under a bridge. */
const HOLE = 0.6;
/** A notch or a hump of this length at most and this depth at least, with both its sides so much steeper than the street on either side of it, is none of the street's. */
const NOTCH = { long: 50, deep: 1.2, sharp: 0.15, side: 8 };
/**
 * Kartverket's ground has no bridges. Where a street runs over the tunnel of a footpath, or over another street, it has the hole under it, and the
 * street dipped into that by up to 7 m; and where a street runs under a wide bridge it has the banks beside, and the street climbed over them. Real
 * streets run straight on in both. Pairs of samples, before and after each such place, to lay the street straight between. Not on a bridge of its
 * own (tools/bridges.mjs lays those), nor where it shares rails.
 */
export function notches(p, raw, ok, on = []) {
  const out = [], n = p.length;
  // The grade over NOTCH.side metres on from each sample.
  const grade = p.map((q, i) => { if (!ok[i]) return undefined; let k = i + 1; while (k < n && (!ok[k] || p[k].s - q.s < NOTCH.side - 1e-6)) k++; return k < n ? { k, g: (raw[k] - raw[i]) / (p[k].s - q.s) } : undefined; });
  for (const sign of [1, -1]) for (let i = 0; i < n - 2; i++) {
    if (!ok[i]) continue;
    // The place ahead from which a line back to here has all between below it (above it, for a hump).
    let j = -1, g = -Infinity, most = 0, free = !p[i].bridge && !on[i];
    for (let k = i + 1; k < n && p[k].s - p[i].s <= NOTCH.long; k++) if (ok[k]) { const m = (sign * (raw[k] - raw[i])) / (p[k].s - p[i].s || 1e-6); if (m > g) { g = m; j = k; } }
    if (j < i + 2 || Math.abs(g) > NOTCH.sharp) continue;
    for (let k = i + 1; k <= j; k++) { if (p[k].bridge || on[k]) free = false; if (ok[k]) most = Math.max(most, sign * (raw[i] - raw[k]) + g * (p[k].s - p[i].s)); }
    if (!free || most < NOTCH.deep) continue;
    let down = -1, up = false; for (let k = i; k < j; k++) { const q = grade[k]; if (!q || q.k > j) continue; if (down < 0 && sign * q.g < g - NOTCH.sharp) down = q.k; else if (down >= 0 && k >= down - 1 && sign * q.g > g + NOTCH.sharp) up = true; }
    if (!up) continue;
    out.push([i, j]); i = j - 1;
  }
  return out;
}

/** A local straight line through the heights within COARSE or FINE metres either way, those far off the rest counting less: no kerb or car is a bump. */
function smooth(p, y, ok, pin, fine = false) {
  const HALF = fine ? FINE : COARSE;
  const n = p.length, out = new Float64Array(n), weight = Float64Array.from(pin, (v) => (v ? PIN : 1));
  // Where there are no heights to go by, the road runs straight between those on either side (ROAD2: the land there jumped at their edge).
  const fill = Float64Array.from(y);
  for (let i = 0, last = -1; i <= n; i++) if (i === n || ok[i]) {
    for (let k = last + 1; k < i; k++) fill[k] = last < 0 ? (i < n ? y[i] : y[k]) : i === n ? y[last] : y[last] + ((y[i] - y[last]) * (p[k].s - p[last].s)) / (p[i].s - p[last].s || 1);
    last = i;
  }
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < n; i++) {
      let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, lo = Infinity, hi = -Infinity;
      for (let j = i; j >= 0 && p[i].s - p[j].s < HALF; j--) put(j);
      for (let j = i + 1; j < n && p[j].s - p[i].s < HALF; j++) put(j);
      function put(j) { if (!ok[j]) return; lo = Math.min(lo, y[j]); hi = Math.max(hi, y[j]); const d = p[j].s - p[i].s, t = 1 - (Math.abs(d) / HALF) ** 3, v = t * t * t * weight[j]; sw += v; sx += v * d; sy += v * y[j]; sxx += v * d * d; sxy += v * d * y[j]; }
      const den = sw * sxx - sx * sx;
      // The line's height where it is, or the mean where the heights are few, and never beyond those it was made from.
      out[i] = sw < 1e-3 ? fill[i] : Math.max(lo, Math.min(hi, den < sw * sw * 4 ? sy / sw : (sy * sxx - sx * sxy) / den));
    }
    const r = Array.from(out, (v, i) => (ok[i] ? Math.abs(y[i] - v) : 0)).filter((v, i) => ok[i]).sort((a, b) => a - b), scale = Math.max(fine ? 1.5 : 0.15, 6 * (r[Math.floor(r.length / 2)] ?? 0));
    for (let i = 0; i < n; i++) { const u = Math.abs(y[i] - out[i]) / scale; weight[i] = pin[i] ? PIN : u < 1 ? (1 - u * u) ** 2 : 0; }
  }
  for (let i = 0; i < n; i++) if (pin[i]) out[i] = y[i];
  return out;
}

/**
 * Profiles of the car roads over the land `height` (metres), smoothed along each, and eased where they meet so that they meet at one height.
 * Where a road crosses rails in the open (`rail(x, z)` gives the nearest one's distance and height) it lies at their height. Each is a list of
 * samples { x, z, s, w, y, dx, dz }, (dx, dz) along the road. Where `fixed(x, z)`, over the cutting of the metro, a road keeps the land as it is.
 */
export function profiles(roads, height, rail, fixed = () => false, known = () => false) {
  const list = chains(roads).map((c) => ({ ...resample(c), ids: c.ids })).filter((c) => c.p.length > 1);
  const spanned = new Set(list.filter((c) => c.p.every((q) => q.bridge)).flatMap((c) => [...c.at.keys()])); // the nodes of bridges
  for (const c of list) {
    // Where the land is kept (KEEP) the game draws its own, but it meets the map's at the edges, and the roads are laid on that there (ROAD2).
    const near = c.p.map((q) => (q.bridge ? { d: Infinity } : rail(q.x, q.z))), own = c.p.map((q) => height(q.x, q.z)), on = near.map((r, i) => r.d < ON && !(own[i] > r.y + ABOVE)), raw = own.map((h, i) => (on[i] ? near[i].y : h)), ok = raw.map((v) => v !== undefined && v > 0.5);
    c.fixed = c.p.map((q) => !q.bridge && fixed(q.x, q.z));
    c.pin = near.map((r, i) => on[i] || c.fixed[i]); c.fine = [...c.ids].every(known);
    // Where a street comes to a bridge the last height of it may be that of the hole under the bridge already: it goes on as it came.
    for (const [m, e] of c.at) if (spanned.has(m) && !c.p[e].bridge && (e === 0 || e === c.p.length - 1)) {
      const by = e ? -1 : 1, from = (l) => { let k = e; while (c.p[k + by] && Math.abs(c.p[k].s - c.p[e].s) < l) k += by; return k; };
      const falls = (a, b) => { for (let k = b; k !== a; k -= by) if (raw[k] - raw[k - by] > 0.17 * Math.abs(c.p[k].s - c.p[k - by].s)) return true; return false; };
      // The last 9 m of it, or more, if it falls farther out already as no street does.
      for (const far of [9, 16, 24]) {
        const a = from(far), b = from(far + 9), l = (k) => Math.abs(c.p[k].s - c.p[a].s); if (l(b) < 6) break; if (far < 24 && falls(a, b)) continue;
        const g = Math.max(-0.1, Math.min(0.1, (raw[a] - raw[b]) / l(b))); if (raw[a] + g * l(e) - raw[e] > HOLE) for (let k = e; k !== a; k += by) raw[k] = raw[a] + g * l(k); break;
      }
    }
    // A bridge over a brook in a pipe is as level as its two ends.
    { const n = c.p.length, line = (i) => raw[0] + ((raw[n - 1] - raw[0]) * c.p[i].s) / c.p[n - 1].s; if (c.p.every((q, i) => q.bridge && line(i) - raw[i] < BROOK)) for (let i = 1; i < n - 1; i++) raw[i] = line(i); }
    if (c.fine) for (const [i, j] of notches(c.p, raw, ok, on)) for (let k = i + 1; k < j; k++) if (ok[k]) raw[k] = raw[i] + ((raw[j] - raw[i]) * (c.p[k].s - c.p[i].s)) / (c.p[j].s - c.p[i].s);
    c.y = smooth(c.p, raw.map((v) => v ?? 0), ok, c.pin, c.fine);
    c.p.forEach((q, i) => { const a = c.p[Math.max(0, i - 1)], b = c.p[Math.min(c.p.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.dx = (b.x - a.x) / l; q.dz = (b.z - a.z) / l; });
    c.ok = ok;
  }
  // Carriageways side by side (Slemdalsveien by Frøen, each way on its own) take the mean of the two, and are smoothed again.
  const C = 20, cells = new Map(), cell = (x, z) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
  list.forEach((c, k) => c.p.forEach((q, i) => { const key = cell(q.x, q.z); if (!cells.has(key)) cells.set(key, []); cells.get(key).push([k, i]); }));
  for (let round = 0; round < 3; round++) {
    const want = list.map((c, k) => c.p.map((q, i) => {
      if (c.pin[i]) return c.y[i];
      const best = new Map();
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [k2, i2] of cells.get(cell(q.x + a * C, q.z + b * C)) ?? []) {
        const o = list[k2].p[i2], d = Math.hypot(o.x - q.x, o.z - q.z);
        if (k2 === k || d > (q.w + o.w) / 2 + TWIN || Math.abs(q.dx * o.dx + q.dz * o.dz) < 0.9 || Math.abs(list[k2].y[i2] - c.y[i]) > TWIN_APART) continue;
        if (d < (best.get(k2)?.d ?? Infinity)) best.set(k2, { d, y: list[k2].y[i2] });
      }
      let sum = c.y[i], n = 1; for (const { y } of best.values()) { sum += y; n++; }
      return sum / n;
    }));
    list.forEach((c, k) => { c.y = smooth(c.p, want[k], c.ok, c.pin, c.fine); });
  }
  // Where roads meet, each is eased towards the mean of them all there, fading out over EASE metres along it.
  const meets = new Map();
  list.forEach((c, k) => { for (const [n, i] of c.at) { if (!meets.has(n)) meets.set(n, []); meets.get(n).push({ c, k, i }); } });
  // Each sample moves by the mean of what the meetings near it want, weighted by how near they are, so that close ones do not add up.
  for (let round = 0; round < 6; round++) {
    const shift = list.map((c) => new Float64Array(c.p.length)), sum = list.map((c) => new Float64Array(c.p.length));
    for (const at of meets.values()) {
      if (at.length < 2) continue;
      // A bridge follows the streets at its ends, not they the ground under it.
      const firm = at.filter(({ c, i }) => !c.p[i].bridge), by = firm.length ? firm : at, mean = by.reduce((a, { c, i }) => a + c.y[i], 0) / by.length;
      for (const { c, k, i } of at) {
        const d = mean - c.y[i];
        for (let j = i; j >= 0 && c.p[i].s - c.p[j].s < EASE; j--) { const f = 1 - (c.p[i].s - c.p[j].s) / EASE; shift[k][j] += d * f; sum[k][j] += f; }
        for (let j = i + 1; j < c.p.length && c.p[j].s - c.p[i].s < EASE; j++) { const f = 1 - (c.p[j].s - c.p[i].s) / EASE; shift[k][j] += d * f; sum[k][j] += f; }
      }
    }
    list.forEach((c, k) => { for (let j = 0; j < c.p.length; j++) if (sum[k][j] && !c.pin[j]) c.y[j] += (shift[k][j] / Math.max(1, sum[k][j])) * 0.8; });
  }
  return list.map((c) => Object.assign(c.p.map((q, i) => ({ ...q, y: c.y[i], ok: c.ok[i], fixed: c.fixed[i] })), { ids: c.ids }));
}

// ---------- heights for the game (ROAD2) ----------
/** Metres that the heights stored with a road may be off its profile between two of them. */
const TOLERANCE = 0.01;
/**
 * The heights the game lays each car road at (`h` of a road in a chunk, src/map.ts): for a piece of road `p` (x, z pairs, as in the chunk) of
 * way `id`, pairs of decimetres along it from its first point and centimetres up, as few as keep within TOLERANCE of its profile. Undefined for
 * ways without one (`profiles` of `roads`).
 */
export function lifts(list) {
  const C = 8, of = new Map(), cells = new Map(), cell = (x, z) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
  list.forEach((p) => { for (const id of p.ids ?? []) of.set(id, p); });
  const index = (p) => { let m = cells.get(p); if (!m) { cells.set(p, m = new Map()); p.forEach((q, i) => { const k = cell(q.x, q.z); if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); } return m; };
  // The height of a profile at a place on it: between the two samples it lies between.
  const at = (p, x, z) => {
    const m = index(p); let best, d = Infinity;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of m.get(cell(x + a * C, z + b * C)) ?? []) for (const j of [i - 1, i]) {
      const q = p[j], r = p[j + 1]; if (!q || !r) continue;
      const ux = r.x - q.x, uz = r.z - q.z, t = Math.max(0, Math.min(1, ((x - q.x) * ux + (z - q.z) * uz) / (ux * ux + uz * uz || 1))), e = Math.hypot(q.x + ux * t - x, q.z + uz * t - z);
      if (e < d) { d = e; best = q.y + (r.y - q.y) * t; }
    }
    return d < 1 ? best : undefined;
  };
  return (id, flat) => {
    const p = of.get(id); if (!p) return undefined;
    const s = [], y = [];
    for (let i = 0, run = 0; i < flat.length; i += 2) {
      if (i) {
        const ax = flat[i - 2], az = flat[i - 1], l = Math.hypot(flat[i] - ax, flat[i + 1] - az), n = Math.max(1, Math.ceil(l / STEP));
        for (let k = 1; k <= n; k++) { s.push(run + (l * k) / n); y.push(at(p, ax + ((flat[i] - ax) * k) / n, az + ((flat[i + 1] - az) * k) / n)); }
        run += l;
      } else { s.push(0); y.push(at(p, flat[0], flat[1])); }
    }
    if (y.some((v) => v === undefined)) return undefined;
    // As few as keep within TOLERANCE: Douglas and Peucker's way, on the heights only.
    const keep = new Uint8Array(s.length); keep[0] = keep[s.length - 1] = 1;
    const stack = [[0, s.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop(); let worst = -1, e = TOLERANCE;
      for (let k = a + 1; k < b; k++) { const v = Math.abs(y[a] + ((y[b] - y[a]) * (s[k] - s[a])) / (s[b] - s[a] || 1) - y[k]); if (v > e) { e = v; worst = k; } }
      if (worst > 0) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
    }
    const out = []; for (let k = 0; k < s.length; k++) if (keep[k]) out.push(Math.round(s[k] * 10), Math.round(y[k] * 100));
    return out;
  };
}

/**
 * Spots for the grid to be fitted to, as world.mjs's are: [x, z, height in cm]. Across each road at its middle, its edges and a little beyond,
 * all at the height of its middle; near the rails of track in the open (`rail`) only where they agree with them, and none
 * nearer the middle of another road than its own, as where two roads lie close the land between them is shared.
 */
export function bedSpots(list, rail, land, fine = () => 1, size = 10) {
  const C = 20, cells = new Map(), cell = (x, z) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
  list.forEach((p, k) => p.forEach((q) => { const c = cell(q.x, q.z); if (!cells.has(c)) cells.set(c, []); cells.get(c).push({ x: q.x, z: q.z, y: q.y, k }); }));
  const theirs = (x, z, k, r, y) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cells.get(cell(x + a * C, z + b * C)) ?? []) if (q.k !== k && Math.hypot(q.x - x, q.z - z) < r && (y === undefined || Math.abs(q.y - y) > APART)) return true; return false; };
  const spots = [], under = new Set();
  spots.under = under; // the grid points under a road, which may move further than those beside it
  list.forEach((p, k) => {
    let last = -Infinity;
    for (const q of p) {
      // Only where the land is Kartverket's finer one: the map's own 50 m grid is smooth already, and hand-made places stand on it as it is.
      if (!q.ok || q.fixed || q.bridge || q.s - last < EVERY || !(fine(q.x, q.z) > 0) || kept(q.x, q.z)) continue;
      last = q.s;
      const hw = q.w / 2;
      for (let i = Math.floor((q.x - hw) / size); i <= Math.ceil((q.x + hw) / size); i++) for (let j = Math.floor((q.z - hw) / size); j <= Math.ceil((q.z + hw) / size); j++) if (Math.hypot(i * size - q.x, j * size - q.z) < hw + 1) under.add(i * 1e5 + j);
      const mid = land(q.x, q.z), y = mid + Math.max(-LIFT, Math.min(LIFT, q.y - mid));
      for (const o of [0, -hw, hw, ...SHOULDERS.flatMap((e) => [-hw - e, hw + e])]) {
        const x = q.x - q.dz * o, z = q.z + q.dx * o;
        const r = rail(x, z);
        if (r.d < ON || (r.d < RAILS && Math.abs(r.y - y) > AGREE) || (o ? theirs(x, z, k, Math.abs(o) - 0.5) : theirs(x, z, k, CLOSE, q.y))) continue;
        // Level across, but where the hill is steeper than LEVEL less so, and not at all from STEEP on.
        const h = o ? land(x, z) : y, keep = Math.max(0, Math.min(1, (Math.abs(h - y) / Math.abs(o || 1) - LEVEL) / (STEEP - LEVEL)));
        if (keep < 1) spots.push([x, z, (y + (h - y) * keep) * 100]);
      }
    }
  });
  return spots;
}

/**
 * Fits the grid to the roads' spots and, after each round, to the others of world.mjs (`spots`, the rails and the land over tunnels); then
 * those alone, as world.mjs fits them, so that they keep the last word. Others than those the roads moved are left as they are. `ground(i, j)` and `set(i, j, cm)` are the grid's; the roads leave
 * the points where `frozen(i, j)` as they are (by the metro's cutting, whose edges and decks are Kartverket's).
 */
export function refit({ beds, spots, ground, set, size, frozen = () => false }) {
  // The land as it was where it is moved: by the roads (`laid`), and then by the others to fit it again.
  const was = new Map(), laid = new Set(), K = (a, b) => a * 1e5 + b, keep = (a, b) => { if (!was.has(K(a, b))) was.set(K(a, b), ground(a, b)); return was.get(K(a, b)); };
  const stuck = new Map(), held = (a, b) => { const k = K(a, b); let r = stuck.get(k); if (r === undefined) stuck.set(k, (r = frozen(a, b))); return r; }; // frozen, once for each point
  const free = (a, b, h) => { const m = held(a, b) ? 0 : (beds.under?.has(K(a, b)) ? UNDER : CAP) * 100, o = keep(a, b); laid.add(K(a, b)); return Math.max(o - m, Math.min(o + m, h)); };
  const move = (a, b, h, road) => { if (road) set(a, b, free(a, b, h)); else { keep(a, b); set(a, b, h); } };
  const nudge = (s, lo, hi, road) => { // BUILDCACHE: the corners each once, and nothing made for each spot: build-map runs this some 50 million times
    const x = s[0], z = s[1], y = s[2], least = s[3], i = Math.floor(x / size), j = Math.floor(z / size), u = x / size - i, v = z / size - j, low = u + v < 1;
    const w0 = low ? 1 - u - v : 0, w1 = low ? u : 1 - v, w2 = low ? v : 1 - u, w3 = low ? 0 : u + v - 1;
    // Where no road moved the land it stays as world.mjs left it; near a road the others are fitted as world.mjs fits them, further off only
    // as far as world.mjs did in its last rounds, so that their land is as it was wherever that is good enough.
    if (!road) {
      const k0 = K(i, j), k1 = K(i + 1, j), k2 = K(i, j + 1), k3 = K(i + 1, j + 1);
      if (!(laid.has(k0) || laid.has(k1) || laid.has(k2) || laid.has(k3))) { if (!(was.has(k0) || was.has(k1) || was.has(k2) || was.has(k3))) return; lo = Math.min(lo, -8); hi = Math.max(hi, 16); }
    }
    const g0 = ground(i, j), g1 = ground(i + 1, j), g2 = ground(i, j + 1), g3 = ground(i + 1, j + 1), err = y - (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3);
    if ((least && err <= 0) || (err > lo && err < hi)) return;
    const f = (0.5 * err) / (w0 ** 2 + w1 ** 2 + w2 ** 2 + w3 ** 2);
    move(i, j, g0 + f * w0, road); move(i + 1, j, g1 + f * w1, road); move(i, j + 1, g2 + f * w2, road); move(i + 1, j + 1, g3 + f * w3, road);
  };
  for (let round = 0; round < 110; round++) {
    for (const s of beds) nudge(s, -2, 2, true);
    for (const s of spots) nudge(s, -1, 1);
  }
  for (let round = 0; round < 260; round++) { const lo = round < 30 ? -1 : round < 200 ? -3 : -8, hi = round < 30 ? 1 : round < 200 ? 9 : 16; for (const s of spots) nudge(s, lo, hi); }
}

/** Most the fit takes a point of the grid past what is asked of it, in centimetres. */
const FAR = 200;
/**
 * Where one track passes over another, or a tunnel's cover ends beside the rails, the fit cannot have both, and pushes the corners between
 * them ever further apart: pits 30 m deep and peaks of 18 m by the viaducts at Brynseng. No corner of a square with a spot in it ends further
 * than FAR over or under all that is asked there and the `bare` land (in centimetres). Returns how many it brought back.
 */
export function noPeaks({ spots, ground, set, bare, size }) {
  const asked = new Map(); let n = 0;
  for (const [x, z, y] of spots) {
    const i = Math.floor(x / size), j = Math.floor(z / size);
    for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) { const k = `${a},${b}`, q = asked.get(k); if (!q) asked.set(k, { a, b, lo: y, hi: y }); else { q.lo = Math.min(q.lo, y); q.hi = Math.max(q.hi, y); } }
  }
  for (const { a, b, lo, hi } of asked.values()) { const h = ground(a, b), o = bare(a, b), to = Math.max(Math.min(lo, o) - FAR, Math.min(Math.max(hi, o) + FAR, h)); if (to !== h) { set(a, b, to); n++; } }
  return n;
}

/**
 * The last word of the fit: no rail lies under the land. Refit draws the land to all its spots at once, and where they cannot all be had (a
 * track beside a lower one, or by a tunnel whose cover wants the land up) it settles between them, some decimetres over the lower rails.
 * Here the land goes down, only for the rails (`least` spots, the tunnels' cover, have no say), until it is no more than OVER centimetres
 * over where it should lie beside every one; and where that takes it too far down beside others, they have it back but for BELOW. No point
 * of the grid ends higher than it was, or more than DEEP under the lowest rail near it: where one track passes over another both cannot be had,
 * and the two would push the land ever further apart.
 */
const OVER = 3, BELOW = 16, DEEP = 200;
export function clearRails({ spots, ground, set, size }) {
  const at = (s) => {
    const i = Math.floor(s[0] / size), j = Math.floor(s[1] / size), u = s[0] / size - i, v = s[1] / size - j, w = u + v < 1 ? [1 - u - v, u, v, 0] : [0, 1 - v, 1 - u, u + v - 1];
    const c = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], g = c.map(([a, b]) => ground(a, b)); return { c, g, w, err: g.reduce((a, h, k) => a + h * w[k], 0) - s[2] };
  };
  const rails = spots.filter((s) => !s[3]), first = rails.map((s) => at(s).err), room = new Map(); let low = 0;
  for (const s of rails) for (const [a, b] of at(s).c) { const id = `${a},${b}`, h = ground(a, b), q = room.get(id); room.set(id, { top: h, foot: Math.min(q?.foot ?? h, s[2] - DEEP) }); }
  const move = ({ c, g, w }, by) => { const f = by / w.reduce((a, k) => a + k * k, 0); c.forEach(([a, b], k) => { if (w[k]) { const q = room.get(`${a},${b}`), h = Math.min(q.top, Math.max(q.foot, g[k] + f * w[k])); set(a, b, h); low = Math.max(low, q.top - h); } }); };
  for (let round = 0; round < 700; round++) {
    let moved = false;
    rails.forEach((s, k) => {
      const p = at(s), least = Math.min(-BELOW, first[k]);
      if (p.err > OVER) { move(p, OVER * 0.8 - p.err); moved = true; } else if (round < 500 && p.err < least - 0.5) { move(p, least - p.err); moved = true; }
    });
    if (!moved) break;
  }
  return { low }; // the most a point of the grid went down
}

/**
 * And where the land ended more than LEAN centimetres under where it should lie beside a rail, as between a bank and a bridge's end (by Brynseng,
 * Øvre Sinsen and Munkelia), the corner of the grid it hangs by comes up again, but never so far that it lies more than 3 cm (4 where
 * the corner has next to no say) over the height of any other rail round it (their tops stand up 5), nor more than RISE. Returns the most one came up.
 */
const LEAN = 14, RISE = 40;
export function liftRails({ spots, ground, set, size }) {
  const rails = spots.filter((s) => !s[3]).map((s) => {
    const i = Math.floor(s[0] / size), j = Math.floor(s[1] / size), u = s[0] / size - i, v = s[1] / size - j;
    return { y: s[2], c: u + v < 1 ? [[i, j, 1 - u - v], [i + 1, j, u], [i, j + 1, v]] : [[i + 1, j, 1 - v], [i, j + 1, 1 - u], [i + 1, j + 1, u + v - 1]] };
  }), by = new Map(), was = new Map(), off = (s) => s.c.reduce((a, [i, j, w]) => a + ground(i, j) * w, 0) - s.y; let most = 0;
  for (const s of rails) for (const [i, j, w] of s.c) if (w > 0.01) { const k = `${i},${j}`; if (!by.has(k)) by.set(k, []); by.get(k).push([s, w]); }
  const low = rails.map((s) => [s, off(s)]).filter(([, d]) => d < -LEAN).sort((a, b) => b[1] - a[1]).map(([s]) => s);
  for (let round = 0, moved = true; moved && round < 20; round++) {
    moved = false;
    // The least of them first: one far down by a bridge's end may be past help, and would take the room.
    for (const s of low) for (const [i, j, w] of [...s.c].sort((a, b) => b[2] - a[2])) {
      const need = -LEAN - off(s); if (need <= 0.5 || w < 0.1) continue;
      const k = `${i},${j}`, h = ground(i, j); if (!was.has(k)) was.set(k, h);
      const to = Math.min(need / w, was.get(k) + RISE - h, ...by.get(k).map(([o, v]) => (OVER + (v < 0.1 ? 3 : 2) - off(o)) / v)); if (to < 0.5) continue;
      set(i, j, h + to); most = Math.max(most, h + to - was.get(k)); moved = true;
    }
  }
  return most;
}

/** Most a street of the places climbs from one point to the next, 10 m on, in centimetres. */
const STAIR = 150;
/**
 * Where a street (`lines`: its points in order) climbs more than STAIR from one point to the next, the land under both gives way, but for the
 * grid points the rails lie on (`kept`).
 */
export function gentleStreets({ lines, ground, set, size, kept }) {
  // Between the four corners round a point, as the map's streets are measured (tests/places.test.ts).
  const at = ({ x, z }) => { const i = Math.floor(x / size), j = Math.floor(z / size), u = x / size - i, v = z / size - j, c = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]; return { c, w, h: c.reduce((a, [p, q], k) => a + ground(p, q) * w[k], 0) }; };
  for (let round = 0, moved = true; moved && round < 400; round++) {
    moved = false;
    for (const l of lines) for (let k = 1; k < l.length; k++) {
      const a = at(l[k - 1]), b = at(l[k]), over = Math.abs(b.h - a.h) - STAIR; if (over <= 0) continue;
      const by = new Map(); for (const [q, sign] of [[a, 1], [b, -1]]) q.c.forEach(([i, j], n) => { if (!kept(i, j)) { const id = `${i},${j}`; by.set(id, { i, j, w: (by.get(id)?.w ?? 0) + sign * q.w[n] }); } });
      const sum = [...by.values()].reduce((s, p) => s + p.w * p.w, 0); if (sum < 0.01) continue;
      moved = true; for (const { i, j, w } of by.values()) set(i, j, ground(i, j) + (Math.sign(b.h - a.h) * (over + 2) * w) / sum);
    }
  }
}
