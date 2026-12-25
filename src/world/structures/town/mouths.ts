/** Draws the mouths of the road tunnels in the town away from the lines (portals.ts): a front of concrete with a dark opening, and a plain box behind it that goes back into the slope. */
import { rgb, type Vec } from '../../mesh';
import { CONCRETE, SHADE, UNDER, type Works } from '../../decks/model';
import type { Walls } from '../../../car/walls';
import { OPENING, TOP, type Portal } from './portals';

/** Metres: the front on either side of the opening, how far in the dark begins, and how far the walls go down into the ground. */
const FRONT = 0.9, IN = 0.6, DOWN = 2.5, DARK = rgb('#121315');
/** A place `f` metres in and `side` metres to the right of the middle. */
const spot = (p: Portal, f: number, side: number): readonly [number, number] => [p.x + p.dx * f - p.dz * side, p.z + p.dz * f + p.dx * side];

export function drawMouth(to: Works, p: Portal): void {
  const v = (f: number, side: number, up: number): Vec => { const [x, z] = spot(p, f, side); return [x, p.y + up, z]; }, h = p.half, w = h + FRONT, d = p.deep;
  const front = (f: number, a: number, b: number, low: number, high: number, c: typeof DARK): void => to.stone.quad(v(f, a, low), v(f, b, low), v(f, b, high), v(f, a, high), c);
  front(0, -w, -h, -DOWN, TOP, CONCRETE); front(0, h, w, -DOWN, TOP, CONCRETE); front(0, -h, h, OPENING, TOP, CONCRETE); front(IN, -h, h, -DOWN, OPENING, DARK);
  to.stone.quad(v(0, -h, -DOWN), v(IN, -h, -DOWN), v(IN, -h, OPENING), v(0, -h, OPENING), SHADE);
  to.stone.quad(v(IN, h, -DOWN), v(0, h, -DOWN), v(0, h, OPENING), v(IN, h, OPENING), SHADE);
  to.stone.quad(v(0, -h, OPENING), v(IN, -h, OPENING), v(IN, h, OPENING), v(0, h, OPENING), UNDER);
  to.stone.quad(v(0, -w, TOP), v(0, w, TOP), v(d, w, TOP), v(d, -w, TOP), CONCRETE);
  to.stone.quad(v(d, -w, -DOWN), v(0, -w, -DOWN), v(0, -w, TOP), v(d, -w, TOP), SHADE);
  to.stone.quad(v(0, w, -DOWN), v(d, w, -DOWN), v(d, w, TOP), v(0, w, TOP), SHADE);
  to.stone.quad(v(d, w, -DOWN), v(d, -w, -DOWN), v(d, -w, TOP), v(d, w, TOP), SHADE);
}

/** There is no tunnel behind it: whoever drives or walks into one is stopped, but not those on top of it. */
export function mouthWalls(to: Walls, owner: unknown, p: Portal): void {
  const w = p.half + FRONT, put = (a: readonly [number, number], b: readonly [number, number]): void => to.add(owner, ...a, ...b, p.y - DOWN, p.y + TOP - 0.7);
  put(spot(p, IN / 2, -w), spot(p, IN / 2, w)); for (const side of [-w, w]) put(spot(p, 0, side), spot(p, p.deep, side));
}
