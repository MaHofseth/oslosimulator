// Heights from Kartverket's models of 1 m: 'dtm1' is the bare ground, 'dom1' has houses, bridges and trees on it. 50 places a request, four at a time.
// Used by every tool that asks for them. Heights: Kartverket, hoydedata.no (CC BY 4.0).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { unproject } from './geo.mjs';
/** Milliseconds a request may take before it is given up and asked again. */
const PATIENCE = 20_000;
/** The height at each point, or null where the model has none: measure() and inParts() stop at those. */
export async function sample(kind, pts) {
  const out = new Array(pts.length); let i = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (i < pts.length) {
      const k = i; i += 50;
      const q = pts.slice(k, k + 50).map(([x, z]) => unproject(x, z).reverse().map((v) => +v.toFixed(7)));
      for (let t = 0; ; t++) {
        try {
          const r = await fetch(`https://ws.geonorge.no/hoydedata/v1/datakilder/${kind}/punkt?koordsys=4258&punkter=${encodeURIComponent(JSON.stringify(q))}`, { signal: AbortSignal.timeout(PATIENCE) });
          const got = (await r.json()).punkter;
          if (got?.length !== q.length) throw new Error(`${got?.length ?? 'no'} heights for ${q.length} points`);
          got.forEach((p, n) => { out[k + n] = p.z; });
          break;
        } catch (e) { if (t === 3) throw e; await new Promise((r) => setTimeout(r, 1500)); }
      }
    }
  }));
  return out;
}
const unknown = (got) => got.flatMap((v, k) => (Number.isFinite(v) ? [] : [k]));
/** Asks once more for the heights in `got` that are not numbers, each of the kind and place in `asks`, and throws, naming the places, if some still are not. */
async function complete(asks, got, keep = () => {}) {
  for (const kind of new Set(unknown(got).map((k) => asks[k][0]))) {
    const ks = unknown(got).filter((k) => asks[k][0] === kind), again = await sample(kind, ks.map((k) => asks[k][1]));
    ks.forEach((k, i) => { got[k] = again[i]; });
    keep();
  }
  const gone = unknown(got);
  if (gone.length) throw new Error(`${gone.length} heights missing: ${gone.slice(0, 20).map((k) => `${asks[k][0]} at ${asks[k][1].slice(0, 2).join(',')}`).join('; ')}${gone.length > 20 ? ' and more' : ''}`);
  return got;
}
/** The height at each point, a number for all of them, or it throws. `ask` is what asks the first time. */
export const measure = async (kind, pts, ask = sample) => complete(pts.map((p) => [kind, p]), await ask(kind, pts));
/**
 * The same for long lists, `lists` of [kind, points], one after the other: in parts of up to 2000, kept in the file `part` as they come, so
 * that a lost connection does not lose the rest. The file knows which points it is for: made for others, it is begun anew.
 */
export async function inParts(lists, part) {
  const asks = lists.flatMap(([kind, pts]) => pts.map(([x, z]) => [kind, [x, z]])), of = createHash('sha256').update(JSON.stringify(asks)).digest('hex');
  const old = existsSync(part) ? JSON.parse(readFileSync(part, 'utf8')) : undefined, got = old?.of === of ? old.got : [];
  if (old && old.of !== of) console.log(`${part} is for other points: begun anew`);
  const keep = () => writeFileSync(part, JSON.stringify({ of, got }));
  while (got.length < asks.length) {
    const k = got.length, kind = asks[k][0];
    let e = k; while (e < asks.length && e < k + 2000 && asks[e][0] === kind) e++; // one kind a part
    for (let t = 0; ; t++) {
      try { got.push(...(await sample(kind, asks.slice(k, e).map((q) => q[1])))); break; } catch (err) { if (t === 5) throw err; console.log(`retrying at ${k}: ${err.message}`); await new Promise((r) => setTimeout(r, 5000)); }
    }
    keep(); console.log(`${got.length} of ${asks.length}`);
  }
  return complete(asks, got, keep);
}
/**
 * Heights a file keeps for good, in `have`: `grid`, a list, and others by 'x,z'. Only those not there yet are asked for. An `ask` may give
 * estimates, its answer then marked `estimate`: `have.estimates` says which those are, and the next run asks for them again. Both return how many were asked for.
 */
export async function keepGrid(have, pts, ask) {
  if (have.grid && !unknown(have.grid).length && !have.estimates?.grid) return 0;
  have.grid = await ask(pts); mark(have, 'grid', have.grid.estimate);
  return pts.length;
}
export async function keepAlong(have, name, pts, ask) {
  const known = new Map(Object.entries(have[name] ?? {})), guess = new Set(have.estimates?.[name]);
  const need = pts.filter(([x, z]) => !Number.isFinite(known.get(`${x},${z}`)) || guess.has(`${x},${z}`)), got = need.length ? await ask(need) : [];
  need.forEach(([x, z], k) => { known.set(`${x},${z}`, got[k]); if (got.estimate) guess.add(`${x},${z}`); else guess.delete(`${x},${z}`); });
  have[name] = Object.fromEntries(known); mark(have, name, guess.size ? [...guess] : undefined);
  return need.length;
}
function mark(have, name, what) {
  const { [name]: _, ...rest } = have.estimates ?? {};
  if (what) rest[name] = what;
  if (Object.keys(rest).length) have.estimates = rest; else delete have.estimates;
}
/** A line with a point at least every `step` metres: [x, z, metres along]. */
export function dense(p, step) {
  const out = []; let s = 0;
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.ceil(l / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n, +(s + (l * k) / n).toFixed(1)]);
    s += l;
  }
  return out;
}
