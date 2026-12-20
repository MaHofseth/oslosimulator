/** The printed page: panel faces with their legends, the tread plate, and every cap drawn unlit and lit. */
import { FONT } from '../signs';
import { BOARD, CAP, CAPS, CONTROLS, FACES, LIT, PAGE, PIVOT, RING, SCREENS, TREAD, type Colour, type Control, type Face, type Rect } from './layout';

type C = CanvasRenderingContext2D;
const FACE = '#2b2d2f', INK = '#d4d8d8';

/** The caps in the order they are laid out in the page. */
export const PRINTED = CONTROLS.filter((c) => c.kind === 'cap' || c.kind === 'lamp');
export const capRect = (i: number, lit: boolean): Rect => {
  const k = i * 2 + (lit ? 1 : 0), row = Math.floor(PAGE[0] / CAPS.size);
  return [(k % row) * CAPS.size, CAPS.y + Math.floor(k / row) * CAPS.size, CAPS.size, CAPS.size];
};

const path = (c: C, ...pts: number[]) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); };
const line = (c: C, ...pts: number[]) => { path(c, ...pts); c.stroke(); };
const fill = (c: C, ...pts: number[]) => { path(c, ...pts); c.closePath(); c.fill(); };
const disc = (c: C, x: number, y: number, r: number, whole = true) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (whole) c.fill(); else c.stroke(); };
const word = (c: C, t: string, size: number, y = 0.03) => { c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, y, 1.55); };
const doors = (c: C, x: number, w = 0.7) => { for (const k of [-0.5, 0.5]) { c.strokeRect(x + (k - 0.5) * (w / 2), -0.42, w / 2, 0.84); c.strokeRect(x + k * (w / 2) - w * 0.16, -0.3, w * 0.32, 0.3); } };
const rays = (c: C, x: number, y: number, r: number, from: number, to: number, n: number) => { for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / (n - 1); line(c, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 1.8); } };

