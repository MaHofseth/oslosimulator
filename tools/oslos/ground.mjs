// The map as it was built last, and the height of its land at a place. Shared by the steps in this folder.
import { existsSync, readFileSync } from 'node:fs';
export const RAW = 'data/raw/oslos/', SURVEY = 'src/world/areas/oslos/survey.ts';
const D = 'public/map/', net = JSON.parse(readFileSync(D + 'network.json', 'utf8'));
const C={};
export const H=(x,z)=>{const i=Math.floor(x/500),j=Math.floor(z/500),k=i+'_'+j; if(!(k in C)) C[k]=existsSync(D+`chunks/${k}.json`)?JSON.parse(readFileSync(D+`chunks/${k}.json`)):null; const c=C[k]; if(!c) return NaN; const n=c.terrain.n,fx=(x-i*500)/500*n,fz=(z-j*500)/500*n,a=Math.min(n-1,fx|0),b=Math.min(n-1,fz|0),u=fx-a,v=fz-b,h=c.terrain.h,q=b*(n+1)+a; return ((h[q]*(1-u)+h[q+1]*u)*(1-v)+(h[q+n+1]*(1-u)+h[q+n+2]*u)*v)/100;};
export { net };
