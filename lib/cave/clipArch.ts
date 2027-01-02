// THE ARCH: a real hole. The cliff's own triangles are cut exactly along the arch's outline; nothing is painted over it. The cliff one walks on and bumps into (shoreWest/index.ts field, topAt) reads the uncut list and does not change.
import type {Part} from '../town/shoreWest/mesh';
import {archU,archV,PLAN} from './cavePlan';
import {ARCH_HULL,CRACK_HULLS,WINDOW_HULL} from './shape';
const WATER=.43;type Line=readonly (readonly [number,number])[];
/** One side of a hole: nu * u + ny * y + nv * v > d is outside it. Outlines in (u, w), clockwise when one looks into the rock, round outward (shape.ts); what they take too much is stone of the lip (hall.ts). */
export type Side=readonly [number,number,number,number];
export const sides=(o_:Line,v0:number,v1:number):Side[]=>{const o:Side[]=[[0,0,-1,-v0],[0,0,1,v1]];for(let i=0;i<o_.length;i++){const a=o_[i],b=o_[(i+1)%o_.length],nu=-(b[1]-a[1]),ny=b[0]-a[0],l=Math.hypot(nu,ny);o.push([nu/l,ny/l,0,(nu*a[0]+ny*(a[1]-WATER))/l]);}return o;};
/** How far into the rock the hole goes; the beach's own sand stays up to the wall, and is taken only where the cave's own floor lies. */
const IN=9,h=PLAN.arch.half,ROCK=[sides(ARCH_HULL,-4,IN),sides(WINDOW_HULL,-4,IN),...CRACK_HULLS.map(c=>sides(c,-4,2.5))],SAND=[sides([[-h,-4],[-h,4],[h,4],[h,-4]],-1,IN)];
/** Triangles less the hole. `row` = numbers per corner (position first); corners are mixed along the cut. Gives each remaining triangle to `out`. */
export function cutHole(tri:readonly number[][],S:readonly Side[],out:(a:number[],b:number[],c:number[])=>void){
 const far=(s:Side,p:number[])=>s[0]*archU(p[0],p[2])+s[1]*p[1]+s[2]*archV(p[0],p[2])-s[3];let inside:number[][]=tri.map(p=>p);const kept:number[][][]=[];
 for(const s of S){const d=inside.map(p=>{const v=far(s,p);return Math.abs(v)<1e-6?0:v;}),a:number[][]=[],b:number[][]=[];for(let i=0;i<inside.length;i++){const j=(i+1)%inside.length,p=inside[i],q=inside[j];if(d[i]>=0)b.push(p);if(d[i]<=0)a.push(p);if(d[i]*d[j]<0){const k=d[i]/(d[i]-d[j]),m=p.map((v,n)=>v+(q[n]-v)*k);a.push(m);b.push(m);}}
  if(!d.some(v=>v<0)){/* never reached the hole: as it was */out(tri[0],tri[1],tri[2]);return false;}if(d.some(v=>v>0))kept.push(b);inside=a;}
 for(const p of kept)for(let i=2;i<p.length;i++)out(p[0],p[i-1],p[i]);return true;}
const W=12;/* pos 3, nor 3, mix 4, shore 1, its number */
let was:readonly Part[]|null=null,now:Part[]=[];
export function cutCliff(parts:readonly Part[]):Part[]{if(parts===was)return now;was=parts;return now=parts.map(p=>p.id==='north'?cutPart(p):p);}
function cutPart(p:Part):Part{const n=p.shore.length,C=PLAN.arch,add:number[][]=[],index:number[]=[],row=(i:number)=>[p.pos[i*3],p.pos[i*3+1],p.pos[i*3+2],p.nor[i*3],p.nor[i*3+1],p.nor[i*3+2],p.mix[i*4],p.mix[i*4+1],p.mix[i*4+2],p.mix[i*4+3],p.shore[i],i];
 const num=(r:number[],own:readonly number[])=>{const k=own.find(i=>i===r[W-1]&&p.pos[i*3]===r[0]&&p.pos[i*3+1]===r[1]&&p.pos[i*3+2]===r[2]);if(k!==undefined)return k;/* the same place cut twice: one corner */for(let i=add.length-1;i>=0;i--)if(add[i]===r)return n+i;add.push(r);return n+add.length-1;};
 for(let t=0;t<p.index.length;t+=3){const ix=[p.index[t],p.index[t+1],p.index[t+2]];if(ix.every(i=>Math.hypot(p.pos[i*3]-C.x,p.pos[i*3+2]-C.z)>24)){index.push(...ix);continue;}const rock=ix.every(i=>p.mix[i*4+3]<-.3);/* one hole after the other, each out of what the last one has left */let left:number[][][]=[ix.map(row)];for(const S of rock?ROCK:SAND){const next:number[][][]=[];for(const q of left)cutHole(q,S,(a,b,c)=>next.push([a,b,c]));left=next;}for(const [a,b,c] of left)index.push(num(a,ix),num(b,ix),num(c,ix));}
 const m=n+add.length;if(m>65535)return p;const grow=(a:Float32Array,w:number,at:number)=>{const o=new Float32Array(m*w);o.set(a);add.forEach((r,i)=>{for(let k=0;k<w;k++)o[(n+i)*w+k]=r[at+k];});return o;},nor=grow(p.nor,3,3);for(let i=n;i<m;i++){const l=Math.hypot(nor[i*3],nor[i*3+1],nor[i*3+2])||1;for(let k=0;k<3;k++)nor[i*3+k]/=l;}
 return {id:p.id,pos:grow(p.pos,3,0),nor,mix:grow(p.mix,4,6),shore:grow(p.shore,1,10),index:Uint16Array.from(index)};}
