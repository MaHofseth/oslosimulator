// Step 7: fences round the railway, 6 m from the tracks and clear of streets, houses and platforms, added at the end of survey.ts.
import {readFileSync,writeFileSync} from 'node:fs';import {net,RAW,SURVEY} from './ground.mjs';
const d=JSON.parse(readFileSync(RAW + 'near.json')),{T}=JSON.parse(readFileSync(RAW + 'bake2.json')),plats=JSON.parse(readFileSync(RAW + 'plats.json'));
const C=4;const X0=1400,X1=2500,Z0=740,Z1=1910,NX=(X1-X0)/C+1,NZ=(Z1-Z0)/C+1;
const seg=(p,x,z)=>{let b=1e9;for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],ux=c[0]-a[0],uz=c[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*ux+(z-a[1])*uz)/(ux*ux+uz*uz||1)));b=Math.min(b,Math.hypot(a[0]+ux*u-x,a[1]+uz*u-z));}return b;};
const field=new Float32Array(NX*NZ).fill(99);const stamp=(F,lines,R,w)=>{for(const p of lines)for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];for(let x=Math.max(0,Math.floor((Math.min(a[0],b[0])-R-X0)/C));x<=Math.min(NX-1,Math.ceil((Math.max(a[0],b[0])+R-X0)/C));x++)for(let z=Math.max(0,Math.floor((Math.min(a[1],b[1])-R-Z0)/C));z<=Math.min(NZ-1,Math.ceil((Math.max(a[1],b[1])+R-Z0)/C));z++){const D=seg([a,b],X0+x*C,Z0+z*C)-w;const k=z*NX+x;if(D<F[k])F[k]=D;}}};
stamp(field,T,20,0);
const road=new Float32Array(NX*NZ).fill(99);const W={trunk:4.5,primary:5,secondary:5,tertiary:4.5,residential:3.5,unclassified:3.5,footway:1.4,cycleway:1.6,path:1.2,pedestrian:2.5,steps:1.2,trunk_link:4};
const roads=d.filter(e=>e.k==='w'&&W[e.t.highway]&&!e.t.tunnel&&!e.t.bridge&&!(+e.t.layer!==0&&e.t.layer)&&e.t.indoor!=='yes');for(const r of roads)stamp(road,[r.p],12,W[r.t.highway]+.6);
stamp(road,net.edges.filter(e=>!e.bridge&&!e.tunnel).map(e=>{const p=[];for(let i=0;i<e.p.length;i+=2)p.push([e.p[i],e.p[i+1]]);return p;}).filter(p=>p.some(q=>q[0]>X0&&q[0]<X1&&q[1]>Z0&&q[1]<Z1)),12,3.4);
// 1994,1163-type service roads are ignored; region: f<0
const F=field.map((v,k)=>Math.max(v-6.2,-road[k]));
for(let z=0;z<NZ;z++)for(let x=0;x<NX;x++){const X=X0+x*C,Z=Z0+z*C;if(X>2214&&X<2237&&Z>1152&&Z<1192)F[z*NX+x]=3;if(x===0||z===0||x===NX-1||z===NZ-1)F[z*NX+x]=Math.max(F[z*NX+x],1);}
// marching squares
const segs=[];const P=(x,z)=>F[z*NX+x],pt=(x,z,x2,z2)=>{const a=P(x,z),b=P(x2,z2),t=a/(a-b);return[X0+(x+(x2-x)*t)*C,Z0+(z+(z2-z)*t)*C];};
for(let z=0;z<NZ-1;z++)for(let x=0;x<NX-1;x++){const c=[P(x,z)<0,P(x+1,z)<0,P(x+1,z+1)<0,P(x,z+1)<0],e=[];const E=[[x,z,x+1,z],[x+1,z,x+1,z+1],[x+1,z+1,x,z+1],[x,z+1,x,z]];for(let k=0;k<4;k++)if(c[k]!==c[(k+1)%4])e.push(pt(...E[k]));if(e.length===2)segs.push(e);else if(e.length===4){segs.push([e[0],e[1]],[e[2],e[3]]);}}
// join
const key=p=>p.map(v=>v.toFixed(3)).join();const m=new Map();segs.forEach((s,i)=>s.forEach(p=>{(m.get(key(p))??m.set(key(p),[]).get(key(p))).push(i);}));const used=new Set(),lines=[];
for(let i=0;i<segs.length;i++){if(used.has(i))continue;used.add(i);const l=[...segs[i]];for(const end of[1,0])for(;;){const e=end?l[l.length-1]:l[0],n=(m.get(key(e))??[]).find(j=>!used.has(j));if(n===undefined)break;used.add(n);const s=segs[n],o=key(s[0])===key(e)?s[1]:s[0];end?l.push(o):l.unshift(o);}lines.push(l);}
const inside=(p,x,z)=>{let o=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,e]=p[j];if(b>z!==e>z&&x<(c-a)*(z-b)/(e-b)+a)o=!o;}return o;};
const rings=plats.map(p=>[...p.sec.map(s=>[s[0],s[1]]),...p.sec.slice().reverse().map(s=>[s[2],s[3]])]),hall=[[1437.5,887.5],[1448.8,892.6],[1421.5,952.4],[1416.5,963],[1405,957.5],[1410,946.8]];rings.push(hall);
const builds=d.filter(e=>(e.t.building&&e.t.building!=='roof')&&e.k!=='n').map(e=>e.p);const br=d.filter(e=>[386524508].includes(e.id)).map(e=>e.p);
const drop=(x,z)=>rings.some(r=>inside(r,x,z)||seg([...r,r[0]],x,z)<3.2)||builds.some(r=>inside(r,x,z))||br.some(r=>inside(r,x,z)||seg([...r,r[0]],x,z)<1.2);
const out=[];for(const l of lines){let r=null;for(let i=0;i<l.length;i++){const bad=drop(...l[i]);if(bad){r=null;continue;}if(!r)out.push(r=[]);r.push(l[i]);}}
const dp=(p,eps)=>{const K=new Set([0,p.length-1]),st=[[0,p.length-1]];while(st.length){const[a,b]=st.pop();let w=eps,k=-1;for(let i=a+1;i<b;i++){const D=Math.hypot(p[a][0]-p[b][0],p[a][1]-p[b][1])<.1?Math.hypot(p[i][0]-p[a][0],p[i][1]-p[a][1]):seg([p[a],p[b]],...p[i]);if(D>w){w=D;k=i;}}if(k>0){K.add(k);st.push([a,k],[k,b]);}}return p.filter((_,i)=>K.has(i));};
const L=out.filter(l=>l.length>2).map(l=>dp(l,.5)).filter(l=>l.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-l[i][0],q[1]-l[i][1]),0)>9).filter(l=>{const c=Math.hypot(l[0][0]-l[l.length-1][0],l[0][1]-l[l.length-1][1])<9,m=l.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-l[i][0],q[1]-l[i][1]),0);return !(c&&m<120);});
console.log('fences',L.length,'pts',L.reduce((s,l)=>s+l.length,0),'m',L.reduce((s,l)=>s+l.slice(1).reduce((s,q,i)=>s+Math.hypot(q[0]-l[i][0],q[1]-l[i][1]),0),0)|0);
writeFileSync(RAW + 'fences.json',JSON.stringify(L));
const f=SURVEY;let s=readFileSync(f,'utf8');const i=s.indexOf('/** Fences');if(i>=0)s=s.slice(0,i);
s+='/** Fences round the railway, as "x,z x,z". */\nexport const FENCES = `\n'+L.map(l=>l.map(q=>q.map(v=>Math.round(v*10)/10).join(',')).join(' ')).join('\n')+'\n`;\n';writeFileSync(f,s);
