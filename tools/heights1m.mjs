// Heights from Kartverket's models of 1 m: 'dtm1' is the bare ground, 'dom1' has houses, bridges and trees on it. 50 places a request, four at a time.
// Used by tools/oslos and tools/sinsen. Heights: Kartverket, hoydedata.no (CC BY 4.0).
import { unproject } from './geo.mjs';
export async function sample(kind, pts) {
  const out = new Array(pts.length); let i = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (i < pts.length) {
      const k = i; i += 50;
      const q = pts.slice(k, k + 50).map(([x, z]) => unproject(x, z).reverse().map((v) => +v.toFixed(7)));
      for (let t = 0; ; t++) {
        try {
          const r = await fetch(`https://ws.geonorge.no/hoydedata/v1/datakilder/${kind}/punkt?koordsys=4258&punkter=${encodeURIComponent(JSON.stringify(q))}`);
          (await r.json()).punkter.forEach((p, n) => { out[k + n] = p.z; });
          break;
        } catch (e) { if (t === 3) throw e; await new Promise((r) => setTimeout(r, 1500)); }
      }
    }
  }));
  return out;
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
