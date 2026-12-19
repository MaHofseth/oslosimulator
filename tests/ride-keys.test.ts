import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The keys live in main.ts, which cannot run without a page: so what is written there is read instead. */
const main = readFileSync('src/main.ts', 'utf8'), page = readFileSync('index.html', 'utf8');
const block = (name: string): string => { const i = main.search(new RegExp(`const ${name}: .+ = \\{`)), end = main.slice(i).search(/\n  \};|\};\n/); return main.slice(i, i + end); };
const codes = (name: string): string[] => [...block(name).matchAll(/(?:^|[\s{,])((?:Key|Digit)\w+|Space|Escape|Tab): /g)].map((m) => m[1]);
const held = new RegExp(main.match(/DRIVE = \/(.+?)\/;/)![1]);

describe('the keys while riding', () => {
  const ride = [...codes('handKeys'), ...codes('rideKeys')];
  it('have one use each, and none is also held to steer, pedal or brake', () => {
    expect(codes('rideKeys').length).toBeGreaterThan(8);
    expect(new Set(ride).size).toBe(ride.length);
    expect(ride.filter((k) => held.test(k))).toEqual([]);
    expect(ride).not.toContain('ShiftLeft');
  });
  it('get off, ring and wave, as elsewhere', () => { for (const k of ['KeyE', 'KeyB', 'KeyC', 'KeyQ', 'KeyU', 'KeyY', 'KeyG', 'KeyP', 'Escape']) expect(ride).toContain(k); });
  it('are what the buttons on the screen stand for', () => {
    const nav = page.slice(page.indexOf('id="ride-buttons"'), page.indexOf('</nav>', page.indexOf('id="ride-buttons"')));
    const taps = [...nav.matchAll(/data-key="(\w+)"/g)].map((m) => m[1]), holds = [...nav.matchAll(/data-hold="(\w+)"/g)].map((m) => m[1]);
    expect(taps.length).toBeGreaterThan(4);
    expect(taps.filter((k) => !ride.includes(k))).toEqual([]);
    expect(holds.sort()).toEqual(['KeyA', 'KeyD', 'KeyS', 'KeyW', 'Space']);
    expect(holds.every((k) => held.test(k))).toBe(true);
  });
});
