import type { DepotId, StopSite } from '../map';

export interface Pose { x: number; y: number; z: number; /** Unit direction of travel. */ dx: number; dz: number }

/** What the rest of the game may ask about the track under and ahead of a tram. `s` is the tram's odometer. */
export interface RailView {
  pose(s: number): Pose;
  height(s: number): number;
  /** Rise over run, positive uphill in the direction of travel. */
  grade(s: number): number;
  /** 1/m, positive turns right. */
  curvature(s: number): number;
  limit(s: number): number;
  limitOver(from: number, to: number): number;
  nextLimit(s: number): { s: number; v: number } | undefined;
  /** Furthest point that can be driven to: a buffer stop, or the end of a line's route. */
  readonly end: number;
}

/** `from` is where along the line to start, as an index into the stops of that direction, and `site` the platform to roam from (the id of a StopSite) instead of the depot. `berth` is the platform a line sets out from (its place in the map's stops) where that is the other of two tracks at the buffers (berths.ts). One that makes no sense counts as left out. */
export type Mode = { kind: 'line'; line: string; dir: 0 | 1; from?: number; berth?: number } | { kind: 'free'; depot: DepotId; site?: number };

export type Turn = 'left' | 'straight' | 'right';
/** The next set of facing points: where the driver has a choice. */
export interface PointsAhead {
  s: number;
  options: { turn: Turn; edge: number; dir: 1 | -1; lines: string[]; /** Next stop's name that way. */ towards: string }[];
  chosen: number;
  /** The option the line being driven takes. */
  plan?: number;
  /** The tram is moving and too close. */
  locked: boolean;
}

export interface StopAhead { site: StopSite; /** Marker on the odometer. */ s: number }
