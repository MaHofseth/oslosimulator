/** The letters painted on a road, twice as high as they are wide, so that they look right to whoever drives towards them. */
type Line = readonly (readonly [across: number, up: number])[];
/** Strokes of each letter in a square from the lower left corner. Only those that are needed. */
const STROKES: Record<string, readonly Line[]> = {
  R: [[[0, 0], [0, 1], [0.75, 1], [1, 0.87], [1, 0.62], [0.75, 0.48], [0, 0.48]], [[0.5, 0.48], [1, 0]]],
  i: [[[0.5, 0], [0.5, 0.68]], [[0.5, 0.84], [0.5, 0.97]]],
  n: [[[0, 0], [0, 0.68]], [[0, 0.54], [0.3, 0.68], [0.75, 0.68], [1, 0.54], [1, 0]]],
  g: [[[1, 0.68], [1, -0.14], [0.75, -0.28], [0.1, -0.28]], [[1, 0.68], [0.25, 0.68], [0, 0.54], [0, 0.14], [0.25, 0], [1, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.8, 0.52]]],
  3: [[[0, 0.9], [0.25, 1], [0.75, 1], [1, 0.87], [1, 0.66], [0.75, 0.53], [0.35, 0.53]], [[0.75, 0.53], [1, 0.4], [1, 0.13], [0.75, 0], [0.25, 0], [0, 0.1]]],
  6: [[[1, 0.9], [0.75, 1], [0.25, 1], [0, 0.87], [0, 0.13], [0.25, 0], [0.75, 0], [1, 0.13], [1, 0.45], [0.75, 0.58], [0, 0.58]]],
};
const WIDE = 0.34, HIGH = 1.6, STEP = 0.5, THICK = 0.055; // metres; THICK is half a stroke

/** A word as shapes without dents, each with four corners: metres ahead and to the right of its middle. The spaces between words are narrow. */
export function letters(text: string): [ahead: number, right: number][][] {
  const all = [...text], step = all.map((c) => (c === ' ' ? 0.28 : c === 'i' ? 0.3 : STEP)), width = step.reduce((a, b) => a + b, 0), out: [number, number][][] = []; let x = -width / 2;
  all.forEach((c, i) => {
    const wide = WIDE, from = x + (step[i] - wide) / 2; x += step[i];
    for (const l of STROKES[c] ?? []) for (let k = 1; k < l.length; k++) {
      const [a, b] = [l[k - 1], l[k]].map(([u, v]): [number, number] => [(v - 0.5) * HIGH, from + u * wide]), d = Math.hypot(b[0] - a[0], b[1] - a[1]), du = ((b[0] - a[0]) / d) * THICK, dv = ((b[1] - a[1]) / d) * THICK, e = 0.8; // strokes reach into each other at the bends
      // A stroke across the road is twice as thick, as it is seen from so far off.
      out.push([[a[0] - du * e - dv * 2, a[1] - dv * e + du], [b[0] + du * e - dv * 2, b[1] + dv * e + du], [b[0] + du * e + dv * 2, b[1] + dv * e - du], [a[0] - du * e + dv * 2, a[1] - dv * e - du]]);
    }
  });
  return out;
}
