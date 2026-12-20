/** 0 by day, 0.5 in the evening, 1 at night: for lamps and windows. A uniform as it is, and `airNight` in every shader with fog. Set it through Sky.setTime. */
export const dark = { value: 0 };
const followers: ((dark: number) => void)[] = [];
/** For what has to be changed as it gets dark and is in no shader of its own: called at once and whenever the time of day changes. */
export function atDusk(f: (dark: number) => void): void { followers.push(f); f(dark.value); }
export function darken(to: number): void { dark.value = to; for (const f of followers) f(to); }
/** A material with a sky of its own to mirror: after dark little of that sky is left. */
export function duskOn<M extends { envMapIntensity: number }>(m: M, left = 0.2): M { const day = m.envMapIntensity; atDusk((by) => { m.envMapIntensity = day * (1 - (1 - left) * by); }); return m; }
