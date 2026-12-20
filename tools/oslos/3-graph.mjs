// Step 3: the tracks as a net, with heights smoothed along them (straight through under bridges), and which of them lie in a cutting.
import {readFileSync,writeFileSync} from 'node:fs';import {RAW} from './ground.mjs';
const d=JSON.parse(readFileSync(RAW + 'near.json')),rh=new Map(JSON.parse(readFileSync(RAW + 'railh.json')).map(e=>[e.id,e.p]));
const g5=new Map(Object.entries(JSON.parse(readFileSync(RAW + 'g5.json'))));
export const G=(x,z)=>g5.get(Math.round(x/5)*5+','+Math.round(z/5)*5);
const V=[],byNode=new Map(),ways=[];
for(const e of d){if(e.t.railway!=='rail'||e.t.tunnel||!rh.has(e.id))continue;const dense=rh.get(e.id),up=!!e.t.bridge||+e.t.layer>0;
 // dense contains the way's own nodes in order
 const ids=[];let k=0;
 for(const p of dense){while(0);const at=k<e.p.length&&Math.hypot(p[0]-e.p[k][0],p[1]-e.p[k][1])<0.02;let id;
  if(at){const nid=e.n?.[k];id=byNode.get(nid);if(id===undefined){id=V.length;V.push({x:p[0],z:p[1],h:p[3],w:up?0:1,nb:[],nid});if(nid!==undefined)byNode.set(nid,id);}else if(up)V[id].w=0;k++;}
  else{id=V.length;V.push({x:p[0],z:p[1],h:p[3],w:up?0:1,nb:[]});}
  if(ids.length&&ids[ids.length-1]!==id){V[id].nb.push(ids[ids.length-1]);V[ids[ids.length-1]].nb.push(id);}
  if(ids[ids.length-1]!==id)ids.push(id);}
 ways.push({id:e.id,t:e.t,ids});}
console.log('ways',ways.length,'verts',V.length,'deg3',V.filter(v=>v.nb.length>2).length,'null',V.filter(v=>v.h==null).length);
// smooth
const tri=[];V.forEach((v,i)=>{for(let a=0;a<v.nb.length;a++)for(let b=a+1;b<v.nb.length;b++){const p=V[v.nb[a]],q=V[v.nb[b]],ux=v.x-p.x,uz=v.z-p.z,wx=q.x-v.x,wz=q.z-v.z,l=Math.hypot(ux,uz),m=Math.hypot(wx,wz);if((ux*wx+uz*wz)/(l*m)>0.9)tri.push([i,v.nb[a],v.nb[b],l,m]);}});
const n=V.length,h=V.map(v=>v.h??4);let w=V.map(v=>v.h==null?0:v.w),y=h.slice();
for(let round=0;round<6;round++){const L=60; // CG on (W + L * S'S) y = W h
 const A=x=>{const r=x.map((v,i)=>v*(w[i]+1e-6));for(const[i,a,b,l,m]of tri){const ca=m/(l+m),cb=l/(l+m),e=x[i]-ca*x[a]-cb*x[b],k=L*(16/(l*m))**1*e;r[i]+=k;r[a]-=ca*k;r[b]-=cb*k;}return r;};
 const rhs=h.map((v,i)=>v*(w[i]+1e-6));let r=A(y).map((v,i)=>rhs[i]-v),p=r.slice(),rs=r.reduce((a,v)=>a+v*v,0);
 for(let it=0;it<4000&&rs>1e-9;it++){const q=A(p),al=rs/p.reduce((a,v,i)=>a+v*q[i],0);for(let i=0;i<n;i++){y[i]+=al*p[i];r[i]-=al*q[i];}const r2=r.reduce((a,v)=>a+v*v,0),be=r2/rs;rs=r2;for(let i=0;i<n;i++)p[i]=r[i]+be*p[i];}
 w=V.map((v,i)=>v.h==null?0:v.w/(1+((h[i]-y[i])/0.25)**2));}
V.forEach((v,i)=>v.y=y[i]);
// pits
V.forEach(v=>{const s=[];for(let a=-12;a<=12;a+=4)for(let b=-12;b<=12;b+=4){const g=G(v.x+a,v.z+b);if(g!==undefined)s.push(g);}s.sort((a,b)=>a-b);v.lev=s[Math.floor(s.length*0.7)]??v.y;v.pit=v.y<v.lev-0.9;});
let mg=0,out=[];for(const t of ways)for(let i=1;i<t.ids.length;i++){const a=V[t.ids[i-1]],b=V[t.ids[i]],l=Math.hypot(a.x-b.x,a.z-b.z);if(l>2){const g=Math.abs(a.y-b.y)/l;mg=Math.max(mg,g);if(g>0.045)out.push([t.id,a.x|0,a.z|0,a.h,+a.y.toFixed(2),+g.toFixed(3)].join(' '));}}
console.log('max grade',mg,out.length,out.slice(0,20));
writeFileSync(RAW + 'graph.json',JSON.stringify({V,ways}));
for(const t of ways){const p=t.ids.filter(i=>V[i].pit);if(p.length)console.log(t.id,t.ids.length,'pit',p.length,p.filter((_,i)=>i%3==0||i==p.length-1).map(i=>`${V[i].x|0},${V[i].z|0}:${V[i].y.toFixed(1)}/${V[i].lev.toFixed(1)}`).join(' '));}
