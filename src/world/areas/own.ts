import { inside } from '../index2d';
import { OWN as AMERIKALINJEN } from './amerikalinjen/plan';
import { OWN as FROGNERPARKEN } from './frognerparken/plan';
import { OWN as GRAVLUND } from './gravlund/plan';
import { OWN as GRONLAND } from './gronland/plan';
import { OWN as STHANSHAUGEN } from './sthanshaugen/plan';
import { OWN as YOUNGSTORGET } from './youngstorget/plan';
import { OWN as LIDS } from '../metro/lids';
import { OWN as STOVNER } from './undergrounds/stovner/plan';
import { SHEDS } from '../stops/stations';

/** Houses of the map that an area draws itself, each known by a spot inside its outline. The chunk worker leaves them out. */
const OWN: readonly (readonly [number, number])[] = [...FROGNERPARKEN, ...GRAVLUND, ...GRONLAND, ...YOUNGSTORGET, ...AMERIKALINJEN, ...LIDS, ...STHANSHAUGEN, ...STOVNER, ...SHEDS];
export const owned = (p: number[]): boolean => OWN.some(([x, z]) => inside(x, z, p));
