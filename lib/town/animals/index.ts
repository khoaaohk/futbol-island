/**
 * Live animals instead of the still ones (Dec 30 2026, owner: "these birds in the plaza don't move, any animals added should move", "if not, remove them").
 *  - `cut` folds the triangles of the still ones as a ready-made piece is read (their boxes: cuts.data.ts, written by scripts/animals/places.cjs).
 *  - `animals` fetches the live ones (live.ts) once the island stands: that piece reads the island's own modules, which must not be read before the switches of the
 *    game's start are set; this file is, so it imports none of them.
 */
import * as T from 'three';
import type {AnimalFrame,AnimalOptions} from './life';
import {CUTS} from './cuts.data';
import {shore} from '../shoreAll/gate';
/** Folded triangles so far (probe). */
export const CUT={n:0};
/** The boxes where the still ones are now: with the raised town (?shore=1) every piece comes raised, from its bake or from the build, so each box goes up by the ground under it. */
let risen:readonly (readonly number[])[]|null=null,risenBy:unknown=null;
export function cutsNow(){const S=shore();if(!S)return CUTS;if(risenBy!==S||!risen){risenBy=S;risen=CUTS.map(c=>{const u=S.townLift(c[0],c[2]);return u?[c[0],c[1]+u,c[2],c[3]+u,c[4],c[5],c[6]&&c[6]+u]:c;});}return risen;}
/** All three corners in the box of one still animal, and one of them above what lies flat on the ground there: folded to a point. */
export function cut(g:T.BufferGeometry,box:readonly number[]|{center:T.Vector3;radius:number}|null){if(!box)return 0;const P=g.getAttribute('position') as T.BufferAttribute|undefined;if(!P)return 0;let b:readonly number[];if('center' in box){const {x,y,z}=box.center,r=box.radius;b=[x-r,y-r,z-r,x+r,y+r,z+r];}else b=box;
 const near=cutsNow().filter(c=>b[3]>c[0]-c[4]&&b[0]<c[0]+c[4]&&b[5]>c[2]-c[4]&&b[2]<c[2]+c[4]&&b[4]>c[1]-.05&&b[1]<c[1]+c[5]);if(!near.length)return 0;
 const h=!!(P as {isFloat16BufferAttribute?:boolean}).isFloat16BufferAttribute,rd=(v:number)=>h?T.DataUtils.fromHalfFloat(v):v,I=g.index,n=I?I.count:P.count,at=(t:number)=>I?I.getX(t):t;let out=0;
 for(let t=0;t+2<n;t+=3){const k=[at(t),at(t+1),at(t+2)];if(k[0]===k[1])continue;const x=k.map(v=>rd(P.getX(v))),y=k.map(v=>rd(P.getY(v))),z=k.map(v=>rd(P.getZ(v)));
  const hi=Math.max(...y),lo=Math.min(...y),tiny=Math.max(...x)-Math.min(...x)<.04&&Math.max(...z)-Math.min(...z)<.04;
  for(const c of near){if(c[6]){/* a starfish: ten triangles round its middle */if(!k.some((_,i)=>Math.abs(x[i]-c[0])<.012&&Math.abs(z[i]-c[2])<.012&&Math.abs(y[i]-c[6])<.008))continue;}
   else if(hi<c[3]&&!tiny||hi>c[1]+c[5]||lo<c[1]-.05||x.some(v=>Math.abs(v-c[0])>c[4])||z.some(v=>Math.abs(v-c[2])>c[4]))continue;
   out++;if(I){I.setX(t+1,k[0]);I.setX(t+2,k[0]);}else for(const v of [k[1],k[2]])P.setXYZ(v,P.getX(k[0]),P.getY(k[0]),P.getZ(k[0]));break;}}
 CUT.n+=out;return out;}
/** The beach finds that are animals (graphics/beachFinds.ts draws all finds as one piece): they stay where the find is and move there, in the shader.
 *  A shore crab goes a hand's breadth to and fro sideways, stops, lifts a claw; a hermit crab creeps on and draws in; a starfish curls its arms one after the other; an urchin's spines feel about. */
