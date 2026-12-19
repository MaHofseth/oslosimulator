import * as THREE from 'three';
import type { Sign } from './quayside';

/** The lettering on the quays as one mesh: each text once in a picture, and a small plate with it wherever it stands. */
export function lettering(signs: readonly Sign[]): THREE.Mesh {
  const W = 1024, ROW = 48, keys = [...new Set(signs.map((s) => `${s.css}|${s.text}`))], canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = THREE.MathUtils.ceilPowerOfTwo(ROW * Math.ceil(keys.length / 2));
  const c = canvas.getContext('2d')!, wide = new Map<string, { u: number; v: number; w: number }>();
  keys.forEach((k, i) => {
    const [css, text] = k.split('|'), x = (i % 2) * (W / 2), y = Math.floor(i / 2) * ROW;
    c.font = `600 ${ROW * 0.78}px "Helvetica Neue", Arial`; c.textBaseline = 'middle'; c.fillStyle = css;
    const w = Math.min(W / 2 - 12, c.measureText(text).width); c.fillText(text, x + 6, y + ROW / 2, W / 2 - 12); wide.set(k, { u: x, v: y, w: w + 12 });
  });
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], H = canvas.height;
  for (const s of signs) {
    const { u, v, w } = wide.get(`${s.css}|${s.text}`)!, high = s.h / 0.72, half = (high * w) / ROW / 2, nx = -s.uz, nz = s.ux;
    const at = (a: number, b: number): void => { pos.push(s.x + s.ux * a * half, s.y + (b * high) / 2, s.z + s.uz * a * half); nor.push(nx, 0, nz); uv.push((u + (a > 0 ? w : 0)) / W, 1 - (v + (b > 0 ? 0 : ROW)) / H); };
    at(-1, -1); at(1, -1); at(1, 1); at(-1, -1); at(1, 1); at(-1, 1);
  }
  const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n), t = new THREE.CanvasTexture(canvas);
  g.setAttribute('position', f(pos, 3)); g.setAttribute('normal', f(nor, 3)); g.setAttribute('uv', f(uv, 2)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
  m.name = 'lettering'; return m;
}
