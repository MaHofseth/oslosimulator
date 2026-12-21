import { describe, expect, it } from 'vitest';
import { GRAPHICS, Limit, SETTINGS, sharpness, Stir } from '../src/frames';

/** How many of a second's frames on a screen of `hz` are drawn, starting at `from` ms and a little late or early at random. */
const drawn = (limit: Limit, hz: number, jitter = 0, from = 1000): number => {
  let n = 0;
  for (let i = 0; i < hz; i++) if (limit.due(from + (i * 1000) / hz + (jitter ? (Math.sin(i * 12.9898) * 0.5) * jitter : 0))) n++;
  return n;
};

describe('fewer pictures', () => {
  it('draws every other frame of a 120 Hz screen at 60', () => {
    expect(drawn(new Limit(60), 120)).toBe(60);
    expect(drawn(new Limit(60), 120, 1)).toBe(60);
  });
  it('never loses a frame of a 60 Hz screen, even one a little early', () => {
    expect(drawn(new Limit(60), 60)).toBe(60);
    expect(drawn(new Limit(60), 60, 3)).toBe(60);
  });
  it('keeps the steps even on screens between', () => {
    expect(drawn(new Limit(60), 90)).toBe(90); // every one rather than two, one, two
    expect(drawn(new Limit(60), 144)).toBe(72);
  });
  it('draws about 30 a second when asked, and all of them when 0', () => {
    expect(drawn(new Limit(30), 60)).toBe(30);
    expect(drawn(new Limit(0), 120)).toBe(120);
  });
  it('draws the first frame at once, and after a pause', () => {
    const limit = new Limit(60);
    expect(limit.due(5)).toBe(true);
    expect(limit.due(9000)).toBe(true);
  });
});

describe('sharpness', () => {
  it('caps a Retina screen, and never goes below one pixel a point', () => {
    expect(sharpness(2, 'balanced')).toBe(1.5);
    expect(sharpness(3, 'sharp')).toBe(2);
    expect(sharpness(2, 'light')).toBe(1);
    expect(sharpness(1, 'sharp')).toBe(1);
    expect(sharpness(0.5, 'balanced')).toBe(1);
  });
  it('has a choice for every setting, lighter ones asking for less', () => {
    expect(GRAPHICS.map(([g]) => g).sort()).toEqual(Object.keys(SETTINGS).sort());
    const { light, balanced, sharp } = SETTINGS;
    expect(light.dots).toBeLessThanOrEqual(balanced.dots); expect(balanced.dots).toBeLessThanOrEqual(sharp.dots);
    expect(light.fps).toBeLessThanOrEqual(balanced.fps); expect(sharp.fps).toBe(0);
  });
});

describe('a picture that can stand still', () => {
  const setup = () => {
    let now = 0;
    const on = new EventTarget(), stir = new Stir(on, () => now);
    const fire = (type: string, extra: object = {}) => on.dispatchEvent(Object.assign(new Event(type), extra));
    return { stir, fire, at: (t: number) => { now = t; } };
  };
  it('is still once nothing has been touched for a while', () => {
    const { stir, fire, at } = setup();
    expect(stir.still(1000)).toBe(true);
    at(100); fire('mousemove');
    at(900); expect(stir.still(1000)).toBe(false);
    at(1200); expect(stir.still(1000)).toBe(true);
  });
  it('is never still while a key or a finger is down', () => {
    const { stir, fire, at } = setup();
    at(0); fire('keydown', { code: 'KeyW' }); fire('pointerdown', { pointerId: 3 });
    at(5000); expect(stir.still(1000)).toBe(false);
    fire('keyup', { code: 'KeyW' }); at(7000); expect(stir.still(1000)).toBe(false);
    fire('pointerup', { pointerId: 3 }); at(9000); expect(stir.still(1000)).toBe(true);
  });
  it('forgets keys held when the window loses focus', () => {
    const { stir, fire, at } = setup();
    at(0); fire('keydown', { code: 'KeyA' }); fire('blur');
    at(2000); expect(stir.still(1000)).toBe(true);
  });
});
