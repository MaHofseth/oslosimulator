/** What is printed on an older tram's desk, and what its instruments and the screen that was added later show. */
import type { Tram } from '../../sim/tram';
import { drawCap } from '../cab/print';
import { danger, next, type Shown } from '../cab/screens';
import type { Rect } from '../cab/layout';
import { FONT } from '../signs';
import { CAPS, PAGE, SLOW, rectOf, type DeskPlan } from './desk';
import { capRect, printed } from './shell';

type C = CanvasRenderingContext2D;
const word = (c: C, t: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', weight = 600, max?: number) => { c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'middle'; c.font = `${weight} ${size}px ${FONT}`; c.fillText(t, x, y, max); };
const disc = (c: C, x: number, y: number, r: number, colour: string) => { c.fillStyle = colour; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

/** Something round that stands a little out from the panel: the shade it lays round itself, more of it below, and its dark foot. */
const knob = (c: C, x: number, y: number, r: number, wide: number) => {
  const g = c.createRadialGradient(x, y + r * 0.1, r * 0.9, x, y + r * 0.1, r + wide); g.addColorStop(0, 'rgb(0 0 0 / .8)'); g.addColorStop(0.45, 'rgb(0 0 0 / .32)'); g.addColorStop(1, 'rgb(0 0 0 / 0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y + r * 0.1, r + wide, 0, 7); c.fill(); disc(c, x, y, r, '#0c0d0e');
};

export function paintPage(c: C, p: DeskPlan): void {
  const { panel, ink } = p.colours;
  c.fillStyle = panel; c.fillRect(0, 0, ...PAGE);
  for (let i = 0; i < 5200; i++) { const v = (i * 7919) % 1031; c.fillStyle = v % 2 ? 'rgb(255 255 255 / .035)' : 'rgb(0 0 0 / .05)'; c.fillRect((i * 613) % PAGE[0], (i * 389 + v) % CAPS.y, 2, 2); } // grain, and years of hands
  const on = (name: string, u: number, v: number): [number, number, number] => { const { art, w } = p.faces[name]; return [art[0] + u * art[2], art[1] + v * art[3], art[2] / w]; };
  const shadow = (x: number, y: number, w: number, h: number) => { c.save(); c.shadowColor = 'rgb(0 0 0 / .7)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = '#0c0d0e'; c.fillRect(x - w / 2, y - h / 2, w, h); c.restore(); };
  // Each panel is lighter towards the windscreen, and darker at its edges, where it lies in its frame.
  for (const { art: [x, y, w, h] } of Object.values(p.faces)) {
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgb(255 255 255 / .1)'); g.addColorStop(0.5, 'rgb(255 255 255 / .02)'); g.addColorStop(1, 'rgb(0 0 0 / .22)'); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.shadowColor = 'rgb(0 0 0 / .75)'; c.shadowBlur = 16; c.lineWidth = 6; c.strokeStyle = '#0c0d0e'; c.strokeRect(x - 3, y - 3, w + 6, h + 6); c.restore();
  }
  p.print(on, c, (t, x, y, size, align) => word(c, t, x, y, size, ink, align));
  const [bw, bh] = p.button;
  for (const k of p.items) {
    const [x, y, px] = on(k.face, k.u, k.v), w = ((k.w ?? bw) + 0.006) * px, h = ((k.h ?? (k.kind === 'switch' ? k.w ?? bw : bh)) + 0.006) * px;
    if (k.round || (k.kind === 'switch' && !k.w)) knob(c, x, y, Math.max(w / 2, 0.019 * px), 0.012 * px); else shadow(x, y, w, h);
    if (k.name) word(c, k.name, x, y + h / 2 + 0.0085 * px, 0.0078 * px, ink, 'center', 600, Math.max(w * 1.5, 0.05 * px));
    if (k.id === 'boost') { // striped, for the one button that is not on the real tram
      c.save(); c.beginPath(); c.rect(x - w * 0.62, y - h * 0.62, w * 1.24, h * 1.24); c.clip(); c.fillStyle = '#f2b417'; c.fill(); c.strokeStyle = '#17181a'; c.lineWidth = w * 0.16;
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(x + i * w * 0.36 - w, y + w); c.lineTo(x + i * w * 0.36 + w, y - w); c.stroke(); }
      c.restore(); shadow(x, y, w * 0.98, h * 0.98);
    }
  }
  { const [x, y, px] = on(p.stop.face, p.stop.u, p.stop.v); knob(c, x, y, p.stop.r * 1.28 * px, 0.016 * px); disc(c, x, y, p.stop.r * 1.28 * px, '#e3b91c'); }
  for (const g of p.gauges) { const [x, y, px] = on(g.face, g.u, g.v); if (g.round) knob(c, x, y, (g.w / 2 + 0.01) * px, 0.014 * px); else shadow(x, y, (g.w + 0.014) * px, (g.h + 0.014) * px); }
  for (const f of Object.keys(p.faces)) for (const [u, v] of [[0.015, 0.05], [0.985, 0.05], [0.015, 0.95], [0.985, 0.95]]) { const [x, y] = on(f, u, v); disc(c, x, y, 5, '#0f1112'); disc(c, x, y, 3.4, '#4b5053'); }
  printed(p).forEach((k, i) => { for (const lit of [false, true]) drawCap(c, capRect(i, lit), k.colour!, k.id, lit, k.text, true); });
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

/** A square white meter: the needle is hinged at the foot and swings over a scale along the top. */
function meter(c: C, [x, y, w]: Rect, to: number, value: number, unit: string): void {
  const cx = x + w / 2, cy = y + w * 0.86, r = w * 0.7, angle = (v: number) => -Math.PI / 2 + (Math.max(0, Math.min(to, v)) / to - 0.5) * 1.45;
  c.fillStyle = '#f6f3e6'; c.fillRect(x, y, w, w); c.strokeStyle = '#17191a';
  for (let i = 0; i <= 10; i++) { const a = angle((to * i) / 10), k = i % 5 ? 0.9 : 0.83; c.lineWidth = i % 5 ? 1.6 : 3.4; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.stroke(); }
  for (const v of [0, to / 2, to]) { const a = angle(v); word(c, String(v), cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68, w * 0.12, '#17191a'); }
  word(c, unit, cx, y + w * 0.62, w * 0.12, '#17191a');
  const a = angle(value); c.strokeStyle = '#c8281c'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); c.stroke();
}
/** The speed on a lit yellow-green display: the figure, a bar that grows with it, and a mark at the limit. */
function display(c: C, [x, y, w, h]: Rect, p: DeskPlan, tram: Tram, limit: number): void {
  const ink = '#1d2a10', bar = w - 40, at = (v: number) => x + 20 + (Math.min(p.scale, v) / p.scale) * bar;
  c.fillStyle = '#b4cc3c'; c.fillRect(x, y, w, h);
  word(c, String(Math.round(tram.kmh)), x + w * 0.5, y + h * 0.37, h * 0.6, ink, 'right', 700); word(c, 'km/h', x + w * 0.54, y + h * 0.5, h * 0.17, ink, 'left', 600); word(c, (Math.max(0, tram.s) / 1000).toFixed(1) + ' km', x + w - 14, y + h * 0.17, h * 0.13, ink, 'right', 600);
  c.fillStyle = ink; c.fillRect(x + 20, y + h * 0.72, at(tram.kmh) - x - 20, h * 0.11); c.strokeStyle = ink; c.lineWidth = 2; c.strokeRect(x + 20, y + h * 0.72, bar, h * 0.11);
  for (let v = 0; v <= p.scale; v += 10) { c.fillRect(at(v) - 1, y + h * 0.84, 2, h * 0.04); if (v % 20 === 0) word(c, String(v), at(v), y + h * 0.93, h * 0.09, ink); }
  const a = at(limit); c.beginPath(); c.moveTo(a, y + h * 0.71); c.lineTo(a - 8, y + h * 0.63); c.lineTo(a + 8, y + h * 0.63); c.fill();
}

export function paintGauges(c: C, p: DeskPlan, tram: Tram, limit: number): void {
  const black = { back: '#121415', ink: '#e8ebe9', needle: '#f2f4f2', sweep: SWEEP };
  // Hundreds of amperes drawn by the motors, and bar on the brakes: what the pull and the brake would give, roughly.
  const pull = (Math.max(0, tram.effort) * tram.mass * (0.4 + tram.v)) / tram.type.maxPower * 2.2, press = danger(tram) ? 9 : (tram.holding ?? tram.v === 0) ? 5 : Math.max(0, -tram.notch) * 1.1;
  for (const g of p.gauges) {
    const rect = rectOf(g), [x, y, w] = rect;
    if (g.look === 'display') display(c, rect, p, tram, limit);
    else if (g.look === 'meter') { if (g.show === 'pull') meter(c, rect, 6, pull, 'A x100'); else if (g.show === 'volt') meter(c, rect, 40, 26.5 - pull * 0.4, 'V'); else meter(c, rect, 10, press, 'BAR'); }
    else if (g.show !== 'speed') { c.fillStyle = '#0d0e0f'; c.fillRect(x, y, w, w); if (g.show === 'pull') gauge(c, rect, { to: 6, step: 2, fine: 0.5, value: pull, unit: 'A x100', ...black }); else gauge(c, rect, { to: 10, step: 2, fine: 0.5, value: press, unit: 'BAR', ...black }); }
    else {
      c.fillStyle = '#0d0e0f'; c.fillRect(x, y, w, w);
      const r = w / 2 - 3, cx = x + w / 2, cy = y + w / 2, angle = gauge(c, rect, { to: p.scale, step: 10, fine: 2, value: tram.kmh, unit: 'km/h', ...black });
      // The limit is marked on the rim: there is no screen here to show it.
      const a = angle(limit); c.fillStyle = '#ffb000'; c.beginPath(); c.moveTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
      for (const e of [-0.06, 0.06]) c.lineTo(cx + Math.cos(a + e) * r * 0.99, cy + Math.sin(a + e) * r * 0.99); c.fill();
      c.fillStyle = '#1b1d1e'; c.fillRect(cx - r * 0.3, cy + r * 0.5, r * 0.6, r * 0.16); word(c, (Math.max(0, tram.s) / 1000).toFixed(1).padStart(6, '0'), cx, cy + r * 0.585, r * 0.13, '#f1f4f4', 'center', 600);
    }
  }
}

/** The screen of the radio that came in the last years: line, destination, the next stops and how late the tram is. */
export const radioKey = (s: Shown): string => [s.line, s.text, s.ahead && [s.ahead.name, s.ahead.info, s.ahead.here], s.trip && [Math.round(s.trip.late / 15), ...s.trip.stops.slice(0, 4).map((q) => q.name + Math.round((q.at - s.trip!.time) / 60))], Math.floor(Date.now() / 60000)].flat().join('|');
export function paintRadio(c: C, s: Shown): void {
  const [w, h] = SLOW, { trip } = s, late = trip ? Math.round(trip.late / 60) : 0;
  c.fillStyle = '#0c1a2b'; c.fillRect(0, 0, w, h); c.fillStyle = '#24548c'; c.fillRect(0, 0, w, 52);
  word(c, s.line || '–', 14, 28, 34, '#fff', 'left', 700); word(c, s.text, 84, 28, 28, '#fff', 'left', 600, 320); word(c, new Date().toTimeString().slice(0, 5), w - 12, 28, 26, '#cfe2f5', 'right');
  if (!trip) { if (s.ahead) { word(c, 'Neste stopp', 24, 96, 26, '#8fb0d0', 'left'); next(c, s.ahead, 24, 150, 44, w - 48, '#fff', '#cfe2f5'); } else word(c, 'Ikke på linje', w / 2, 170, 34, '#8fb0d0'); return; }
  if (s.ahead) next(c, s.ahead, 18, 82, 35, 370, '#fff', '#cfe2f5');
  trip.stops.slice(0, 4).forEach((q, i) => { const y = s.ahead ? (i ? 120 + i * 41 : 82) : 88 + i * 44; if (i || !s.ahead) word(c, q.name, 18, y, i ? 27 : 33, i ? '#b9cde0' : '#fff', 'left', i ? 500 : 700, 370); word(c, `${Math.max(0, Math.round((q.at + Math.max(0, trip.late) - trip.time) / 60))} min`, w - 16, y, 26, '#8fb0d0', 'right'); });
  c.fillStyle = late > 1 ? '#9c2a1e' : late < 0 ? '#8a6a12' : '#1c6a3a'; c.fillRect(0, h - 50, w, 50);
  word(c, late > 0 ? `${late} min for sen` : late < 0 ? `${-late} min for tidlig` : 'I rute', w / 2, h - 24, 30, '#fff', 'center', 700);
}
