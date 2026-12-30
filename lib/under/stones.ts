/**
 * What every landmark under the sea is made with (landmarks.ts, habitatMarks.ts): a tube of grown stone that stands in the sand on a soft foot, and what a finished one hands over.
 */
import * as T from 'three';
import {FOOT,Shape,rgb,type V3} from './shapes';
import {frame,type Solid} from './wrecks';
import type {Mark} from './seaPlaces';
import {ORIGIN} from './stretch';
export type Floor=(x:number,z:number)=>number;
/** One bent of a trestle (trestle.ts): where it stands, and which corners of the model it is in full and plain [from, to]. */
export type Bent={x:number;z:number;near:[number,number];far:[number,number]};
export type Built={shape:Shape;/** A row of bents: each is drawn in full, plain or not at all by how far off it is (its sand is in it already). */bents?:Bent[];solids:Solid[];/** Round solid things: x, y, z, r, 0. */round:number[];/** Lamps: x, y, z, colour. */lights:[number,number,number,string][];/** Goals with a net. */nets:T.Matrix4[];/** Sunlight through a hole (shafts.ts): x, y of the sand, z, radius, height. */beams:[number,number,number,number,number][];/** A lamp's round light on the sand: x, y, z; its colour and how fast it falls off (none given = a floodlight's: warm white, four metres). */pool?:V3;poolLight?:readonly [number,number,number,number];/** Mouths that smoke (motes.ts). */smoke?:V3[]};
export type Steps=Generator<void,Built>;
export const ROCK=rgb('#7b7fa8'),ROCK2=rgb('#8f8bb0');
export const wave=(x:number,y:number,z:number)=>Math.sin(x*.9+z*.4)*.45+Math.sin(y*1.1+x*.5+1.3)*.35+Math.sin(z*1.3-y*.7+2.1)*.35;
/** Uneven like grown stone: every corner moves by where it stands, so seams stay shut. */
export const rough=(s:Shape,from:number,a:number)=>{for(let i=from*3;i<s.pos.length;i+=3){const x=s.pos[i],y=s.pos[i+1],z=s.pos[i+2];s.pos[i]+=a*wave(x,y,z);s.pos[i+1]+=a*.6*wave(z+5,x,y);s.pos[i+2]+=a*wave(y+9,z,x);}};
export const none=():Built=>({shape:new Shape(),solids:[],round:[],lights:[],nets:[],beams:[]});
export const stone={c:ROCK,tip:[0,.10] as [number,number],pat:.30,ps:.5,ao:[.85,1] as [number,number]};
/** Where stone meets the floor it spreads into a soft foot: corners near the sand move out from the middle of their stone (`mid` = its x, z), a little shade above them. */
export const settle=(s:Shape,from:number,to:number,floor:Floor,x0:number,z0:number,r:number)=>{const k=Math.min(1,r/1.2),F=1.15*k;for(let i=from;i<to;i++){const x=s.pos[i*3],z=s.pos[i*3+2],h=s.pos[i*3+1]-floor(x,z);if(h>FOOT)continue;s.m[i*4+3]=Math.max(0,Math.min(1,1-h/FOOT));s.m[i*4+2]*=.74+.26*Math.max(0,Math.min(1,h/1.1));const t=Math.min(1.35,1-h/F);if(t<=0)continue;const dx=x-x0,dz=z-z0,l=Math.hypot(dx,dz);if(l<.05)continue;const o=.55*k*t*t;s.pos[i*3]+=dx/l*o;s.pos[i*3+2]+=dz/l*o;}};
/** A broad foot on falling ground: whatever of it stands less than `h` over the height `g` hangs down to the ground below it, the lowest ring all the way. */
export const drape=(s:Shape,from:number,to:number,floor:Floor,g:number,h:number)=>{for(let i=from;i<to;i++){const y=s.pos[i*3+1],k=Math.max(0,Math.min(1,(g+h-y)/(h+.4)));if(!k)continue;const over=y-floor(s.pos[i*3],s.pos[i*3+2])+.5;if(over>0)s.pos[i*3+1]-=over*k*k*(3-2*k);}};
/** A tube of rock in the world, and the round things that keep you out of it. Its rings stand close where it bends and where it meets the floor, wide where it
 *  runs straight, and none lie deep in the sand: a round outline where the eye is, for the same triangles. */
