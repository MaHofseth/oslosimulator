// Step 3: the land on a grid of 5 m, as it was measured but with the cuttings filled in and the streets on top at their own heights, into survey.ts.
// At the end it prints how far the floor of each cutting lies below the land at its edges (and in its middle, where it has a roof).
import {readFileSync,writeFileSync} from 'node:fs';import {createServer} from 'vite';
const RAW='data/raw/sinsen/',SURVEY='src/world/areas/sinsen/survey.ts';
// The game's own code is TypeScript: vite reads it.
const game=await createServer({configFile:false,logLevel:'error',appType:'custom',cacheDir:'data/raw/sinsen/vite',server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
const D=JSON.parse(readFileSync(RAW + 'dtm1.json')),L=JSON.parse(readFileSync(RAW + 'ways.json')),O=JSON.parse(readFileSync(RAW + 'osm.json'));
const X0=2990,Z0=-2430,S=5,NX=61,NZ=91;
const at=(x,z)=>{const fx=Math.max(0,Math.min(D.NX-1.001,(x-D.X0)/D.S)),fz=Math.max(0,Math.min(D.NZ-1.001,(z-D.Z0)/D.S)),i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,k=j*D.NX+i;return (D.h[k]*(1-u)+D.h[k+1]*u)*(1-v)+(D.h[k+D.NX]*(1-u)+D.h[k+D.NX+1]*u)*v;};
const seg=(p,x,z)=>{let b=1e9,r;let s=0;for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],ux=c[0]-a[0],uz=c[1]-a[1],l=Math.hypot(ux,uz)||1,t=Math.max(0,Math.min(1,((x-a[0])*ux+(z-a[1])*uz)/l/l)),d=Math.hypot(x-a[0]-ux*t,z-a[1]-uz*t);if(d<b){b=d;r={d,s:s+l*t,y:a[2]===undefined?0:a[2]+(c[2]-a[2])*t};}s+=l;}return r;};
const {CUTS}=await game.ssrLoadModule('/src/world/areas/sinsen/cuts.ts'),cuts=CUTS.map(({plan:c})=>({name:c.name,line:c.line,half:c.kind==='tram'?5:c.half[0],clear:c.clear,covered:c.covered}));
const near=(c,f)=>c.name!=='Tram'||f.s<c.covered[1][1]+6; // north of the second tunnel the land is as it was measured
const deckIds=new Set(O.filter(w=>w.tags?.bridge).map(w=>w.id)),tun=new Set(O.filter(w=>w.tags?.tunnel).map(w=>w.id));
const flat=113.3,ring=new Set([108467007,108652780,108652792,102296659]);
const low=new Set([9702041,880744816,70287955]); // Ring 3
const tops=[];
for(const l of L){const w=O.find(q=>q.id===l.id);if(!w||deckIds.has(l.id)||tun.has(l.id)||!/trunk|tertiary|residential|cycleway|footway/.test(w.tags.highway))continue;
 if([5658033,311606479,60319985,8135299,4550141,240384034,118352937,311606484,311606485,1565898262,122868343].includes(l.id))continue;
 let p=l.p;if(ring.has(l.id)||w.tags.junction==='roundabout'){tops.push({id:l.id,w:5,p:p.map(q=>[q[0],q[1],flat])});continue;}
 let good=p.map(q=>Math.abs(q[3]-q[4])<0.25);
 const end=(i)=>{if(!good[i]&&/trunk/.test(w.tags.highway)&&p[i][4]-p[i][3]<6){p[i]=[p[i][0],p[i][1],p[i][2],p[i][4],p[i][4]];good[i]=true;}};end(0);end(p.length-1);
 if(l.id===102296665){p[0][3]=117.3;good[0]=true;good[1]=false;good[2]=false;}if(l.id===4338880){const n=p.length;p[n-1][3]=117.3;good[n-1]=true;for(let k=n-5;k<n-1;k++)good[k]=false;}
 if(l.id===311606467||l.id===70287959){p=p.map(q=>q[1]>-2463?[q[0],q[1],q[2],112.2+(-2414-q[1])*0.008,0]:q);good=p.map((q,i)=>good[i]||q[1]>-2463);}
 const idx=p.map((_,i)=>i).filter(i=>good[i]);if(idx.length<2)continue;
 const prof=p.map((q,i)=>{if(good[i])return [q[0],q[1],q[3]];const a=[...idx].reverse().find(k=>k<i),b=idx.find(k=>k>i);if(a===undefined)return[q[0],q[1],p[b][3]];if(b===undefined)return[q[0],q[1],p[a][3]];const t=(q[2]-p[a][2])/(p[b][2]-p[a][2]);return[q[0],q[1],p[a][3]+(p[b][3]-p[a][3])*t];});
 let q=prof;if(low.has(l.id))q=prof.filter(([x,z])=>z<-2196||z>-2062);
 const runs=[];for(const a of q){const r=runs.at(-1);if(r&&Math.hypot(r.at(-1)[0]-a[0],r.at(-1)[1]-a[1])<12)r.push(a);else runs.push([a]);}
 for(const r of runs)if(r.length>1)tops.push({id:l.id,w:/cycle|foot/.test(w.tags.highway)?1.5:5,p:r});}
