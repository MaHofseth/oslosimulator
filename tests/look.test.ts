import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Look, steady, turn } from '../src/look';

/** A page that locks the mouse, refuses to, or says nothing at all. */
function setting({ answer = 'yes' as 'yes' | 'no' | 'silent', mouse = true, lock = true } = {}) {
  const heard: Record<string, (() => void)[]> = {}, fire = (type: string) => heard[type]?.forEach((f) => f());
  const said: string[] = [], s = { answer, wants: true, asked: 0, lost: 0 };
  const picture = lock ? { requestPointerLock: () => {
    s.asked++;
    if (s.answer === 'yes') { page.pointerLockElement = picture; fire('pointerlockchange'); return undefined; }
    if (s.answer === 'no') { fire('pointerlockerror'); return Promise.reject(new Error('no')); }
    return undefined;
  } } : {};
  const page = { pointerLockElement: null as unknown, exitPointerLock: () => { page.pointerLockElement = null; fire('pointerlockchange'); }, addEventListener: (type: string, f: () => void) => { (heard[type] ??= []).push(f); } };
  const look = new Look(picture, page, { wants: () => s.wants, lost: () => { s.lost++; s.wants = false; }, changed: () => {}, tell: (t) => said.push(t) }, mouse, () => Date.now());
  return { look, s, said, esc: page.exitPointerLock };
}

describe('two ways to look', () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    vi.stubGlobal('navigator', { userActivation: { isActive: true } });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('takes the mouse when a drive starts, and gives it back for menus, without calling that a pause', () => {
    const { look, s, said } = setting();
    s.wants = false; look.update();
    expect(look.locked).toBe(false);
    s.wants = true; look.update();
    expect(look.locked).toBe(true);
    expect(said).toHaveLength(1); // how to get the cursor back
    s.wants = false; look.update();
    expect(look.locked).toBe(false);
    s.wants = true; look.update();
    expect([look.locked, s.lost, said.length]).toEqual([true, 0, 1]);
  });

  it('pauses on Esc, and asks again only when the browser will listen', () => {
    const { look, s, esc } = setting();
    look.update(); esc();
    expect([look.locked, s.lost, look.justLost]).toEqual([false, 1, true]);
    look.update();
    s.wants = true; look.update();
    expect(s.asked).toBe(1);
    vi.advanceTimersByTime(1500);
    expect([s.asked, look.locked]).toEqual([2, true]);
  });

  it('does not take the mouse late, when a menu has been opened meanwhile', () => {
    const { look, s, esc } = setting();
    look.update(); esc(); look.update();
    s.wants = true; look.update(); s.wants = false; look.update();
    vi.advanceTimersByTime(5000);
    expect(look.locked).toBe(false);
  });

  for (const answer of ['no', 'silent'] as const) it(`goes on with the free cursor where the answer is ${answer}`, () => {
    const { look, s, said } = setting({ answer });
    look.update();
    vi.advanceTimersByTime(6000);
    expect([look.first, look.locked, s.asked, said.length]).toEqual([false, false, 2, 1]);
    expect(look.click()).toBe(false); // clicks work as with the mouse from now on
    s.answer = 'yes'; look.toggle(); // the key asks again
    expect([look.first, look.locked]).toEqual([true, true]);
  });

  it('waits for a click if nobody has touched the page yet', () => {
    const { look, s, said } = setting({ answer: 'no' });
    vi.stubGlobal('navigator', { userActivation: { isActive: false } });
    look.update();
    expect([look.first, said.length]).toEqual([true, 1]);
    s.answer = 'yes';
    expect([look.click(), look.locked, look.click()]).toEqual([true, true, false]);
  });

  it('remembers the choice, and leaves phones and old browsers alone', () => {
    const { look } = setting();
    look.update(); look.toggle();
    expect([look.first, look.locked]).toEqual([false, false]);
    expect(setting().look.first).toBe(false);
    vi.stubGlobal('localStorage', { getItem: () => '{broken', setItem: () => { throw new Error('full'); } });
    expect(setting({ mouse: false }).look.first).toBe(false);
    const old = setting({ lock: false });
    old.look.update(); old.look.toggle();
    expect([old.look.first, old.look.locked, old.said.length]).toEqual([false, false, 1]);
  });

  it('turns by what the mouse moved, within the limits', () => {
    const view = { yaw: 0, pitch: 0 }, fast = { yaw: 0, pitch: 0 };
    for (let i = 0; i < 10; i++) turn(view, 0.01, 0.02, -1, 1);
    turn(fast, 0.1, 0.2, -1, 1);
    expect(view.yaw).toBeCloseTo(fast.yaw); expect(view.pitch).toBeCloseTo(fast.pitch); // many frames or few
    turn(view, 9, 9, -0.7, 0.6, 2);
    expect(view).toEqual({ yaw: 2, pitch: 0.6 });
    expect([steady(12), steady(9000), steady(NaN)]).toEqual([12, 250, 0]);
  });
});
