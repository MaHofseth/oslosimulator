import * as THREE from 'three';
import { noise, type Cell } from './builder';

type Pen = CanvasRenderingContext2D;
function canvas(w: number, h: number, draw: (c: Pen) => void, repeat = false): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * Red "rådhustegl", 27.5 x 8.5 cm on the face, in monk bond (two stretchers, one header).
 * The tile is 4.4 m square: 44 courses of 10 cm, and 6 groups of 0.733 m across.
 */
export const brick = () => masonry('#94806f', ['#93543f', '#8a4d3b', '#995b46', '#824939', '#9f634c', '#8f513d', '#7c4537'], 44, ['rgba(40,14,10,.10)', 'rgba(225,150,120,.08)', 'rgba(120,60,45,0)']);

/** Pale yellow brick in 58 courses of 7.6 cm, for Stortinget and Nationaltheatret, which tint it. */
export const yellowBrick = () => masonry('#b9b1a0', ['#eddeb4', '#e9d9ad', '#f0e2ba', '#e6d5a8', '#ebdbb0', '#e3d2a6', '#dccdaa'], 58, ['rgba(95,80,45,.07)', 'rgba(255,246,215,.10)', 'rgba(230,215,170,0)']);

function masonry(mortar: string, tones: string[], courses: number, blotch: [string, string, string]): THREE.Texture {
  return canvas(1024, 1024, (c) => {
    c.fillStyle = mortar; c.fillRect(0, 0, 1024, 1024);
    const course = 1024 / courses, group = 1024 / 6, long = group * 0.4, short = group * 0.2;
    for (let row = 0; row < courses; row++) {
      let x = -((row * 0.5 + (row % 4 > 1 ? 0.2 : 0)) % 1) * group;
      for (let i = 0; x < 1024; i++) {
        const w = i % 3 === 2 ? short : long;
        const n = noise(row * 31.7 + ((i + 18) % 18) * 3.3);
        c.fillStyle = tones[Math.floor(n * tones.length)];
        for (const wrap of [0, 1024]) c.fillRect(x + wrap + 1.5, row * course + 1.5, w - 3, course - (courses > 50 ? 3 : 4));
        x += w;
      }
    }
    // Soft unevenness that survives at a distance, when single bricks have blurred together.
    for (let i = 0; i < 26; i++) {
      const x = noise(i + 0.3) * 1024, y = noise(i + 7.7) * 1024, r = 70 + noise(i + 3.1) * 130;
      for (const a of [-1024, 0, 1024]) for (const b of [-1024, 0, 1024]) {
        const g = c.createRadialGradient(x + a, y + b, 0, x + a, y + b, r);
        g.addColorStop(0, blotch[i % 2 ? 0 : 1]); g.addColorStop(1, blotch[2]);
        c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
      }
    }
  }, true);
}

/** Near-white granite in slabs, tinted by vertex colour. 4 m square. */
export function stone(): THREE.Texture {
  return canvas(512, 512, (c) => {
    c.fillStyle = '#e9e7e2'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const g = Math.floor(170 + noise(i) * 85);
      c.fillStyle = `rgba(${g},${g},${g - 4},.35)`;
      c.fillRect(noise(i + 0.17) * 512, noise(i + 0.71) * 512, 2, 2);
    }
    c.fillStyle = 'rgba(60,58,52,.22)';
    for (let y = 0; y < 4; y++) { c.fillRect(0, y * 128, 512, 2); for (let x = 0; x < 2; x++) c.fillRect(x * 256 + (y % 2) * 128, y * 128, 2, 128); }
  }, true);
}

const ATLAS = 1024, TALL = 1536; // the rows below 1024 belong to Stortinget and Nationaltheatret
const cell = (x: number, y: number, w: number, h: number, pad = 2): Cell => [(x + pad) / ATLAS, 1 - (y + h - pad) / TALL, (x + w - pad) / ATLAS, 1 - (y + pad) / TALL];
export const GLASS = {
  office: cell(0, 0, 256, 256), hall: cell(256, 0, 256, 512), second: cell(512, 0, 256, 256), row: cell(512, 256, 256, 256),
  ground: cell(768, 0, 256, 512), council: cell(0, 512, 384, 512), door: cell(384, 512, 256, 512), portal: cell(640, 512, 256, 512), strip: cell(896, 512, 128, 512), dark: cell(0, 256, 256, 256),
  arch: cell(0, 1024, 128, 256), sash: cell(0, 1280, 128, 256), wood: cell(128, 1024, 128, 256), pale: cell(128, 1280, 128, 256), oak: cell(256, 1024, 256, 512), black: cell(512, 1024, 256, 512), foyer: cell(768, 1024, 256, 512),
};

