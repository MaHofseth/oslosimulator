import { faces, type Face } from '../../landmarks/builder';
import { PLAIN, rect, type Hole } from '../karljohan/kit';
import { GLASS } from '../karljohansgate/textures';
import type { Site } from './kit';
import { SIGN } from './textures';

const WALL = '#d8d1c1', TRIM = '#ebe6d9';

/**
 * Oslo Hospital, the main house beside the stop: two rendered floors over a low plinth, with shallow projecting bays, the
 * name of the house on the band between the floors, and a hipped metal roof. Its front looks west at the tram; u runs from
 * north to south. `g` is the ground.
 */
export function hospital(b: Site, g: number): void {
  const base = g + 1.15, first = base + 4.1, eaves = first + 4.3, box = [0.4, 0.4, 31.2, 14] as const;
  const wall = (f: Face, n: number, bays: number[], door = -1): void => {
    const bay = f.len / n, low: Hole[] = [], up: Hole[] = [], under: Hole[] = [];
    for (let i = 0; i < n; i++) { const x = (i + 0.5) * bay; under.push({ x, w: 0.9, y0: g + 0.3, y1: g + 0.85, depth: 0.2, fill: GLASS.dark }); low.push(i === door ? { x, w: 1.5, y0: base - 0.4, y1: base + 2.9, rise: 0.75, depth: 0.35, fill: GLASS.door } : { x, w: 1.15, y0: base + 0.95, y1: base + 3.05, depth: 0.2, fill: GLASS.cross }); up.push({ x, w: 1.15, y0: first + 1, y1: first + 3.2, depth: 0.2, fill: GLASS.cross }); }
    b.wall('stone', f, 0, f.len, g - 0.8, base - 0.4, '#a7a49c', under.filter((_, i) => i !== door));
    b.pierce('yellow', f, 0, f.len, base - 0.4, first, WALL, low); b.wall('yellow', f, 0, f.len, first, eaves, WALL, up);
    // Grooves between the courses of the ground floor, left out at the openings.
    for (let k = 0; k < 7; k++) { const t = base + 0.2 + k * 0.5; let x = 0; for (const o of [...low, { x: f.len + 1, w: 2, y0: 0, y1: 0 }]) { const cut = o.x > f.len || (t > o.y0 - 0.2 && t < o.y1 + (('rise' in o && o.rise) || 0) + 0.2); if (!cut) continue; b.panel('stone', f, x, Math.min(f.len, o.x - o.w / 2 - 0.05), t, t + 0.05, 0.012, '#8d877b', 0.8, PLAIN); x = o.x + o.w / 2 + 0.05; } }
    b.bar(f, -0.1, f.len + 0.1, base - 0.4, base - 0.2, 0, 0.12, '#b5b1a7'); b.bar(f, -0.08, f.len + 0.08, first - 0.35, first + 0.35, 0, 0.1, TRIM); b.bar(f, -0.16, f.len + 0.16, first + 0.35, first + 0.5, 0, 0.2, TRIM);
    for (const o of up) b.trim(f, o, 0.16, TRIM, 0.22);
    for (const o of low) if (!o.rise) b.trim(f, o, 0.12, TRIM); else { b.hood('stone', f, o, 0.22, 0.14, TRIM, base - 0.4); b.steps(f, o.x - 1.3, o.x + 1.3, g, base - 0.4, 0, 1.5, '#a7a49c'); }
    for (const i of bays) { const a = i * bay; b.bar(f, a - 0.35, a + 0.35, base - 0.2, eaves - 0.5, 0, 0.16, WALL, 1.05); }
  };
  const [W, S, E, N] = faces(box);
  wall(W, 11, [0.16, 4, 7, 10.84]); wall(S, 5, [0.16, 4.84]); wall(E, 11, [0.16, 10.84]); wall(N, 5, [0.16, 4.84], 4);
  b.cornice(rect(box), eaves - 0.55, [[0.25, 0.14], [0.25, 0.32], [0.2, 0.55]], TRIM);
  for (const f of [W, N]) { const x = f === W ? 4.6 : f.len - 4.4; b.panel('decal', f, x - 2.9, x + 2.9, first - 0.32, first + 0.32, 0.115, '#ffffff', 1, SIGN.hospital); }
  b.hip([box[0] - 0.55, box[1] - 0.55, box[2] + 0.55, box[3] + 0.55], eaves + 0.15, eaves + 4.6, '#6c7072');
  for (let u = 2; u < 30; u += 1.1) for (const s of [-1, 1]) { // standing seams of the metal roof
    const v = 7.2 + s * 7.3, run = Math.min(7.3, u + 0.2, 31.4 - u), t = run / 7.3; b.rod([u, eaves + 0.19, v], [u, eaves + 0.19 + 4.4 * t, v - s * run], 0.03, '#5d6163');
  }
  for (const [u, v] of [[6.5, 5.5], [12.5, 8.6], [19, 5.5], [25, 8.6]]) b.chimney(u, v, eaves + 2, eaves + 6.1, 0.5, '#e6e2d6');
  for (const u of [0.6, 15.6, 31]) b.rod([u, g, 0.28], [u, eaves - 0.4, 0.28], 0.06, '#7b7f80'); // drainpipes
  // The wing towards the yard, lower and plainer.
  const wing = [0.6, 14, 15.4, 17.4] as const; for (const f of faces(wing).slice(1)) { b.panel('yellow', f, 0, f.len, g - 0.8, eaves - 1.4, 0, WALL, 0.96); if (f.len > 5) b.bays(f, 1.4, f.len - 1.4, first + 0.8, first + 2.3, 3, GLASS.cross, 0.03); }
  b.quad('top', [0.4, eaves - 1.5, 17.7], [0.4, eaves - 0.5, 13.9], [15.6, eaves - 0.5, 13.9], [15.6, eaves - 1.5, 17.7], '#6c7072', PLAIN);
  b.block([0, 0, 31.3, 17.4], g - 2, eaves + 3);
}

