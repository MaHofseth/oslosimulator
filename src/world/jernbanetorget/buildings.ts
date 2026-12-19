import { type Face } from '../landmarks/builder';
import { PLAIN, at, face, grow, plan, walls, type Kit, type Plan } from './kit';
import { DECK } from './square';
import { SIGN, WINDOW } from './textures';

const PLASTER = '#f3ecdb', BROWN = '#5f4d44', BROWN_ROOF = '#54453e', GREEN_ROOF = '#5b665b';
/** Outward direction of a wall in map terms. */
const west = (f: Face) => f.dv < -0.5, south = (f: Face) => f.du > 0.5;
const near = (p: Plan, f: Face) => [0, f.len].every((x) => p.some(([u, v]) => Math.hypot(u - f.u - f.du * x, v - f.v - f.dv * x) < 2.2));

/** The station of 1882 by Georg Andreas Bull: three storeys of round-arched windows in plaster, cream since about 2012. */
export function ostbane(k: Kit, p: number[], hall: number[] | undefined, ground: number): void {
  const o = plan(p, 0.45), inner = hall ? plan(hall) : [], g = ground, y1 = g + 6.6, y2 = g + 11.5, eaves = g + 16.3, roof = g + 17.1;
  const faces = walls(o), middle = faces.filter((f) => west(f) && f.len > 11 && f.len < 14)[0];
  for (const f of faces) {
    if (near(inner, f) && f.len > 30) { k.panel('stone', f, 0, f.len, g, roof, 0, PLASTER, 0.9, PLAIN); continue; }
    if (f.len < 4) { k.panel('stone', f, 0, f.len, g - 1, roof, 0, PLASTER, 0.95, PLAIN); continue; }
    const rich = west(f), end = rich && f.len > 8 && f.len < 11, centre = f === middle;
    const n = end ? 1 : centre ? 3 : Math.max(1, Math.round(f.len / 3.3)), pad = end ? f.len / 2 - 1.65 : centre ? 1.5 : 0.35, w = (f.len - pad * 2) / n;
    for (const x of [0, f.len - pad]) if (pad > 0) k.panel('stone', f, x, x + pad, g - 1, roof, 0, PLASTER, 1, PLAIN);
    for (let i = 0; i < n; i++) {
      const x0 = pad + i * w, x1 = x0 + w, x = (x0 + x1) / 2, door = centre;
      k.arch(f, x0, x1, g - 1, y1, { x, w: door ? 2.2 : 1.75, sill: g + (door ? 0.15 : 1.15), spring: g + (door ? 4 : 3.75), cell: door || end ? WINDOW.door : WINDOW.arch, rich }, PLASTER);
      k.arch(f, x0, x1, y1, y2, { x, w: 1.45, sill: g + 7.45, spring: g + 9.65, cell: WINDOW.arch, rich }, PLASTER);
      k.arch(f, x0, x1, y2, roof, { x, w: 1.4, sill: g + 12.3, spring: g + 14.2, cell: WINDOW.arch, rich }, PLASTER);
      if (!rich) continue;
      // Paired pilasters between the windows of the two upper floors, and brackets under the eaves.
      for (const s of [x0 + 0.06, x1 - 0.36]) { k.bar(f, s, s + 0.3, y1 + 0.35, y2 - 0.3, 0, 0.14, PLASTER, 1.03); k.bar(f, s, s + 0.3, y2 + 0.2, eaves - 0.2, 0, 0.14, PLASTER, 1.03); k.bar(f, s, s + 0.3, eaves - 0.2, eaves + 0.1, 0, 0.4, PLASTER, 0.98); }
    }
    if (rich && pad > 0.5) for (const x of [0.2, f.len - 0.65]) { k.bar(f, x, x + 0.45, y1 + 0.35, y2 - 0.3, 0, 0.18, PLASTER, 1.03); k.bar(f, x, x + 0.45, y2 + 0.2, eaves + 0.1, 0, 0.18, PLASTER, 1.03); k.bar(f, x, x + 0.45, g, y1 - 0.4, 0, 0.16, PLASTER, 1.02); }
    if (centre || end) {
      // Attic storey.
      const a = roof - 0.02, h = centre ? 2.4 : 1.5, q = (x: number, y: number, d: number) => k.at(f, x, y, d);
      for (const [side, s0, s1] of [[f, 0, 0], [face([q(f.len, 0, -7)[0], q(f.len, 0, -7)[2]], [q(0, 0, -7)[0], q(0, 0, -7)[2]]), 0, 0], [face([q(0, 0, -7)[0], q(0, 0, -7)[2]], [f.u, f.v]), 0, 0], [face([q(f.len, 0, 0)[0], q(f.len, 0, 0)[2]], [q(f.len, 0, -7)[0], q(f.len, 0, -7)[2]]), 0, 0]] as const) {
        k.panel('stone', side, 0, side.len, a, a + h, s0 + s1, PLASTER, 1, PLAIN);
        k.bar(side, -0.25, side.len + 0.25, a + h - 0.25, a + h, -0.2, 0.25, PLASTER, 1.02);
      }
      k.quad('top', q(0, a + h, 0), q(f.len, a + h, 0), q(f.len, a + h, -7), q(0, a + h, -7), '#8f9aa0', PLAIN);
      if (centre) {
        for (const x of [f.len / 2 - 3.3, f.len / 2 + 3.3]) k.panel('glass', f, x - 1.6, x + 1.6, a + 0.75, a + 1.75, 0.03, '#ffffff', 0.8, WINDOW.ribbon);
        k.panel('decal', f, f.len / 2 - 0.75, f.len / 2 + 0.75, a + 0.5, a + 2, 0.06, '#ffffff', 1, SIGN.small);
        k.panel('decal', f, f.len / 2 - 4.4, f.len / 2 + 4.4, g + 5.75, g + 6.85, 0.62, '#ffffff', 1, SIGN.hall);
        k.bar(f, f.len / 2 - 4.2, f.len / 2 + 4.2, g + 5.68, g + 5.78, 0, 0.6, '#4c5b50');
      } else k.panel('glass', f, f.len / 2 - 1.1, f.len / 2 + 1.1, a + 0.4, a + 1.1, 0.03, '#ffffff', 0.8, WINDOW.ribbon);
    }
  }
  const outside = (f: Face) => !(near(inner, f) && f.len > 30);
  k.belt(o, g - 1, g + 0.95, 0.12, '#cfc7b5', 1, (f) => outside(f) && f !== middle);
  k.belt(o, y1 - 0.4, y1, 0.22, PLASTER, 1.02, outside);
  k.belt(o, y1 + 0.1, y1 + 0.35, 0.16, PLASTER, 1.02, outside);
  k.belt(o, y2 - 0.3, y2, 0.2, PLASTER, 1.02, outside);
  k.belt(o, eaves + 0.1, eaves + 0.42, 0.45, PLASTER, 1.02, outside);
  k.belt(o, eaves + 0.42, roof, 0.75, PLASTER, 1.02, outside);
  k.cap(o, roof, '#8f9aa0');
  // Chimneys along the ridge of the west wing.
  for (const [x, z] of [[1282, 826], [1277, 839], [1272.5, 852], [1268, 864]]) { const [u, v] = at(x, z); k.bar({ u: u - 0.6, v: v - 0.5, du: 1, dv: 0, len: 1.2 }, 0, 1.2, roof, roof + 2.6, -1, 0, '#4a4644'); }
  k.prism(o, g - 1, roof);
}