export const FINDS={value:0};const KIND:Record<string,number>={crab:1,hermit:2,starfish:3,urchin:4};
export function findsLife(g:T.BufferGeometry,l:readonly (number|string)[]){const n=g.getAttribute('position').count,a=new Float32Array(n*4),b=new Float32Array(n*3);let at=0;for(let i=0;i<l.length;i+=7){const k=KIND[l[i+2] as string]??0,c=l[i+5] as number;for(let j=at;j<at+c;j++){a.set([l[i] as number,l[i+1] as number,k,(i*.618)%1*40],j*4);b.set([l[i+3] as number,l[i+4] as number,l[i+6] as number],j*3);}at+=c;}g.setAttribute('aLife',new T.BufferAttribute(a,4));g.setAttribute('aWay',new T.BufferAttribute(b,3));}
export function findsMaterial(m:T.Material){m.onBeforeCompile=s=>{s.uniforms.uFinds=FINDS;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aLife;attribute vec3 aWay;uniform float uFinds;').replace('#include <begin_vertex>',`#include <begin_vertex>
if(aLife.z>.5){float t=uFinds+aLife.w,s2=dot(aWay.xy,aWay.xy);vec2 d=transformed.xz-aLife.xy;/* its own frame, x ahead */vec2 l=vec2(d.x*aWay.x+d.y*aWay.y,d.y*aWay.x-d.x*aWay.y)/s2;float h=transformed.y-aWay.z;
 if(aLife.z<1.5){float c=mod(t,7.),go=smoothstep(0.,1.1,c)-smoothstep(3.4,4.5,c),mv=step(c,1.1)+step(3.4,c)*step(c,4.5);l.y+=(go-.5)*.17;h+=mv*abs(sin(t*17.+l.x*30.))*.012;float claw=step(.12,l.x)*step(.10,h);float w=smoothstep(1.6,2.,c)-smoothstep(2.8,3.2,c);h+=claw*w*(.10+.03*sin(t*11.))*step(0.,l.y-(go-.5)*.17);}
 else if(aLife.z<2.5){float c=mod(t,11.),go=smoothstep(0.,2.6,c)-smoothstep(5.5,8.2,c),in_=smoothstep(8.6,8.9,c)-smoothstep(10.2,10.8,c),mv=step(c,2.6)+step(5.5,c)*step(c,8.2);float legs=smoothstep(.10,.2,l.x);l.x-=legs*in_*.13;l.x+=(go-.5)*.15;h+=mv*sin(t*9.+l.y*9.)*.008*(1.+legs);}
 else if(aLife.z<3.5){float r=length(l),a=atan(l.y,l.x)/1.2566,k=floor(a+.5),up=max(0.,sin(t*.8+k*1.7));h+=r*r*.75*up;l*=1.-.06*up*r*3.;float b=.10*sin(t*.5+k*2.1)*r;l=vec2(l.x-l.y*b*2.,l.y+l.x*b*2.);}
 else{float r=max(0.,length(vec3(l,h/1.7-.12))-.15);l+=vec2(sin(t*1.3+l.y*22.),cos(t*1.1+l.x*22.))*r*.28;}
 transformed.xz=aLife.xy+vec2(l.x*aWay.x-l.y*aWay.y,l.x*aWay.y+l.y*aWay.x);transformed.y=h+aWay.z;}`);};m.customProgramCacheKey=()=>'beach-finds-alive';}
export function animals(scene:T.Object3D,o:AnimalOptions={}){let A:ReturnType<typeof import('./live')['startAnimals']>|null=null,gone=false,wait=0,busy=false;
 const get=()=>{busy=true;import('./live').then(m=>{busy=false;if(!gone)A=m.startAnimals(scene,o);},()=>{busy=false;wait=20;});};get();
 return {get pool(){return A;},update(f:AnimalFrame){FINDS.value=(FINDS.value+f.dt*(f.reduced?.35:f.night?.6:1))%3080;if(A)A.update(f);else if(!busy&&(wait-=f.dt)<=0)get();},dispose(){gone=true;A?.dispose();A=null;}};}
