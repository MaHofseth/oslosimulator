import type { Frame } from '../ekeberg/kit';
import { battery, east, gatehouse, guard, munk, north, pillar, powder, ringwalls, south, towers, west } from './castle';
import { CLIFF, ZONES } from './ground';
import { houses, type Mark } from './houses';
import { Fort } from './kit';
import { bridge, dam, parapets, paths, shrubs, things, trees } from './works';

/** Things that stand together: where, how far off they are drawn, and how they are made, piece by piece. */
export interface Part { x: number; z: number; r: number; sight: number; /** The stone in it is only trim round windows and on walls, and casts no shadow. */ plain?: boolean; make(): Generator<Fort | [Fort, Frame]> }
const FAR = 900, SMALL = 110;

function* ground(names: string[], wide = 20): Generator<Fort> {
  for (const o of ZONES.filter((q) => names.includes(q.name))) {
    for (let x = Math.floor(o.box[0] / 20) * 20; x < o.box[2]; x += wide) { const b = new Fort(); b.ground(o, x, x + wide, o.name === 'strand' ? '#a3a099' : undefined); yield b; }
    const b = new Fort(); b.rim(o); yield b;
  }
}
const one = (make: (b: Fort) => void): Fort => { const b = new Fort(); make(b); return b; };

/** The whole fortress. The castle comes first, as it is what is seen from afar. */
export const parts = (marks: ReadonlyMap<number, Mark>): Part[] => [
  { x: 455, z: 1330, r: 70, sight: FAR, *make() { for (const f of [south, north, west, east, towers, ringwalls, munk, pillar, guard]) yield one(f); } },
  { x: 450, z: 1200, r: 230, sight: FAR, plain: true, *make() {
    for (let i = 0; i < CLIFF.length - 1; i += 6) yield one((b) => b.cliff(i, Math.min(i + 6, CLIFF.length - 1)));
    yield* ground(['park', 'terrace', 'upper', 'pass', 'court', 'garden', 'batteri', 'knoll', 'strand']);
    yield one(battery); yield one(powder); yield* houses('rock', marks); yield* parapets(); yield* shrubs();
  } },
  { x: 545, z: 1280, r: 160, sight: FAR, plain: true, *make() { yield* ground(['ward', 'carl', 'gate', 'north']); yield* houses('ward', marks); yield one(gatehouse); yield* bridge(); yield dam(); } },
  { x: 690, z: 1370, r: 240, sight: FAR, plain: true, *make() { yield* ground(['plass'], 60); yield* houses('north', marks); yield* houses('south', marks); yield* trees(); } },
  { x: 530, z: 1290, r: 280, sight: 300, *make() { yield* paths(); } },
  { x: 530, z: 1290, r: 280, sight: SMALL, *make() { yield* things(); } },
];