/** The hall behind, now shops and restaurants: only its north wall and roof can be seen. */
export function hall(k: Kit, p: number[], ground: number): void {
  const o = plan(p, 0.3), y = ground + 10.5;
  for (const f of walls(o)) {
    k.panel('stone', f, 0, f.len, ground - 1, y, 0, '#9b6a55', 1, [0, 0, f.len / 2, 5.7]);
    if (f.len < 8 || south(f)) continue;
    k.bays(f, 1, f.len - 1, ground + 0.6, ground + 4.4, 4.2, WINDOW.hall, 0.05);
    k.bays(f, 1, f.len - 1, ground + 6, ground + 9.4, 4.2, WINDOW.hall, 0.05);
  }
  k.belt(o, y - 0.4, y, 0.3, '#5c534d');
  k.cap(o, y, '#6e6a66');
  k.prism(o, ground - 1, y);
}

/** Byporten, 1999: shops below, hotel above, in bands of glass and weathered copper around a rounded corner. */
export function byporten(k: Kit, p: number[], ground: number): void {
  const o = plan(p, 0.02), upper = grow(o, -1.2), split = at(1345, 0)[0];
  const mine = (f: Face) => f.u + (f.du * f.len) / 2 < split, street = ground - 1.3;
  const shops = [DECK + 3.4, DECK + 7.6, DECK + 11.8], hotel = shops[2] + 0.9, storey = 3.05, top = hotel + storey * 4 + 0.9;
  const copper = (f: Face, y0: number, y1: number, out: number) => k.bays(f, 0, f.len, y0, y1, 5, WINDOW.copper, out);
  walls(o).forEach((f) => {
    if (!mine(f)) {
      // Offices towards the east: pale walls with paired windows.
      k.panel('stone', f, 0, f.len, street, DECK + 4, 0, '#6e675c', 1, [0, 0, f.len / 4, 2]);
      for (let i = 0; i < 6; i++) k.bays(f, 0, f.len, DECK + 4 + i * 3.4, DECK + 7.4 + i * 3.4, 4.2, WINDOW.office);
      k.panel('stone', f, 0, f.len, DECK + 24.4, top, 0, '#b8a880', 1, PLAIN);
      return;
    }
    k.bays(f, 0, f.len, street, shops[0] - 0.7, 3.2, WINDOW.dining, -0.02, 0.9);
    k.bays(f, 0, f.len, shops[0], shops[1] - 0.8, 3.2, WINDOW.dining);
    k.bays(f, 0, f.len, shops[1], shops[2] - 0.5, 3.2, WINDOW.shop);
  });
  const band = (q: Plan, y0: number, y1: number, out: number) => {
    const r = grow(q, out);
    walls(r).forEach((f, i) => { if (mine(walls(q)[i])) copper(f, y0, y1, 0); });
    q.forEach((a, i) => {
      const j = (i + 1) % q.length, b = q[j], c = r[i], d = r[j];
      if (!mine(face(a, b))) return;
      k.quad('top', [c[0], y1, c[1]], [d[0], y1, d[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], GREEN_ROOF, PLAIN);
      k.quad('stone', [a[0], y0, a[1]], [b[0], y0, b[1]], [d[0], y0, d[1]], [c[0], y0, c[1]], '#3c463d', PLAIN);
    });
  };
  band(o, shops[0] - 0.7, shops[0], 0.3); band(o, shops[1] - 0.8, shops[1], 0.3); band(o, shops[2] - 0.5, hotel, 0.45);
  walls(upper).forEach((f, i) => {
    if (mine(walls(o)[i])) for (let j = 0; j < 4; j++) k.bays(f, 0, f.len, hotel + 0.55 + j * storey, hotel + 2.35 + j * storey, 3.4, WINDOW.hotel);
  });
  for (let j = 0; j <= 4; j++) band(upper, hotel + j * storey - (j ? 0.75 : 0), hotel + j * storey + (j < 4 ? 0.55 : 0.9), 0.16);
  k.cap(o, hotel, GREEN_ROOF); k.cap(upper, top, '#77786f');
  // Parts of the roof: plant rooms and poles.
  for (const [x, z, w, d, h] of [[1330, 742, 14, 7, 3], [1378, 758, 24, 10, 2.8]]) {
    const [u, v] = at(x, z), a = 0.43, c: Plan = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([s, t]) => [u + (s * Math.cos(-a) - t * Math.sin(-a)) / 2, v + (s * Math.sin(-a) + t * Math.cos(-a)) / 2]);
    for (const f of walls(c)) k.panel('stone', f, 0, f.len, top, top + h, 0, '#6a6f70', 1, PLAIN);
    k.cap(c, top + h, '#7b7f80');
  }
  for (const [x, z] of [[1296, 731], [1299, 732.5]]) { const [u, v] = at(x, z); k.tube([{ p: [u, top, v], r: 0.07 }, { p: [u, top + 7, v], r: 0.03 }], '#e4e6e4', 5); }
  // Name on the broad band, towards the square and at the rounded corner.
  const named = walls(grow(o, 0.5)).filter((f, i) => mine(walls(o)[i]) && f.len > 9 && west({ ...f, dv: f.dv * 1.2 - Math.abs(f.du) * 0.2 }) || (f.du > 0.5 && f.len > 15 && mine(f)));
  for (const f of named.slice(0, 2)) k.panel('decal', f, f.len * 0.55, f.len * 0.55 + 6.6, shops[2] - 0.42, shops[2] + 0.82, 0.05, '#ffffff', 1, SIGN.gate);
  k.prism(o, street, top);
}

