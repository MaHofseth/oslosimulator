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

export type Mode = { kind: 'line'; line: string; dir: 0 | 1 } | { kind: 'free'; depot: DepotId };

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