export function bone(b:Built,M:T.Matrix4,floor:Floor,pts:V3[],r:number[],round=16,c=ROCK,wild=.55){
 /* near you round against the light: a ring every metre or less and wherever it bends by seven degrees; the copy for afar has a third of the corners */const far=Shape.cut<1,seg=far?Math.max(8,Math.round(round*.72)):Math.round(round*1.06),R1=far?1.6:.70,B1=far?.30:.12;
 const n=pts.length-1,N=8,v=new T.Vector3(),d=new T.Vector3(),was=new T.Vector3(),cr=(a:number,q:number,e:number,d:number,t:number)=>.5*(2*q+(e-a)*t+(2*a-5*q+4*e-d)*t*t+(3*q-a-3*e+d)*t*t*t);
 // the soft curve through the points, looked at eight times between two of them: `out` = it can be seen there (not deep in the sand), `cost` = how much of a ring's distance that step uses up
 const line=Array.from({length:n*N+1},(_,k)=>{const i=Math.min(n-1,Math.floor(k/N)),t=(k-i*N)/N,a=pts[Math.max(0,i-1)],e=pts[Math.min(n,i+2)];return{p:[0,1,2].map(j=>cr(a[j],pts[i][j],pts[i+1][j],e[j],t)) as V3,r:r[i]+(r[i+1]-r[i])*t,x:0,z:0,out:true,cost:0};});
 line.forEach((q,k)=>{const a=line[Math.max(0,k-1)].p,e=line[Math.min(n*N,k+1)].p;d.set(e[0]-a[0],e[1]-a[1],e[2]-a[2]).normalize();v.set(...q.p).applyMatrix4(M);q.x=v.x;q.z=v.z;const h=v.y-floor(v.x,v.z);q.out=h>-.6-q.r*Math.hypot(d.x,d.z);
  if(k){const w=line[k-1].p,near=Math.max(0,Math.min(1,(1.7-Math.abs(h-.3))/.6)),wide=Math.max(.7,Math.min(1.25,q.r*.72));q.cost=Math.max(Math.hypot(q.p[0]-w[0],q.p[1]-w[1],q.p[2]-w[2])/((wide+(.42-wide)*near)*R1),Math.acos(Math.max(-1,Math.min(1,d.dot(was))))/B1);}was.copy(d);});
 let due=1;const rings=line.filter((q,k)=>{if(!q.out&&!line[k-1]?.out&&!line[k+1]?.out)return false;due+=q.cost;if(due<1&&q.out&&k<n*N)return false;due=0;return true;});
 if(rings.length>1){const s=new Shape();s.tube(rings.map(q=>q.p),rings.map(q=>q.r),seg,{...stone,c},{ball:line[n*N].out,own:true});rough(s,0,wild);for(let i=0;i<s.pos.length;i+=3){v.set(s.pos[i],s.pos[i+1],s.pos[i+2]).applyMatrix4(M);s.pos[i]=v.x;s.pos[i+1]=v.y;s.pos[i+2]=v.z;}
  rings.forEach((q,j)=>settle(s,j*(seg+1),j===rings.length-1?s.n:(j+1)*(seg+1),floor,q.x,q.z,q.r));b.shape.add(s);}
 for(let i=0;i<pts.length-1;i++){const L=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1],pts[i+1][2]-pts[i][2]),n=Math.max(1,Math.ceil(L/1.6));for(let k=0;k<n;k++){const t=k/n;v.set(pts[i][0]+(pts[i+1][0]-pts[i][0])*t,pts[i][1]+(pts[i+1][1]-pts[i][1])*t,pts[i][2]+(pts[i+1][2]-pts[i][2])*t).applyMatrix4(M);b.round.push(v.x,v.y,v.z,r[i]+(r[i+1]-r[i])*t+.15,0);}}}
export const standing=(m:Mark,floor:Floor)=>{const x=m.x-ORIGIN.x,z=m.z-ORIGIN.z;return frame(x,floor(x,z)+(m.up??0),z,m.yaw,m.pitch??0,m.roll??0);};
