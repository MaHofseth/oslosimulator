/** What is printed on an older tram's desk, and what its instruments and the screen that was added later show. */
import type { Tram } from '../../sim/tram';
import { drawCap } from '../cab/print';
import { danger, type Shown } from '../cab/screens';
import type { Rect } from '../cab/layout';
import { FONT } from '../signs';
import { CAPS, DIAL, GAUGES, MUSHROOM, PAGE, PRESS, PULL, SLOW, type DeskPlan, type Panel } from './desk';
import { capRect, printed } from './shell';

type C = CanvasRenderingContext2D;
const word = (c: C, t: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', weight = 600, max?: number) => { c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'middle'; c.font = `${weight} ${size}px ${FONT}`; c.fillText(t, x, y, max); };
const disc = (c: C, x: number, y: number, r: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

export function paintPage(c: C, p: DeskPlan): void {
  const { panel, ink } = p.colours;
  c.fillStyle = panel; c.fillRect(0, 0, ...PAGE);
  for (let i = 0; i < 5200; i++) { const v = (i * 7919) % 1031; c.fillStyle = v % 2 ? 'rgb(255 255 255 / .035)' : 'rgb(0 0 0 / .05)'; c.fillRect((i * 613) % PAGE[0], (i * 389 + v) % CAPS.y, 2, 2); } // grain, and years of hands
  const on = (name: Panel, u: number, v: number): [number, number, number] => { const { art, w } = p.faces[name]; return [art[0] + u * art[2], art[1] + v * art[3], art[2] / w]; };
  const shadow = (x: number, y: number, w: number, h: number) => { c.save(); c.shadowColor = 'rgb(0 0 0 / .7)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = '#0c0d0e'; c.fillRect(x - w / 2, y - h / 2, w, h); c.restore(); };
  const [bw, bh] = p.button;
  for (const k of p.items) {
    const [x, y, px] = on(k.face, k.u, k.v), w = (k.kind === 'switch' ? 0.038 : bw + 0.006) * px, h = (k.kind === 'switch' ? 0.038 : k.kind === 'lamp' ? bh * 0.7 + 0.006 : bh + 0.006) * px;
    shadow(x, y, w, h);
    if (k.name) word(c, k.name, x, y + h / 2 + (k.kind === 'switch' ? 0.0135 : 0.0085) * px, 0.0075 * px, ink, 'center', 600, Math.max(w * 1.5, 0.05 * px));
    if (k.id === 'boost') { // striped, for the one button that is not on the real tram
      c.save(); c.beginPath(); c.rect(x - w * 0.62, y - h * 0.62, w * 1.24, h * 1.24); c.clip(); c.fillStyle = '#f2b417'; c.fill(); c.strokeStyle = '#17181a'; c.lineWidth = w * 0.16;
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(x + i * w * 0.36 - w, y + w); c.lineTo(x + i * w * 0.36 + w, y - w); c.stroke(); }
      c.restore(); shadow(x, y, w * 0.98, h * 0.98);
    }
  }
  // What the switches can be set to.
  const legends: Record<string, [string, number, number][]> = {
    wiper: [['0', 0, -1], ['I', 0.75, -0.75], ['S', 1, 0], ['F', 0.75, 0.75]], lights: [['0', 0, -1], ['1', 0.95, -0.75], ['2', 1.05, 0.1]], saloon: [['AV', -0.95, -0.75], ['AUTO', 0, -1.05], ['PÅ', 0.95, -0.75]],
    dim: [['☀', 0.95, 0.7], ['☾', -0.95, 0.7]], key: [['F', 0, -1]], blind: [['NED', -1, -0.7], ['OPP', 1, -0.7]],
  };
  for (const k of p.items) for (const [t, dx, dy] of legends[k.id] ?? []) { const [x, y, px] = on(k.face, k.u, k.v); word(c, t, x + dx * 0.026 * px, y + dy * 0.026 * px, 0.0075 * px, ink); }
  { const [x, y, px] = on(MUSHROOM.face, MUSHROOM.u, MUSHROOM.v); disc(c, x, y, 0.037 * px, '#e3b91c'); word(c, 'NØDBREMS', x, y + 0.0435 * px, 0.0085 * px, '#ff6a55', 'center', 700); }
  { const [x, y, px] = on('left', 0.72, 0.5); for (const [t, d] of [['PÅDRAG', -0.085], ['▲', -0.06], ['0', -0.005], ['▼', 0.05], ['BREMS', 0.075]] as const) word(c, t, x, y + d * px, 0.011 * px, ink, 'center', 700); }
  for (const [u, v, size] of Object.values(GAUGES)) { const [x, y, px] = on('main', u, v), s = (size + (p.square ? 0.02 : 0.01)) * px; if (p.square) shadow(x, y, s, s); else disc(c, x, y, s / 2, '#0c0d0e'); }
  for (const [u, v] of [[0.015, 0.05], [0.985, 0.05], [0.015, 0.95], [0.985, 0.95]]) for (const f of ['main', 'right', 'left'] as const) { const [x, y] = on(f, u, v); disc(c, x, y, 5, '#0f1112'); disc(c, x, y, 3.4, '#4b5053'); }
  printed(p).forEach((k, i) => { for (const lit of [false, true]) drawCap(c, capRect(i, lit), k.colour!, k.id, lit, k.text); });
}

/** A round gauge with a needle, in a square of the page. `marks` are the figures round it. */
function gauge(c: C, [x, y, w]: Rect, o: { to: number; step: number; fine: number; value: number; unit: string; sweep: readonly [number, number]; red?: number; back: string; ink: string; needle: string }): (v: number) => number {
  const r = w / 2 - 3, cx = x + w / 2, cy = y + w / 2, [a, b] = o.sweep, angle = (v: number) => a + (Math.max(0, Math.min(o.to, v)) / o.to) * (b - a);
  disc(c, cx, cy, r, '#050606'); disc(c, cx, cy, r * 0.965, o.back);
  const ray = (v: number, from: number, to: number) => { const q = angle(v); c.beginPath(); c.moveTo(cx + Math.cos(q) * r * from, cy + Math.sin(q) * r * from); c.lineTo(cx + Math.cos(q) * r * to, cy + Math.sin(q) * r * to); c.stroke(); };
  for (let v = 0; v <= o.to + 1e-6; v += o.fine) { const big = Math.abs(v / o.step - Math.round(v / o.step)) < 1e-6; c.strokeStyle = o.red !== undefined && v >= o.red ? '#e0301e' : o.ink; c.lineWidth = r * (big ? 0.026 : 0.012); ray(v, big ? 0.8 : 0.86, 0.94); }
  for (let v = 0; v <= o.to + 1e-6; v += o.step) { const q = angle(v); word(c, String(Math.round(v * 10) / 10), cx + Math.cos(q) * r * 0.65, cy + Math.sin(q) * r * 0.65, r * 0.17, o.ink); }
  word(c, o.unit, cx, cy + r * 0.36, r * 0.14, o.ink);
  const q = angle(o.value), s = Math.sin(q), k = Math.cos(q);
  c.fillStyle = o.needle; c.beginPath(); c.moveTo(cx + k * r * 0.84, cy + s * r * 0.84); c.lineTo(cx - k * r * 0.16 - s * r * 0.035, cy - s * r * 0.16 + k * r * 0.035); c.lineTo(cx - k * r * 0.16 + s * r * 0.035, cy - s * r * 0.16 - k * r * 0.035); c.fill();
  disc(c, cx, cy, r * 0.09, '#1a1c1d');
  return angle;
}
const SWEEP = [Math.PI * 0.75, Math.PI * 2.25] as const;

export function paintGauges(c: C, p: DeskPlan, tram: Tram, limit: number): void {
  const [x, y, w] = DIAL, r = w / 2 - 3, cx = x + w / 2, cy = y + w / 2, look = { back: '#f0eee4', ink: '#17191a', needle: '#c8281c' }, black = { back: '#121415', ink: '#e8ebe9', needle: '#f2f4f2' }, of = p.square ? black : look;
  const angle = gauge(c, DIAL, { to: p.scale, step: 10, fine: 2, value: tram.kmh, unit: 'km/h', sweep: SWEEP, ...of });
  // The limit is marked on the rim: there is no screen here to show it.
  const a = angle(limit); c.fillStyle = '#ffb000'; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
  for (const e of [-0.06, 0.06]) c.lineTo(cx + Math.cos(a + e) * r * 0.99, cy + Math.sin(a + e) * r * 0.99); c.fill();
  c.fillStyle = '#0d0e0f'; c.fillRect(cx - r * 0.3, cy + r * 0.5, r * 0.6, r * 0.16); word(c, (Math.max(0, tram.s) / 1000).toFixed(1).padStart(6, '0'), cx, cy + r * 0.585, r * 0.13, '#f1f4f4', 'center', 600);
  // In hundreds of amperes drawn by the motors, and bar on the brakes: what the pull and the brake would give, roughly.
  gauge(c, PULL, { to: 6, step: 2, fine: 0.5, value: (Math.max(0, tram.effort) * tram.mass * (0.4 + tram.v)) / tram.type.maxPower * 2.2, unit: 'A x100', sweep: SWEEP, ...black });
  gauge(c, PRESS, { to: 10, step: 2, fine: 0.5, value: danger(tram) ? 9 : (tram.holding ?? tram.v === 0) ? 5 : Math.max(0, -tram.notch) * 1.1, unit: 'BAR', sweep: SWEEP, ...black });
}

/** The screen of the radio that came in the last years: line, destination, the next stops and how late the tram is. */
export const radioKey = (s: Shown): string => [s.line, s.text, s.trip && [Math.round(s.trip.late / 15), ...s.trip.stops.slice(0, 4).map((q) => q.name + Math.round((q.at - s.trip!.time) / 60))], Math.floor(Date.now() / 60000)].flat().join('|');
export function paintRadio(c: C, s: Shown): void {
  const [w, h] = SLOW, { trip } = s, late = trip ? Math.round(trip.late / 60) : 0;
  c.fillStyle = '#0c1a2b'; c.fillRect(0, 0, w, h); c.fillStyle = '#24548c'; c.fillRect(0, 0, w, 52);
  word(c, s.line || '–', 14, 28, 34, '#fff', 'left', 700); word(c, s.text, 84, 28, 28, '#fff', 'left', 600, 320); word(c, new Date().toTimeString().slice(0, 5), w - 12, 28, 26, '#cfe2f5', 'right');
  if (!trip) { word(c, 'Ikke på linje', w / 2, 170, 34, '#8fb0d0'); return; }
  trip.stops.slice(0, 4).forEach((q, i) => { word(c, q.name, 18, 88 + i * 44, i ? 27 : 33, i ? '#b9cde0' : '#fff', 'left', i ? 500 : 700, 370); word(c, `${Math.max(0, Math.round((q.at + Math.max(0, trip.late) - trip.time) / 60))} min`, w - 16, 88 + i * 44, 26, '#8fb0d0', 'right'); });
  c.fillStyle = late > 1 ? '#9c2a1e' : late < 0 ? '#8a6a12' : '#1c6a3a'; c.fillRect(0, h - 50, w, 50);
  word(c, late > 0 ? `${late} min for sen` : late < 0 ? `${-late} min for tidlig` : 'I rute', w / 2, h - 24, 30, '#fff', 'center', 700);
}