export function glass(): THREE.Texture {
  return canvas(ATLAS, TALL, (c) => {
    const pane = (x: number, y: number, w: number, h: number, hi = '#8ba0ae', lo = '#36434d') => {
      const g = c.createLinearGradient(x, y, x + w * 0.5, y + h);
      g.addColorStop(0, hi); g.addColorStop(0.55, lo); g.addColorStop(1, '#222b32');
      c.fillStyle = g; c.fillRect(x, y, w, h);
    };
    const frame = (x: number, y: number, w: number, h: number, css: string) => { c.fillStyle = css; c.fillRect(x, y, w, h); };

    // Offices: square and divided by a cross, with pale frames.
    frame(0, 0, 256, 256, '#e4e0d6');
    for (const x of [22, 136]) for (const y of [22, 136]) pane(x, y, 98, 98);
    frame(0, 256, 256, 256, '#20262b');

    // Behind the pillars of the upper floors and the banquet rooms: tall, dark bronze frames.
    frame(256, 0, 256, 512, '#2d2a28');
    for (const x of [268, 390]) { pane(x, 14, 110, 330, '#6f8593', '#2a353d'); pane(x, 358, 110, 142, '#5d6f7a', '#252f36'); }
    c.fillStyle = 'rgba(226,218,200,.28)'; c.fillRect(268, 14, 30, 486); c.fillRect(470, 14, 30, 486);

    frame(512, 0, 256, 256, '#39332e');
    for (const x of [526, 646]) { pane(x, 14, 108, 228); }
    c.fillStyle = '#39332e'; c.fillRect(526, 74, 228, 8);

    frame(512, 256, 256, 256, '#5a5650');
    for (const x of [524, 606, 688]) pane(x, 270, 68, 228, '#7b8d98', '#2c3840');

    // Ground floor front: tall panes with pale green blinds behind the glass.
    frame(768, 0, 256, 512, '#35322f');
    pane(784, 14, 224, 96, '#73848d', '#2b363d');
    pane(784, 122, 224, 376, '#7c938f', '#35483f');
    c.fillStyle = 'rgba(120,160,140,.28)'; c.fillRect(784, 122, 224, 250);

    // Council chamber window above the main entrance.
    frame(0, 512, 384, 512, '#8f918d');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) pane(12 + i * 92, 524 + j * 71, 80, 60, '#93a7a8', '#3c4b4d');

    frame(384, 512, 256, 512, '#4a3d33');
    pane(400, 526, 224, 120);
    for (const x of [396, 514]) {
      frame(x, 660, 112, 358, '#5d3a26');
      c.fillStyle = '#482b1c'; for (let j = 0; j < 4; j++) c.fillRect(x + 12, 674 + j * 85, 88, 70);
    }
    // Main doors: oak set with small square bronze fields.
    frame(640, 512, 256, 512, '#6d6a62');
    for (const x of [652, 770]) {
      frame(x, 600, 114, 424, '#7a4f2d');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 14; j++) { c.fillStyle = (i + j) % 2 ? '#b98d4e' : '#5f3b21'; c.fillRect(x + 6 + i * 26, 608 + j * 29, 22, 24); }
    }
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#a5823c' : '#c19a4a'; c.fillRect(652 + i * 26, 522, 22, 64); }

    frame(896, 512, 128, 512, '#6f7270');
    for (let j = 0; j < 8; j++) pane(910, 518 + j * 63, 100, 54, '#7f97a4', '#33424c');

    // Round-headed window: two lights, a transom where the head begins, and a ring in the head. The wall cuts the corners off.
    frame(0, 1024, 128, 256, '#3d2d24');
    for (const x of [10, 69]) { pane(x, 1094, 49, 84); pane(x, 1186, 49, 84); pane(x, 1034, 49, 50); }
    c.strokeStyle = '#3d2d24'; c.lineWidth = 7; c.beginPath(); c.arc(64, 1058, 20, 0, 7); c.stroke();
    // Square-headed: the same joinery without the ring.
    frame(0, 1280, 128, 256, '#5a3527');
    for (const x of [10, 69]) { pane(x, 1290, 49, 66); pane(x, 1366, 49, 160); }
    frame(128, 1280, 128, 256, '#b4b1a8');
    for (const x of [138, 197]) for (const y of [1290, 1370, 1450]) pane(x, y, 49, 72);
    frame(128, 1024, 128, 256, '#4b2a1d');
    for (const x of [136, 196]) for (const y of [1034, 1114, 1194]) { c.fillStyle = '#5e3626'; c.fillRect(x, y, 52, 70); c.fillStyle = '#42241a'; c.fillRect(x + 8, y + 8, 36, 54); }
    // Doors of the chamber front: fanlight over two leaves. The one in the middle is pale oak, the others are black.
    for (const [x, rim, leaf, field] of [[256, '#8a5a26', '#b27a34', '#c9954c'], [512, '#1d1e20', '#26282b', '#191a1c']] as const) {
      frame(x, 1024, 256, 512, rim);
      pane(x + 14, 1034, 228, 128); c.fillStyle = rim; for (const d of [70, 124, 178]) c.fillRect(x + d, 1034, 8, 128);
      for (const d of [12, 132]) { frame(x + d, 1176, 112, 356, leaf); c.fillStyle = field; for (let j = 0; j < 3; j++) c.fillRect(x + d + 16, 1192 + j * 114, 80, 96); }
    }
    frame(768, 1024, 256, 512, '#54301f');
    pane(782, 1036, 228, 130);
    for (const x of [782, 900]) { pane(x, 1180, 110, 250); c.fillStyle = '#6b3f29'; c.fillRect(x, 1444, 110, 82); }
    c.fillStyle = '#54301f'; c.fillRect(892, 1036, 8, 130);
  });
}

