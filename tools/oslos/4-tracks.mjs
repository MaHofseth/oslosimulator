// Step 4: tracks from one set of points to the next, cuttings with walls, mouths of tunnels, buffers, and the land of the yard just below the tracks.
import {readFileSync,writeFileSync} from 'node:fs';import {net,H,RAW} from './ground.mjs';
const d=JSON.parse(readFileSync(RAW + 'near.json')),{V,ways}=JSON.parse(readFileSync(RAW + 'graph.json'));const g5=new Map(Object.entries(JSON.parse(readFileSync(RAW + 'g5.json'))));const G=(x,z)=>g5.get(Math.round(x/5)*5+','+Math.round(z/5)*5);
const DROP=new Set([638535342,638540393,96708031,638538831,638535335,638535337,94837563]),gone=new Set();for(const t of ways)if(DROP.has(t.id))for(const i of t.ids)gone.add(i);for(const t of ways)if(!DROP.has(t.id))for(const i of t.ids)gone.delete(i);
const keep=(v,i)=>!gone.has(i)&&v.x<(v.z>1400?2318:2490)&&!(v.x<1893&&v.z>1800)&&v.z<1905&&!(v.x<1760&&v.z>1200);
// clipped adjacency
const N=V.length,ok=V.map(keep),nb=V.map((v,i)=>ok[i]?[...new Set(v.nb)].filter(j=>ok[j]):[]);
// keep mark of vertices where track continues into a tunnel
const tun=new Set();for(const e of d)if(e.t.railway==='rail'&&e.t.tunnel&&e.n)for(const n of e.n)tun.add(n);
// smooth plan
const X=V.map(v=>v.x),Z=V.map(v=>v.z);for(let it=0;it<40;it++)for(let i=0;i<N;i++){if(nb[i].length!==2)continue;const[a,b]=nb[i],la=Math.hypot(X[a]-X[i],Z[a]-Z[i]),lb=Math.hypot(X[b]-X[i],Z[b]-Z[i]),t=la/(la+lb||1),mx=X[a]+(X[b]-X[a])*t,mz=Z[a]+(Z[b]-Z[a])*t;let nx=X[i]+(mx-X[i])*.5,nz=Z[i]+(mz-Z[i])*.5;const l=Math.hypot(nx-V[i].x,nz-V[i].z),m=.35;if(l>m){nx=V[i].x+(nx-V[i].x)*m/l;nz=V[i].z+(nz-V[i].z)*m/l;}X[i]=nx;Z[i]=nz;}
// chains: go through junctions straight on
const used=new Set(),key=(a,b)=>a<b?a+'_'+b:b+'_'+a,chains=[];
const straight=(a,i)=>{let best=-1,q=.97;for(const b of nb[i]){if(b===a||used.has(key(i,b)))continue;const ux=X[i]-X[a],uz=Z[i]-Z[a],wx=X[b]-X[i],wz=Z[b]-Z[i],c=(ux*wx+uz*wz)/(Math.hypot(ux,uz)*Math.hypot(wx,wz)||1);if(c>q){q=c;best=b;}}return best;};
const start=[...Array(N).keys()].filter(i=>nb[i].length===1).concat([...Array(N).keys()].filter(i=>nb[i].length>2),[...Array(N).keys()]);
for(const i of start)for(const j of nb[i]){if(used.has(key(i,j)))continue;const c=[i,j];used.add(key(i,j));for(;;){const n=straight(c[c.length-2],c[c.length-1]);if(n<0)break;used.add(key(c[c.length-1],n));c.push(n);}for(;;){const n=straight(c[1],c[0]);if(n<0)break;used.add(key(c[0],n));c.unshift(n);}chains.push(c);}
const len=c=>c.slice(1).reduce((s,i,k)=>s+Math.hypot(X[i]-X[c[k]],Z[i]-Z[c[k]]),0);
console.log('chains',chains.length,'km',(chains.reduce((s,c)=>s+len(c),0)/1000).toFixed(1));
let T=chains.filter(c=>len(c)>6).map(c=>c.map(i=>[X[i],Z[i],V[i].y,i]));
// simplify
const dp=(p,eps,ey)=>{const keepI=new Set([0,p.length-1]);const st=[[0,p.length-1]];while(st.length){const[a,b]=st.pop();let w=0,m=-1;const A=p[a],B=p[b],L=Math.hypot(B[0]-A[0],B[1]-A[1])||1;for(let i=a+1;i<b;i++){const q=p[i],t=((q[0]-A[0])*(B[0]-A[0])+(q[1]-A[1])*(B[1]-A[1]))/(L*L),e=Math.max(Math.abs((q[0]-A[0])*(B[1]-A[1])-(q[1]-A[1])*(B[0]-A[0]))/L/eps,Math.abs(q[2]-A[2]-(B[2]-A[2])*t)/ey);if(e>w){w=e;m=i;}}if(w>1){keepI.add(m);st.push([a,m],[m,b]);}}return p.filter((_,i)=>keepI.has(i));};
const S=T.map(p=>dp(p,.04,.04));console.log('points',S.reduce((s,p)=>s+p.length,0));
// segments lookup (dense)
const C=10,grid=new Map();T.forEach((p,t)=>{for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],s=[a,b,t];for(let x=Math.floor((Math.min(a[0],b[0])-1)/C);x<=Math.floor((Math.max(a[0],b[0])+1)/C);x++)for(let z=Math.floor((Math.min(a[1],b[1])-1)/C);z<=Math.floor((Math.max(a[1],b[1])+1)/C);z++){const k=x+','+z;(grid.get(k)??grid.set(k,[]).get(k)).push(s);}}});
export const near=(x,z,R)=>{const o=new Map();for(let a=Math.floor((x-R)/C);a<=Math.floor((x+R)/C);a++)for(let b=Math.floor((z-R)/C);b<=Math.floor((z+R)/C);b++)for(const s of grid.get(a+','+b)??[]){const[p,q,t]=s,ux=q[0]-p[0],uz=q[1]-p[1],u=Math.max(0,Math.min(1,((x-p[0])*ux+(z-p[1])*uz)/(ux*ux+uz*uz||1))),D=Math.hypot(p[0]+ux*u-x,p[1]+uz*u-z);if(D<=R){const w=o.get(t);if(!w||D<w.d)o.set(t,{t,d:D,y:p[2]+(q[2]-p[2])*u,pit:V[p[3]].pit&&V[q[3]].pit,lev:Math.max(V[p[3]].lev,V[q[3]].lev)});}}return[...o.values()].sort((a,b)=>a.d-b.d);};
// pits: only the sunken tracks between walls
const PITWAYS=new Set([8874993,191619851,8874988,8874989,8874990,8874991,27201286,134164248,308634330,308634331,1120559857,134164014,638214069,234995188,308395013,233263916,27201499]);
const pitV=new Set();for(const t of ways)if(PITWAYS.has(t.id))for(const i of t.ids)if(V[i].y<V[i].lev-.75&&ok[i])pitV.add(i);
const bd=(x,z)=>{const u=Math.max(-.1,Math.min(1.1,((x-2167)*33+(z-1590)*50)/(33*33+50*50)));return Math.hypot(2167+33*u-x,1590+50*u-z);};
V.forEach((v,i)=>{if(ok[i]&&bd(v.x,v.z)<19)pitV.add(i);});
const pits=[];T.forEach((p,t)=>{let r=null;p.forEach((q)=>{if(pitV.has(q[3])){if(!r)pits.push(r=[]);r.push(q);}else r=null;});});
const P=pits.filter(p=>p.length>2);console.log('pits',P.length,P.map(p=>`${p.length}: ${p[0].slice(0,3).map(v=>v.toFixed(1))} -> ${p[p.length-1].slice(0,3).map(v=>v.toFixed(1))}`));
const pitD=(x,z)=>{let b=1e9;for(const p of P)for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],ux=c[0]-a[0],uz=c[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*ux+(z-a[1])*uz)/(ux*ux+uz*uz)));b=Math.min(b,Math.hypot(a[0]+ux*u-x,a[1]+uz*u-z));}return b;};
writeFileSync(RAW + 'bake2.json',JSON.stringify({T:T.map(p=>p.map(q=>q.slice(0,3))),S:S.map(p=>p.map(q=>q.slice(0,3))),P:P.map(p=>p.map(q=>q.slice(0,3)))}));
// mouths
const M=[];T.forEach(p=>{for(const[e,f]of[[p[0],p[1]],[p[p.length-1],p[p.length-2]]]){const n=V[e[3]].nid;if(n!==undefined&&tun.has(n)){const l=Math.hypot(e[0]-f[0],e[1]-f[1]);M.push([e[0],e[1],e[2],(e[0]-f[0])/l,(e[1]-f[1])/l]);}}});
console.log('mouths',M.map(m=>m.map(v=>+v.toFixed(2)).join(',')).join(' | '));writeFileSync(RAW + 'mouths.json',JSON.stringify(M));
// ends elsewhere (buffers)
const E=[];T.forEach(p=>{for(const[e,f]of[[p[0],p[1]],[p[p.length-1],p[p.length-2]]]){if(nb[e[3]].length===1&&!(V[e[3]].nid!==undefined&&tun.has(V[e[3]].nid))&&V[e[3]].nb.length===1){const l=Math.hypot(e[0]-f[0],e[1]-f[1]);E.push([e[0],e[1],e[2],(e[0]-f[0])/l,(e[1]-f[1])/l]);}}});console.log('ends',E.length);writeFileSync(RAW + 'ends.json',JSON.stringify(E));
// level nodes
const tramNear=(x,z)=>{let b=1e9;for(const e of net.edges){if(e.bridge||e.tunnel)continue;for(let i=0;i<e.p.length;i+=2){const D=Math.hypot(e.p[i]-x,e.p[i+1]-z);if(D<b)b=D;}}return b;};
const lev=new Map();const nodes=new Set();for(const p of T)for(const q of p)for(let a=-14;a<=14;a+=2)for(let b=-14;b<=14;b+=2)if(a*a+b*b<200){const x=Math.round((q[0]+a)/10)*10,z=Math.round((q[1]+b)/10)*10;if(Math.hypot(x-q[0],z-q[1])<14.2)nodes.add(x+','+z);}
let skip=0;const fixed=new Set();for(const k of nodes){const[x,z]=k.split(',').map(Number);if(tramNear(x,z)<9){skip++;continue;}
 const n=near(x,z,13).filter(o=>!(pitD(x,z)<6&&o.pit)&&!(o.pit&&o.lev-o.y>1.2&&pitD(x,z)<14)),low=n[0];let y;const g=G(x,z);
 if(x>=2218&&x<=2232&&z>1140&&z<1205){lev.set(k,z>1155&&z<1185?6.9:H(x,z));fixed.add(k);continue;}
 const pd=pitD(x,z);
 if(low&&low.d<6.5){let s=0,w=0;for(const o of n){if(o.d>low.d+4||Math.abs(o.y-low.y)>1.5&&o.d>4)continue;const ww=1/(o.d+.5)**2;s+=o.y*ww;w+=ww;}y=s/w-.5;}
 else if(pd<9){const c=[];for(let a=-15;a<=15;a+=5)for(let b=-15;b<=15;b+=5){const v=G(x+a,z+b);if(v!==undefined&&pitD(x+a,z+b)>4.5)c.push([Math.hypot(a,b),v]);}c.sort((a,b)=>a[0]-b[0]);y=c.length?c.slice(0,3).reduce((s,q)=>s+q[1],0)/Math.min(3,c.length):undefined;if(y!==undefined&&low)y=Math.max(y,low.y-.5);}
 else y=g;
 if(y===undefined)continue;lev.set(k,y);}
