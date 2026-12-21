// Bakes public/map/backdrop.json, the quiet map of Oslo behind the tram network in the start menu (format: src/backdrop.ts).
// Usage: node tools/backdrop.mjs. The raw data is fetched once and kept in data/raw/backdrop; delete a file there to get it anew.
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { project, unproject } from './geo.mjs';
import { inside } from './osm.mjs';

const UA = { 'User-Agent': 'osm-data-script/1.0' };
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const RAW = 'data/raw/backdrop';
/** What the file covers, in metres: the menu fades it out towards these edges. */
const BOX = [-21000, -20500, 19500, 15500]; // wide enough for the whole T-bane, out to Kolsås and Vestli, also zoomed in at its ends
/** Fetched in pieces, each kept in a file of its own, so that widening BOX fetches only what is new. */
const PIECES = [{ file: '', box: [-17000, -18500, 18000, 15500] }, { file: '-north', box: [-17000, -20500, 18000, -18500] }, { file: '-west', box: [-18500, -20500, -17000, 15500] },
  { file: '-west2', box: [-21000, -20500, -18500, 15500] }, { file: '-east', box: [18000, -20500, 19500, 15500] }];

const within = (box, pad) => { const [north, west] = unproject(box[0], box[1]), [south, east] = unproject(box[2], box[3]); return [south - pad / 2, west - pad, north + pad / 2, east + pad].map((v) => v.toFixed(3)).join(','); };
const QUERIES = {
  nature: (box) => `[out:json][timeout:90][bbox:${within(box, 0.02)}];(way[natural=coastline];way[natural=water](if:length()>900);relation[natural=water];way[waterway=river];`
    + 'way[source="Kartverket Markagrensen"];relation[source="Kartverket Markagrensen"];way[leisure=park](if:length()>900);relation[leisure=park];way[landuse=cemetery](if:length()>900);way[natural=wood](if:length()>1600);relation[natural=wood];relation[landuse=recreation_ground];);out body geom;',
  // The whole T-bane, for the metro's map: what is not laid in the game yet is drawn grey, as coming.
  metro: (box) => `[out:json][timeout:90][bbox:${within(box, 0)}];(way[railway=subway][!service];node[railway~"^(station|halt)$"][station~"^(subway|light_rail)$"];node[public_transport=station][subway=yes];node[public_transport=stop_position][subway=yes];);out body geom;`,
  roads: (box) => `[out:json][timeout:90][bbox:${within(box, 0)}];way[highway~"^(motorway|trunk|primary|secondary|tertiary)$"];out body geom;`,
};

