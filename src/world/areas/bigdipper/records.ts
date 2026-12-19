/** The records Big Dipper sells, all invented, and their sleeves. The data needs neither a browser nor three.js. */
import type { RecordInfo } from './place';

export const GENRES = ['Pop & rock', 'Indie', 'Soul', 'Metal', 'Jazz', 'Punk', 'Hip-hop', 'Norsk'] as const;
export type Genre = (typeof GENRES)[number];
export const PER_GENRE = 6;

type Layout = keyof typeof LAYOUTS;
/** artist, title, year, price, layout, colours (ground, ink, then accents), motif. */
type Entry = [artist: string, title: string, year: number, price: number, layout: Layout, colours: string, motif: Motif];
/** Six of each genre, in the order of GENRES. */
const LIST: Entry[] = [
  ['The Overhead Wires', 'Sparks at Storo', 1979, 279, 'horizon', '#e9572b #fff1d6 #ffc757 #7a1f3d #2a1230', 'tram'],
  ['Velvet Umbrella', 'Rain on a Tuesday', 1968, 349, 'minimal', '#f2c7bd #7c1f33 #b6324a #f7e6dc', 'umbrella'],
  ['Gloria & the Goalposts', 'Extra Time', 1983, 199, 'stripes', '#f5e8c8 #21402f #e2572b #f0a92e #2f7d66 #21402f', 'star'],
  ['Neon Cardigan', 'Button by Button', 1986, 229, 'night', '#24104a #ff6ad5 #38e0e8 #ffd166', 'heart'],
  ['Captain Marzipan', 'Sugar Orbit', 1971, 399, 'circles', '#f6b93b #3b1d4f #e55039 #fff3d9 #4a69bd #f8a5c2', 'star'],
  ['The Ferry Queue', 'Last Boat Home', 1994, 189, 'photo', '#8fb7c9 #15303f #f3e2c0 #31566b', 'boat'],

  ['Small Talk Society', 'We Should Go Soon', 2011, 249, 'swiss', '#f1efe8 #141414 #e4322b #f4b400', 'cup'],
  ['Pigeon Diplomacy', 'Crumbs for Everyone', 2014, 259, 'doodle', '#f6f1e2 #27364f #e98a6d #9fc3b8', 'pigeon'],
  ['Cabin Without Water', 'Kindling', 2009, 299, 'horizon', '#b9d0cf #1d2b2a #f7f0d8 #4c716d #1c3432', 'cabin'],
  ['Low Battery', 'Nineteen Percent', 2019, 229, 'minimal', '#1f2023 #f3f3ee #ff5a4e #35373c', 'battery'],
  ['Tender Spreadsheet', 'Column B Is for Broken', 2017, 219, 'blocks', '#fbfaf4 #1c3a2d #49a078 #f5c9c3 #e0533d #dfe8d8', 'heart'],
  ['Moss Piglet', 'Slow Weather', 2021, 319, 'photo', '#8aa05a #f6f5e4 #d9e08a #2e4a2c', 'cloud'],

  ['Loretta Vane', 'Warm Side of the Bed', 1972, 429, 'portrait', '#d9622b #fff0d0 #f3b13c #4a1a1f #8c3a2b', 'heart'],
  ['The Buttermilk Five', 'Stir It Twice', 1966, 379, 'circles', '#f4e6c3 #5b2415 #d98b2b #b23a1f #7fa08a #f0c46a', 'cup'],
  ['Clarence Bramble', 'Sunday Knees', 1974, 349, 'duotone', '#f2b632 #2b1030 #f7e3a1 #8f2f4a', 'man'],
  ['Miss Odessa Fry', 'Gravy & Grace', 1969, 449, 'portrait', '#2f6f73 #fbe9c6 #e8b04a #20252f #b1512e', 'star'],
  ['The Velour Committee', 'Motion Carried', 1977, 269, 'stripes', '#3a1c2e #f7dfb4 #d1495b #edae49 #00798c #7d2e68', 'hand'],
  ['Dee Dee Halloway', 'Please Hold', 1981, 199, 'repeat', '#f7c6d4 #a3193d #e8556d #fff6ef', 'phone'],

  ['Goat Tribunal', 'Verdict in Blood', 1987, 289, 'metal', '#0c0b0c #d9d2c2 #a3121a #3a1013', 'goat'],
  ['Møllspist', 'Garderobens herre', 1993, 329, 'metal', '#0d1014 #c9d4dd #5f7688 #1a242e', 'moth'],
  ['Anvil Dentist', 'Root Canal of Souls', 1985, 239, 'metal', '#120a1c #e7f25a #7fb51e #351a52', 'tooth'],
  ['Cathode Wolf', 'Eater of Signals', 2006, 279, 'night', '#0a0d12 #e7402e #7d8b99 #f2f2f2', 'wolf'],
  ['Frostkjeller', 'Isen lukker seg', 1995, 349, 'horizon', '#c3d2de #0c1218 #ffffff #5e7486 #10171e', 'trees'],
  ['Kjetterkull', 'Aske over Ekeberg', 1998, 309, 'metal', '#151210 #e9dccb #d9601a #43210f', 'fire'],

  ['Torvald Fjellanger Kvartett', 'Night Tram, Slow Tram', 1963, 449, 'duotone', '#1f5fa8 #07101f #f2efe2 #f0a22e', 'man'],
  ['Minnie Crowe', 'Blue Ashtray', 1958, 419, 'duotone', '#2b8c94 #0b1a20 #f5ead0 #e2483a', 'woman'],
  ['The Crooked Fifths', 'Wrong on Purpose', 1961, 359, 'blocks', '#f3ead7 #16181d #e5532d #f2b134 #23707a #c9d2c4', 'trumpet'],
  ['Ambrose Tilley', 'Seven for Bedtime', 1965, 389, 'keys', '#e8452f #f6ecd6 #15161a #f2b134', 'moon'],
  ['Solveig Rime Sekstett', 'Tåke i 5/4', 1970, 339, 'photo', '#a9b3b8 #20282c #e9ecea #66757c', 'trees'],
  ['Lucien Pomme', 'Midnight at the Laundromat', 1959, 399, 'swiss', '#13233f #f4ecd8 #e9b93a #4d84b8', 'trumpet'],

  ['The Unpaid Fares', 'No Ticket, No Regrets', 1978, 249, 'ransom', '#f2e21b #111111 #e8327c #ffffff', 'tram'],
  ['Kontrollørene', 'Kom og ta oss', 1982, 299, 'ransom', '#d4202a #111111 #f4f0e6 #f2c21b', 'hand'],
  ['Wet Cement', 'Do Not Write Your Name', 1981, 179, 'ransom', '#b9b7b0 #151515 #f26a1b #f7f7f2', 'hand'],
  ['Spit Valve', 'Eleven Songs in Nine Minutes', 1984, 159, 'repeat', '#17a86b #0d0d0d #f6f04a #ffffff', 'mic'],
  ['Angry Librarians', 'Shhh!', 1996, 189, 'shout', '#f04e98 #101010 #ffffff #ffe14d', 'book'],
  ['Sinte Naboer', 'Klokka er over elleve', 2003, 169, 'doodle', '#f7d84a #16140e #e5402c #ffffff', 'house'],

  ['MC Bremsesand', 'Sand på skinna', 1999, 269, 'tag', '#1f2d4d #ffffff #f5b82e #e5402c #0e1526', 'tram'],
  ['Professor Lunchbox', 'Crusts Off', 1992, 319, 'tag', '#f08a24 #fff7e2 #2c5f9e #7a1f1f #40160f', 'bread'],
  ['DJ Dørstopper', 'Slipp folk av først', 2004, 209, 'swiss', '#f6d21f #101010 #101010 #ffffff', 'boombox'],
  ['Duchess Ohm', 'Resistance', 2016, 289, 'portrait', '#4b2a86 #f7e8ff #e94f9b #170c2b #f2a541', 'bolt'],
  ["Lil' Thermos", 'Still Warm', 2018, 239, 'shout', '#e8e2d4 #b3261e #20201e #f2a33a', 'thermos'],
  ['Boom Bap Bakery', 'Fresh at Five', 1994, 329, 'tag', '#7c3fa0 #ffe9b8 #37c2b1 #f25f5c #2c1440', 'boombox'],

  ['Trikk & Trost', 'Siste vogn til Ljabru', 1976, 299, 'night', '#10243c #ffd27a #7fb4d9 #f4f1e6', 'tram'],
  ['Skjærtorsdagsbandet', 'Stengt til tirsdag', 1988, 179, 'folk', '#f4d24b #2b2a52 #d8432f #ffffff #4c8a5b', 'sun'],
  ['Vaffelpressa', 'Hjerter på rad', 2012, 259, 'folk', '#b3282d #fbf0d9 #f2b84b #23406b #fbf0d9', 'waffle'],
  ['Fellesvask', 'Din tur, Kjell', 2007, 199, 'doodle', '#cfe3ea #20344a #f0706a #ffffff', 'bucket'],
  ['Harald Regnvær', 'Søndagstur i slaps', 1973, 219, 'stripes', '#dfe6e3 #1f3b4d #3a7ca5 #8fb8c9 #f2a65a #1f3b4d', 'cloud'],
  ['Trygve & Traktoren', 'Grøftekant', 1984, 149, 'folk', '#2d5b3c #f7ecd2 #e0532f #f2c14e #f7ecd2', 'tractor'],
];
export const RECORDS: readonly RecordInfo[] = LIST.map(([artist, title, year, price], id) => ({ id, artist, title, year, genre: GENRES[Math.floor(id / PER_GENRE)], price }));

