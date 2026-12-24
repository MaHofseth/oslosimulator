/**
 * Lines that end at buffers on one of two tracks side by side, as 13 does at Bekkestua (tracks 3 and 4). The map has a line's path along the track
 * it uses first; a tram that comes while another stands there is led onto the other, and leaves again from that one. No graphics here.
 */
import type { LineData, Link, StopSite } from '../map';
import { flip, same, type Network } from './network';

export type Way = Pick<LineData['dirs'][number], 'path' | 'stops'>;

/** The other tracks a way of a line may begin on: the same way, but for the first link and the first stop. */
export function otherStarts(network: Network, way: Way): Way[] {
  const [first, second] = way.path;
  if (!first || !second || !network.tramsOwn(first)) return [];
  const { stops } = network.data, name = stops[way.stops[0]].name;
  return (network.berths(flip(second)) ?? []).map(flip).filter((l) => !same(l, first)).flatMap((l) => {
    const site = network.stopsOn(l).find((s) => s.name === name);
    return site ? [{ path: [l, ...way.path.slice(1)], stops: [stops.indexOf(site), ...way.stops.slice(1)] }] : [];
  });
}
/** The track of this way that begins at a platform, the line's own first. */
export const startingAt = (network: Network, way: Way, site: StopSite): Way | undefined => [way, ...otherStarts(network, way)].find((w) => w.stops[0] === network.data.stops.indexOf(site));

/** How much of the track a tram needs: its length, room before the buffers, and behind it to the signal. */
const ROOM = 5;
/** Whether a train fits between the buffers of a track and the signal out of it. */
export const holds = (network: Network, berth: Link, signal: number, length: number): boolean => {
  const e = network.edge(berth), from = berth.dir === 1 ? e.length - signal : signal;
  return from >= length + ROOM - 1.5;
};
