// Step 5: the platforms as cross-sections, 0.76 m over their tracks.
import {readFileSync,writeFileSync} from 'node:fs';import {RAW} from './ground.mjs';
const d=JSON.parse(readFileSync(RAW + 'near.json')),{T,S,P}=JSON.parse(readFileSync(RAW + 'bake2.json')),M=JSON.parse(readFileSync(RAW + 'mouths.json')),E=JSON.parse(readFileSync(RAW + 'ends.json')),L=new Map(JSON.parse(readFileSync(RAW + 'lev.json')));
const C=10,grid=new Map();T.forEach((p,t)=>{for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],s=[a,b,t];for(let x=Math.floor((Math.min(a[0],b[0])-1)/C);x<=Math.floor((Math.max(a[0],b[0])+1)/C);x++)for(let z=Math.floor((Math.min(a[1],b[1])-1)/C);z<=Math.floor((Math.max(a[1],b[1])+1)/C);z++){const k=x+','+z;(grid.get(k)??grid.set(k,[]).get(k)).push(s);}}});
const near=(x,z,R)=>{let b;const seen=new Set();for(let a=Math.floor((x-R)/C);a<=Math.floor((x+R)/C);a++)for(let c=Math.floor((z-R)/C);c<=Math.floor((z+R)/C);c++)for(const s of grid.get(a+','+c)??[]){const[p,q]=s,ux=q[0]-p[0],uz=q[1]-p[1],u=Math.max(0,Math.min(1,((x-p[0])*ux+(z-p[1])*uz)/(ux*ux+uz*uz||1))),D=Math.hypot(p[0]+ux*u-x,p[1]+uz*u-z);if(D<=R&&(!b||D<b.d))b={d:D,y:p[2]+(q[2]-p[2])*u};}return b;};
// platforms
const A=[.9064,.4224];const plats=[];
for(const e of d){if(e.t.railway!=='platform'||e.k!=='r'&&!(e.k==='w'&&e.t.ref))continue;if(!(e.p[0][0]>1400&&e.p[0][0]<1950))continue;const U=p=>p[0]*A[0]+p[1]*A[1],W=p=>-p[0]*A[1]+p[1]*A[0];const us=e.p.map(U),u0=Math.min(...us),u1=Math.max(...us);
 const cut=u=>{const w=[];for(let i=0;i<e.p.length;i++){const a=e.p[i],b=e.p[(i+1)%e.p.length],ua=U(a),ub=U(b);if((ua<=u)!==(ub<=u))w.push(W(a)+(W(b)-W(a))*(u-ua)/(ub-ua));}return w.sort((a,b)=>a-b);};
 const n=Math.ceil((u1-u0-1)/12),sec=[];for(let i=0;i<=n;i++){const u=u0+.4+(u1-u0-.8)*i/n,w=cut(u);if(w.length<2)continue;const pt=v=>[u*A[0]-v*A[1],u*A[1]+v*A[0]],l=pt(w[0]),r=pt(w[w.length-1]),m=pt((w[0]+w[w.length-1])/2),k=near(m[0],m[1],14)??near(l[0],l[1],20);sec.push([l[0],l[1],r[0],r[1],k?k.y+.76:undefined,w.length]);}
 const ys=sec.map(s=>s[4]).filter(v=>v!==undefined);sec.forEach((s,i)=>{if(s[4]===undefined)s[4]=ys[ys.length-1];});
 for(let it=0;it<3;it++)for(let i=1;i<sec.length-1;i++)sec[i][4]=(sec[i-1][4]+2*sec[i][4]+sec[i+1][4])/4;
 // gap to rails
 let g=9;for(const s of sec){for(const[a,b]of[[s[0],s[1]],[s[2],s[3]]]){const k=near(a,b,3);if(k)g=Math.min(g,k.d);}}
 plats.push({id:e.id,ref:e.t.ref,sec,holes:(e.h??[]).map(h=>h.map(p=>p.map(v=>+v.toFixed(1))))});
 if(sec.length<3||sec[0][4]===undefined){plats.pop();console.log("skip",e.k,e.id,e.t.ref,e.p.length);continue;}
 console.log(e.k,e.id,e.t.ref,'sections',sec.length,'len',(u1-u0).toFixed(0),'w',sec.map(s=>Math.hypot(s[2]-s[0],s[3]-s[1]).toFixed(1)).join(' '),'y',sec[0][4].toFixed(2),sec[sec.length-1][4].toFixed(2),'minrail',g.toFixed(2),'holes',e.h?.length,'multi',sec.filter(s=>s[5]>2).length);}
writeFileSync(RAW + 'plats.json',JSON.stringify(plats));