const COLS = 8, ROWS = 6, CELL = 256, INSET = 3;
/** Where a sleeve lies in the atlas, for a texture whose v runs upwards. */
export const sleeveUv = (id: number): [u0: number, v0: number, u1: number, v1: number] => {
  const x = (id % COLS) * CELL, y = Math.floor(id / COLS) * CELL, W = COLS * CELL, H = ROWS * CELL;
  return [(x + INSET) / W, 1 - (y + CELL - INSET) / H, (x + CELL - INSET) / W, 1 - (y + INSET) / H];
};
/** Two colours of a sleeve, for its back. */
export const sleeveColours = (id: number): [ground: string, ink: string] => { const [ground, ink] = LIST[id][5].split(' '); return [ground, ink]; };

export type Pen = CanvasRenderingContext2D;
const wheel = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
/** Small pictures in a box of 100, filled even-odd so that holes stay open. */
const MOTIFS = {
  tram: `M12 22h76q6 0 6 6v44q0 6-6 6H12q-6 0-6-6V28q0-6 6-6zM13 32h16v20H13zM33 32h16v40H33zM53 32h16v20H53zM73 32h14v20H73zM38 22L50 6l12 16h-5L50 13l-7 9z${wheel(25, 85, 6)}${wheel(75, 85, 6)}`,
  umbrella: 'M50 8C20 8 6 32 6 50q11-8 22 0q11-8 22 0q11-8 22 0q11-8 22 0C94 32 80 8 50 8zM47 52h6v30q0 11-10 11t-10-11h6q0 5 4 5t4-5z',
  boat: 'M8 62h84L78 84H22zM47 12h6v47h-6zM56 16L86 56H56zM43 24v32H18z',
  pigeon: `M4 40q8-18 24-16q14 2 18 16q16 8 48 6L76 60q-10 18-32 18q-26 0-26-32zM40 80h4v14h-4zM54 79h4v15h-4z${wheel(27, 34, 3)}`,
  cabin: 'M50 12L4 50h12v38h68V50h12L78 35V16H68v11zM42 60h16v28H42zM24 56h12v12H24z',
  battery: 'M6 28h80v44H6zM12 34v32h68V34zM88 41h7v18h-7zM17 39h12v22H17z',
  cup: 'M12 30h56v34q0 18-18 18H30q-18 0-18-18zM71 36h7q15 0 15 14t-15 14h-8v-7h7q8 0 8-7t-8-7h-6zM8 86h66v6H8zM28 8q8 6 0 16h5q8-9 0-16zM46 8q8 6 0 16h5q8-9 0-16z',
  heart: 'M50 88C14 60 8 44 8 32C8 12 36 6 50 28C64 6 92 12 92 32C92 44 86 60 50 88z',
  star: 'M50 4L61 38H97L68 59L79 94L50 72L21 94L32 59L3 38H39z',
  cloud: 'M24 62Q4 62 6 44Q10 30 26 32Q32 12 52 14Q72 16 74 34Q94 34 94 50Q92 62 78 62zM26 70h5l-6 20h-5zM46 70h5l-6 20h-5zM66 70h5l-6 20h-5z',
  hand: 'M30 94V74L12 52q4-9 13-3l9 9V16q6-8 11 0v26h2V8q6-8 11 0v34h2V14q6-8 11 0v32h2V24q6-7 10 0v42q0 12-9 18v10z',
  phone: 'M8 34Q50 4 92 34v14H72V38Q50 28 28 38v10H8zM30 46h40l14 40H16zM42 64a8 8 0 1 0 16 0a8 8 0 1 0-16 0z',
  goat: 'M32 40Q4 36 6 4q12 22 34 24h20Q82 26 94 4q2 32-26 36l14 4l-14 8l-6 22q-4 14-12 20q-8-6-12-20l-6-22l-14-8zM36 46l10 6l-10 4zM64 46l-10 6l10 4z',
  moth: 'M50 30Q20-4 2 20Q4 52 42 56Q18 66 24 90Q44 94 50 64Q56 94 76 90Q82 66 58 56Q96 52 98 20Q80-4 50 30zM18 24a7 7 0 1 0 14 0a7 7 0 1 0-14 0zM68 24a7 7 0 1 0 14 0a7 7 0 1 0-14 0z',
  tooth: 'M50 18Q30 2 16 16Q4 34 20 58q4 10 6 28q6 16 12-4q4-20 12-20t12 20q6 20 12 4q2-18 6-28Q96 34 84 16Q70 2 50 18z',
  wolf: 'M12 4L34 26h32L88 4L90 48L66 80L50 96L34 80L10 48zM26 44l16 10l-16 2zM74 44l-16 10l16 2zM43 80h14l-7 9z',
  fire: 'M50 4Q84 34 80 62Q78 94 50 96Q22 94 20 62Q22 48 32 40Q34 54 42 56Q36 26 50 4zM50 54Q64 70 60 80Q56 90 50 90Q42 88 41 78Q42 66 50 54z',
  trumpet: `M2 42h52Q76 40 94 18v62Q76 58 54 56H2zM24 30h5v12h-5zM35 30h5v12h-5zM46 30h5v12h-5zM22 56h32v16H22zM28 60v7h20v-7z`,
  moon: 'M62 6Q28 14 30 52Q34 88 72 90Q40 108 18 76Q0 40 28 14Q44 2 62 6z',
  mic: 'M36 12q14-12 28 0v34q-14 14-28 0zM24 36h6v14q0 20 20 20t20-20V36h6v14q0 22-23 25v11h15v6H32v-6h15V75Q24 72 24 50z',
  book: 'M48 22Q30 8 4 16v62q26-8 44 6zM52 22Q70 8 96 16v62q-26-8-44 6z',
  house: 'M22 94V14h56v80zM30 22h12v14H30zM58 22h12v14H58zM30 44h12v14H30zM58 44h12v14H58zM30 66h12v14H30zM56 70h14v24H56z',
  bread: 'M16 44Q2 22 26 16Q50 6 74 16Q98 22 84 44v46H16zM24 46v36h52V46z',
  boombox: `M4 30h92v54H4z${wheel(25, 58, 14)}${wheel(75, 58, 14)}${wheel(25, 58, 6)}${wheel(75, 58, 6)}M42 38h16v10H42zM42 54h16v4H42zM18 28V12h64v16h-6V18H24v10z`,
  bolt: 'M60 2L16 56h28L36 98L84 40H54z',
  thermos: 'M34 4h30v16H34zM30 24h38v64q0 7-7 7H37q-7 0-7-7zM71 34h7q10 0 10 11v13q0 11-10 11h-7v-7h6q4 0 4-5V46q0-5-4-5h-6z',
  bucket: 'M20 40h60l-9 54H29zM22 34Q50-6 78 34h-6Q50 8 28 34z',
  tractor: `${wheel(26, 68, 22)}${wheel(26, 68, 10)}${wheel(82, 78, 12)}${wheel(82, 78, 5)}M22 8h34v26h36v26H74q-12 4-14 16H52Q52 46 22 42zM28 14v16h22V14z`,
} as const;
type Motif = keyof typeof MOTIFS | 'waffle' | 'sun' | 'trees' | 'man' | 'woman';