export const DECAL = {
  theatre: cell(0, 1024, 1024, 112), ibsen: cell(0, 1136, 336, 80), holberg: cell(336, 1136, 336, 80), bjornson: cell(672, 1136, 352, 80),
  pediment: cell(0, 1216, 512, 160), arms: cell(512, 1216, 160, 160), rosette: cell(672, 1216, 160, 160), panel: cell(832, 1216, 160, 160), crest: cell(0, 1376, 512, 160),
  clock: cell(0, 0, 512, 512), astro: cell(512, 0, 512, 512), zigzag: cell(0, 512, 512, 256), frieze: cell(512, 512, 512, 128),
  emblem: cell(512, 640, 256, 128), slit: cell(768, 640, 64, 128), relief: cell(832, 640, 128, 128), figures: cell(0, 768, 512, 256),
};

export function decals(): THREE.Texture {
  return canvas(ATLAS, TALL, (c) => {
    // Tower clock: an open ring of numerals on bare brick, with a snowflake-like centre.
    const ivory = '#f0e6cc';
    c.save(); c.translate(256, 256); c.strokeStyle = c.fillStyle = ivory;
    c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 236, 0, Math.PI * 2); c.stroke();
    c.font = '700 46px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      c.save(); c.rotate(a); c.fillRect(-3, -240, i % 5 ? 6 : 12, i % 5 ? 14 : 30); c.restore();
      if (i % 5 === 0) c.fillText(`${i / 5 || 12}`, Math.sin(a) * 186, -Math.cos(a) * 186);
    }
    for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * Math.PI * 2); c.fillRect(-4, -64, 8, 60); c.beginPath(); c.arc(0, -62, 9, 0, 7); c.fill(); c.restore(); }
    // Ten past ten. The long hand is 5.72 m over all on the real clock.
    for (const [turn, length, width] of [[0.16, 196, 16], [0.846, 128, 24]]) {
      c.save(); c.rotate(turn * Math.PI * 2); c.beginPath();
      c.moveTo(-width / 2, 46); c.lineTo(-width / 2, -length * 0.7); c.lineTo(0, -length); c.lineTo(width / 2, -length * 0.7); c.lineTo(width / 2, 46);
      c.fill(); c.restore();
    }
    c.restore();

    // Astronomical clock: gilt rings on dark blue within a pale rim.
    c.save(); c.translate(768, 256);
    for (const [r, css] of [[250, '#d9d5c8'], [206, '#c5a04f'], [196, '#4c4a45'], [150, '#b48f3f'], [140, '#26364d'], [58, '#c5a04f'], [44, '#7c5a2c']] as const) { c.fillStyle = css; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    for (let i = 0; i < 24; i++) { c.save(); c.rotate((i / 24) * Math.PI * 2); c.fillStyle = '#55524a'; c.fillRect(-4, -244, 8, 30); c.fillStyle = '#d9bb6c'; c.fillRect(-7, -190, 14, 32); if (i % 2) { c.beginPath(); c.arc(0, -104, 9, 0, 7); c.fill(); } c.restore(); }
    c.save(); c.rotate(0.9); c.fillStyle = '#e7cf8c'; c.fillRect(-6, -190, 12, 230); c.restore();
    c.save(); c.rotate(3.6); c.fillStyle = '#e7cf8c'; c.fillRect(-5, -140, 10, 170); c.restore();
    c.restore();

    // Zigzag courses above the top floors: one bay of raised and sunk brick.
    c.save(); c.beginPath(); c.rect(0, 512, 512, 256); c.clip();
    c.lineWidth = 11;
    for (let k = 0; k < 4; k++) for (const [css, dy] of [['rgba(58,24,18,.36)', 0], ['rgba(205,135,110,.26)', -10]] as const) {
      c.strokeStyle = css; c.beginPath();
      for (let i = -1; i <= 5; i++) c.lineTo(i * 128, 560 + k * 52 + (i % 2 ? 46 : 0) + dy);
      c.stroke();
    }
    c.restore();

    // Carved balustrade in front of the banquet floor: two panels and a post.
    c.fillStyle = '#cfc7b4'; c.fillRect(512, 512, 512, 128);
    for (let i = 0; i < 4; i++) {
      const x = 512 + i * 128;
      c.fillStyle = '#a0937c'; c.fillRect(x + 10, 524, 108, 104);
      c.fillStyle = '#ddd5c2';
      if (i % 2) { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) c.fillRect(x + 18 + a * 34, 532 + b * 32, 24, 22); }
      else { c.save(); c.translate(x + 64, 576); for (let a = 0; a < 8; a++) { c.rotate(Math.PI / 4); c.fillRect(-5, 8, 10, 38); } c.restore(); }
    }

    // Gilt openwork emblem on the balcony front: beasts and leaves, nothing legible at tram distance.
    c.save(); c.beginPath(); c.rect(518, 646, 244, 116); c.clip(); c.lineCap = 'round';
    for (const [css, off] of [['#6f5626', 4], ['#bb9242', 0]] as const) {
      c.strokeStyle = css; c.lineWidth = 11;
      for (let i = 0; i < 22; i++) { c.beginPath(); c.arc(534 + (i % 8) * 31 + off, 664 + Math.floor(i / 8) * 38 + off, 17, noise(i) * 6, noise(i) * 6 + 3.9); c.stroke(); }
    }
    c.restore();

    c.fillStyle = 'rgba(38,16,12,.72)'; c.fillRect(780, 644, 40, 120);

    // Painted wooden relief in the arcades.
    c.fillStyle = '#3a2a20'; c.fillRect(832, 640, 128, 128);
    ['#8b3b2a', '#c09a48', '#4f6a5a', '#b8a685', '#6d4a30'].forEach((css, i) => { c.fillStyle = css; c.save(); c.translate(856 + (i % 3) * 38, 676 + Math.floor(i / 3) * 52); c.rotate(i * 0.8); c.beginPath(); c.ellipse(0, 0, 28, 13, 0, 0, 7); c.fill(); c.restore(); });

    // Stone relief near the corners: a row of figures.
    c.fillStyle = '#c6c2b8'; c.fillRect(0, 768, 512, 256);
    for (const [css, off] of [['#8e8a80', 5], ['#dedad0', 0]] as const) { c.fillStyle = css; for (let i = 0; i < 7; i++) { const x = 48 + i * 68 + off, y = 800 + (i % 2) * 14 + off; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y + 70, 22, 60, (i % 3 - 1) * 0.12, 0, 7); c.fill(); c.fillRect(x - 16, y + 110, 11, 80); c.fillRect(x + 6, y + 110, 11, 80); } }

    // Nationaltheatret: the name in the entablature, and the three playwrights on tablets between the columns.
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#4a4338';
    c.font = '700 84px Georgia, serif'; c.letterSpacing = '9px'; c.fillText('NATIONALTHEATER', 512, 1084, 990);
    for (const [name, x, w] of [['IBSEN', 0, 336], ['HOLBERG', 336, 336], ['BJØRNSON', 672, 352]] as const) {
      c.fillStyle = '#bdb8ab'; c.fillRect(x, 1136, w, 80); c.fillStyle = '#d3cfc4'; c.fillRect(x + 8, 1144, w - 16, 64);
      c.fillStyle = '#4a4338'; c.font = '700 44px Georgia, serif'; c.letterSpacing = '5px'; c.fillText(name, x + w / 2, 1178, w - 40);
    }
    c.letterSpacing = '0px';

    // Carving that reads as scrolls and leaves from the street: in the pediments, around the arms, along friezes.
    const scroll = (x: number, y: number, r: number, turn: number, way: number) => { c.beginPath(); for (let t = 0; t <= 1; t += 0.08) { const a = turn + way * t * 5.2, q = r * (1 - t * 0.8); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); };
    c.lineCap = 'round';
    for (const [css, off] of [['rgba(70,60,46,.75)', 4], ['#dcd8cc', 0]] as const) {
      c.strokeStyle = c.fillStyle = css;
      // A cartouche with figures leaning on it, and scrolls running out into the corners.
      c.lineWidth = 12;
      for (const d of [-1, 1]) { for (let i = 0; i < 4; i++) scroll(256 + d * (92 + i * 40) + off, 1330 + i * 8 + off, 30 - i * 5, d > 0 ? Math.PI : 0, d); c.beginPath(); c.ellipse(256 + d * 54 + off, 1312 + off, 14, 44, d * 0.5, 0, 7); c.fill(); c.beginPath(); c.arc(256 + d * 36 + off, 1262 + off, 11, 0, 7); c.fill(); }
      c.beginPath(); c.ellipse(256 + off, 1306 + off, 26, 48, 0, 0, 7); c.fill();
      // Coat of arms on the rear gable: crowned shield between scrolls.
      c.beginPath(); c.moveTo(556 + off, 1262 + off); c.lineTo(628 + off, 1262 + off); c.lineTo(628 + off, 1316 + off); c.quadraticCurveTo(622 + off, 1350 + off, 592 + off, 1362 + off); c.quadraticCurveTo(562 + off, 1350 + off, 556 + off, 1316 + off); c.fill();
      c.fillRect(564 + off, 1234 + off, 56, 18); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(572 + i * 20 + off, 1230 + off, 8, 0, 7); c.fill(); }
      c.lineWidth = 9; for (const d of [-1, 1]) for (const y of [1272, 1330]) scroll(592 + d * 56 + off, y + off, 17, d > 0 ? Math.PI : 0, d);
      // Running scrolls.
      c.lineWidth = 10; for (let i = 0; i < 8; i++) scroll(32 + i * 64 + off, 1456 + off, 26, i % 2 ? 0 : Math.PI, i % 2 ? 1 : -1);
    }
    c.fillStyle = 'rgba(60,40,24,.8)'; c.beginPath(); c.arc(592, 1308, 20, 0, 7); c.fill();

    // Rosette in the round heads of Stortinget's coupled windows, and the carved panels under its main floor.
    c.fillStyle = '#a3938c'; c.fillRect(672, 1216, 160, 160);
    c.fillStyle = '#6d615c'; c.beginPath(); c.arc(752, 1296, 62, 0, 7); c.fill();
    c.fillStyle = '#c3b4ac'; for (let i = 0; i < 8; i++) { c.save(); c.translate(752, 1296); c.rotate((i / 8) * Math.PI * 2); c.beginPath(); c.ellipse(0, -36, 13, 22, 0, 0, 7); c.fill(); c.restore(); }
    c.beginPath(); c.arc(752, 1296, 12, 0, 7); c.fill();
    c.fillStyle = '#cfc0ac'; c.fillRect(832, 1216, 160, 160); c.strokeStyle = '#85776b'; c.lineWidth = 8;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = 858 + i * 54, y = 1242 + j * 54; c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 24, y); c.lineTo(x, y + 24); c.lineTo(x - 24, y); c.closePath(); c.stroke(); }
  });
}
