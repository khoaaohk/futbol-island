/**
 * What floats on the sea of the island, seen from below (owner, Dec 29 2026, after the railway's posts: whatever stands or floats up there goes on down here): the bottoms of the two deep-sea boats, of
 * the ferry and of the cafe's rowboat, the barrels of the surf deck (the dive buoys: spotMarks.ts). The places and the outlines are the island's own (deepSeaBoatData.ts, ferryModel.ts, seasideCafe.ts,
 * islandArea.tsx, diveBuoys.ts).
 * Local metres; everything reaches a little over the water line, which hides it (surface.ts: the ceiling only rises).
 */
import * as T from 'three';
import {DEEP_SEA_BOATS,type DeepSeaBoat} from '../town/fishing/deepSeaBoatData';
import {hullHalfBeamAt} from '../town/fishing/boatHull';
import {CAFE_BOAT} from '../town/seasideCafe';
import {FERRY_SHAPE,ferryBulge,ferryHalfBeam} from '../town/ferryModel';
import {FOOT,Shape,rgb,whole,type Paint,type V3} from './shapes';
import {none,type Floor,type Steps} from './stones';
import {boxSolid,frame} from './wrecks';
import {SURF_DECK} from './seaRegions';
import {ORIGIN} from './stretch';
import {DIVE_SPOTS} from '../town/water/diveSpots';
import {shoreOn} from '../town/shoreHills/shoreGate';
import {STILT_SPOT,stiltBelow} from './stiltBelow';
import {PIER_CHALLENGE_KEY,PIER_TARGET_RADIUS,PIER_TARGET_SPOTS} from '../town/eastPier';
const ROPE=rgb('#b9a585'),WEEDY=rgb('#7f8f63'),IRON=rgb('#5b6472'),STONE=rgb('#8d8a9c');
/** Rounds of a hull from the rail down to the keel: [height over the water line, share of the half beam]. */
type Lines=readonly (readonly [number,number,V3])[];
/** A hull bottom: `half` = the half beam at a place along it (x; the bow at x1), as wide as the island's at the water line. */
function hull(o:Shape,M:T.Matrix4,x0:number,x1:number,half:(x:number)=>number,lines:Lines,keel:V3){const N=9,v=new T.Vector3(),b=o.n,k=lines.length;
 for(let i=0;i<=N;i++){const t=i/N,x=x0+(x1-x0)*(1-Math.pow(1-t,1.35)),h=half(x),rise=.34*Math.pow(t,3);for(let j=0;j<k*2-1;j++){const q=lines[j<k?j:2*k-2-j],s=j<k-1?-1:j>k-1?1:0;v.set(x-(j===k-1?0:.02),q[0]+rise*(q[0]<0?1-q[0]*.2:0)*(q[0]<0?1:0),h*q[1]*s).applyMatrix4(M);o.v(v.x,v.y,v.z,1,{c:q[2],ao:[q[0]<0?.92:1,1],pat:-.22,ps:1},0,Math.abs(j-k+1)*.36);}}
 const w=k*2-1;for(let i=0;i<N;i++)for(let j=0;j+1<w;j++){const q=b+i*w+j;o.idx.push(q,q+w+1,q+1,q,q+w,q+w+1);}/* the flat stern */const c=o.n;for(let j=0;j<w;j++){const q=(b+j)*3;o.v(o.pos[q],o.pos[q+1],o.pos[q+2],1,{c:lines[Math.min(j,2*k-2-j)][2],ao:[.8,.8]});}for(let j=1;j+1<w;j++)o.idx.push(c,c+j,c+j+1);
 /* the keel, from amidships to the stern, and the rudder's heel */{const y=lines[k-1][0],at=(x:number,q:number,s:number):V3=>{v.set(x,q,s).applyMatrix4(M);return[v.x,v.y,v.z];},P:Paint={c:keel,ao:[.8,.8]},L=x1-x0;for(const s of [-1,1]){const a=[at(x0+L*.02,y+.05,s*.05),at(x0+L*.62,y+.05,s*.05),at(x0+L*.54,y-.16,s*.03),at(x0+L*.02,y-.24,s*.03)].map(q=>o.v(...q,1,P));if(s>0)o.quad(a[0],a[3],a[2],a[1]);else o.quad(a[0],a[1],a[2],a[3]);}}}
