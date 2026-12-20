// Step 1: everything OpenStreetMap has round the railway, out of the tiles of tools/fetch.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { geometry, loadOsm } from '../osm.mjs';
import { RAW } from './ground.mjs';
const { index } = await loadOsm(), g = geometry(index); const out=[];
const box=([x,z])=>x>1100&&x<3700&&z>550&&z<2100;
for (const e of index.values()) { const t=e.tags; if(!t) continue;
 if(e.type==='node'){ const p=g.pos(e.id); if(box(p)&&Object.keys(t).length) out.push({k:'n',id:e.id,t,p:[p]}); }
 if(e.type==='way'){ const p=g.line(e); if(p.some(box)) out.push({k:'w',id:e.id,t,p,n:e.nodes}); }
 if(e.type==='relation'&&t.type==='multipolygon'){ const s=g.polygons(e); for(const q of s) if(q.outer.some(box)) out.push({k:'r',id:e.id,t,p:q.outer,h:q.holes}); } }
mkdirSync(RAW, { recursive: true }); writeFileSync(RAW + 'near.json',JSON.stringify(out)); console.log(out.length);
