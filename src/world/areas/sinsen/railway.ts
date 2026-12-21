/** The railway and the underground in their cutting west of the junction, from the bridges of Trondheimsveien to the street at the north end. */
import type { Works } from '../../decks/model';
import { out } from '../../decks';
import { rgb } from '../../mesh';
import { line, track } from '../../metro/track';
import { RAILWAY, UNDERGROUND } from './rails';

const DARK = rgb('#0e1013'), WALL = rgb('#a9a69e');

export function* railway(to: Works): Generator<void> {
  for (const [list, third, high] of [[RAILWAY, 0, 5.4], [UNDERGROUND, 1, 4.2]] as const) for (const p of list) {
    const d = line('Sinsen', p), q = d.at(d.length);
    track(to, d, { third, bank: 0.7 });
    // The mouth of the tunnel: dark between two walls and a beam. The metro's goes on as track a train can drive (tools/metro.mjs).
    if (!third) to.stone.quad(out(q, -2.2, -1), out(q, 2.2, -1), out(q, 2.2, high), out(q, -2.2, high), DARK);
    for (const o of [-2.45, 2.45]) { const [x, , z] = out(q, o); to.stone.box(x, q.y - 1, z, q.dx, q.dz, 0.5, high + 1.8, 1.2, WALL); }
    const [x, y, z] = out(q, 0, high); to.stone.box(x, y, z, q.dx, q.dz, 5.4, 0.8, 1.2, WALL);
    yield;
  }
}
