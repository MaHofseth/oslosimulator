import { PLAIN, Town, box4, facing, ground, outline, wallAt, walls, type Face, type Place, type Plan, type Point, type Site, type Work } from './kit';
import { PANE } from './textures';

const RING = 1603739, WEST = 115277339, NORTH = 115277341, BATHS = 115277922;
/** Where the stands end towards the running track, without the stairs let into them. */
const TRACK: Plan = outline([233, -756], [236, -770], [242, -786], [252, -800], [266, -809], [284, -812], [302, -808], [316, -800], [325, -789], [374, -679], [362, -670], [354, -656], [341, -646], [326, -640], [305, -641], [289, -648], [276, -662], [237, -751]);
const MID: readonly [x: number, z: number] = [298, -722], CREAM = '#efeade', LOW = 38.3;
/** Along the front of the baths, towards the east. */
const SIDE: readonly [number, number] = [0.976, -0.2176];

/** How far an outline is from the middle of the stadium in direction a. */
function reach(p: Plan, a: number): number {
  const du = Math.cos(a), dv = Math.sin(a); let far = 0;
  for (const f of walls(p)) { const qu = f.u - MID[0], qv = f.v + MID[1], d = du * f.dv - dv * f.du, t = (qu * f.dv - qv * f.du) / d, s = (qu * dv - qv * du) / d; if (t > 0 && s >= 0 && s <= f.len) far = Math.max(far, t); }
  return far;
}

/** A white wall with gates of dark slats between posts, as all round the stadium: the gates, a thin lintel, and a dark slit under the edge. */
function gates(b: Town, f: Face, low: number, top: number, from: number, to: number): void {
  const n = Math.max(1, Math.round((to - from) / 4.4)), w = (to - from) / n, head = top - 2.1, y = low + 1;
  b.wall('yellow', f, 0, f.len, low, top, CREAM, Array.from({ length: n }, (_, i) => ({ x: from + (i + 0.5) * w, w: w - 0.55, y0: y, y1: head, depth: 1.2 })));
  for (let i = 0; i < n; i++) { const x = from + (i + 0.5) * w, h = w / 2 - 0.27; b.panel('glass', f, x - h, x + h, y, head - 1.1, -0.6, '#ffffff', 1, PANE.gate); b.panel('glass', f, x - h, x + h, head - 1.1, head, -1.15, '#ffffff', 1, PANE.black); b.bar(f, x - h, x + h, head - 1.16, head - 1.02, -0.7, -0.5, '#d9d5c9'); }
}

/**
 * Bislett: the stadium (C.F. Møller, 2005), white walls with dark gates round a bowl of green seats, and the old baths beside it
 * (Harald Aars, 1920). From aerial and street photographs; the heights of walls and masts are guessed from people and doors beside them.
 */
