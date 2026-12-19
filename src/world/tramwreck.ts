/** A tram that has been blown up: its five sections, each on its own way through the air until it explodes too. No graphics here. */
import type { Pose } from '../sim/types';

export interface Piece { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; vx: number; vy: number; vz: number; spin: number; tumble: number; turn: number; /** Seconds until it goes off. */ fuse: number; gone: boolean }
const G = 9.81;

export class TramWreck {
  readonly pieces: Piece[];
  constructor(at: readonly (Pick<Pose, 'x' | 'y' | 'z'> & { yaw: number })[], hit: { x: number; z: number; vx: number; vz: number }, random: () => number = Math.random) {
    this.pieces = at.map(({ x, y, z, yaw }) => {
      const ox = x - hit.x, oz = z - hit.z, far = Math.hypot(ox, oz) || 1, push = 5 + random() * 5;
      // Away from the blow and on the way the other one was going, the nearest ones the highest.
      return {
        x, y, z, yaw, pitch: 0, roll: 0, vx: (ox / far) * push + hit.vx * 0.7, vy: 13 + random() * 5 - Math.min(5, far * 0.2), vz: (oz / far) * push + hit.vz * 0.7,
        spin: (random() - 0.5) * 4, tumble: (random() - 0.5) * 5, turn: (random() - 0.5) * 7, fuse: 0.9 + far * 0.035 + random() * 0.5, gone: false,
      };
    });
  }
  get over(): boolean { return this.pieces.every((p) => p.gone); }

  step(dt: number, ground: (x: number, z: number, y: number) => number | undefined, onExplode: (p: Piece) => void): void {
    for (const p of this.pieces) {
      if (p.gone) continue;
      p.vy -= G * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.yaw += p.spin * dt; p.pitch += p.tumble * dt; p.roll += p.turn * dt;
      const low = ground(p.x, p.z, p.y) ?? -1e3;
      if (p.y < low) { p.y = low; p.vy = Math.abs(p.vy) * 0.3; p.vx *= 0.6; p.vz *= 0.6; p.tumble *= 0.6; p.turn *= 0.6; }
      if ((p.fuse -= dt) <= 0) { p.gone = true; onExplode(p); }
    }
  }
}