/** Gråsteinsbygningen between the hospital and the church: rubble walls, small white windows in two rows and a steep tiled roof between white gables. */
export function greystone(b: Site, g: number): void {
  const eaves = g + 7.4, ridge = eaves + 8.6, [u0, v0, u1, v1] = [0.1, 0.1, 22.3, 15.2], m = (v0 + v1) / 2;
  faces([u0, v0, u1, v1]).forEach((f, i) => {
    const gable = i % 2 === 1, n = gable ? 3 : 7, bay = f.len / n, holes: Hole[] = [];
    for (let k = 0; k < 2; k++) for (let j = 0; j < n; j++) holes.push(i === 0 && k === 0 && j === 3 ? { x: (j + 0.5) * bay, w: 1.4, y0: g + 0.2, y1: g + 2.6, rise: 0.4, depth: 0.5, fill: GLASS.oak } : { x: (j + 0.5) * bay, w: 1.05, y0: g + 1.2 + k * 3.2, y1: g + 2.7 + k * 3.2, rise: 0.16, depth: 0.4, fill: GLASS.white });
    b.pierce('brick', f, 0, f.len, g - 1.5, eaves, '#cfcac0', holes);
    for (const o of holes) b.bar(f, o.x - o.w / 2 - 0.08, o.x + o.w / 2 + 0.08, o.y0 - 0.12, o.y0, 0, 0.1, '#b9b4a8');
    if (!gable) return;
    // Gable wall, whitewashed along the edge, with a small window in the loft.
    b.shape('brick', f, [[0, eaves], [f.len, eaves], [f.len / 2, ridge - 0.3]], 0, '#cfcac0'); b.panel('glass', f, f.len / 2 - 0.5, f.len / 2 + 0.5, eaves + 2, eaves + 3.3, 0.03, '#ffffff', 0.95, GLASS.white); b.trim(f, { x: f.len / 2, w: 1, y0: eaves + 2, y1: eaves + 3.3, depth: 0 }, 0.1, '#eeeade');
    b.rake('stone', f, [-0.35, eaves - 0.2], [f.len / 2, ridge - 0.05], 0.42, -0.45, 0.06, '#eeeade'); b.rake('stone', f, [f.len / 2, ridge - 0.05], [f.len + 0.35, eaves - 0.2], 0.42, -0.45, 0.06, '#eeeade');
  });
  b.ridged([u0 + 0.6, v0, u1 - 0.6, v1], eaves + 0.05, ridge, 'u', '#4a4b4d', 0.3, '#4a4b4d');
  for (const s of [-1, 1]) for (const u of [5, 11.2, 17.4]) { const t = 0.45, v = m + s * (m - v0) * (1 - t), h = eaves + (ridge - eaves) * t, dv = -s * 0.5, dh = (dv * -s * (ridge - eaves)) / (m - v0); b.quad('glass', [u - s * -0.45, h - dh + 0.09, v - dv], [u + s * -0.45, h - dh + 0.09, v - dv], [u + s * -0.45, h + dh + 0.09, v + dv], [u - s * -0.45, h + dh + 0.09, v + dv], '#ffffff', GLASS.dark); }
  b.chimney(11.2, m, ridge - 1, ridge + 1.6, 0.6, '#8b5f4e');
  b.block([0, 0, 22.4, 15.3], g - 2, eaves + 4);
}
