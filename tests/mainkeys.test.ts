import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** main.ts cannot run without a page: so the order of what is written there is read instead. */
const main = readFileSync('src/main.ts', 'utf8');
/** From one text to the next, both of which must be there. */
const between = (a: string, b: string): string => { const i = main.indexOf(a), j = main.indexOf(b, i); expect(i, a).toBeGreaterThan(-1); expect(j, b).toBeGreaterThan(i); return main.slice(i, j); };

describe('main.ts', () => {
  it('leaves Space to a button that Tab has led to, before it counts as held or brakes', () => {
    const pressed = between("addEventListener('keydown', (e) => {\n", 'act(e.code)'), guard = pressed.search(/if \(e\.code === 'Space' && .*button:focus-visible.*\) return;/);
    expect(guard).toBeGreaterThan(-1); expect(guard).toBeLessThan(pressed.indexOf('down.add(e.code)'));
  });
  it('tells of the departure once the menu is gone, as the notice fades by itself', () => {
    const begin = between('async function begin(', 'async function patrol(');
    expect(begin.indexOf('departure`')).toBeGreaterThan(begin.indexOf('await reveal()'));
  });
  it('lets the sound fall asleep in a pause that is no longer drawn', () => { expect(main).toMatch(/if \(paused && stir\.still\(\d+\)\) return sound\.rest\(\);/); });
  it('stops all speech first when the player is moved, tram or van', () => { expect(between('moved: async (to) => {', 'await ')).toContain('sound.hush();'); });
});