console.log('nodes',nodes.size,'skipped',skip,'set',lev.size);
// fit: surface drawn under the tracks must be just below
const tri=(x,z)=>{const a=Math.floor(x/10)*10,b=Math.floor(z/10)*10,u=(x-a)/10,v=(z-b)/10;return u+v<1?[[a,b,1-u-v],[a+10,b,u],[a,b+10,v]]:[[a+10,b+10,u+v-1],[a,b+10,1-u],[a+10,b,1-v]];};
const val=(x,z)=>tri(x,z).reduce((s,[a,b,w])=>s+w*(lev.get(a+','+b)??H(a,b)),0);
const pts=T.flat().filter(q=>pitD(q[0],q[1])>1&&!(q[0]>2212&&q[0]<2240&&q[1]>1140&&q[1]<1205));
for(let it=0;it<60;it++)for(const q of pts){const t=tri(q[0],q[1]),e=q[2]-.5-val(q[0],q[1]);if(Math.abs(e)<.08)continue;const r=e>0?e-.08:e+.08,f=t.filter(([a,b])=>lev.has(a+','+b)&&!fixed.has(a+','+b)),s=f.reduce((a,c)=>a+c[2]**2,0)||1;for(const[a,b,w]of f)lev.set(a+','+b,lev.get(a+','+b)+.6*r*w/s);}
const err=pts.map(q=>({q,e:q[2]-val(q[0],q[1])}));const hi=err.filter(o=>o.e<.2).sort((a,b)=>a.e-b.e);console.log('ground over bed',hi.length,'of',pts.length,hi.slice(0,25).map(o=>`${o.q[0]|0},${o.q[1]|0}:${o.e.toFixed(2)}`).join(' '));const lo=err.filter(o=>o.e>1.1);console.log('far under',lo.length,lo.slice(0,30).map(o=>`${o.q[0]|0},${o.q[1]|0}:${o.e.toFixed(2)}`).join(' '));
let big=[...lev].map(([k,y])=>{const[x,z]=k.split(',').map(Number);return[k,y,H(x,z)];}).filter(a=>!(Math.abs(a[1]-a[2])<1.5)).length;console.log('changes over 1.5 m',big);
writeFileSync(RAW + 'lev.json',JSON.stringify([...lev]));