export const BISLETT: Place = {
  name: 'Bislett', at: [275, -728], r: 125, tall: { [RING]: 8.5, [WEST]: 7, [NORTH]: 7, [BATHS]: 8 },
  *big(s) {
    const b = new Town(), ring = s.plan(RING), others = [s.plan(WEST), s.plan(NORTH)], N = 84;
    // The outer wall, except where the two side buildings stand against it.
    for (const f of walls(ring)) {
      const [lo] = ground([[f.u, f.v], [f.u + f.du * f.len, f.v + f.dv * f.len]], s.y), top = 48, m = b.at(f, f.len / 2, 0, 1.5), shut = others.some((p) => inside(p, m[0], m[2]));
      if (shut) b.panel('yellow', f, 0, f.len, lo - 0.6, top, 0, CREAM, 0.92);
      else { const open = f.len > 3 && m[2] > 690; b.wall('yellow', f, 0, f.len, lo - 0.6, top, CREAM, open ? [{ x: f.len / 2, w: f.len - 0.8, y0: lo + 0.1, y1: lo + 3, depth: 0.5, fill: PANE.gate }] : []); b.panel('glass', f, 0, f.len, top - 2.1, top - 1.55, 0.02, '#ffffff', 1.5, PANE.black); }
      yield;
    }
    b.word(wallAt(ring, 266, -816.5), 'BISLETT STADION', 5.5, 44.2, 0.9, '#34302c', 0.06);
    // The bowl: four slopes of seats with gangways, from the track up to the rim.
    const rim = Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI * 2; return { a, r: reach(ring, a), t: reach(TRACK, a) }; });
    const at = (q: { a: number }, d: number, y: number): Point => [MID[0] + Math.cos(q.a) * d, y, -MID[1] + Math.sin(q.a) * d];
    for (let i = 0; i < N; i++) {
      const p = rim[i], q = rim[i + 1], k = (e: typeof p, t: number): number => e.t + (e.r - 1.2 - e.t) * t;
      b.quad('stone', at(q, q.t, LOW - 1), at(p, p.t, LOW - 1), at(p, p.t, LOW + 1.1), at(q, q.t, LOW + 1.1), '#d8d4ca', PLAIN);
      for (let j = 0; j < 4; j++) { const [t0, t1] = [j / 4, (j + 1) / 4], [y0, y1] = [LOW + 1.1 + j * 1.95, LOW + 1.1 + (j + 1) * 1.95]; b.quad('top', at(q, k(q, t0), y0), at(p, k(p, t0), y0), at(p, k(p, t1), y1 - 0.5), at(q, k(q, t1), y1 - 0.5), i % 6 === 0 ? '#b9b6ad' : j % 2 ? '#3f7a4a' : '#478552', [0, 0, 1, 1]); b.quad('stone', at(q, k(q, t1), y1 - 0.5), at(p, k(p, t1), y1 - 0.5), at(p, k(p, t1), y1), at(q, k(q, t1), y1), '#bdb9af', PLAIN); }
      b.quad('top', at(q, q.r - 1.2, 46.9), at(p, p.r - 1.2, 46.9), at(p, p.r, 48), at(q, q.r, 48), '#d0ccc1', PLAIN);
    }
    yield;
    // The running track with its lanes, and the grass.
    const lap = (d: number): Plan => Array.from({ length: N }, (_, i): [number, number] => { const q = at(rim[i], rim[i].t - d, 0); return [q[0], q[2]]; });
    b.cap(lap(-0.3), LOW + 0.02, '#b5563f'); for (let i = 1; i < 7; i++) { const [a, c] = [lap(i * 1.22), lap(i * 1.22 + 0.07)]; a.forEach((p, j) => { const k = (j + 1) % N; b.quad('top', [c[j][0], LOW + 0.035, c[j][1]], [p[0], LOW + 0.035, p[1]], [a[k][0], LOW + 0.035, a[k][1]], [c[k][0], LOW + 0.035, c[k][1]], '#efe9e2', PLAIN); }); }
    b.cap(outline([249, -758], [309, -785], [350, -693], [290, -667]), LOW + 0.05, '#5c8f45');
    yield;
    // Roofs over the two long sides: dark glass between white ribs that stand on posts along the rim.
    for (const [from, to] of [[0.56, 0.98], [0.045, 0.44]].map(([x, y]) => [Math.round(x * N), Math.round(y * N)])) for (let i = from; i < to; i++) {
      const p = rim[i], q = rim[i + 1], o = at, r0 = p.r + 0.4, r1 = q.r + 0.4, d0 = p.t + 3, d1 = q.t + 3;
      b.quad('glass', o(q, d1, 50.6), o(p, d0, 50.6), o(p, r0, 52.4), o(q, r1, 52.4), '#ffffff', PANE.crown, 1.2); b.quad('stone', o(p, d0, 50.5), o(q, d1, 50.5), o(q, r1, 52.3), o(p, r0, 52.3), '#a3a8a8', PLAIN);
      b.quad('stone', o(p, r0, 52.1), o(q, r1, 52.1), o(q, r1, 52.6), o(p, r0, 52.6), '#f1eee6', PLAIN); b.quad('stone', o(q, d1, 50.4), o(p, d0, 50.4), o(p, d0, 50.8), o(q, d1, 50.8), '#f1eee6', PLAIN);
      b.rod(o(p, d0, 50.7), o(p, r0, 52.5), 0.13, '#f1eee6'); b.rod(o(p, p.r - 0.6, 47), o(p, p.r - 0.6, 52.2), 0.1, '#e3dfd5');
    }
    yield;
    // Six masts with floodlights.
    for (const a of [0.75, 1.9, 2.75, 3.75, 4.75, 5.85]) {
      const r = reach(ring, a) - 2, [u, , v] = at({ a }, r, 0), top = 80, t = [u - Math.cos(a) * 1.5, v - Math.sin(a) * 1.5] as const;
      b.tube([{ p: [u, 44, v], r: 0.55 }, { p: [t[0], top, t[1]], r: 0.28 }], '#d9dad6', 8);
      const f: Face = { u: t[0] + Math.sin(a) * 2.6, v: t[1] - Math.cos(a) * 2.6, du: -Math.sin(a), dv: Math.cos(a), len: 5.2 }, back = { ...f, u: f.u + f.du * 5.2, v: f.v + f.dv * 5.2, du: -f.du, dv: -f.dv };
      for (let j = 0; j < 4; j++) { b.bar(back, 0, 5.2, top - 0.4 + j * 0.95, top - 0.3 + j * 0.95, -0.1, 0.1, '#8f9492'); for (let i = 0; i < 6; i++) b.bar(back, 0.1 + i * 0.86, 0.75 + i * 0.86, top - 0.25 + j * 0.95, top + 0.4 + j * 0.95, 0, 0.35, '#eef0ea'); }
    }
    yield;
    // The block by the roundabout: blank towards the north corner, then gates between posts.
    for (const [id, k] of [[WEST, 0], [NORTH, 1]] as const) {
      const p = s.plan(id), [, hi] = ground(p, s.y), top = hi + 6.6;
      for (const f of walls(p)) {
        const [u, , v] = b.at(f, f.len / 2, 0, 1.5), low = ground([[f.u, f.v], [f.u + f.du * f.len, f.v + f.dv * f.len]], s.y)[0] - 0.8;
        if (inside(ring, u, v)) continue;
        if (f.len > 20 || (k && f.len > 5)) gates(b, f, low, top, f.len > 30 && f.len < 45 && !k ? 11 : f.len > 20 ? 2 : 0.4, f.len - (f.len > 20 ? 1.2 : 0.4)); else b.panel('yellow', f, 0, f.len, low, top, 0, CREAM);
      }
      b.cap(p, top - 0.4, '#b5b1a7'); b.belt(p, top - 0.05, top + 0.12, 0.08, '#fbf9f2');
      yield;
    }
    const w = wallAt(s.plan(WEST), 194.8, -775.2), t = ground(s.plan(WEST), s.y)[1] + 6.6;
    b.word(w, 'BISLETT STADION', 21, t - 1.45, 0.95, '#34302c', 0.06); b.word(w, 'INNGANG 1', 4.2, t - 3.6, 0.5, '#34302c', 0.06); b.word(wallAt(s.plan(WEST), 208.7, -732.4), 'INNGANG 2', 12, t - 1.3, 0.6, '#34302c', 0.06); b.word(wallAt(s.plan(WEST), 214, -799), 'BISLETT STADION', 15, t - 1.45, 0.95, '#34302c', 0.06);
    yield b;
    yield* baths(s);
  },
  *small({ y }) {
    const b = new Town('plaster', true);
    // On the paving in front: a row of low posts, a lamp, and a billboard for the next meeting.
    for (let i = 0; i < 9; i++) { const x = 195.4 - i * 1.02, z = -792.5 + i * 3.85, g = y(x, z); b.lathe('stone', [x, -z], [[0.09, g - 0.2], [0.09, g + 0.85], [0, g + 0.9]], '#4a4e50', 6); }
    for (const [x, z] of [[193.6, -786], [186.6, -760]]) b.lamp(x, z, y(x, z), 7.5, -1.2, -0.1);
    yield b;
  },
};
const inside = (p: Plan, u: number, v: number): boolean => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > v !== p[j][1] > v && u < ((p[j][0] - p[i][0]) * (v - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

/** Bislet bad: pale render with pink edges, a steep brown roof between white gables, a bay with a pointed hat over the door, and the round-headed windows of the pool. */
function* baths(s: Site): Work {
  const b = new Town(), p = s.plan(BATHS).filter(([u, v]) => !(v > 727.9 && u < 183.3)), base = 40, eave = base + 7.6, RENDER = '#f1ebdd', PINK = '#dba493', TILE = '#86594a';
  for (const f of walls(p)) {
    const low = ground([[f.u, f.v], [f.u + f.du * f.len, f.v + f.dv * f.len]], s.y)[0] - 0.6, west = f.len > 25, up = { y: base + 5.05, h: 1.85, w: 1.15, cell: PANE.bath }, [u, , v] = b.at(f, f.len / 2, 0), door = Math.hypot(u - 181.7, v - 727.3) < 1.5;
    if (door) b.pierce('yellow', f, 0, f.len, low, eave, RENDER, [{ x: f.len / 2, w: 2.1, y0: base + 0.5, y1: base + 3.6, rise: 1.05, depth: 0.5, fill: PANE.oak }]);
    else if (f.len < 2.6) b.panel('yellow', f, 0, f.len, low, eave, 0, RENDER);
    else {
      const holes = b.rows('yellow', f, low, eave, RENDER, west ? [{ y: base + 1, h: 2.3, w: 1.8, pitch: 4.4, cell: PANE.bathArch, rise: 0.9 }, { ...up, y: base + 5.2, h: 1.2, w: 0.9, pitch: 2.7 }] : [{ ...up, y: base + 1.15, pitch: 2.9 }, { ...up, pitch: 2.9 }], 0.2, west ? 1.6 : 0.7);
      if (west) for (const o of holes) if (o.rise) b.hood('stone', f, o, 0.16, 0.05, PINK, base + 1);
    }
    if (!door) b.panel('stone', f, -0.03, f.len + 0.03, base + 4.02, base + 4.3, 0.03, PINK, 1, PLAIN);
    b.panel('stone', f, -0.04, f.len + 0.04, low, base + 0.45, 0.04, '#8b8580', 1, PLAIN);
    if (f.len > 4) for (const x of [-0.035, f.len - 0.515]) b.panel('stone', f, x, x + 0.55, base + 0.45, eave - 0.3, 0.035, PINK, 1, PLAIN);
  }
  b.belt(p, eave - 0.3, eave, 0.22, '#e6ddca'); b.cap(p, eave - 0.05, '#7d7a75');
  const steps = wallAt(p, 181.7, -727.3); b.steps(steps, 0, steps.len, s.y(181.4, -729.5), base + 0.5, 1.2, 2.4, '#b5b0a6'); b.bar(steps, 0, steps.len, base - 1, base + 0.5, 0, 1.2, '#b5b0a6');
  b.word(wallAt(p, 177, -726.3), 'BISLET BAD', 3.3, base + 4.42, 0.48, '#8c3b34', 0.06);
  yield;
  // The hall in the middle with its steep roof between two white gables.
  const hall = box4(183.2, -721.4, SIDE, 16.4, 12.4), f = facing(hall, -0.22, -1), high = 8.2;
  b.ridge(f, 12.4, eave, high, 0, TILE, RENDER, 0.3, '#f7f2e6');
  // Lower roofs: grey metal over the pool along the street, brown tiles at the back, and the boiler tower with its chimney.
  b.ridge(wallAt(p, 172.8, -707), 6.4, eave, 2.3, 3.2, '#9aa1a3', RENDER, 0.35); b.ridge(facing(box4(192, -704.2, SIDE, 15, 14), 0.2, 1), 14, eave, 3.4, 5, TILE, RENDER, 0.2);
  const tower = box4(194.6, -716.8, SIDE, 6.4, 6.4); b.mass(tower, eave - 0.5, eave + 5.4, RENDER, 'yellow', ''); for (const w of walls(tower)) b.bays(w, 1.4, 5, eave + 2.6, eave + 4.4, 1.8, PANE.bath, 0.04);
  b.ridge(walls(tower)[0], 6.4, eave + 5.4, 4.6, 3.2, TILE, RENDER, 0.35); b.mass(box4(194.6, -716.8, SIDE, 1.3, 1.3), eave + 8, eave + 11.6, '#c99a88', 'brick');
  yield;
  // The bay over the door with its pointed roof.
  const [u, v] = [181.6, 727.7], a0 = Math.atan2(0.976, -0.2176), R = 1.85;
  b.lathe('yellow', [u, v], [[0.5, base + 3.75], [R, base + 4.4], [R, eave + 0.5]], RENDER, 6, a0 - Math.PI, a0 + Math.PI);
  for (let i = 0; i < 6; i++) {
    const a = a0 - Math.PI + (i * Math.PI) / 3, c = a + Math.PI / 3, q: Face = { u: u + Math.cos(a) * R, v: v + Math.sin(a) * R, du: Math.cos(c) - Math.cos(a), dv: Math.sin(c) - Math.sin(a), len: R };
    b.panel('glass', q, 0.45, R - 0.45, base + 4.95, base + 7, 0.04, '#ffffff', 1, PANE.bath); b.panel('stone', q, 0, R, base + 4.4, base + 4.62, 0.03, PINK, 1, PLAIN);
  }
  b.lathe('stone', [u, v], [[0, eave + 0.44], [R + 0.35, eave + 0.45]], '#e6ddca', 6, a0 - Math.PI, a0 + Math.PI); b.lathe('top', [u, v], [[R + 0.35, eave + 0.45], [R * 0.75, eave + 1.2], [0, eave + 3.6]], '#9b4f3a', 6, a0 - Math.PI, a0 + Math.PI);
  yield b;
}
