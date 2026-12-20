// Step 6: where the masts of the overhead wire stand, and the file src/world/areas/oslos/survey.ts with all of it but the fences.
import {readFileSync,writeFileSync} from 'node:fs';import {RAW,SURVEY} from './ground.mjs';
// Short cuttings found in the game, where a track would have been under the ground. One track each: "x,z,y".
const DEEP = `
2228.77,1651.95,5.18 2231.25,1648.81,5.2 2233.72,1645.67,5.23
2279.16,1551.95,5.4 2280.31,1547.1,5.41 2281.24,1542.2,5.43 2282.17,1537.3,5.45 2283.1,1532.4,5.47
2276.8,1537.2,5.24 2275.73,1541.96,5.22 2274.65,1546.71,5.21 2273.47,1551.44,5.19 2272.28,1556.17,5.17
2269.34,1566.77,5.14 2268.37,1570.13,5.13 2267.31,1573.46,5.13
2240,1627.82,5.14 2238.09,1630.76,5.14 2235.99,1633.56,5.13
2264.91,1531.3,10.79 2267.33,1529.53,10.87 2269.75,1527.75,10.96
1925.69,1894.42,7.09 1930.23,1892.31,7.12 1934.76,1890.21,7.13
2006.46,1852.59,7.23 2009.48,1850.81,7.22 2012.5,1849.04,7.22
2265.5,1536.06,10.71 2269.24,1533.33,10.84 2272.97,1530.6,10.97 2276.7,1527.87,11.1 2280.43,1525.13,11.22 2284.16,1522.39,11.31 2287.88,1519.65,11.39 2291.61,1516.91,11.47 2295.34,1514.18,11.55
2039.35,1208.77,6.19 2042.09,1212.55,6.11 2044.74,1216.39,6.01 2047.27,1220.31,5.91 2049.8,1224.23,5.8 2052.17,1228.25,5.69 2054.49,1232.3,5.56
2061.83,1246.52,5.09 2063.26,1249.71,4.99 2064.66,1252.92,4.89
2037.27,1231.36,3.47 2033.7,1228.15,3.45 2030.13,1224.94,3.44 2026.55,1221.73,3.42 2022.98,1218.52,3.4 2019.41,1215.31,3.39
2014.21,1210.63,3.36 2011.98,1208.63,3.35 2009.75,1206.62,3.34
2141.92,1335.16,4.48 2141.55,1339.14,4.36 2141.06,1343.11,4.24 2140.58,1347.08,4.11
2032.51,1241.4,3.46 2030.28,1239.4,3.45 2028.04,1237.4,3.45
2209.9,1332.8,7.14 2206.97,1329.39,7.17
2056.38,1209.16,1.44 2058.27,1213.13,1.48 2060.17,1217.1,1.53 2062.06,1221.07,1.57 2063.94,1225.05,1.61 2065.74,1229.06,1.65
2214.26,1321.28,7.56 2211.56,1318.33,7.55 2208.85,1315.39,7.55
2110.66,1094.1,4.69 2107.22,1092.06,4.68 2103.78,1090.02,4.68
2296.97,1518.32,11.19 2294.15,1520.39,11.21 2291.33,1522.47,11.21
2296.74,1518.91,11.19 2294.24,1520.57,11.2 2291.75,1522.24,11.2
2097.86,1102.48,8.06 2100.76,1104.44,8.16 2103.66,1106.4,8.26
`.trim().split('\n');