/** Signs on the caps, in a circle of radius 1. */
const SIGNS: Record<string, (c: C) => void> = {
  test: (c) => word(c, 'TEST', 0.62),
  bypass: (c) => word(c, 'BYPASS', 0.46), tcu: (c) => word(c, 'TCU', 0.72), aps: (c) => word(c, 'APS', 0.72), hvac: (c) => word(c, 'HVAC', 0.6),
  stop: (c) => word(c, 'STOP', 0.62), dsd: (c) => word(c, 'DSD', 0.72),
  frontLeft: (c) => { c.strokeRect(-0.22, -0.6, 0.52, 1.2); c.strokeRect(-0.1, -0.48, 0.28, 0.34); fill(c, -0.3, -0.22, -0.3, 0.22, -0.6, 0); },
  frontRight: (c) => { c.strokeRect(-0.3, -0.6, 0.52, 1.2); c.strokeRect(-0.18, -0.48, 0.28, 0.34); fill(c, 0.3, -0.22, 0.3, 0.22, 0.6, 0); },
  fan: (c) => { disc(c, 0.42, -0.42, 0.15); c.lineWidth = 0.2; line(c, 0.34, -0.2, 0.12, 0.24, -0.28, 0.16, -0.38, 0.5); c.lineWidth = 0.1; line(c, -0.5, -0.4, -0.5, 0); fill(c, -0.68, -0.08, -0.32, -0.08, -0.5, 0.18); },
  light: (c) => { c.beginPath(); c.arc(-0.1, -0.5, 0.22, 0, Math.PI); c.fill(); rays(c, -0.1, -0.48, 0.32, 0.35, 2.8, 5); c.lineWidth = 0.16; line(c, 0.42, -0.1, 0.36, 0.5, -0.1, 0.56); },
  power: (c) => fill(c, 0.2, -0.65, -0.3, 0.08, -0.02, 0.08, -0.22, 0.65, 0.32, -0.12, 0.04, -0.12),
  shutdown: (c) => { line(c, 0, -0.6, 0, -0.12); line(c, -0.42, -0.12, 0.42, -0.12); c.lineWidth = 0.18; line(c, -0.2, 0.12, 0.2, 0.12); c.lineWidth = 0.1; line(c, 0, 0.12, 0, 0.6); },
  defrost: (c) => { path(c, -0.5, 0.48, -0.62, -0.35, 0.62, -0.35, 0.5, 0.48); c.closePath(); c.stroke(); for (const y of [-0.12, 0.1, 0.32]) { c.beginPath(); for (let x = -0.42; x <= 0.42; x += 0.06) c.lineTo(x, y + Math.sin(x * 14) * 0.06); c.stroke(); } },
  traction: (c) => { c.lineWidth = 0.2; line(c, 0, -0.55, 0, 0.55); c.lineWidth = 0.1; for (const k of [-1, 1]) { line(c, k * 0.75, 0, k * 0.35, 0); fill(c, k * 0.45, -0.16, k * 0.45, 0.16, k * 0.16, 0); } },
  brake: (c) => { disc(c, 0, 0, 0.26, false); c.lineWidth = 0.14; for (const k of [-1, 1]) { line(c, k * 0.4, -0.42, k * 0.4, 0.42); fill(c, k * 0.75, -0.18, k * 0.75, 0.18, k * 0.46, 0); } },
  hazard: (c) => { for (const r of [0.66, 0.34]) { path(c, 0, -r, r * 0.9, r * 0.62, -r * 0.9, r * 0.62); c.closePath(); c.stroke(); } },
  washer: (c) => { path(c, -0.36, 0.5, -0.6, -0.12, 0, -0.26, 0.6, -0.12, 0.36, 0.5); c.closePath(); c.stroke(); c.setLineDash([0.12, 0.1]); line(c, 0, 0.2, 0, -0.62); c.beginPath(); c.arc(-0.22, -0.4, 0.22, 3.4, 6.2); c.stroke(); c.beginPath(); c.arc(0.22, -0.4, 0.22, 3.2, 6); c.stroke(); c.setLineDash([]); },
  override: (c) => { c.lineWidth = 0.16; line(c, 0, -0.6, 0, -0.1); c.strokeRect(-0.45, -0.06, 0.9, 0.44); },
  pointsLeft: (c) => { c.lineWidth = 0.13; line(c, 0.2, 0.62, 0.2, -0.02, -0.3, -0.34); fill(c, -0.6, -0.5, -0.2, -0.56, -0.36, -0.14); },
  pointsRight: (c) => { c.lineWidth = 0.13; line(c, -0.2, 0.62, -0.2, -0.02, 0.3, -0.34); fill(c, 0.6, -0.5, 0.2, -0.56, 0.36, -0.14); },
  horn: (c) => { line(c, -0.6, -0.1, 0.3, -0.1); fill(c, 0.2, -0.1, 0.62, -0.36, 0.62, 0.16); c.strokeRect(-0.3, -0.1, 0.42, 0.28); },
  pa: (c) => { fill(c, -0.55, -0.2, -0.3, -0.2, 0, -0.5, 0, 0.5, -0.3, 0.2, -0.55, 0.2); for (const r of [0.25, 0.45, 0.65]) { c.beginPath(); c.arc(0.02, 0, r, -0.8, 0.8); c.stroke(); } },
  radio: (c) => { disc(c, 0, -0.35, 0.12); line(c, -0.26, 0.6, 0, -0.3, 0.26, 0.6); line(c, -0.18, 0.28, 0.2, 0.5); line(c, 0.18, 0.28, -0.2, 0.5); for (const r of [0.3, 0.46]) for (const k of [0, Math.PI]) { c.beginPath(); c.arc(0, -0.35, r, k - 0.6, k + 0.6); c.stroke(); } },
  doorsLeft: (c) => { c.beginPath(); c.arc(0, 0, 0.86, Math.PI - 0.95, Math.PI + 0.95); c.fill(); doors(c, 0.16); },
  doorsRight: (c) => { c.beginPath(); c.arc(0, 0, 0.86, -0.95, 0.95); c.fill(); doors(c, -0.16); },
  doorsOpen: (c) => { doors(c, 0, 0.62); for (const k of [-1, 1]) fill(c, k * 0.44, -0.3, k * 0.44, 0.3, k * 0.8, 0); },
  doorsClose: (c) => { doors(c, 0, 0.5); for (const k of [-1, 1]) fill(c, k * 0.8, -0.34, k * 0.8, 0.34, k * 0.36, 0); },
  flash: (c) => { c.beginPath(); c.moveTo(0.02, -0.34); c.bezierCurveTo(0.8, -0.4, 0.8, 0.4, 0.02, 0.34); c.closePath(); c.stroke(); for (const y of [-0.28, -0.09, 0.1, 0.29]) line(c, -0.66, y, -0.12, y); },
  sand: (c) => { disc(c, 0.16, -0.06, 0.36, false); disc(c, 0.16, -0.06, 0.08); line(c, -0.6, 0.46, 0.66, 0.46); line(c, -0.66, -0.36, -0.3, 0.16); for (const [x, y] of [[-0.3, 0.3], [-0.16, 0.36], [-0.44, 0.34], [-0.24, 0.2]]) disc(c, x, y, 0.045); },
  boost: (c) => { fill(c, 0.22, -0.72, -0.36, 0.1, -0.04, 0.1, -0.26, 0.72, 0.38, -0.14, 0.06, -0.14); },
};

