// The tram bridge at Sæter. The trams cross Nordstrandveien and Fjellklangveien on a viaduct, with the stop on the embankment north of it. Kartverket's
// model of the ground (dtm1) has the streets under it, so the rails came out 3 m too low there, and level with Nordstrandveien.

/**
 * True heights of the rails, by metres southwards from the north end of the bridge of OpenStreetMap: on the two embankments after dtm1, on the viaduct
 * after the model of the surface (dom1), which has the deck. Nowhere steeper than 4 in 100.
 */
const RAILS = [[-84, 116.28], [-72, 116.43], [-60, 116.62], [-48, 116.82], [-36, 117.02], [-24, 117.22], [-12, 117.39], [0, 117.48], [9, 117.5], [18, 117.46], [30, 117.27], [42, 116.98], [54, 116.62], [66, 116.18], [78, 115.74], [90, 115.28], [102, 114.82], [114, 114.38], [126, 113.94]];
/** Metres over which the heights of the survey's points come back at both ends; beyond them nothing changes. */
const ENDS = [[-84, -62], [98, 126]];
/** The north ends of the two bridges, and how the line runs there. */
const AT = [3960.8, 6398], WAY = [0.2217, 0.9751];

const smooth = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** Metres along the line, for a place on one of its two tracks. */
const along = ([x, z]) => (x - AT[0]) * WAY[0] + (z - AT[1]) * WAY[1];
function rail(t) { // a curve through the points without a bend
  const i = Math.max(0, Math.min(RAILS.length - 2, RAILS.findIndex(([a]) => a > t) - 1)), [p, a, b, q] = [-1, 0, 1, 2].map((k) => RAILS[Math.max(0, Math.min(RAILS.length - 1, i + k))]), w = b[0] - a[0], u = (t - a[0]) / w;
  const m = ((b[1] - p[1]) / (b[0] - p[0])) * w, n = ((q[1] - a[1]) / (q[0] - a[0])) * w;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * a[1] + (u ** 3 - 2 * u ** 2 + u) * m + (3 * u ** 2 - 2 * u ** 3) * b[1] + (u ** 3 - u ** 2) * n;
}

/** Lifts the two tracks, and only them, between ends that stay as they are. `nodeY` are the heights where edges meet. */
export function viaduct(edges, nodeY) {
  const lift = (p, y) => {
    const t = along(p), side = Math.abs((p[0] - AT[0]) * WAY[1] - (p[1] - AT[1]) * WAY[0]); if (t <= ENDS[0][0] || t >= ENDS[1][1] || side > 8) return y;
    const w = smooth((t - ENDS[0][0]) / (ENDS[0][1] - ENDS[0][0])) * smooth((ENDS[1][1] - t) / (ENDS[1][1] - ENDS[1][0]));
    return Math.round((y + (rail(t) - y) * w) * 100) / 100;
  };
  for (const e of edges) if (e.xz.some(([x, z]) => Math.hypot(x - AT[0], z - AT[1]) < 140)) { e.y = e.y.map((y, i) => lift(e.xz[i], y)); nodeY[e.a] = e.y[0]; nodeY[e.b] = e.y.at(-1); }
}