const d=JSON.parse(readFileSync(RAW + 'near.json')),{S,P}=JSON.parse(readFileSync(RAW + 'bake2.json')),M=JSON.parse(readFileSync(RAW + 'mouths.json')),E=JSON.parse(readFileSync(RAW + 'ends.json')),L=JSON.parse(readFileSync(RAW + 'lev.json')),plats=JSON.parse(readFileSync(RAW + 'plats.json'));
const inside=(p,x,z)=>{let o=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,e]=p[j];if(b>z!==e>z&&x<(c-a)*(z-b)/(e-b)+a)o=!o;}return o;};
const segs=[];S.forEach((p,t)=>{let s=0;for(let i=1;i<p.length;i++){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);segs.push({a:p[i-1],b:p[i],t,s,l});s+=l;}});
const dist=(x,z)=>{let b=1e9;for(const g of segs){const ux=g.b[0]-g.a[0],uz=g.b[1]-g.a[1],u=Math.max(0,Math.min(1,((x-g.a[0])*ux+(z-g.a[1])*uz)/(g.l*g.l||1)));b=Math.min(b,Math.hypot(g.a[0]+ux*u-x,g.a[1]+uz*u-z));}return b;};
// platforms: edges at least 1.68 from the rails
let moved=0;for(const p of plats)for(const s of p.sec){const w=Math.hypot(s[2]-s[0],s[3]-s[1]);if(w<.5)continue;for(const[i,j]of[[0,2],[2,0]])for(let k=0;k<40&&dist(s[i],s[i+1])<1.68;k++){const l=Math.hypot(s[j]-s[i],s[j+1]-s[i+1]);if(l<.4)break;s[i]+=(s[j]-s[i])/l*.05;s[i+1]+=(s[j+1]-s[i+1])/l*.05;moved++;}}
console.log('platform moves',moved);
// portals
const bridges=d.filter(e=>e.t.man_made==='bridge'&&[377766487,468892278,698326783,386524508,386524507,386524509,557809073,468892289].includes(e.id)).map(e=>e.p);
const under=(x,z)=>bridges.some(p=>inside(p,x,z)||[3,-3].some(a=>inside(p,x+a,z)||inside(p,x,z+a)));
const roofed=(x,z)=>{for(const p of plats){for(let i=1;i<Math.min(18,p.sec.length);i++){const a=p.sec[i-1],b=p.sec[i];if(inside([[a[0],a[1]],[b[0],b[1]],[b[2],b[3]],[a[2],a[3]]],x,z))return true;}}return false;};
const len=S.map(p=>p.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),0));
const at=(t,s)=>{let r=s;const p=S[t];for(let i=1;i<p.length;i++){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(r<=l||i===p.length-1){const u=Math.min(1,r/l);return{x:p[i-1][0]+(p[i][0]-p[i-1][0])*u,z:p[i-1][1]+(p[i][1]-p[i-1][1])*u,y:p[i-1][2]+(p[i][2]-p[i-1][2])*u,dx:(p[i][0]-p[i-1][0])/l,dz:(p[i][1]-p[i-1][1])/l};}r-=l;}};
const covered=S.map(()=>[]),portals=[],sup=S.map(()=>[]);const order=S.map((_,i)=>i).sort((a,b)=>len[b]-len[a]);const houses=d.filter(e=>(e.t.building||e.t['building:part'])&&e.k!=='n'&&e.t.building!=='roof').map(e=>e.p);
const free=(x,z)=>dist(x,z)>2.35&&!under(x,z)&&!houses.some(p=>inside(p,x,z));
for(const t of order)for(let s=Math.min(18,len[t]/2);s<len[t]-5;s+=4){if(covered[t].some(c=>Math.abs(c-s)<46))continue;const q=at(t,s);
 // crossings to both sides until a gap
 const hit=[];for(const g of segs){const ux=g.b[0]-g.a[0],uz=g.b[1]-g.a[1],den=ux*-q.dx-uz*q.dz;/* line q + n*w, n=(-dz,dx) */const nx=-q.dz,nz=q.dx,D=ux*nz-uz*nx;if(Math.abs(D)<1e-6)continue;const u=((q.x-g.a[0])*nz-(q.z-g.a[1])*nx)/D;if(u<0||u>1)continue;const w=(g.a[0]+ux*u-q.x)*nx+(g.a[1]+uz*u-q.z)*nz;if(Math.abs(w)<70&&Math.abs((ux*q.dx+uz*q.dz)/g.l)>.8)hit.push({w,t:g.t,s:g.s+g.l*u,y:g.a[2]+(g.b[2]-g.a[2])*u});}
 hit.sort((a,b)=>a.w-b.w);const me=hit.findIndex(h=>h.t===t&&Math.abs(h.w)<.2);if(me<0)continue;let lo=me,hi=me;const pos=w=>[q.x-q.dz*w,q.z+q.dx*w];
 const gap=(a,b)=>{for(let k=0;k<9;k++){const f=[.5,.4,.6,.3,.7,.2,.8,.1,.9][k],w=hit[a].w+(hit[b].w-hit[a].w)*f;if(hit[b].w-hit[a].w>4.75&&free(...pos(w)))return w;}};
 if(roofed(q.x,q.z)){covered[t].push(s);continue;}
 const side=(i,dir)=>{// walk outwards to the first place for a mast, at most 6 tracks
  let k=i;for(let n=0;n<7;n++){const j=k+dir;if(!hit[j]||Math.abs(hit[j].w-hit[k].w)>11){for(const e of[2.7,3.2,3.8,4.5,2.4]){const w=hit[k].w+dir*e;if(free(...pos(w)))return[k,w];}return;}if(n>=2||Math.abs(hit[j].w-hit[k].w)>7.5||Math.abs(hit[j].y-hit[k].y)>1.6){const w=dir>0?gap(k,j):gap(j,k);if(w!==undefined)return[k,w];}k=j;}};
 const a=side(me,-1),b=side(me,1);if(!a||!b){if(s+4<len[t]-5)continue;}if(!a||!b)continue;
 const A=pos(a[1]),B=pos(b[1]);if(under((A[0]+B[0])/2,(A[1]+B[1])/2))continue;
 const hs=hit.slice(a[0],b[0]+1);if(hs.some(h=>covered[h.t].some(c=>Math.abs(c-h.s)<9)&&h.t!==t)&&hs.length<2)continue;
 for(const h of hs){covered[h.t].push(h.s);sup[h.t].push(+h.s.toFixed(1));}
 portals.push([...A,...B,Math.max(...hs.map(h=>h.y))]);}