/** A cap in its square: plastic when dark, glowing when lit. A `flat` one is as bright at its edges. */
export function drawCap(c: C, [x, y, w]: Rect, colour: Colour, id: string, lit: boolean, text?: string, flat = false): void {
  c.save(); c.beginPath(); c.rect(x, y, w, w); c.clip(); c.translate(x + w / 2, y + w / 2); c.scale(w / 2, w / 2);
  const g = c.createRadialGradient(0, lit ? 0 : -0.35, 0.05, 0, 0, 1);
  if (lit) { g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, LIT[colour]); g.addColorStop(0.85, LIT[colour]); g.addColorStop(1, CAP[colour]); }
  else { g.addColorStop(0, CAP[colour]); g.addColorStop(0.7, CAP[colour]); g.addColorStop(1, '#1a1a1a'); }
  c.fillStyle = flat ? (lit ? LIT : CAP)[colour] : g; c.fillRect(-1, -1, 2, 2);
  if (!lit) { c.fillStyle = 'rgb(0 0 0 / .18)'; c.fillRect(-1, -1, 2, 2); }
  c.fillStyle = c.strokeStyle = colour === 'black' && !lit ? '#cfd4d4' : colour === 'white' ? '#33383a' : 'rgb(12 12 12 / .88)'; c.lineWidth = 0.09; c.lineJoin = 'round';
  c.save(); c.scale(0.92, 0.92); if (text) word(c, text, text.length > 4 ? 0.42 : text.length > 2 ? 0.6 : 0.9); else SIGNS[id]?.(c); c.restore();
  c.restore();
}

