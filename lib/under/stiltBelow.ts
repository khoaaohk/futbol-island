/**
 * NANDO'S HOUSE, SEEN FROM THE DEEP SEA'S SIDE (lib/town/stilt; ?shore=1, owner, Dec 31 2026: "should be able to swim below the home since it's on wood poles"): the same poles in the same places, the
 * ends of the ladders and of the loose plank, the bottoms of the three boats, a rope and the boot in the sand. What stands over the water line the ceiling hides (afloat.ts). Local metres.
 */
import {BOATS,POSTS,RAMPS,rampY} from '../town/stilt/plan';
import {STILT_AT} from '../town/stilt/door';
import {ORIGIN} from './stretch';
import {rgb,type Shape,type V3} from './shapes';
import {none,type Floor,type Steps} from './stones';
import {boxSolid,frame} from './wrecks';
import {rocksBelow} from './rocksBelow';
import type {Matrix4} from 'three';
type Hull=(o:Shape,M:Matrix4,x0:number,x1:number,half:(x:number)=>number,lines:readonly (readonly [number,number,V3])[],keel:V3)=>void;
const WET=.43,WOOD=rgb('#7a6350'),GREEN=rgb('#5f8a6a'),SHELL=rgb('#d8cdb8'),PALE=rgb('#b8a184');
export const STILT_SPOT={x:STILT_AT.x,z:STILT_AT.z,r:25} as const;
export function* stiltBelow(floor:Floor,hull:Hull):Steps{const b=none(),o=b.shape,X=STILT_AT.x-ORIGIN.x,Z=STILT_AT.z-ORIGIN.z,posts:[number,number,number,number,number,number,number][]=[];let n=0;
 for(const p of POSTS){const x=X+p.u,z=Z+p.v,g=floor(x,z),y=Math.min(.55,p.top+WET),r=p.r*1.05;/* one pole from the sand through the water line: thick soft weed at its foot, then a band where weed, shells and bare wood run into each other, wood in the light, a little wet and dark at the line; the underside of the water shows it going on (stiltOver.ts) */const q=o.n,top=Math.min(.02,y),H=top-g,ys=[g-.25,g+H*.16,g+H*.32,g+H*.48,g+H*.66,top];o.tube(ys.map(h=>[x,h,z] as V3),ys.map((_,k)=>r*[1.35,1.24,1.13,1.06,1.02,1][k]),6,{c:WOOD,ao:[.92,1],pat:-.2,ps:1},{own:true,open:true});
  for(let k=q;k<o.n;k++){const h=(o.pos[k*3+1]-g)/H+.13*Math.sin(Math.atan2(o.pos[k*3+2]-z,o.pos[k*3]-x)*2+p.u*3)+.07*Math.sin(p.v*5),s=(a:number,b:number)=>{const t=Math.max(0,Math.min(1,(h-a)/(b-a)));return t*t*(3-2*t);},w=1-s(.14,.62),e=.42*s(.22,.42)*(1-s(.5,.78)),d=1-.22*s(.86,1);for(let c=0;c<3;c++){const b=WOOD[c]+(GREEN[c]*.86-WOOD[c])*w;o.col[k*3+c]=(b+(SHELL[c]*.82-b)*e)*d;}}posts.push([p.u,g-.2,p.v,p.u,.6,p.v,r]);if(++n%8===0)yield;}
 for(const q of RAMPS){if(!q.wet)continue;const U=q.axis==='u',m=U?(q.r[2]+q.r[3])/2:(q.r[0]+q.r[1])/2,h=(U?q.r[3]-q.r[2]:q.r[1]-q.r[0])/2-.15,t0=U?q.r[0]:q.r[2],t1=U?q.r[1]:q.r[3],at=(t:number,e:number):V3=>{const u=U?t:m+e*h,v=U?m+e*h:t;return[X+u,rampY(q,u,v)+WET-.05,Z+v];};
  for(const e of [-1,1])o.tube([at(t0,e),at(t1,e)],[.05,.05],4,{c:PALE,ao:[.9,1]},{own:true});for(let k=0;k<6;k++){const t=t0+(t1-t0)*(k+.5)/6;o.tube([at(t,-1),at(t,1)],[.04,.04],4,{c:PALE,ao:[.9,.9]},{own:true});}}yield;
 const paint={motor:[rgb('#eef0ea'),rgb('#2f8f8a')],long:[rgb('#e0a13a'),rgb('#a8623a')],dinghy:[rgb('#3fa89a'),rgb('#2f7f7a')]} as const;
 for(const q of BOATS){const h=q.len/2,M=frame(X+q.u,0,Z+q.v,q.yaw-Math.PI/2,0,0),[c,d]=paint[q.id];hull(o,M,-h,h,u=>q.beam/2*(1-(u>0?.8*Math.pow(u/h,2.2):.2*u*u/h/h)),[[.40,1,c],[.08,.96,c],[-.12,.72,d],[-.24,0,d]],d);b.solids.push(boxSolid(M,[[0,.05,0,h-.2,.32,q.beam*.40]],{reach:[h+1.5,q.beam/2+1.5]}));yield;}
 /* a rope that came loose, his old boot */const rx=X+4.4,rz=Z-2.9;o.tube([[rx,.5,rz],[rx+.1,-.7,rz+.05],[rx+.45,-1.5,rz+.2],[rx+.5,-2.2,rz+.1]],[.03,.03,.03,.05],5,{c:rgb('#b9a585'),ao:[1,1]},{own:true,ball:true});{const x=X-3.2,z=Z+1.9,g=floor(x,z);o.blob([x,g+.12,z],[.36,.17,.19],{c:rgb('#e0762f'),ao:[.75,1]},{seg:9,rings:6});o.tube([[x-.18,g+.12,z],[x-.24,g+.46,z]],[.17,.15],7,{c:rgb('#e0762f'),ao:[.85,1]},{own:true});}
 posts.push(...rocksBelow(o,X,Z,floor));b.solids.push(boxSolid(frame(X,0,Z,0,0,0),[],{reach:[27,17],posts}));return b;}