/** Oslo S, plain: dark brown posts and large panes under a sloping eave, with gabled bays towards the old station. */
export function central(k: Kit, p: number[], ground: number): void {
  const o = plan(p), eave = DECK + 9.2, ridge = eave + 2.6, depth = 4.5;
  const a = at(1313.5, 763.7), b = at(1293.4, 805.1), c = at(1340.2, 817.7), front = face(a, b), side = face(b, c);
  const on = (f: Face) => near([a, b], f) || near([b, c], f) || [[a, b], [b, c]].some(([s, e]) => { const w = face(s as [number, number], e as [number, number]), m = [f.u + (f.du * f.len) / 2, f.v + (f.dv * f.len) / 2], t = (m[0] - w.u) * w.du + (m[1] - w.v) * w.dv; return t > 0 && t < w.len && Math.abs((m[0] - w.u) * w.dv - (m[1] - w.v) * w.du) < 1.5; });
  for (const f of walls(o)) {
    if (on(f)) continue;
    k.panel('stone', f, 0, f.len, ground - 1, eave, 0, BROWN, 0.95, PLAIN);
    if (f.len > 8) k.bays(f, 0.6, f.len - 0.6, eave - 4.2, eave - 1.2, 6, WINDOW.ribbon, 0.04);
  }
  k.cap(o, eave, BROWN_ROOF);

  // Main front: glazing between posts, then the entrance, then the corner.
  const enter = [26, 41];
  k.panel('stone', front, 0, front.len, ground, DECK + 0.4, 0, BROWN, 0.9, PLAIN);
  k.bays(front, 0, enter[0], DECK + 0.4, eave, 5.2, WINDOW.hall);
  k.bays(front, enter[0], enter[1], DECK, DECK + 3.4, 5, WINDOW.entrance, -0.8);
  k.bays(front, enter[0], enter[1], DECK + 3.4, eave, 5, WINDOW.hall);
  k.panel('stone', front, enter[1], front.len, DECK, eave, 0, BROWN, 1, PLAIN);
  k.bar(front, enter[0], enter[1], DECK + 3.3, DECK + 3.8, -0.8, 1.6, BROWN, 0.85);
  for (let x = 0; x < 26; x += 5.2) k.bar(front, x - 0.2, x + 0.2, DECK, eave, 0, 0.35, BROWN);
  for (const x of [enter[0] - 0.9, enter[1] - 0.2, front.len - 1]) k.bar(front, x, x + 1.1, DECK - 1, eave + 0.2, -0.8, 0.9, BROWN, 1.08);
  k.panel('decal', front, enter[0] + 1.3, enter[0] + 12.1, eave - 1.75, eave - 0.4, 0.12, '#ffffff', 1, SIGN.station);
  const slope = (f: Face, x0: number, x1: number, in0: number, in1: number) => {
    k.quad('top', k.at(f, x0, eave - 0.1, 1), k.at(f, x1, eave - 0.1, 1), k.at(f, x1 - in1, ridge, -depth), k.at(f, x0 + in0, ridge, -depth), BROWN_ROOF, PLAIN, 1.15);
    k.bar(f, x0, x1, eave - 0.5, eave - 0.1, 0.5, 1, BROWN, 0.9);
  };
  slope(front, -0.5, front.len + 0.5, 0, 5);
  const back = at(1352, 779), far = at(1341, 800), [r0, r1] = [k.at(front, 0, 0, -depth), k.at(front, front.len - 5, 0, -depth)], lid: Plan = [[r0[0], r0[2]], [r1[0], r1[2]], far, back];
  k.cap(lid, ridge, BROWN_ROOF, 1.1);
  for (const f of walls(lid)) k.panel('stone', f, 0, f.len, eave, ridge, 0, BROWN, 0.9, PLAIN);

  // Side towards the lane: tall windows between posts, each bay with its own gable.
  const n = 7, w = side.len / n;
  for (let i = 0; i < n; i++) {
    const x0 = i * w, x1 = x0 + w, m = (x0 + x1) / 2, q = (x: number, y: number, d: number) => k.at(side, x, y, d);
    k.panel('stone', side, x0, x1, ground - 1, eave + 0.1, 0, BROWN, 0.95, PLAIN);
    k.panel('glass', side, x0 + 1.5, x1 - 1.5, ground + 2.4, eave - 0.6, 0.05, '#ffffff', 0.95, WINDOW.hall);
    for (const x of [x0 + 0.3, x1 - 1.3]) k.bar(side, x, x + 1, ground - 1, eave, 0, 0.9, BROWN, 1.08);
    k.quad('stone', q(x0 + 0.2, eave, 0.95), q(x1 - 0.2, eave, 0.95), q(m, eave + 2.5, 0.95), q(m, eave + 2.5, 0.95), BROWN, PLAIN, 1.05);
    k.quad('top', q(x0 + 0.1, eave - 0.05, 1.1), q(m, eave + 2.6, 1.1), q(m, eave + 2.6, -9), q(x0 + 0.1, eave - 0.05, -9), '#7c8488', PLAIN);
    k.quad('top', q(m, eave + 2.6, 1.1), q(x1 - 0.1, eave - 0.05, 1.1), q(x1 - 0.1, eave - 0.05, -9), q(m, eave + 2.6, -9), '#7c8488', PLAIN);
  }
  k.prism(o, ground - 1, ridge);
}