export function paintPage(c: C): void {
  c.fillStyle = FACE; c.fillRect(0, 0, ...PAGE);
  // The fine grain of the powder coat.
  const grain = document.createElement('canvas'); grain.width = grain.height = 160;
  const g = grain.getContext('2d')!, dots = g.createImageData(160, 160);
  for (let i = 0; i < dots.data.length; i += 4) { const v = (i * 7919) % 1031 ^ (i * 31) % 977, k = v % 2 ? 255 : 0; dots.data.set([k, k, k, (v >> 3) % 22], i); }
  g.putImageData(dots, 0, 0);
  c.fillStyle = c.createPattern(grain, 'repeat')!; c.fillRect(0, 0, PAGE[0], CAPS.y);

  const on = (f: Face, u: number, v: number): [number, number] => [f.art[0] + u * f.art[2], f.art[1] + v * f.art[3]], px = (f: Face, m: number) => (m / f.w) * f.art[2];
  const text = (f: Face, u: number, v: number, t: string, mm: number, align: CanvasTextAlign = 'center', colour = INK) => {
    const [x, y] = on(f, u, v); c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'middle'; c.font = `600 ${px(f, mm / 1000)}px ${FONT}`; c.fillText(t, x, y);
  };
  const { left, centre, desk, right, shelf, radio } = FACES;
  // Shadow of each ring, cast a little downwards, as the light comes from the windscreen above.
  const shadow = (x: number, y: number, r: number, dark = 0.6) => {
    const s = c.createRadialGradient(x, y + r * 0.18, r * 0.75, x, y + r * 0.18, r * 1.45);
    s.addColorStop(0, `rgb(0 0 0 / ${dark})`); s.addColorStop(1, 'rgb(0 0 0 / 0)');
    c.fillStyle = s; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  };
  for (const k of CONTROLS) { const f: Face = FACES[k.face], [x, y] = on(f, k.u, k.v); shadow(x, y, px(f, RING * (k.big ? (k.kind === 'knob' ? 2.6 : 1.35) : 1))); }
  // Screws.
  const screw = (f: Face, u: number, v: number) => { const [x, y] = on(f, u, v), r = px(f, 0.0035); shadow(x, y, r * 1.1, 0.5); c.fillStyle = '#141617'; disc(c, x, y, r); c.strokeStyle = '#4b5053'; c.lineWidth = r * 0.25; disc(c, x, y, r * 0.72, false); };
  for (const [u, v] of [[0.565, 0.08], [0.565, 0.86], [0.945, 0.24], [0.93, 0.88]]) screw(right, u, v);
  for (const [u, v] of [[0.05, 0.1], [0.95, 0.07], [0.05, 0.93], [0.95, 0.93]]) screw(radio, u, v);
  for (const [u, v] of [[0.62, 0.26], [0.95, 0.24], [0.95, 0.5], [0.55, 0.55]]) screw(desk, u, v);

  // Legends round the switches: [switch, [word, across, down in units of the ring], ...].
  const legends: [string, ...[string, number, number][]][] = [
    ['blind', ['NED', -1.3, -1.2], ['0', 0, -1.5], ['OPP', 1.3, -1.2], ['SOLSKJERM', 0, 1.55]], ['saloon', ['AV', -1.25, -1.2], ['AUTO', 0, -1.6], ['PÅ', 1.25, -1.2], ['KUPÉLYS', 0, 1.55]],
    ['side', ['V', -1.15, -1.2], ['H', 0, -1.55]], ['wiper', ['0', 0, -1.5], ['I', 1.2, -1.15], ['S', 1.55, 0], ['F', 1.2, 1.15]],
    ['key', ['0', 0, -1.5], ['1', 1.5, 0]], ['direction', ['F ▲', 0, -1.6], ['Service', 1.9, -0.9], ['Vask', 1.75, 0.1], ['0', 1.35, 1.1], ['B ▼', 0, 1.6]], ['heater', ['I', 0, -1.4], ['O', 0, 1.4]],
  ];
  for (const [id, ...words] of legends) {
    const k = CONTROLS.find((q) => q.id === id)!, f: Face = FACES[k.face];
    for (const [t, dx, dy] of words) text(f, k.u + (dx * RING) / f.w, k.v + (dy * RING) / f.h, t, 4);
  }
  const boost = CONTROLS.find((k) => k.id === 'boost')!;
  { // Striped plate round the one button that is not on the real tram.
    const [x, y] = on(centre, boost.u, boost.v), r = px(centre, 0.027);
    c.save(); disc(c, x, y, r); c.clip(); c.fillStyle = '#f2b417'; c.fillRect(x - r, y - r, r * 2, r * 2); c.strokeStyle = '#17181a'; c.lineWidth = r * 0.3;
    for (let i = -4; i <= 4; i++) line(c, x + i * r * 0.62 - r, y + r, x + i * r * 0.62 + r, y - r);
    c.restore(); shadow(x, y, px(centre, RING * 1.35), 0.8); text(centre, boost.u, boost.v + 0.11, 'BOOST', 6);
  }
  { // The round plate of the light switch, with its two lamps.
    const k = CONTROLS.find((q) => q.id === 'lights')!, [x, y] = on(left, k.u, k.v), r = px(left, 0.04);
    shadow(x, y, r, 0.5);
    c.fillStyle = '#c9ccca'; disc(c, x, y, r); c.strokeStyle = '#8d9292'; c.lineWidth = 2; disc(c, x, y, r * 0.97, false);
    c.fillStyle = '#23282a'; c.font = `700 ${r * 0.3}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('0', x, y - r * 0.8);
    for (const [a, colour] of [[-0.75, '#1fae5c'], [-0.1, '#2f86e0']] as const) { c.fillStyle = colour; disc(c, x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, r * 0.09); c.strokeStyle = '#555'; c.lineWidth = 1.5; disc(c, x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, r * 0.11, false); }
  }
  // Middle module: the box round the wiper and the washer, and the line above the row.
  c.strokeStyle = '#b9bebe'; c.lineWidth = 2.5; c.beginPath();
  { const [x, y] = on(centre, 0.303, 0.868); c.roundRect(x - px(centre, 0.053), y - px(centre, 0.024), px(centre, 0.106), px(centre, 0.048), 8); c.stroke(); }
  { const [x, y] = on(centre, 0.3, 0.765), [x1] = on(centre, 0.83, 0); line(c, x, y, x1, y); }
  // Arrows beside the indicator lever, strokes beside the bell.
  { const k = CONTROLS.find((q) => q.id === 'turn')!, [x, y] = on(shelf, k.u, k.v), r = px(shelf, RING); c.strokeStyle = INK; c.lineWidth = 2.5; for (const s of [-1, 1]) { const a = x + s * r * 1.75; path(c, a - s * 10, y - 5, a, y - 5, a, y - 12, a + s * 14, y, a, y + 12, a, y + 5, a - s * 10, y + 5); c.closePath(); c.stroke(); } }
  // Desk: scale beside the controller, and the plate it stands on.
  { const u = (PIVOT.x - BOARD.x) / desk.w + 0.5, v = (PIVOT.z - BOARD.z) / desk.h + 0.5, m = 0.026;
    c.strokeStyle = 'rgb(0 0 0 / .55)'; c.lineWidth = 2; { const [x, y] = on(desk, u - 0.36, v - 0.07); c.beginPath(); c.roundRect(x, y, px(desk, 0.235), px(desk, 0.2), 14); c.stroke(); }
    for (const [t, d] of [['PÅDRAG', -1.7], ['0', -0.35], ['BREMS', 0.8], ['FAREBREMS', 1.9]] as const) text(desk, u - 0.062, v + (d * m) / desk.h, t, t.length > 6 ? 8.5 : 7.5, 'right', t === 'FAREBREMS' ? '#ff6a55' : INK);
    const [x, y] = on(desk, u + 0.062, v), s = px(desk, m); c.strokeStyle = INK; c.lineWidth = 2;
    for (const k of [-1, 1]) { path(c, x, y + k * s * 0.15, x, y + k * s * 1.9, x + s * 0.7, y + k * s * 1.9); c.closePath(); c.stroke(); } }
  // Frames of the screens are modelled; the dark round them is printed.
  for (const [name, f, s] of [['hmi', centre, SCREENS.hmi], ['dial', centre, SCREENS.dial], ['tetra', radio, SCREENS.tetra], ['times', right, SCREENS.times], ['mirror', right, SCREENS.mirror]] as const) {
    const p = s.m.clone().premultiply(f.m.clone().invert()).elements, x = f.art[0] + (p[12] / f.w + 0.5) * f.art[2], y = f.art[1] + (0.5 - p[13] / f.h) * f.art[3], grow = name === 'hmi' ? 0.016 : 0.006;
    c.fillStyle = '#0d0e0f'; c.fillRect(x - px(f, s.w / 2 + grow), y - px(f, s.h / 2 + grow), px(f, s.w + 2 * grow), px(f, s.h + 2 * grow));
  }

  // Tread plate: short raised strokes, four one way and four the other.
  { const [x, y, w, h] = TREAD; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#85898a'; c.fillRect(x, y, w, h); c.lineCap = 'round';
    const step = w / 8;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      c.save(); c.translate(x + (i + 0.5) * step, y + (j + 0.5) * step); c.rotate((i + j) % 2 ? 0.785 : -0.785);
      for (let k = -2; k <= 2; k++) { c.strokeStyle = '#5b5f60'; c.lineWidth = 5; line(c, -step * 0.36, k * 9 + 2, step * 0.36, k * 9 + 2); c.strokeStyle = '#b9bdbd'; c.lineWidth = 3.4; line(c, -step * 0.36, k * 9, step * 0.36, k * 9); }
      c.restore();
    }
    c.restore(); }

  PRINTED.forEach((k: Control, i) => { for (const lit of [false, true]) drawCap(c, capRect(i, lit), k.colour!, k.id, lit); });
}
