import { describe, expect, it } from 'vitest';
import { World } from '../src/world/world';

/**
 * When too many pages draw at once, the browser takes the graphics card from the one drawn longest ago and later gives it
 * back. three.js then sends every texture again, but the pictures on the ground were let go of once sent (world.ts): they came
 * back black, under the sidewalks, streets and grass alike. The world has to paint them again.
 */
describe('after the graphics card is given back', () => {
  /** A world with one chunk and one sharp tile by the track, as far as streaming goes: no worker, no graphics. */
  function world() {
    const w = Object.create(World.prototype) as Pick<World, 'restored'> & { wanted(n: number): ['chunk' | 'paint' | 'tile', string][] };
    const size = 400, tile = '0_0';
    Object.assign(w, {
      size, weather: 'clear', focus: [{ x: 50, z: 50 }], anchor: undefined, asked: new Map(), failed: new Map(),
      known: new Set(['0_0']), nearTrack: new Set([tile]), elsewhere: new Set(),
      chunks: new Map([['0_0', { key: '0_0', weather: 'clear', waiting: 0 }]]), tiles: new Map([[tile, { weather: 'clear', waiting: false }]]),
    });
    // Only what is loaded counts here: the chunks round it are missing in any case.
    const asks = () => w.wanted(500).filter(([kind]) => kind !== 'chunk');
    return { w, asks };
  }

  it('paints nothing again while all is well', () => {
    expect(world().asks()).toEqual([]);
  });

  it('paints the ground of every chunk and tile again', () => {
    const { w, asks } = world();
    w.restored();
    expect(asks()).toEqual(expect.arrayContaining([['paint', '0_0'], ['tile', '0_0']]));
    expect(asks()).toHaveLength(2);
  });
});