/** A rope from what floats down to its weight in the sand, a little slack; weed on its upper part. */
function rope(o:Shape,a:V3,b:V3,slack:number,floor:Floor,r=.035,c=ROPE){const n=6,dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;o.tube(Array.from({length:n+1},(_,i)=>{const t=i/n,s=Math.sin(t*Math.PI)*slack;return[a[0]+dx*t+dx/l*s*.3,a[1]+(b[1]-a[1])*t-s,a[2]+dz*t+dz/l*s*.3] as V3;}),Array.from({length:n+1},()=>r),4,{c,pat:-.3,ps:2},{own:true});
 const g=floor(b[0],b[2]),q=o.n;o.blob([b[0],g+.10,b[2]],[.42,.30,.42],{c:STONE,ao:[.7,1]},{seg:7,rings:4,low:.6});for(let i=q;i<o.n;i++)o.m[i*4+3]=Math.max(.004,1-Math.max(0,o.pos[i*3+1]-floor(o.pos[i*3],o.pos[i*3+2]))/FOOT);}
function* boat(q:DeepSeaBoat,floor:Floor):Steps{const b=none(),x=q.mooring.x-ORIGIN.x,z=q.mooring.z-ORIGIN.z,M=frame(x,0,z,q.yaw,0,0),v=new T.Vector3(),H=q.hull,boot=rgb(q.look.boot),paint=rgb(q.look.hull);
 hull(b.shape,M,H.x0,H.x1-.1,lx=>Math.max(.05,hullHalfBeamAt(q,Math.min(lx,H.x1-.12))),[[.62,1,paint],[.14,.99,paint],[.06,.96,boot],[-.18,.84,boot],[-.40,.55,boot],[-.52,0,boot]],WEEDY);yield;
 /* it lies at anchor: the rope runs out ahead of the bow */const g=-floor(x,z);v.set(H.x1-.4,.35,0).applyMatrix4(M);const a:V3=[v.x,v.y,v.z];v.set(H.x1+Math.min(7,g*.9),0,.6).applyMatrix4(M);rope(b.shape,a,[v.x,floor(v.x,v.z)+.2,v.z],.5,floor);
 b.solids.push(boxSolid(M,[[(H.x0+H.x1)/2-.7,.05,0,(H.x1-H.x0)/2-.9,.52,H.halfBeam*.86],[H.x1-1.1,.1,0,1,.45,H.halfBeam*.42]],{reach:[7.5,3.6]}));return b;}
function* rowboat():Steps{const b=none(),C=CAFE_BOAT,x=C.x-ORIGIN.x,z=C.z-ORIGIN.z,M=frame(x,0,z,C.yaw,0,0),c=rgb('#c9824e'),d=rgb('#e9dcc0'),h=C.len*.46;/* tapered as seasideCafeWorld.ts does it */hull(b.shape,M,-h,h,u=>C.beam/2*(1-(u>0?.72*Math.pow(u/h,2.2):.16*u*u/h/h)),[[.42,1,d],[.10,.96,c],[-.08,.72,c],[-.17,0,c]],c);yield;b.solids.push(boxSolid(M,[[0,.1,0,C.len/2-.2,.28,C.beam*.42]],{reach:[2.6,1.6]}));return b;}
/** The Summit Isle ferry at its quay (world.ts, ferryModel.ts): one side of it lies over the slope that comes up to the shore. */
const FERRY={x:246,z:199} as const;
function* ferry():Steps{const b=none(),x=FERRY.x-ORIGIN.x,z=FERRY.z-ORIGIN.z,F=FERRY_SHAPE,M=frame(x,0,z,Math.PI/2,0,0),c=rgb('#477c6a'),d=rgb('#2f5a4d'),k=F.keelY+.43;
 hull(b.shape,M,-F.transomZ,-F.noseZ-.04,u=>Math.max(.05,ferryHalfBeam(-u)+ferryBulge(-u)),[[.70,1,c],[.12,1,c],[.04,.98,d],[-.20,.92,d],[-.40,.70,d],[k,0,d]],d);yield;b.solids.push(boxSolid(M,[[-1.2,.15,0,7.6,.62,F.hb*.94],[8.3,.15,0,2,.55,F.hb*.5]],{reach:[13.5,6.4]}));return b;}