console.log('portals',portals.length,'mean width',portals.reduce((s,p)=>s+Math.hypot(p[0]-p[2],p[1]-p[3]),0)/portals.length,'supports',sup.flat().length);
const pr=len.map((l,t)=>{const c=[0,...sup[t].slice().sort((a,b)=>a-b),l];let g=0;for(let i=1;i<c.length;i++)g=Math.max(g,c[i]-c[i-1]);return g;});console.log('longest span',pr.map(v=>v|0).join(' '));
// output
const f=v=>String(Math.round(v*10)/10),y=v=>String(Math.round(v*100)/100),pts=p=>p.map(q=>`${f(q[0])},${f(q[1])},${y(q[2])}`).join(' ');
const base=JSON.parse(JSON.stringify(L)).filter(([k])=>{const[x,z]=k.split(",").map(Number);return !(x>2322&&z>1400);}).map(([k,v])=>[...k.split(',').map(Number),v]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);for(let x=1420;x<=1450;x+=10)for(let z=880;z<=950;z+=10){const k=base.findIndex(q=>q[0]===x&&q[1]===z);const in_=(x-1409)*.906+(z-949)*.4224>0; if(!in_)continue;if(k>=0)base[k][2]=Math.min(base[k][2],3.1);else base.push([x,z,3.1]);}base.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);const rows=new Map();for(const[x,z,v]of base)(rows.get(z)??rows.set(z,[]).get(z)).push([x,v]);
const lev=[...rows].map(([z,r])=>{let s='',p=-1e9;for(const[x,v]of r){s+=(x===p+10?' ':`${s?' ':''}@${x/10} `)+Math.round(v*100);p=x;}return`${z/10}: ${s}`;});
const near=[];for(const m of M)near.push(m);
const out=`/**
 * The railway at Oslo S as surveyed: OpenStreetMap's tracks and platforms, with heights from Kartverket's terrain model of 1 m, smoothed along
 * the tracks. Written by a script; change plan.ts rather than this. Spots are "x,z,y" in metres.
 */
/** One track per line, from one set of points or buffers to another. */
export const TRACKS = \`
${S.map(pts).join('\n')}
\`;
/** Where masts with cross-beams carry the wires of each track: metres along it. */
export const HELD = \`
${sup.map(s=>s.sort((a,b)=>a-b).map(v=>Math.round(v)).join(' ')||'-').join('\n')}
\`;
/** The cross-beams: both masts, and the height of the highest rail below. */
export const PORTALS = \`
${portals.map(p=>`${f(p[0])},${f(p[1])} ${f(p[2])},${f(p[3])} ${y(p[4])}`).join('\n')}
\`;
/** Tracks that lie in cuttings with walls. */
export const PITS = \`
${[...P.map(pts),...DEEP].join('\n')}
\`;
/** Where tracks go into tunnels, and which way: "x,z,y,dx,dz". */
export const MOUTHS = \`
${M.map(m=>`${f(m[0])},${f(m[1])},${y(m[2])},${m[3].toFixed(3)},${m[4].toFixed(3)}`).join('\n')}
\`;
/** Platforms: their tracks, then cross-sections "left x,z right x,z y". */
export const PLATFORMS = \`
${plats.map(p=>p.ref+'|'+p.sec.map(s=>`${f(s[0])},${f(s[1])},${f(s[2])},${f(s[3])},${y(s[4])}`).join(' ')+'|'+p.holes.filter(h=>h.length<9).map(h=>h.map(q=>q.join(',')).join(' ')).join(';')).join('\n')}
\`;
/** The ground in the railway yard at points 10 m apart: "z: @x height height ...", z and x in tens of metres, heights in centimetres. */
export const LEVEL = \`
${lev.join('\n')}
\`;
`;
writeFileSync(SURVEY,out);console.log('bytes',out.length);
writeFileSync(RAW + 'portals.json',JSON.stringify(portals));