/** Everything fetched for `name`, in all PIECES, each element once. */
async function raw(name) {
  const seen = new Set(), out = [];
  for (const { file, box } of PIECES) for (const e of await piece(name, file, box)) { const id = `${e.type}/${e.id}`; if (!seen.has(id)) { seen.add(id); out.push(e); } }
  return out;
}
async function piece(name, part, box) {
  const file = `${RAW}/${name}${part}.json`;
  if (!(await access(file).then(() => true, () => false))) {
    await mkdir(RAW, { recursive: true });
    let text;
    for (const url of OVERPASS) {
      try {
        const r = await fetch(url, { method: 'POST', headers: UA, body: new URLSearchParams({ data: QUERIES[name](box) }), signal: AbortSignal.timeout(120_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const json = await r.json();
        if (json.remark) throw new Error(json.remark);
        text = JSON.stringify(json.elements);
        break;
      } catch (e) { console.error(name, new URL(url).host, e.message); }
    }
    if (!text) throw new Error('No map server answered: try again later');
    await writeFile(`${file}.tmp`, text);
    await rename(`${file}.tmp`, file);
  }
  return JSON.parse(await readFile(file, 'utf8'));
}

// --- geometry: points are [x, z] in the game's local metres ---

const { edges } = JSON.parse(await readFile('public/map/network.json', 'utf8')), net = [Infinity, Infinity, -Infinity, -Infinity];
for (const { p, depot } of edges) if (!depot) for (let i = 0; i < p.length; i += 2) { net[0] = Math.min(net[0], p[i]); net[1] = Math.min(net[1], p[i + 1]); net[2] = Math.max(net[2], p[i]); net[3] = Math.max(net[3], p[i + 1]); }
/** How far a place is from the rectangle round the network. Any point of that can be in the middle of the view at any zoom, what is beyond it only towards the edge. */
const off = ([x, z]) => Math.max(net[0] - x, x - net[2], net[1] - z, z - net[3], 0);
/** What may be lost, in metres: next to nothing where one can zoom in, about a pixel where only the whole view reaches. */
const tolerance = (p) => { const d = off(p); return d < 1500 ? 9 : d < 4000 ? 24 : 45; };
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Douglas-Peucker with a tolerance that depends on the place. */
function simplify(p, loss = 1) {
  const keep = new Uint8Array(p.length), todo = [[0, p.length - 1]];
  keep[0] = keep[p.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), dx = p[b][0] - p[a][0], dz = p[b][1] - p[a][1], len2 = dx * dx + dz * dz;
    let most = 1, at = 0;
    for (let i = a + 1; i < b; i++) {
      const ex = p[i][0] - p[a][0], ez = p[i][1] - p[a][1], t = len2 ? Math.max(0, Math.min(1, (ex * dx + ez * dz) / len2)) : 0;
      const d = Math.hypot(ex - t * dx, ez - t * dz) / (tolerance(p[i]) * loss);
      if (d > most) { most = d; at = i; }
    }
    if (at) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
/** Positive when the ring goes clockwise on the map. */
const area = (ring) => ring.reduce((a, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return a + x * q - p * z; }, 0) / 2;

/** Sutherland-Hodgman: a ring cut to BOX. */
function clip(ring) {
  for (const [axis, side, limit] of [[0, 1, BOX[0]], [1, 1, BOX[1]], [0, -1, BOX[2]], [1, -1, BOX[3]]]) {
    const out = [], ok = (p) => (p[axis] - limit) * side >= 0;
    ring.forEach((p, i) => {
      const q = ring.at(i - 1);
      if (ok(p) !== ok(q)) { const t = (limit - q[axis]) / (p[axis] - q[axis]); out.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]); }
      if (ok(p)) out.push(p);
    });
    ring = out;
    if (!ring.length) break;
  }
  return ring;
}

const points = (g) => g.map(({ lat, lon }) => project(lat, lon)), key = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
/** Joins lines end to end. With `turn` a line may be turned round, as in the members of a relation; the coast must not be. */
function join(lines, turn) {
  const left = new Set(lines), ends = new Map(), put = (k, l) => { if (!ends.has(k)) ends.set(k, new Set()); ends.get(k).add(l); };
  for (const l of lines) { put(key(l[0]), l); if (turn) put(key(l.at(-1)), l); }
  // What nothing leads to goes first, so that no line is begun in its middle.
  const last = new Set(lines.map((l) => key(l.at(-1)))), out = [];
  for (const start of turn ? lines : [...lines].sort((a, b) => last.has(key(a[0])) - last.has(key(b[0])))) {
    if (!left.delete(start)) continue;
    let line = start;
    for (let side = 0; side < (turn ? 2 : 1); side++) {
      while (key(line[0]) !== key(line.at(-1))) {
        const k = key(line.at(-1)), next = [...(ends.get(k) ?? [])].find((l) => left.has(l));
        if (!next) break;
        left.delete(next);
        line = line.concat((key(next[0]) === k ? next : [...next].reverse()).slice(1));
      }
      if (turn) line = [...line].reverse();
    }
    out.push(line);
  }
  return out;
}
const closed = (l) => l.length > 3 && key(l[0]) === key(l.at(-1));
/** Outer rings clockwise and holes the other way, so that areas may overlap in one path. */
const wind = (rings) => rings.map((r) => { const hole = rings.filter((o) => o !== r && inside(r[0], o)).length % 2; return area(r) > 0 === !hole ? r : [...r].reverse(); });
const rings = (e) => wind((e.type === 'way' ? [points(e.geometry)] : join(e.members.filter((m) => m.type === 'way' && m.geometry).map((m) => points(m.geometry)), true)).filter(closed).map((r) => r.slice(0, -1)));
/** Rings worth showing: cut, simplified, and none smaller than `least` square metres, or six times that where it is only seen from afar. */
const shown = (list, least, loss) => list.map(clip).filter((r) => r.length > 2 && Math.abs(area(r)) > least * (off(r[0]) < 1500 ? 1 : 6)).map((r) => {
  const half = r.reduce((b, p, i) => (far(p, r[0]) > far(r[b], r[0]) ? i : b), 0);
  return [...simplify(r.slice(0, half + 1), loss), ...simplify([...r.slice(half), r[0]], loss).slice(1, -1)];
}).filter((r) => r.length > 2);

/** The sea as rings. Along the coast OpenStreetMap has the sea on the right, so what leaves the box goes on round its edge, clockwise, until the next coast comes in. */
function sea(coast) {
  const [x0, z0, x1, z1] = BOX, lines = join(coast, false), pieces = [], on = ([x, z]) => x > x0 && x < x1 && z > z0 && z < z1;
  const edge = (p, q) => { // from p inside to q outside
    let t = 1;
    for (const [i, lo, hi] of [[0, x0, x1], [1, z0, z1]]) if (q[i] < lo) t = Math.min(t, (lo - p[i]) / (q[i] - p[i])); else if (q[i] > hi) t = Math.min(t, (hi - p[i]) / (q[i] - p[i]));
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  for (const l of lines) if (!closed(l)) {
    if (on(l[0]) || on(l.at(-1))) throw new Error(`The coast stops inside the box, near ${[l[0], l.at(-1)].map((p) => p.map(Math.round)).join(' or ')}`);
    let piece;
    l.forEach((p, i) => {
      if (i && on(p) && !on(l[i - 1])) piece = [edge(p, l[i - 1])];
      if (on(p)) piece.push(p);
      else if (i && on(l[i - 1])) pieces.push([...piece, edge(l[i - 1], p)]);
    });
  }
  const w = x1 - x0, h = z1 - z0, round = 2 * (w + h), corners = [[0, [x0, z0]], [w, [x1, z0]], [w + h, [x1, z1]], [2 * w + h, [x0, z1]]], near = (a, b) => Math.abs(a - b) < 0.01;
  const at = ([x, z]) => (near(z, z0) ? x - x0 : near(x, x1) ? w + z - z0 : near(z, z1) ? w + h + x1 - x : 2 * w + h + z1 - z);
  const left = new Set(pieces), out = [];
  for (const first of pieces) if (left.has(first)) {
    const ring = [];
    for (let piece = first; left.delete(piece);) {
      const from = at(piece.at(-1)), ahead = (s) => (s - from + round) % round, next = pieces.reduce((a, b) => (ahead(at(b[0])) < ahead(at(a[0])) ? b : a));
      ring.push(...piece, ...corners.filter(([s]) => ahead(s) < ahead(at(next[0]))).sort((a, b) => ahead(a[0]) - ahead(b[0])).map(([, c]) => c));
      piece = next;
    }
    out.push(ring);
  }
  return [...out, ...lines.filter(closed).map((l) => l.slice(0, -1))]; // islands turn the other way by themselves
}

// --- streets ---

/** Ways joined to long lines, going on where the next one is straightest. Roundabouts shrink to a point. Longest first. */
function streets(ways) {
  const at = new Map(), centre = new Map();
  for (const w of ways) w.nodes.forEach((id, i) => at.set(id, project(w.geometry[i].lat, w.geometry[i].lon)));
  const round = ({ tags }) => tags.junction === 'roundabout' || tags.junction === 'circular';
  for (const w of ways) if (round(w)) {
    const c = [0, 1].map((i) => w.nodes.reduce((a, id) => a + at.get(id)[i], 0) / w.nodes.length);
    for (const id of w.nodes) centre.set(id, centre.get(id) ?? c);
  }
  const lines = ways.filter((w) => !round(w)).map((w) => w.nodes.map((id) => centre.get(id) ?? at.get(id)).filter((p, i, all) => p !== all[i - 1])).filter((l) => l.length > 1);
  const ends = new Map(), left = new Set(lines), length = (l) => l.reduce((s, p, i) => (i ? s + far(p, l[i - 1]) : 0), 0);
  for (const l of lines) for (const k of new Set([key(l[0]), key(l.at(-1))])) ends.set(k, [...(ends.get(k) ?? []), l]);
  const way = (a, b) => { const d = far(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; }, out = [];
  for (const start of lines.map((l) => [length(l), l]).sort((a, b) => b[0] - a[0]).map(([, l]) => l)) {
    if (!left.delete(start)) continue;
    let line = start;
    for (let side = 0; side < 2; side++) {
      for (;;) {
        const k = key(line.at(-1)), d = way(line.at(-2), line.at(-1));
        let best, most = 0.5;
        for (const l of ends.get(k) ?? []) if (left.has(l)) {
          const t = key(l[0]) === k ? l : [...l].reverse(), e = way(t[0], t[1]), dot = d[0] * e[0] + d[1] * e[1];
          if (dot > most) { most = dot; best = [l, t]; }
        }
        if (!best) break;
        left.delete(best[0]);
        line = line.concat(best[1].slice(1));
      }
      line = [...line].reverse();
    }
    out.push(line);
  }
  return out.map((l) => [length(l), l]).sort((a, b) => b[0] - a[0]).map(([, l]) => l);
}
const CELL = 40, STEP = 12;
/** Leaves out what runs beside a street that is there already, mostly the other half of a dual carriageway, and lets the rest end in that street. `taken` fills up from call to call. */
function thin(lines, taken, least) {
  const out = [], cell = (p) => [Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)];
  const put = (t) => { const k = cell(t.p).join(); if (!taken.has(k)) taken.set(k, []); taken.get(k).push(t); };
  const beside = ({ p, d }) => {
    const [i, j] = cell(p);
    let near, most = CELL;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of taken.get(`${i + a},${j + b}`) ?? []) if (far(t.p, p) < most && Math.abs(t.d[0] * d[0] + t.d[1] * d[1]) > 0.8) { most = far(t.p, p); near = t.p; }
    return near;
  };
  for (const line of lines) {
    const late = []; // a line may come back beside itself
    let run = [], from;
    const end = (to) => { if (run.length * STEP > least) out.push([...(from ? [from] : []), ...run, ...(to ? [to] : [])]); run = []; };
    line.forEach((q, i) => {
      const p = line[i - 1], len = p && far(p, q), n = p ? Math.max(1, Math.ceil(len / STEP)) : 0;
      for (let k = i > 1 ? 1 : 0; k <= n && p; k++) {
        const dot = { p: [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n], d: [(q[0] - p[0]) / (len || 1), (q[1] - p[1]) / (len || 1)] }, near = beside(dot);
        if (near) { if (run.length) end(near); from = near; continue; }
        run.push(dot.p);
        late.push(dot);
        if (late.length > 25) put(late.shift());
      }
    });
    end();
    late.forEach(put);
  }
  return out;
}
/** The parts of a line inside BOX. */
function cut(line) {
  const out = [[]];
  for (const p of line) if (p[0] > BOX[0] && p[0] < BOX[2] && p[1] > BOX[1] && p[1] < BOX[3]) out.at(-1).push(p); else if (out.at(-1).length) out.push([]);
  return out.filter((l) => l.length > 1);
}

/** The T-bane's stations, one each, in whole metres: where a name is on more than one node, the middle of them. */
function halls(nodes) {
  const by = new Map();
  for (const n of nodes) { const [x, z] = project(n.lat, n.lon); (by.get(n.tags.name) ?? by.set(n.tags.name, []).get(n.tags.name)).push([x, z]); }
  return [...by].map(([name, ps]) => [Math.round(ps.reduce((s, p) => s + p[0], 0) / ps.length), Math.round(ps.reduce((s, p) => s + p[1], 0) / ps.length), name]).filter(([x, z]) => x > BOX[0] && x < BOX[2] && z > BOX[1] && z < BOX[3]);
}

// --- what goes in ---

/** An SVG path in whole metres, each point told from the one before: small, and ready to be drawn. */
function path(lines, close = '') {
  return lines.map((l) => {
    let [x, z] = l[0].map(Math.round), d = '';
    for (const p of l.slice(1)) {
      const [a, b] = p.map(Math.round);
      if (a !== x || b !== z) d += `${d && a >= x ? ' ' : ''}${a - x}${b >= z ? ' ' : ''}${b - z}`;
      x = a; z = b;
    }
    return d && `M${l[0].map(Math.round).join(' ')}l${d}${close}`;
  }).join('');
}

const nature = await raw('nature'), ways = await raw('roads'), metro = await raw('metro');
const marka = nature.filter((e) => e.tags.source === 'Kartverket Markagrensen').flatMap(rings), wild = (p) => marka.some((r) => inside(p, r));
const areas = (test, least, loss) => shown(nature.filter((e) => test(e.tags)).flatMap(rings), least, loss);
const green = (t) => t.leisure === 'park' || t.landuse === 'cemetery' || (t.landuse === 'recreation_ground' && t.name === 'Ekebergsletta');
const rivers = ['Akerselva', 'Akerselvakulverten', 'Alna', 'Lysakerelva', 'Ljanselva', 'Sandvikselva'];

// An underpass stays, a tunnel does not: it would run through the fjord.
const under = ({ tags }) => tags.tunnel && tags.tunnel !== 'building_passage';
const tunnels = new Set(streets(ways.filter(under)).filter((l) => far(l[0], l.at(-1)) > 250).flatMap((l) => l.map(key)));
const open = ways.filter((w) => !under(w) || !points(w.geometry).every((p) => tunnels.has(key(p))));
const taken = new Map(), layer = (kinds, least, reach) => thin(streets(open.filter((w) => kinds.includes(w.tags.highway))), taken, least).flatMap(cut).map((l) => simplify(l)).filter((l) => l.some((p) => off(p) < reach));

const out = {
  box: BOX,
  forest: path(shown(marka, 100_000, 1.8), 'z'),
  park: path([...areas(green, 40_000, 1.5), ...areas((t) => t.natural === 'wood', 160_000, 2.6)].filter((r) => off(r[0]) < 1500 && !wild(r[0])), 'z'),
  water: path([...shown(sea(nature.filter((e) => e.tags.natural === 'coastline').map((e) => points(e.geometry))), 4000, 1.2), ...areas((t) => t.natural === 'water', 40_000, 1.5)], 'z'),
  river: path(join(nature.filter((e) => e.tags.waterway && rivers.includes(e.tags.name) && !(e.tags.name === 'Alna' && e.tags.tunnel)).map((e) => points(e.geometry)), true).flatMap(cut).map((l) => simplify(l))),
  road: path(layer(['motorway', 'trunk', 'primary'], 250, Infinity)),
  street: path(layer(['secondary'], 150, 2500)),
  lane: path(layer(['tertiary'], 320, 500)),
  subway: path(metro.filter((e) => e.type === 'way').map((e) => points(e.geometry)).flatMap(cut).map((l) => simplify(l))),
  halls: halls(metro.filter((e) => e.type === 'node' && e.tags?.name)),
};
const text = JSON.stringify(out), file = 'public/map/backdrop.json';
await writeFile(`${file}.tmp`, text);
await rename(`${file}.tmp`, file);
console.log(`${file}: ${(text.length / 1000).toFixed(1)} kB`, Object.entries(out).map(([k, v]) => `${k} ${v.length}`).join(', '));