/** Fills a motif centred on x, y in the current fill colour. */
export function motif(c: Pen, name: Motif, x: number, y: number, size: number, turn = 0): void {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(size / 100, size / 100);
  if (name === 'waffle') for (let i = 0; i < 5; i++) { c.save(); c.rotate((i * Math.PI * 2) / 5); c.translate(0, -27); c.scale(0.47, 0.44); c.translate(-50, -50); c.fill(new Path2D(`${MOTIFS.heart}M47 30h6v46h-6zM24 36h52v6H24z`), 'evenodd'); c.restore(); }
  else if (name === 'sun') { c.beginPath(); c.arc(0, 0, 24, 0, 7); c.fill(); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(-6, -30); c.lineTo(0, -50); c.lineTo(6, -30); c.fill(); } }
  else if (name === 'trees') for (const [dx, h] of [[-36, 70], [-14, 96], [12, 80], [34, 100]]) for (let k = 0; k < 4; k++) { const w = 8 + k * 4; c.beginPath(); c.moveTo(dx, 50 - h + (k * h) / 5); c.lineTo(dx + w, 50 - h + ((k + 2) * h) / 5); c.lineTo(dx - w, 50 - h + ((k + 2) * h) / 5); c.fill(); }
  else if (name === 'man' || name === 'woman') person(c, name);
  else { c.translate(-50, -50); c.fill(new Path2D(MOTIFS[name]), 'evenodd'); }
  c.restore();
}
/** Head and shoulders in profile-ish silhouette, in a box of 100. */
function person(c: Pen, who: 'man' | 'woman'): void {
  c.beginPath(); c.moveTo(-50, 50); c.quadraticCurveTo(-44, 16, -12, 12); c.lineTo(-10, 0); c.lineTo(12, 0); c.lineTo(13, 12); c.quadraticCurveTo(44, 16, 50, 50); c.fill();
  c.beginPath(); c.ellipse(1, -14, 16, 21, 0.08, 0, 7); c.fill();
  if (who === 'man') { c.beginPath(); c.ellipse(2, -27, 29, 5, -0.12, 0, 7); c.fill(); c.beginPath(); c.moveTo(-17, -28); c.lineTo(-13, -47); c.quadraticCurveTo(2, -43, 17, -49); c.lineTo(21, -31); c.fill(); }
  else { c.beginPath(); c.ellipse(-3, -21, 23, 21, 0, 0, 7); c.ellipse(-20, -2, 10, 15, 0.3, 0, 7); c.fill(); }
}