/** The Point (lib/surf/islandLook.ts pointGeometry): 20 by 14 metres of cream hull with barrels under it, the ends of its three stairs, and four chains down to their blocks, fourteen metres below. */
function* deck(floor:Floor):Steps{const b=none(),o=b.shape,x=SURF_DECK.x-ORIGIN.x,z=SURF_DECK.z-ORIGIN.z,Y=.76+.43,W=20,D=14,CREAM=rgb('#e6dcbc'),CORAL=rgb('#d97a58'),BARREL=[rgb('#3f8fae'),rgb('#d9a24a'),rgb('#4f9c86')],WOOD=rgb('#b58a5c');
 /* (a hand deeper than up there, where the swell lifts and drops it: at rest its bottom would hang just over the water and only the barrels be seen) */o.box([x,.36,z],[W-.5,1.32,D-.5],{c:CREAM,ao:[.62,1]});yield;
 /* its beams, and between them the barrels it floats on, in rows */for(const k of [-6.6,-2.2,2.2,6.6])o.box([x+k,.02,z],[.34,.34,D-.6],{c:WOOD,ao:[.8,.8],pat:-.3});
 for(let i=0;i<3;i++)for(let j=0;j<4;j++){const X=x-4.4+i*4.4,Z=z-5.1+j*3.4;o.tube([[X,-.16,Z-1.35],[X,-.16,Z-1.28],[X,-.16,Z+1.28],[X,-.16,Z+1.35]],[.40,.52,.52,.40],9,{c:BARREL[(i+j)%3],ao:[.92,.92],pat:-.2,ps:.8},{own:true});}yield;
 /* the stairs a swimmer climbs out by */for(const [X,Z,w,d,out] of [[6,D/2,3,.27,[0,1]],[-W/2,2,.27,2.4,[-1,0]],[W/2,1,.27,2.4,[1,0]]] as [number,number,number,number,[number,number]][]){for(let i=4;i<13;i++){const y=Y-.2-i*.16,k=.175+i*.25;o.box([x+X+out[0]*k,y,z+Z+out[1]*k],[w,.08,d],{c:WOOD,ao:[.9,.9],pat:-.25});}
  for(const s of [-1,1]){const e=(w>1?w:d)/2-.08,p=(k:number,y:number):V3=>[x+X+out[0]*k+(out[0]?0:s*e),y,z+Z+out[1]*k+(out[0]?s*e:0)];o.tube([p(.3,Y-.40),p(3.4,Y-2.36)],[.09,.09],4,{c:CREAM,ao:[.85,.85]},{own:true});}}yield;
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const a:V3=[x+sx*(W/2-.6),.1,z+sz*(D/2-.6)],X=x+sx*(W/2+5.5),Z=z+sz*(D/2+5);rope(o,a,[X,floor(X,Z)+.25,Z],1.1,floor,.055,IRON);const g=floor(X,Z),n=o.n;o.box([X,g+.25,Z],[1.3,.95,1.3],{c:STONE,ao:[.6,1]},.4*sx);for(let i=n;i<o.n;i++)o.m[i*4+3]=Math.max(.004,1-Math.max(0,o.pos[i*3+1]-floor(o.pos[i*3],o.pos[i*3+2]))/FOOT);b.round.push(X,g+.25,Z,.8,0);}
 b.solids.push(boxSolid(frame(x,0,z,0,0,0),[[0,.35,0,W/2-.25,.92,D/2-.25]],{reach:[W/2+2,D/2+2]}));return b;}
