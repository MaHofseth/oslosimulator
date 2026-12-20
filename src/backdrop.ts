/**
 * public/map/backdrop.json, written by tools/backdrop.mjs: Oslo behind the tram network in the start menu.
 * Each is an SVG path in whole metres of the local frame, as in network.json, with every point told from the one before.
 * Areas are to be filled by the nonzero rule, which is what SVG and canvas do by themselves.
 */
export interface BackdropData {
  /** What is covered: west, north, east, south. Forest, streets and water are cut there, so it must never be in sight. */
  box: [number, number, number, number];
  forest: string; park: string; water: string;
  river: string; road: string; street: string; lane: string;
}

/** Over how many metres the map fades into the page towards the edges of what is covered. */
export const FADE = 3500;
/** The smaller streets come in between these scales, in pixels per metre. The whole network on a screen is 0.05 to 0.1. */
const STREETS = [0.04, 0.09], LANES = [0.13, 0.24];
/** The few words, each with places to try in local metres. One that has no room is left out. */
const WORDS: [string, 'sea' | 'land', [number, number][]][] = [
  ['Oslofjorden', 'sea', [[-3700, 4200], [-7400, 8300], [-1000, 7800]]],
  ['Bygdøy', 'land', [[-2350, 1900], [-2500, 2300]]],
  ['Nordmarka', 'land', [[-7300, -7000], [-1700, -8200], [-7000, -4200]]],
];
type Box = [number, number, number, number];

const ease = (k: number, [from, to]: number[]) => Math.max(0, Math.min(1, (k - from) / (to - from)));

/** A quiet map of Oslo under the network. The paths are made once and only moved and scaled; the page without them is as it would be if the file never came. */
export class Backdrop {
  private readonly svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private group?: SVGGElement;
  private streets: SVGPathElement[] = [];
  private asked = false;

  constructor(root: Element, private readonly measure: (text: string, font: string) => number, private readonly loaded: () => void) {
    this.svg.setAttribute('class', 'backdrop');
    this.svg.setAttribute('aria-hidden', 'true');
    root.prepend(this.svg);
  }

  /** `k` pixels per metre, `x`, `y` where the local origin is in the view. */
  draw(k: number, x: number, y: number): void {
    if (!this.asked) { this.asked = true; setTimeout(() => void this.load(), 60); } // the menu itself is on the screen first
    if (!this.group) return;
    this.group.setAttribute('transform', `matrix(${k} 0 0 ${k} ${x.toFixed(2)} ${y.toFixed(2)})`);
    [STREETS, LANES].forEach((range, i) => { const on = ease(k, range), { style } = this.streets[i]; style.display = on ? '' : 'none'; style.opacity = on.toFixed(2); });
  }

  /** The words there is room for, as SVG, where `free` says that nothing else is. */
  words(px: (p: [number, number]) => [number, number], size: number, free: (box: Box) => boolean): string {
    if (!this.group) return '';
    return WORDS.map(([text, kind, places]) => {
      const half = this.measure(text, `500 ${size}px`) / 2 + (text.length * size * 0.12) / 2 + 4;
      const at = places.map(px).find(([x, y]) => free([x - half, y - size * 0.7, x + half, y + size * 0.7]));
      return at ? `<text class="${kind}" aria-hidden="true" x="${at[0].toFixed(1)}" y="${at[1].toFixed(1)}" text-anchor="middle" dy=".35em">${text}</text>` : '';
    }).join('');
  }

  private async load(): Promise<void> {
    const data = await fetch(`${import.meta.env.BASE_URL}map/backdrop.json`).then((r) => (r.ok ? (r.json() as Promise<BackdropData>) : undefined)).catch(() => undefined);
    if (!data) return; // only decoration
    const [x0, z0, x1, z1] = data.box, w = x1 - x0, h = z1 - z0, over = 100; // a little over the edge, so that no hair of it shows
    const stops = [1, 0.85, 0.5, 0.15, 0].map((a, i) => `<stop offset="${i / 4}" stop-opacity="${a}"/>`).join('');
    const fade = (id: string, dir: string) => `<linearGradient id="fade-${id}" ${dir}>${stops}</linearGradient>`;
    const edge = (id: string, x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#fade-${id})"/>`;
    this.svg.innerHTML = `<defs>${fade('w', 'x1="0" x2="1"')}${fade('e', 'x1="1" x2="0"')}${fade('n', 'x1="0" x2="0" y1="0" y2="1"')}${fade('s', 'x1="0" x2="0" y1="1" y2="0"')}</defs><g>${
      (['forest', 'park', 'water', 'river', 'lane', 'street', 'road'] as const).map((what) => `<path class="${what}" d="${data[what]}"/>`).join('')}${
      edge('w', x0 - over, z0 - over, FADE, h + 2 * over)}${edge('e', x1 + over - FADE, z0 - over, FADE, h + 2 * over)}${edge('n', x0 - over, z0 - over, w + 2 * over, FADE)}${edge('s', x0 - over, z1 + over - FADE, w + 2 * over, FADE)}</g>`;
    this.group = this.svg.querySelector('g')!;
    this.streets = ['street', 'lane'].map((what) => this.svg.querySelector<SVGPathElement>(`.${what}`)!);
    this.loaded();
    this.svg.classList.add('in');
  }
}