interface Sleeve { artist: string; title: string; motif: Motif; p: string[]; r: () => number; id: number }
const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif', FAT = '"Cooper Black", "Arial Rounded MT Bold", Georgia, serif', TALL = 'Impact, "Arial Narrow Bold", "Helvetica Neue", sans-serif', HAND = '"Marker Felt", "Comic Sans MS", "Segoe Print", cursive', ROUND = 'Futura, "Century Gothic", "Trebuchet MS", sans-serif', TYPE = '"American Typewriter", "Courier New", monospace', BLACK = '"Luminari", "Old English Text MT", "Palatino Linotype", Palatino, serif';
/** Text on at most `lines` lines within a width, made smaller until it fits. Returns the y below it. */
export function words(c: Pen, text: string, x: number, y: number, width: number, size: number, font: string, o: { lines?: number; align?: CanvasTextAlign; lead?: number; draw?: (line: string, x: number, y: number, size: number) => void } = {}): number {
  const { lines = 1, align = 'left', lead = 1.02 } = o;
  let out: string[] = [];
  for (; size > 7; size *= 0.94) {
    c.font = font.replace('$', `${size}px`); out = [''];
    for (const w of text.split(' ')) { const last = out[out.length - 1], next = last ? `${last} ${w}` : w; if (last && c.measureText(next).width > width) out.push(w); else out[out.length - 1] = next; }
    if (out.length <= lines && out.every((l) => c.measureText(l).width <= width)) break;
  }
  c.textAlign = align; c.textBaseline = 'alphabetic';
  const draw = o.draw ?? ((l: string, lx: number, ly: number) => c.fillText(l, lx, ly));
  for (const l of out) { y += size * 0.8; draw(l, x, y, size); y += size * (lead - 0.8); }
  return y;
}
const bold = (f: string) => `bold $ ${f}`, plain = (f: string) => `$ ${f}`;
const box = (c: Pen, css: string | CanvasGradient, x = 0, y = 0, w = CELL, h = CELL) => { c.fillStyle = css; c.fillRect(x, y, w, h); };
const down = (c: Pen, ...stops: string[]) => { const g = c.createLinearGradient(0, 0, 0, CELL); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const glow = (c: Pen, x: number, y: number, r: number, css: string, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
/** A ragged line of hills, filled down to the bottom edge. */
function hills(c: Pen, r: () => number, y: number, rough: number, css: string): void {
  c.fillStyle = css; c.beginPath(); c.moveTo(0, CELL);
  let h = y;
  for (let x = 0; x <= CELL + 12; x += 12) { h += (r() - 0.5) * rough + (y - h) * 0.12; c.lineTo(x, h); }
  c.lineTo(CELL, CELL); c.fill();
}

const LAYOUTS = {
  /** A photograph of an evening, with a low sun and hills. */
  horizon(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, down(c, p[0], p[2], p[3])); glow(c, 176, 120, 110, p[2], 0.8);
    c.fillStyle = p[2]; c.beginPath(); c.arc(176, 120, 30, 0, 7); c.fill();
    c.globalAlpha = 0.45; hills(c, r, 150, 26, p[3]); c.globalAlpha = 0.8; hills(c, r, 176, 18, p[3]); c.globalAlpha = 1; hills(c, r, 214, 6, p[4]);
    c.fillStyle = p[4]; motif(c, m, 92, 178, 84);
    if (m === 'tram') { c.strokeStyle = p[4]; c.lineWidth = 1.4; for (const y of [128, 136]) { c.beginPath(); c.moveTo(0, y - 8); c.quadraticCurveTo(128, y + 10, 256, y - 26); c.stroke(); } c.fillRect(222, 92, 4, 130); }
    c.fillStyle = p[1]; words(c, title, 14, 48, 228, 32, bold(SERIF), { lines: 2 });
    words(c, artist.toUpperCase(), 15, 18, 226, 17, bold(SANS));
  },
  /** One small thing on a plain ground, with a long shadow. */
  minimal(c: Pen, { artist, title, motif: m, p }: Sleeve) {
    box(c, p[0]); c.save(); c.globalAlpha = 0.1; c.fillStyle = '#000'; for (let i = 1; i < 60; i++) motif(c, m, 128 + i, 120 + i, 92); c.restore();
    box(c, p[0], 0, 214, 256, 42); c.fillStyle = p[2]; motif(c, m, 128, 120, 92);
    c.fillStyle = p[1]; words(c, artist, 16, 16, 224, 23, bold(ROUND)); words(c, title, 16, 220, 224, 20, plain(ROUND));
  },
  /** Seventies stripes round a corner. */
  stripes(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, p[0]); const flip = r() < 0.5 ? 1 : -1;
    c.save(); c.translate(128, 0); c.scale(flip, 1); c.translate(-128, 0); c.lineWidth = 17;
    for (let i = 0; i < 6; i++) { c.strokeStyle = p[2 + (i % 4)]; c.beginPath(); const q = 40 + i * 17; c.moveTo(-10, 250 - q); c.lineTo(70, 250 - q); c.arc(70, 250 - q - (150 - q), 150 - q + 0.01, Math.PI / 2, 0, true); c.lineTo(220 - q, -10); c.stroke(); }
    c.fillStyle = p[2]; c.restore(); c.fillStyle = p[1]; motif(c, m, flip > 0 ? 204 : 52, 122, 62);
    box(c, p[0], 0, 196, 256, 60); c.fillStyle = p[1]; const y = words(c, artist, 12, 200, 232, 28, bold(FAT)); words(c, title, 13, y + 2, 230, 19, plain(FAT));
  },
  /** The city at night, with a neon sign. */
  night(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, down(c, p[0], p[0], '#000')); glow(c, 128, 110, 150, p[2], 0.35);
    for (let i = 0; i < 11; i++) { const x = i * 25 - 8, h = 46 + r() * 80; box(c, '#05070c', x, 200 - h, 22, h); for (let a = 0; a < 3; a++) for (let b = 0; b < h / 11 - 1; b++) if (r() < 0.36) box(c, r() < 0.7 ? p[3] : p[2], x + 3 + a * 6, 205 - h + b * 11, 3.4, 5); }
    box(c, down(c, '#000', p[0]), 0, 200, 256, 56); for (let i = 0; i < 26; i++) { c.globalAlpha = 0.28; box(c, i % 2 ? p[1] : p[2], r() * 250, 202 + r() * 20, 2 + r() * 5, 10 + r() * 26); } c.globalAlpha = 1;
    c.shadowColor = p[1]; c.shadowBlur = 22; c.fillStyle = p[1]; motif(c, m, 128, 128, 96); motif(c, m, 128, 128, 96); c.shadowBlur = 12;
    words(c, artist, 128, 14, 232, 33, `italic bold $ ${SERIF}`, { align: 'center' }); c.shadowBlur = 0; c.fillStyle = '#fff'; words(c, title, 128, 226, 236, 20, bold(SANS), { align: 'center' });
  },
  /** Quarter circles in a grid. */
  circles(c: Pen, { artist, title, p, r }: Sleeve) {
    box(c, p[0]); const pick = () => p[1 + Math.floor(r() * (p.length - 1))];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x = i * 64, y = j * 64, k = Math.floor(r() * 4); box(c, r() < 0.6 ? p[0] : pick(), x, y, 64, 64);
      c.save(); c.beginPath(); c.rect(x, y, 64, 64); c.clip();
      for (const [n, s] of [64, 44, 24].entries()) { c.fillStyle = n % 2 ? p[0] : pick(); c.beginPath(); if (r() < 0.72 || n) c.arc(x + (k & 1) * 64, y + (k >> 1) * 64, s, 0, 7); else c.arc(x + 32, y + 32, 30, 0, 7); c.fill(); }
      c.restore();
    }
    box(c, p[1], 0, 192, 256, 64); c.fillStyle = p[0]; const y = words(c, artist, 12, 199, 232, 27, bold(FAT)); c.fillStyle = p[3]; words(c, title, 13, y + 3, 230, 19, bold(ROUND));
  },
  /** A blurred photograph in a white frame. */
  photo(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, '#f4f1e8'); c.save(); c.beginPath(); c.rect(12, 12, 232, 180); c.clip();
    box(c, down(c, p[2], p[0], p[3])); hills(c, r, 128, 22, p[3]); c.globalAlpha = 0.5; hills(c, r, 150, 10, p[1]); c.globalAlpha = 1;
    for (let i = 0; i < 24; i++) glow(c, r() * 256, 100 + r() * 100, 8 + r() * 26, p[2], 0.5);
    c.filter = 'blur(1.2px)'; c.fillStyle = p[1]; c.globalAlpha = 0.85; motif(c, m, 150, 118, 96); c.filter = 'none'; c.globalAlpha = 1;
    glow(c, 60, 30, 130, '#fff6dd', 0.5); c.restore();
    c.fillStyle = '#25282a'; words(c, artist, 13, 198, 230, 24, `italic $ ${SERIF}`); words(c, title.toUpperCase(), 14, 228, 228, 15, bold(SANS));
  },
  /** Grotesque type on a grid, and one big slanted shape. */
  swiss(c: Pen, { artist, title, motif: m, p }: Sleeve) {
    box(c, p[0]); c.save(); c.translate(150, 70); c.rotate(-0.62); box(c, p[2], -40, -60, 300, 46); box(c, p[3], -10, 4, 300, 22); box(c, p[2], 30, 44, 300, 10); c.restore(); box(c, p[0], 0, 0, 256, 34);
    c.fillStyle = p[1]; motif(c, m, 60, 92, 74);
    words(c, title, 12, 146, 232, 37, bold(SANS), { lines: 2, lead: 0.94 }); box(c, p[1], 12, 33, 232, 2); c.fillStyle = p[1]; words(c, artist, 12, 12, 232, 18, bold(SANS)); words(c, 'stereo  33⅓', 13, 237, 100, 12, plain(SANS));
  },
  /** A drawing with a thick pen, gone over twice. */
  doodle(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, p[0]); c.fillStyle = p[2]; c.globalAlpha = 0.9; motif(c, m, 136, 130, 128, 0.04); c.globalAlpha = 1;
    c.strokeStyle = p[1]; c.lineJoin = 'round'; c.lineCap = 'round';
    if (m in MOTIFS) for (let i = 0; i < 2; i++) { c.save(); c.translate(64 + r() * 5, 64 + r() * 5); c.rotate((r() - 0.5) * 0.05); c.scale(1.28, 1.28); c.lineWidth = 2.2; c.stroke(new Path2D(MOTIFS[m as keyof typeof MOTIFS])); c.restore(); }
    c.lineWidth = 2.5; for (let i = 0; i < 9; i++) { const x = i < 5 ? 10 + r() * 34 : 206 + r() * 34, y = 78 + r() * 110; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10, y - 12, x + 16 * r(), y + 10 * r()); c.stroke(); }
    c.beginPath(); for (let x = 20; x < 240; x += 8) c.lineTo(x, 200 + (r() - 0.5) * 5); c.stroke();
    c.fillStyle = p[1]; c.save(); c.translate(128, 12); c.rotate(-0.03); words(c, artist, 0, 2, 228, 33, plain(HAND), { align: 'center' }); c.restore(); words(c, title, 128, 211, 232, 25, plain(HAND), { align: 'center' });
  },
  /** Rectangles as on a canvas from the fifties. */
  blocks(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, p[0]); let y = 0;
    for (const h of [58, 74, 52]) { let x = 0; while (x < 256) { const w = Math.min(256 - x, 34 + r() * 74); box(c, p[2 + Math.floor(r() * (p.length - 2))], x + 3, y + 3, w - 5, h - 5); x += w; } y += h; }
    box(c, p[0], 80, 46, 100, 100); c.fillStyle = p[1]; motif(c, m, 130, 96, 80);
    words(c, title, 10, 187, 236, 27, bold(ROUND)); words(c, artist, 10, 220, 236, 21, plain(ROUND));
  },
  /** A head against the rays of the sun. */
  portrait(c: Pen, { artist, title, motif: m, p }: Sleeve) {
    box(c, p[0]); c.save(); c.translate(128, 128); for (let i = 0; i < 18; i++) { c.fillStyle = i % 2 ? p[4] : p[0]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 200, (i * Math.PI) / 9, ((i + 1) * Math.PI) / 9); c.fill(); } c.restore();
    c.fillStyle = p[2]; c.beginPath(); c.arc(128, 118, 80, 0, 7); c.fill(); glow(c, 100, 84, 80, '#fff', 0.35);
    const g = c.createLinearGradient(60, 40, 200, 220); g.addColorStop(0, p[4]); g.addColorStop(0.45, p[3]); c.fillStyle = g; c.beginPath(); c.arc(126, 92, 46, 0, 7); c.fill(); motif(c, 'woman', 128, 134, 158);
    c.fillStyle = p[2]; motif(c, m, 100, 124, 20); // an earring
    box(c, p[3], 0, 202, 256, 54); c.fillStyle = p[1]; const y = words(c, artist, 128, 205, 236, 27, bold(FAT), { align: 'center' }); c.fillStyle = p[2]; words(c, title, 128, y + 1, 232, 19, `italic bold $ ${SERIF}`, { align: 'center' });
  },
  /** A photograph printed in two colours, with a column of type. */
  duotone(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, p[0]); const g = c.createLinearGradient(256, 0, 40, 256); g.addColorStop(0, p[2]); g.addColorStop(0.3, p[0]); g.addColorStop(1, p[1]); box(c, g);
    const h = c.createLinearGradient(230, 60, 110, 230); h.addColorStop(0, p[0]); h.addColorStop(0.22, p[1]); c.fillStyle = h; motif(c, m, 176, 160, 196);
    c.fillStyle = p[2]; c.globalAlpha = 0.85; motif(c, 'trumpet', 92, 210, 92, 0.22); c.globalAlpha = 1;
    c.fillStyle = p[1]; for (let i = 0; i < 1400; i++) { const x = r() * 256, y = r() * 256; c.globalAlpha = 0.14; c.fillRect(x, y, 1.6, 1.6); } c.globalAlpha = 1;
    box(c, p[3], 12, 12, 34, 8); c.fillStyle = p[2]; const y = words(c, title.toLowerCase(), 12, 26, 140, 33, bold(SANS), { lines: 4, lead: 0.9 }); words(c, artist, 13, y + 5, 112, 17, bold(SANS), { lines: 2 });
  },
  /** One line, over and over. */
  repeat(c: Pen, { artist, title, motif: m, p }: Sleeve) {
    box(c, p[0]); c.fillStyle = p[2];
    for (let i = 0; i < 8; i++) { c.globalAlpha = i === 4 ? 0 : 0.9; c.fillStyle = i % 2 ? p[3] : p[2]; words(c, title, 128, 40 + i * 24, 244, 32, plain(TALL), { align: 'center' }); } c.globalAlpha = 1;
    box(c, p[1], 0, 126, 256, 36); c.fillStyle = p[3]; words(c, title, 128, 131, 240, 32, plain(TALL), { align: 'center' });
    c.fillStyle = p[1]; motif(c, m, 206, 206, 78, 0.2); words(c, artist.toUpperCase(), 10, 10, 236, 27, bold(SANS));
  },
  /** A logo nobody can read, so the name stands below it too. */
  metal(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, down(c, p[0], p[3], p[0])); glow(c, 128, 140, 110, p[2], 0.75);
    c.strokeStyle = '#000'; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = 128 + s * (64 + i * 9 + r() * 6); c.lineWidth = 1.5 + r() * 3; c.beginPath(); c.moveTo(x, 256); c.lineTo(x + (r() - 0.5) * 14, 70 + r() * 60); c.stroke(); for (let k = 0; k < 5; k++) { const y = 110 + r() * 90; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 46, y - 22 * r()); c.stroke(); } }
    c.fillStyle = '#000'; motif(c, m, 128, 148, 118); c.fillStyle = p[1]; motif(c, m, 128, 144, 108);
    c.strokeStyle = c.fillStyle = p[1]; words(c, artist.toUpperCase(), 128, 14, 196, 44, bold(BLACK), { align: 'center', draw: (l, x, y, size) => { c.lineWidth = 2.4; c.strokeText(l, x, y); c.fillText(l, x, y); const w = c.measureText(l).width / 2; for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const a = x + s * (w - i * i * 1.5 + 6), len = (i < 5 ? 34 - i * 6 : 8) * (0.7 + r() * 0.5); c.beginPath(); c.moveTo(a - s * 8, y - size * 0.35); c.lineTo(a + s * (14 - i), y - size * 0.36 + (i % 2 ? -len : len)); c.lineTo(a - s * 2, y - size * 0.3); c.fill(); } } });
    c.fillStyle = p[1]; words(c, artist, 128, 72, 200, 17, bold(SANS), { align: 'center' }); words(c, title, 128, 220, 236, 24, `italic bold $ ${SERIF}`, { align: 'center' });
  },
  /** Piano keys. */
  keys(c: Pen, { artist, title, motif: m, p }: Sleeve) {
    box(c, p[0]); c.save(); c.translate(-12, 264); c.rotate(-0.32); for (let i = 0; i < 11; i++) box(c, p[1], i * 28, -118, 25, 190); for (const i of [0, 1, 3, 4, 5, 7, 8]) box(c, p[2], i * 28 + 18, -118, 17, 72); c.restore();
    c.fillStyle = p[3]; motif(c, m, 208, 52, 66, 0.2); c.fillStyle = p[1]; words(c, title, 14, 12, 150, 29, bold(ROUND), { lines: 3, lead: 0.96 });
    box(c, p[2], 0, 222, 256, 34); c.fillStyle = p[1]; words(c, artist, 14, 228, 228, 21, bold(ROUND));
  },
  /** Letters cut out of newspapers. */
  ransom(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, p[0]); c.fillStyle = p[1]; for (let i = 0; i < 900; i++) { c.globalAlpha = r() * 0.4; c.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); } c.globalAlpha = 1;
    c.save(); c.translate(128, 150); c.rotate(-0.08); box(c, p[1], -84, -50, 168, 104); c.restore(); c.fillStyle = p[3]; motif(c, m, 128, 150, 100, -0.08); box(c, p[2], 20, 140, 216, 8);
    const papers = ['#fff', '#111', p[2], '#efe6c9', p[0]], fonts = [SERIF, SANS, TALL, TYPE];
    const lines = artist.toUpperCase().split(' ').reduce<string[]>((a, w) => { const l = a[a.length - 1]; if (l && (l + w).length < 12) a[a.length - 1] = `${l} ${w}`; else a.push(w); return a; }, []);
    lines.forEach((line, j) => { const s = Math.min(34, 236 / line.length); [...line].forEach((ch, i) => { if (ch === ' ') return; const k = Math.floor(r() * papers.length), x = 128 + (i - (line.length - 1) / 2) * s, y = 28 + j * 37; c.save(); c.translate(x, y); c.rotate((r() - 0.5) * 0.3); box(c, papers[k], -s * 0.52, -17, s * 1.04, 33); c.fillStyle = k === 1 ? '#fff' : '#111'; c.font = `bold ${Math.min(30, s * 1.2)}px ${fonts[Math.floor(r() * 4)]}`; c.textAlign = 'center'; c.fillText(ch, 0, 10); c.restore(); }); });
    c.save(); c.translate(128, 228); c.rotate(0.02); box(c, '#111', -122, -15, 244, 30); c.fillStyle = '#fff'; words(c, title, 0, -10, 232, 22, bold(TYPE), { align: 'center' }); c.restore();
  },
  /** The title as loud as it goes. */
  shout(c: Pen, { artist, title, motif: m, p }: Sleeve) {
    box(c, p[0]); c.fillStyle = p[3]; c.beginPath(); for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16, q = i % 2 ? 92 : 126; c.lineTo(128 + Math.cos(a) * q, 122 + Math.sin(a) * q); } c.fill();
    c.fillStyle = p[2] === '#ffffff' ? p[1] : p[2]; motif(c, m, 128, 92, 100);
    c.save(); c.translate(128, 136); c.rotate(-0.06); words(c, title.toUpperCase(), 0, 0, 238, 74, plain(TALL), { align: 'center', draw: (l, x, y) => { c.fillStyle = p[1]; c.fillText(l, x + 4, y + 4); c.strokeStyle = p[1]; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeText(l, x, y); c.fillStyle = '#fff'; c.fillText(l, x, y); } }); c.restore();
    c.fillStyle = p[1]; words(c, artist, 128, 222, 236, 25, bold(SANS), { align: 'center' });
  },
  /** Fat slanted letters over a skyline. */
  tag(c: Pen, { artist, title, motif: m, p, r }: Sleeve) {
    box(c, down(c, p[0], p[2], p[0])); glow(c, 128, 130, 130, p[3], 0.7);
    for (let i = 0; i < 9; i++) { const h = 30 + r() * 66; box(c, p[4], i * 30 - 6, 226 - h, 27, h); } box(c, p[4], 0, 222, 256, 34);
    c.fillStyle = p[4]; motif(c, m, 132, 152, 122); c.fillStyle = p[1]; motif(c, m, 127, 146, 122);
    c.save(); c.translate(128, 14); c.transform(1, -0.07, -0.16, 1, 0, 4); words(c, artist.toUpperCase(), 0, 0, 218, 58, plain(TALL), { lines: 2, align: 'center', lead: 0.96, draw: (l, x, y) => { c.lineJoin = 'round'; c.strokeStyle = p[4]; c.lineWidth = 9; c.strokeText(l, x + 4, y + 4); c.strokeText(l, x, y); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeText(l, x, y); c.fillStyle = p[3]; c.fillText(l, x, y); } }); c.restore();
    c.fillStyle = p[1]; words(c, title, 128, 227, 236, 24, bold(SANS), { align: 'center' });
  },
  /** Painted like a chest from the valleys. */
  folk(c: Pen, { artist, title, motif: m, p }: Sleeve) {
    box(c, p[0]); c.strokeStyle = p[2]; c.lineWidth = 4; c.strokeRect(9, 9, 238, 238); c.lineWidth = 1.4; c.strokeRect(15, 15, 226, 226);
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      c.save(); c.translate(128, 128); c.scale(sx, sy); c.lineWidth = 4; c.strokeStyle = p[3]; c.beginPath(); c.moveTo(-104, -30); c.bezierCurveTo(-112, -84, -84, -112, -30, -104); c.stroke();
      for (const [x, y, a] of [[-104, -40, -0.5], [-97, -66, 0.2], [-66, -97, 1.4], [-40, -104, 2.1], [-84, -84, 0.8]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = p[2]; c.beginPath(); c.ellipse(9, 0, 11, 4.6, 0, 0, 7); c.fill(); c.fillStyle = p[4]; c.beginPath(); c.arc(0, 0, 4.4, 0, 7); c.fill(); c.restore(); }
      c.restore();
    }
    c.fillStyle = p[3]; c.beginPath(); c.arc(128, 128, 58, 0, 7); c.fill(); c.fillStyle = p[0]; c.beginPath(); c.arc(128, 128, 53, 0, 7); c.fill(); c.fillStyle = p[1]; motif(c, m, 128, 128, 84);
    box(c, p[1], 22, 30, 212, 34); box(c, p[1], 22, 196, 212, 32); c.fillStyle = p[0]; words(c, artist, 128, 35, 200, 28, bold(SERIF), { align: 'center' }); words(c, title, 128, 201, 200, 24, `italic bold $ ${SERIF}`, { align: 'center' });
  },
};