/** The two red floats that carry a hidden ball (lib/graphics/coinHunt.ts; the places are the coin quest's, tests/above-below.cjs holds them together): the belly of the float, a rope, its stone. */
export const BUOYS=[{id:'coin-cay',x:473.2,z:-146.44},{id:'coin-summit',x:476,z:60}] as const;
function* coinBuoy(X:number,Z:number,floor:Floor):Steps{const b=none(),o=b.shape,x=X-ORIGIN.x,z=Z-ORIGIN.z,RED=rgb('#d9534a');o.lathe([x,0,z],[[0,-.42],[.34,-.37],[.62,-.20],[.76,.02],[.72,.22]],16,{c:RED,ao:[.86,1],pat:-.2,ps:1});yield;rope(o,[x,-.38,z],[x+.9,floor(x+.9,z+.5)+.25,z+.5],.3,floor);b.round.push(x,-.1,z,.7,0);return b;}
/** The East Jetty's target (lib/town/eastPierChallenge.ts): the striped ring from below, the pale sheet in it, a line to the ground. It lies where the last hit sent it. */
function* pierTarget(floor:Floor):Steps{let k=0;try{const v=JSON.parse(localStorage.getItem(PIER_CHALLENGE_KEY)??'null')?.spot;if(Number.isInteger(v))k=Math.abs(v)%PIER_TARGET_SPOTS.length;}catch{/* private mode */}
 const b=none(),o=b.shape,t=PIER_TARGET_SPOTS[k],x=t.x-ORIGIN.x,z=t.z-ORIGIN.z,R=PIER_TARGET_RADIUS,q=(a:number,r:number,y:number):V3=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
 for(let i=0;i<8;i++)o.tube([0,1,2,3].map(n=>q((i+n/3)*Math.PI/4,R,.0)),[.19,.19,.19,.19],7,{c:rgb(i%2?'#fff3df':'#ef7d3c'),ao:[.92,1],pat:-.2,ps:1},{own:true});yield;
 o.lathe([x,.03,z],[[0,-.05],[R-.1,-.05],[R-.1,.05]],20,{c:rgb('#bfe6de'),ao:[.9,1]});o.blob([x,.02,z],[.34,.26,.34],{c:rgb('#e0513f')},{seg:10,rings:6});rope(o,[x,-.2,z],[x+1.2,floor(x+1.2,z+.4)+.25,z+.4],.4,floor);b.round.push(x,-.05,z,.5,0);return b;}
const at=(id:string,x:number,z:number,r:number,make:(f:Floor)=>Steps)=>({id:'afloat-'+id,x:x-ORIGIN.x,z:z-ORIGIN.z,r,steps:make,build:(f:Floor)=>whole(make(f))});
export const AFLOAT=[...DEEP_SEA_BOATS.map(q=>at(q.look.key,q.mooring.x,q.mooring.z,9,f=>boat(q,f))),at('point',SURF_DECK.x,SURF_DECK.z,18,deck),at('rowboat',CAFE_BOAT.x,CAFE_BOAT.z,2.4,rowboat),at('ferry',FERRY.x,FERRY.z,11,ferry),...BUOYS.map(q=>at(q.id,q.x,q.z,3,f=>coinBuoy(q.x,q.z,f))),at('pier-target',PIER_TARGET_SPOTS[0].x,PIER_TARGET_SPOTS[0].z,16,pierTarget),...(shoreOn()?[at('stilt',STILT_SPOT.x,STILT_SPOT.z,STILT_SPOT.r,f=>stiltBelow(f,hull))]:[])];
/** Round what floats next to you the swell lies down: its line of water is the ceiling's own then, as on the island (the crests stand up to two metres over it: a boat hung in the water under them). `out` = x, z, how far round it, how much
 *  (surface.ts); it comes in between 34 and 20 metres, long before you see it close by. */
export function createCalm(out:T.Vector4){const l=[...AFLOAT.map(a=>[a.x,a.z,a.id==='afloat-point'?13:a.id==='afloat-pier-target'?13:Math.max(4,a.r)]),...DIVE_SPOTS.map(s=>[s.x-ORIGIN.x,s.z-ORIGIN.z,4])];
 return(x:number,z:number)=>{let m=1e9,k=0;for(let i=0;i<l.length;i++){const d=Math.hypot(l[i][0]-x,l[i][1]-z)-l[i][2];if(d<m){m=d;k=i;}}const u=Math.max(0,Math.min(1,(34-m)/14));out.set(l[k][0],l[k][1],l[k][2],u*u*(3-2*u));return out.w;};}
