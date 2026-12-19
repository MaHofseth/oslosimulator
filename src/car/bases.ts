import type { NetworkData } from '../map';

/** Where a shift can start. */
export interface Base { id: string; name: string; x: number; z: number }
export function bases(net: NetworkData): Base[] {
  const at = (edge: number, s: number) => { const { p, length } = net.edges[edge], i = Math.round((s / length) * (p.length / 2 - 1)) * 2; return { x: p[i], z: p[i + 1] }; };
  const stop = net.stops.find((s) => s.name === 'Jernbanetorget');
  return [
    ...(stop ? [{ id: 'jernbanetorget', name: stop.name, ...at(stop.edge, stop.s) }] : []),
    ...net.depots.map((d) => ({ id: d.id, name: d.name, ...at(d.start.edge, d.start.s) })),
  ];
}
