/** What a saloon's own shapes keep off themselves of the light in there, baked into their corners, and what each part is made of. The rest is worked out dot by dot (shade/cabin.ts). */
import type * as THREE from 'three';
import { Made, mark } from '../shade/cabin';
import type { Mesher } from './mesh';
import type { Plan } from './plan';

export interface Saloon {
  plan: Pick<Plan, 'seats' | 'floor' | 'cab'>; section: number; ceiling: number; /** The inner face of the sides. */ wall: number;
  /** From where to where in the section's own frame, without the cab: what lies outside is left as it is, as the lamps on the nose are. */ from: number; to: number;
  /** From z in the section to metres back from the nose. */ back: (z: number) => number;
  /** How far to each side the two lines of lamps under the ceiling hang. */ lamp: number;
  /** The panes of the doors, which are no part of the section's own shape: 1 for the right side, -1 for the left. */
  panes?: readonly { side: number; z: readonly [number, number]; y: readonly [number, number] }[];
  poles?: readonly { x: number; z: number }[];
  /** What its floor and seats are made of, where that is its own (shade/cabin.ts). */ grain?: () => THREE.DataTexture;
}
const soft = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const inside = ({ plan, ceiling, wall, from, to, back }: Saloon, p: THREE.Vector3): boolean => p.z >= from && p.z <= to && Math.abs(p.x) <= wall + 0.12 && p.y <= ceiling + 0.2 && p.y - plan.floor(p.x, back(p.z)) >= -0.1;

/** How much of the light that comes by gets to a place that faces `n`: 1 in the open, less under the seats, in the fold between a cushion and its back, and low on the backs. */
export function roomlight(s: Saloon): (p: THREE.Vector3, n: THREE.Vector3) => number {
  const { plan, section, wall, back } = s, seats = plan.seats.filter((q) => q.section === section && !q.tip);
  return (p, n) => {
    if (!inside(s, p)) return 1;
    const up = p.y - plan.floor(p.x, back(p.z));
    let k = 1 - 0.12 * (1 - soft(0, 0.45, wall - Math.abs(p.x))) * Math.max(0, n.y) * (1 - soft(0, 0.5, up)); // along the foot of the walls
    for (const q of seats) {
      const x = Math.abs(p.x - q.x), ahead = (p.z - q.z) * q.facing; // towards the knees of whoever sits there
      if (x > 0.6 || Math.abs(ahead) > 0.7) continue;
      if (up < 0.42) { k *= 1 - 0.42 * (1 - soft(0.12, 0.52, Math.hypot(x, ahead))) * (1 - up / 0.44); if (n.y < -0.5 && x < 0.24) k *= 0.5; }
      else if (x < 0.24 && up < 1.16) {
        if (n.y > 0.5 && up < 0.6) k *= 0.5 + 0.5 * soft(-0.2, 0.12, ahead); // the cushion, towards the fold
        else if (Math.abs(n.z) > 0.5 && ahead < 0 && ahead > -0.36) k *= n.z * q.facing > 0 ? 0.55 + 0.45 * soft(0.46, 0.86, up) : 0.6 + 0.4 * soft(0.3, 1.1, up); // the back, before and behind
        else if (n.y < -0.5) k *= 0.6;
      }
    }
    return Math.max(k, 0.2);
  };
}
/** Cuts big parts up, as the light in the shader is worked out at their corners. Puts that, how high each corner is over the floor and what it is made of where the shader finds them. Parts that shine are white, and stay so. */
export function lightRoom(to: Mesher, room: Saloon): Mesher {
  const light = roomlight(room), { plan, back } = room;
  return to.fine(0.6, 0.05).made((p, n, white, made, mid) => {
    if (white || !inside(room, mid)) return [mark(Made.Shining, 0), 1];
    const over = (q: THREE.Vector3) => q.y - plan.floor(q.x, back(q.z));
    return [mark(made || (n.y > 0.9 && over(mid) < 0.05 ? Made.Floor : Made.Plain), over(p)), light(p, n)];
  });
}