export function seeded(seed: number): () => number {
  let s = (seed * 7919 + 17) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** All sleeves in one picture: 8 x 6 cells of 256 pixels. */
export function drawSleeves(): HTMLCanvasElement {
  const el = document.createElement('canvas'); el.width = COLS * CELL; el.height = ROWS * CELL;
  const c = el.getContext('2d')!;
  LIST.forEach(([artist, title, year, , layout, colours, m], id) => {
    const r = seeded(id + 3); for (let i = 0; i < 3; i++) r();
    c.save(); c.translate((id % COLS) * CELL, Math.floor(id / COLS) * CELL); c.beginPath(); c.rect(0, 0, CELL, CELL); c.clip();
    LAYOUTS[layout](c, { artist, title, motif: m, p: colours.split(' '), r, id });
    // Print grain, a worn rim on old ones and the ring of the record pressing through the card.
    c.filter = 'none'; c.shadowBlur = 0; c.globalAlpha = 1;
    for (let i = 0; i < 700; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; c.fillRect(r() * CELL, r() * CELL, 2, 1.5); }
    if (year < 1980) { c.strokeStyle = 'rgba(255,250,235,.1)'; c.lineWidth = 2; c.beginPath(); c.arc(128, 128, 117, r() * 6, r() * 6 + 3.6); c.stroke(); c.strokeStyle = 'rgba(255,250,235,.4)'; c.setLineDash([2, 9, 14, 23, 5, 31]); c.strokeRect(3, 3, 250, 250); c.setLineDash([]); }
    c.restore();
  });
  return el;
}