const net=JSON.parse(readFileSync('public/map/network.json'));
const rails=net.edges.filter(e=>!e.bridge&&!e.tunnel&&e.p.some((v,i)=>i%2===0&&v>X0&&v<X0+300&&e.p[i+1]>Z0&&e.p[i+1]<Z0+450)).map(e=>e.y.map((y,i)=>[e.p[i*2],e.p[i*2+1],y-0.03]));
const N=NX*NZ,h=new Float64Array(N),fix=new Float64Array(N),hole=new Uint8Array(N);
for(let j=0,k=0;j<NZ;j++)for(let i=0;i<NX;i++,k++){const x=X0+i*S,z=Z0+j*S;h[k]=at(x,z);
 for(const c of cuts){const f=seg(c.line,x,z);if(f.d<c.half+3&&near(c,f))hole[k]=1;}
 let best=1e9,y;if(!cuts.some(c=>{const f=seg(c.line,x,z);return f.d<c.half+6&&near(c,f)&&!(c.name==='Tram'&&f.d>c.half&&f.s>c.covered[1][1]-1);}))for(const r of rails){const f=seg(r,x,z);if(f.d<5.5&&f.d/30<best){best=f.d<3.4?0:f.d/9;y=f.y;if(f.d<3.4)break;}}for(const t of tops){const f=seg(t.p,x,z);if(f.d<t.w+(t.w>2?2:1)&&f.d/t.w<best){best=f.d/t.w;y=f.y;}}
 if(y!==undefined){h[k]=y;hole[k]=0;fix[k]=1;}}
for(let j=0,k=0;j<NZ;j++)for(let i=0;i<NX;i++,k++){const x=X0+i*S,z=Z0+j*S;for(const c of cuts)for(const [a,b] of c.covered){const f=seg(c.line,x,z);if(f.d<c.half+5.5&&f.s>a-6&&f.s<b+6){const least=f.y+c.clear+0.4;if(h[k]<least||hole[k]){h[k]=hole[k]?least:Math.max(least,h[k]);hole[k]=0;}}}}
const {Deck}=await game.ssrLoadModule('/src/world/decks.ts'),{SINSEN}=await game.ssrLoadModule('/src/world/areas/sinsen/plan.ts');
const ds=SINSEN.map(p=>new Deck(p));
// Where a cutting comes out, the land lies as high as its floor: from 3 m before the end to 7 m beyond it.
const ends=CUTS.flatMap(c=>[[c.deck.at(0),-1],[c.deck.at(c.deck.length),1]].slice(0,c.plan.kind==='tram'?1:2).map(([q,w])=>({q,w,tram:c.plan.kind==='tram'})));
for(let j=0,k=0;j<NZ;j++)for(let i=0;i<NX;i++,k++)for(const {q,w,tram} of ends){if(!tram&&rails.some(r=>seg(r,X0+i*S,Z0+j*S).d<3.6))continue;const ex=X0+i*S-q.x,ez=Z0+j*S-q.z,a=(ex*q.dx+ez*q.dz)*w,o=ez*q.dx-ex*q.dz;if(a>-3&&a<7&&o>-q.l-3.5&&o<q.r+3.5){h[k]=q.y;hole[k]=0;}}
const under=()=>{for(let j=0,k=0;j<NZ;j++)for(let i=0;i<NX;i++,k++)for(const d of ds){const f=d.find(X0+i*S,Z0+j*S,d.plan.foot?4:1.5);if(f&&f.s>2&&f.s<d.length-2&&h[k]>f.y-0.12)h[k]=f.y-0.12;}};
for(let r=0;r<400;r++)for(let k=0;k<N;k++)if(hole[k]){const i=k%NX,n=[];if(i)n.push(h[k-1]);if(i<NX-1)n.push(h[k+1]);if(k>=NX)n.push(h[k-NX]);if(k<N-NX)n.push(h[k+NX]);h[k]=n.reduce((a,b)=>a+b)/n.length;}
under();
// Ring 3 comes off its viaduct without a mound: at most 5 in 100 up from the end of it.
{const d=ds.find(d=>d.plan.name.startsWith('Ring 3 over')),q=d.at(0);for(let j=0,k=0;j<NZ;j++)for(let i=0;i<NX;i++,k++){const ex=X0+i*S-q.x,ez=Z0+j*S-q.z,t=-(ex*q.dx+ez*q.dz),o=ez*q.dx-ex*q.dz;if(t>-3&&t<22&&o>-q.l-1.5&&o<q.r+1.5)h[k]=Math.min(h[k],t<0.5?q.y-0.15:q.y+(t-2)*0.05);}}
const rows=[];for(let j=0;j<NZ;j++)rows.push([...h].slice(j*NX,(j+1)*NX).map(v=>Math.round(v*100)-10000).join(' '));
const old=readFileSync(SURVEY,'utf8');writeFileSync(SURVEY,old.slice(0,old.indexOf('`\n')+2)+rows.join('\n')+'\n`;\n');
console.log('tops',tops.length,'holes',hole.reduce((a,b)=>a+b),'min',Math.min(...h).toFixed(1),'max',Math.max(...h).toFixed(1));
// how far each cut's floor lies below the land at its edges
for(const c of cuts){let s=0,o=[];const T=(x,z)=>{const fx=(x-X0)/S,fz=(z-Z0)/S,i=Math.floor(fx),j=Math.floor(fz),u=fx-i,v=fz-j,k=j*NX+i;return (h[k]*(1-u)+h[k+1]*u)*(1-v)+(h[k+NX]*(1-u)+h[k+NX+1]*u)*v;};
 c.line.forEach((p,i)=>{const a=c.line[Math.max(0,i-1)],b=c.line[Math.min(c.line.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;if(i)s+=Math.hypot(p[0]-c.line[i-1][0],p[1]-c.line[i-1][1]);const cov=c.covered.some(([a,b])=>s>=a&&s<=b);o.push(`${s.toFixed(0)}${cov?'T':''}:${(T(p[0]+dz*c.half,p[1]-dx*c.half)-p[2]).toFixed(1)}/${cov?(T(p[0],p[1])-p[2]).toFixed(1)+'/':''}${(T(p[0]-dz*c.half,p[1]+dx*c.half)-p[2]).toFixed(1)}`);});console.log(c.name,o.join(' '));}
