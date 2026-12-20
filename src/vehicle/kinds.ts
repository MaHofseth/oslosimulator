/**
 * The types of tram there are to choose from. Everything that differs between them hangs on one of these records, so that
 * nobody else has to ask which one is being driven: its plan, how it drives, its model, its cab, its lamps and its voice.
 */
import type * as THREE from 'three';
import { TRAM, type Drive } from '../sim/tram';
import type { Tram } from '../sim/tram';
import type { CabControl, Shown, Trip } from './cab';
import { SL18_LAMPS, type Lamps } from './lights';
import { SL18_VIEW, type MirrorView } from './mirrors';
import { SL18_ARM, armOver, type ArmPlace } from './pantograph';
import { SL18, type Plan } from './plan';
import { AMBER, GREEN, WHITE, type Ink } from './signs';
import { LEAF, sl18 } from './sl18';
import { Desk } from './old/controls';
import { Cosy } from './old/saloon';
import { SL95_INSIDE } from './sl95/inside';
import * as sl95 from './sl95/model';
import { SL95 as SL95_PLAN } from './sl95/plan';
import { DESK as SL95_DESK } from './sl95/desk';
import { SL79_INSIDE } from './sl79/inside';
import * as sl79 from './sl79/model';
import { SL79 as SL79_PLAN } from './sl79/plan';
import { DESK as SL79_DESK } from './sl79/desk';
import { SL79, SL95 } from '../sim/drives';

export type Kind = 'sl18' | 'sl95' | 'sl79';

/** One section of a model. Those that are `turned` are another one's shape put the other way round. */
export interface Built { paint: THREE.BufferGeometry; lit: THREE.BufferGeometry; glass: THREE.BufferGeometry; signs?: THREE.BufferGeometry; turned?: boolean }
export interface Model {
  parts: Built[];
  /** The bellows, skinned to the section on either side. */
  bellows: THREE.BufferGeometry;
  /** A door leaf reaching forward from its edge, and one reaching back, `wide` metres and for the right-hand side. */
  leaves: { paint: THREE.BufferGeometry; glass: THREE.BufferGeometry }[]; wide: number;
  /** The shell of the cab, in the cab's own frame. */
  trim: THREE.BufferGeometry;
  material: ReturnType<typeof sl18>['material'];
}
/** What the player can do in the cab: the SL18's desk (cab.ts) or that of an older tram (old/desk.ts). */
export interface Controls {
  readonly group: THREE.Group; readonly beam: number; readonly turning: number;
  pick(world: THREE.Ray): CabControl | undefined; hover(action: string | undefined): void; press(action: string | undefined, down: boolean): void;
  tick(dt: number): void; update(tram: Tram, shown: Shown, stopRequest: boolean, dt: number): void;
}
/** The finer inside for whoever walks about. */
export interface Inside { visible: boolean; show(line: string, to: string, trip?: Trip): void }

export interface TramKind {
  kind: Kind; plan: Plan; drive: Drive;
  /** Fleet numbers: the first, and how many. */
  numbers: readonly [first: number, count: number];
  model(): Model; lamps: Lamps; view: MirrorView; arm: ArmPlace; ink: Ink;
  /** How far to each side, and how high, its lamps shine in the dark, if not where the SL18's do. */
  glow?: { front: readonly [number, number]; rear: readonly [number, number] };
  /** Where its headlights are, in metres back from the nose, for a driver who flashes them. The SL18's are known to driver.ts. */
  flash?: () => THREE.Matrix4[];
  /** Doors that fold inwards instead of sliding along the side. */
  folds?: boolean;
  /** Made by those that have them of their own; the SL18's are made in vehicle.ts. */
  desk?: (mirror: THREE.Material) => Controls;
  inside?: (sections: readonly THREE.Object3D[]) => Inside;
}

let built: Model | undefined;
const model = (): Model => {
  if (built) return built;
  const { front, hung, middle, rear, bellows, leaves, trim, material } = sl18();
  return built = { parts: [front, hung, middle, { ...hung, turned: true }, { ...rear, turned: true }], bellows, leaves, wide: LEAF, trim, material };
};
export const KINDS: Record<Kind, TramKind> = {
  sl18: { kind: 'sl18', plan: SL18, drive: TRAM, numbers: [401, 87], model, lamps: SL18_LAMPS, view: SL18_VIEW, arm: SL18_ARM, ink: GREEN },
  sl95: {
    kind: 'sl95', plan: SL95_PLAN, drive: SL95, numbers: [141, 32], model: sl95.build, lamps: sl95.LAMPS, flash: sl95.flash, glow: { front: [0.4, 1.13], rear: [0.68, 1.16] }, arm: armOver(0, SL95_PLAN.sections[0].centre, 4.6), ink: WHITE,
    view: { x: 1.46, y: 2.3, d: 0.6, down: 0.09, out: 0.05, angle: 42, sections: SL95_PLAN.sections }, desk: (mirror) => new Desk(SL95_DESK, mirror), inside: (sections) => new Cosy(SL95_INSIDE, sections),
  },
  sl79: {
    kind: 'sl79', plan: SL79_PLAN, drive: SL79, numbers: [101, 40], model: sl79.build, lamps: sl79.LAMPS, flash: sl79.flash, glow: { front: [0.58, 1.09], rear: [0.8, 1.1] }, folds: true, arm: armOver(0, SL79_PLAN.sections[0].centre, 4.1), ink: AMBER,
    view: { x: 1.42, y: 2.3, d: 0.45, down: 0.1, out: 0.05, angle: 42, sections: SL79_PLAN.sections }, desk: (mirror) => new Desk(SL79_DESK, mirror), inside: (sections) => new Cosy(SL79_INSIDE, sections),
  },
};
/** The type of a tram that is being driven, by how it drives. */
export const kindOf = (drive: Drive): TramKind => Object.values(KINDS).find((k) => k.drive === drive) ?? KINDS.sl18;
/** What ran which line in the years when the SL18 was coming: the SL95 on the long ones, the SL79 on the rest, and every other tram new already. */
export const oldTimes = ({ line, key }: { line: string; key: string }): Drive => {
  let n = 0; for (const c of key) n = (n * 31 + c.charCodeAt(0)) | 0;
  return n & 4 ? TRAM : ['13', '17', '18'].includes(line) ? SL95 : SL79;
};
