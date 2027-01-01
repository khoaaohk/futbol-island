/**
 * Comic look BEACH AND SHORE kit (Nov 28 2026 night; owner: the cafe's crafted detail "everywhere", beaches "flat and empty").
 * Same contract as comicProps.ts: every builder returns ONE merged geometry with a per-triangle tint; one `put` drops it into the
 * 50 m chunk's paint batch (0 draw calls, materials, textures, lights). Variants come from a seed (`seedAt(x,z)`): the same spot
 * always gets the same prop, neighbours differ. Origin = the prop's foot on the sand, front = +z. Pure three.js geometry (no DOM).
 * Place them by data with comicBeachDress.ts (`BEACH_KITS` rows, `shoreRows`, `edgeRows`), or call a builder directly.
 *
 * 1 Shore scatter: shell (4 shapes), starfish, pebbles, seaweed, driftwood (log / fork), crab, tideCluster (a tide-line group).
 * 2 Sand marks (flat merged geometry in sand tones, no transparent quads): footprintTrail (feet / gull), dragMark, sandcastle
 *   (+ bucket and spade), miniPitch (scuffed lines, two flip-flop goals, a ball, a tally), towelSet (5 palettes, bag + extras),
 *   beachBall, kite (on the sand, with its tail).
 * 3 Grass-to-sand edge: beachGrass, dunePlant (creeper / succulent / daisies), dunePatch (a group that thins toward +z).
 * 4 Furniture: beachParasol (6 cloths, the shared canopy), lounger, deckChair, lifeguardChair, surfRack, beachSign, ropeFence,
 *   iceStand.
 * 6 Lamps (`beachLantern`: post / torch / jar): the body is one kit, the lit part a second kit the caller marks
 *   `lit(mesh,1+DUSK_LIT,true)` and pairs with `glowSpot` (glows at Sunset and Night).
 * (5, the leafy shade tree, is `shadeTree` in comicPlants.ts.)
 * Minimum feature size is ~8 cm (the ink line): shells, pebbles and blades are chunky on purpose.
 */
import * as T from 'three';
import {KitBuilder,CLOTH_FLAG,COMIC_PAINT as K,rnd,pick,parasolCanopy,lifebuoy,surfboard,football,plantOn,type Kit,type P3} from './comicProps';

const kb=()=>new KitBuilder();
/** Sand tones for marks and built sand (the same paint family as the beach's sand slab; the batch's light multiplies them). */
export const SAND_PAINT={mark:'#c7ab7c',markD:'#b3966a',ridge:'#f2ddb0',built:'#e3c995',builtD:'#c9aa76',wet:'#b89a6c'} as const;
const S=SAND_PAINT,DRIFT='#cdbfa6',DRIFT_D='#a8977c',DRIFT_L='#e0d5bf';
/** Flat-shaded triangles from raw positions; every triangle is turned to face up (or out along `face`). */
function tris(pos:number[],face:readonly [number,number,number]=[0,1,0]){for(let i=0;i<pos.length;i+=9){const ax=pos[i+3]-pos[i],ay=pos[i+4]-pos[i+1],az=pos[i+5]-pos[i+2],bx=pos[i+6]-pos[i],by=pos[i+7]-pos[i+1],bz=pos[i+8]-pos[i+2];
  if((ay*bz-az*by)*face[0]+(az*bx-ax*bz)*face[1]+(ax*by-ay*bx)*face[2]<0)for(let k=0;k<3;k++){const t=pos[i+3+k];pos[i+3+k]=pos[i+6+k];pos[i+6+k]=t;}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;}
/** A flat ribbon on the sand along a polyline ([x,z] points), `w(u)` wide, at height `y(u)`. */
function ribbon(pts:readonly (readonly [number,number])[],w:(u:number)=>number,y:(u:number)=>number=()=>.008){const pos:number[]=[],n=pts.length,L:number[][]=[],R:number[][]=[];
 for(let i=0;i<n;i++){const a=pts[Math.max(0,i-1)],c=pts[Math.min(n-1,i+1)],dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz)||1,u=i/(n-1),h=w(u)/2,yy=y(u);L.push([pts[i][0]-dz/l*h,yy,pts[i][1]+dx/l*h]);R.push([pts[i][0]+dz/l*h,yy,pts[i][1]-dx/l*h]);}
 for(let i=0;i<n-1;i++)pos.push(...L[i],...R[i],...R[i+1],...L[i],...R[i+1],...L[i+1]);return tris(pos);}
/** A flat mark on the sand: an oval (or a box when `seg` is 4) w x d, turned by yaw. */
const mark=(b:KitBuilder,w:number,d:number,c:string,x:number,z:number,yaw=0,y=.008,seg=7)=>b.add(seg===4?new T.PlaneGeometry(w,d):new T.CircleGeometry(.5,seg).scale(w,d,1),c,x,y,z,-Math.PI/2,yaw);
const lying=(b:KitBuilder,g:T.BufferGeometry,c:Parameters<KitBuilder['add']>[1],x:number,y:number,z:number,yaw:number,roll=0)=>b.add(g,c,x,y,z,Math.PI/2,yaw,roll);

// ------------------------------------------------------------------------------------------------------------ 1 shore scatter
const SHELL_PAINTS=[[K.cream,'#f3c9a8'],[K.pink,K.white],['#f3c9a8',K.coral],[K.white,'#d9b6e6'],['#f7d9a0',K.orange]] as const;
/** One shell into a builder: 0 scallop fan, 1 spiral, 2 cockle dome, 3 open clam. r ~ its size. */
export function shellOn(b:KitBuilder,seed:number,x=0,z=0,r=.15){const [c1,c2]=pick(SHELL_PAINTS,seed,1),kind=Math.floor(rnd(seed,2)*4),a=rnd(seed,3)*6.28;
 const ribs=(px:number,py:number)=>Math.floor((Math.atan2(py,px)+6.3)/(Math.PI/5))%2?c1:c2;
 if(kind===0){b.add(new T.CircleGeometry(r,5,0,Math.PI),ribs,x,r*.12,z,-Math.PI/2+.42,a).add(new T.CircleGeometry(r,5,0,Math.PI),c2,x,r*.12,z,-Math.PI/2+.42,a,0,true).box(r*.5,r*.16,r*.2,c2,x,r*.08,z,0,a);}
 else if(kind===1){const q=a,dx=Math.sin(q),dz=Math.cos(q);for(let i=0;i<3;i++){const rr=r*(.52-i*.15),o=(i-.9)*r*.44;lying(b,new T.CylinderGeometry(rr*.72,rr,r*.46,6),i%2?c2:c1,x+dx*o,r*.42,z+dz*o,q);}
  lying(b,new T.ConeGeometry(r*.17,r*.4,6),c2,x+dx*r*1.02,r*.42,z+dz*r*1.02,q);b.add(new T.CircleGeometry(r*.4,6),K.pink,x-dx*r*.63,r*.42,z-dz*r*.63,0,q+Math.PI);}
 else if(kind===2){b.add(new T.SphereGeometry(r*.8,7,3,0,Math.PI*2,0,Math.PI/2).scale(1,.62,1.15),(px,_y,pz)=>Math.floor((Math.atan2(pz,px)+6.3)/(Math.PI/3.5))%2?c1:c2,x,0,z,0,a);}
 else{for(const s of [-1,1])b.add(new T.CircleGeometry(r*.85,5,0,Math.PI),s>0?c1:c2,x,r*.1,z,-Math.PI/2+.75*s,a+(s<0?Math.PI:0)).add(new T.CircleGeometry(r*.85,5,0,Math.PI),K.white,x,r*.1,z,-Math.PI/2+.75*s,a+(s<0?Math.PI:0),0,true);}
 return b;}
export function shell(seed:number,r=.16):Kit{return shellOn(kb(),seed,0,0,r).done();}
/** A starfish into a builder: five fat arms, a raised middle, two paints by facet. */
export function starfishOn(b:KitBuilder,seed:number,x=0,z=0,r=.22){const [c1,c2]=pick([[K.coral,K.orange],[K.orange,K.yellow],[K.pink,K.rose],[K.violet,K.pink],[K.red,K.coral]] as const,seed,1),a0=rnd(seed,2)*6.28,pos:number[]=[];
 const P=(i:number):P3=>{const a=a0+i*Math.PI/5,rr=i%2?r*.42:r*(.88+.24*rnd(seed,10+i));return [Math.cos(a)*rr,i%2?.022:.012,Math.sin(a)*rr];};
 for(let i=0;i<10;i++)pos.push(0,r*.3,0,...P(i),...P((i+1)%10));
 return b.add(tris(pos),(px,_y,pz)=>Math.floor((Math.atan2(pz,px)-a0+12.6)/(Math.PI/5))%2?c1:c2,x,0,z);}
export function starfish(seed:number,r=.24):Kit{return starfishOn(kb(),seed,0,0,r).done();}
const STONES=[K.stone,'#9d97ad','#cfc8d6','#a9a0b4','#d8cdbd'] as const;
export function pebblesOn(b:KitBuilder,seed:number,x=0,z=0,n=4,spread=.7){for(let i=0;i<n;i++){const r=(i?.07:.13)+rnd(seed,i)*.08,a=rnd(seed,i+40)*6.28,d=i?spread*(.3+.7*rnd(seed,i+9)):0;
  b.add(new T.IcosahedronGeometry(r,0).scale(1.1,.55,1.4),pick(STONES,seed,i+5),x+Math.cos(a)*d,r*.2,z+Math.sin(a)*d,0,rnd(seed,i+30)*6);}return b;}
export function pebbles(seed:number,n=4):Kit{return pebblesOn(kb(),seed,0,0,n).done();}
const WEEDS=['#4f6b45','#3f6b52','#7a4a48','#5d7440'] as const;
/** Seaweed strands washed up on the sand: flat wavy ribbons from one clump, a few float bladders. */
export function seaweedOn(b:KitBuilder,seed:number,x=0,z=0,len=.9){const n=3+Math.floor(rnd(seed,1)*2),a0=rnd(seed,2)*6.28;
 for(let i=0;i<n;i++){const a=a0+(i-(n-1)/2)*.5+(rnd(seed,i+3)-.5)*.3,L=len*(.6+.6*rnd(seed,i+8)),ph=rnd(seed,i+13)*6,c=WEEDS[(i+Math.floor(rnd(seed,5)*4))%4],pts:[number,number][]=[];
  for(let k=0;k<=5;k++){const u=k/5,w=Math.sin(u*5+ph)*.09*u;pts.push([x+Math.cos(a)*L*u-Math.sin(a)*w,z+Math.sin(a)*L*u+Math.cos(a)*w]);}
  b.add(ribbon(pts,u=>.1-.055*u,u=>.014+.006*i+.03*Math.sin(u*Math.PI)),c);
  if(i%2===0){const p=pts[3];b.add(new T.OctahedronGeometry(.04,0),'#a9b85c',p[0],.05,p[1]);}}
 return b;}
export function seaweed(seed:number,len=.9):Kit{return seaweedOn(kb(),seed,0,0,len).done();}
/** Driftwood, half sunk in the sand: a bleached log with a branch stub, or (seed) a forked branch. */
export function driftwood(seed:number,len=1.5):Kit{const b=kb(),fork=rnd(seed,1)>.55,r=.085+rnd(seed,2)*.03;
 const log=(a:P3,c:P3,r0:number)=>{const dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2],L=Math.hypot(dx,dy,dz);
  b.add(new T.CylinderGeometry(r0*.8,r0,L,6),(_x,y)=>Math.abs(y)>L/2-.005?DRIFT_D:DRIFT,(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2,Math.PI/2-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz));};
 if(fork){log([0,r*.5,-len*.45],[0,r*.8,len*.1],r);log([0,r*.8,len*.08],[len*.24,r*1.6,len*.5],r*.7);log([0,r*.8,len*.08],[-len*.2,r*1.2,len*.46],r*.62);b.add(new T.IcosahedronGeometry(r*1.05,0),DRIFT_L,0,r*.75,len*.09);}
 else{log([0,r*.55,-len/2],[0,r*.7,len/2],r);log([0,r*.8,len*.12],[len*.16,r*2.6,len*.3],r*.5);b.box(.03,.012,len*.5,DRIFT_L,r*.3,r*1.52,-len*.1,0,.05);}
 mark(b,len*.5,len*1.25,S.mark,r*.4,0,0,.006);return b.done();}
/** A little crab, claws up (static). */
export function crab(seed:number,s=1):Kit{const b=kb(),[c,cd]=pick([[K.coral,'#b85a44'],[K.orange,'#c56a2e'],[K.red,'#b03b48']] as const,seed,1),w=.13*s;
 b.add(new T.SphereGeometry(w,7,4).scale(1.3,.5,.95),(_x,y)=>y<-.01*s?'#f6c9a8':c,0,.085*s,0);
 for(const sd of [-1,1]){for(let i=0;i<3;i++){const z=(i-1)*.07*s-.01;b.beam([sd*w*.9,.08*s,z],[sd*w*1.9,.12*s,z+(i-1)*.04*s],.03*s,.03*s,cd).beam([sd*w*1.9,.12*s,z+(i-1)*.04*s],[sd*w*2.25,0,z+(i-1)*.07*s],.026*s,.026*s,cd);}
  b.beam([sd*w*.8,.09*s,w*.6],[sd*w*1.25,.15*s,w*1.5],.04*s,.04*s,c).add(new T.OctahedronGeometry(.062*s,0).scale(.9,1.25,.75),c,sd*w*1.2,.22*s,w*1.62,.3,0,sd*.3);
  b.beam([sd*.045*s,.11*s,w*.7],[sd*.05*s,.19*s,w*.82],.02*s,.02*s,cd).add(new T.OctahedronGeometry(.03*s,0),K.white,sd*.05*s,.2*s,w*.84).add(new T.OctahedronGeometry(.015*s,0),K.ink,sd*.05*s,.2*s,w*.84+.022*s);}
 return b.done();}
/** A tide-line group for the wet band: seaweed, two or three shells, pebbles, sometimes a starfish. One put. */
export function tideCluster(seed:number,r=.9):Kit{const b=kb(),at=(k:number):[number,number]=>{const a=rnd(seed,k)*6.28,d=r*(.25+.75*rnd(seed,k+1));return [Math.cos(a)*d,Math.sin(a)*d];};
 if(rnd(seed,1)>.3)seaweedOn(b,seed+1,0,0,.7+rnd(seed,2)*.5);
 const n=2+Math.floor(rnd(seed,3)*2);for(let i=0;i<n;i++){const [x,z]=at(10+i*3);shellOn(b,seed+i*7.3+2,x,z,.13+rnd(seed,20+i)*.07);}
 {const [x,z]=at(30);pebblesOn(b,seed+5,x,z,3,.4);}
 if(rnd(seed,4)>.6){const [x,z]=at(40);starfishOn(b,seed+9,x,z,.2+rnd(seed,41)*.06);}
 return b.done();}

// --------------------------------------------------------------------------------------------------------------- 2 sand marks
/** A footprint trail along +z (bare feet: ball and heel) or gull tracks (three toes), curving by `curve` m. Flat sand-tone geometry. */
export function footprintTrail(seed:number,steps=9,curve=.5,kind:'foot'|'gull'='foot'):Kit{const b=kb(),stride=kind==='foot'?.38:.2;
 for(let i=0;i<steps;i++){const s=i%2?1:-1,u=i/Math.max(1,steps-1),z=i*stride,x=Math.sin(u*2.6)*curve+s*(kind==='foot'?.1:.05)+(rnd(seed,i)-.5)*.04,yaw=Math.cos(u*2.6)*curve*.9+s*(kind==='foot'?-.14:.25);
  if(kind==='foot'){const fx=Math.sin(yaw),fz=Math.cos(yaw);mark(b,.115,.17,S.mark,x+fx*.04,z+fz*.04,yaw,.008,6);mark(b,.085,.1,S.markD,x-fx*.09,z-fz*.09,yaw,.008,5);}
  else for(const t of [-.55,0,.55]){const q=yaw+t;b.add(ribbon([[x,z],[x+Math.sin(q)*.1,z+Math.cos(q)*.1]],()=>.03),S.markD);}}
 return b.done();}
/** A drag mark along +z (a boat, a lounger, a goal pulled across the sand): two grooves with a pale ridge beside each. */
export function dragMark(seed:number,len=4,gap=.5):Kit{const b=kb();
 for(const s of [-1,1]){const pts:[number,number][]=[],ridge:[number,number][]=[];for(let k=0;k<=8;k++){const u=k/8,x=s*gap/2+Math.sin(u*4+rnd(seed,3)*6)*.07+(rnd(seed,k+s*3+9)-.5)*.03;pts.push([x,u*len]);ridge.push([x+s*.11,u*len]);}
  b.add(ribbon(pts,u=>.13*(.6+.4*Math.sin(u*Math.PI)),()=>.007),S.markD).add(ribbon(ridge,u=>.06*Math.sin(u*Math.PI)+.01,()=>.009),S.ridge);}
 return b.done();}
const TOY=[K.sea,K.red,K.yellow,K.teal,K.orange] as const;
/** A bucket (upright or tipped) and a spade stuck in the sand, into a builder. */
function bucketSpade(b:KitBuilder,seed:number,x:number,z:number){const c=pick(TOY,seed,1),c2=pick(TOY,seed+1,2);
 b.add(new T.CylinderGeometry(.14,.1,.22,8,1,true),c,x,.11,z).add(new T.CylinderGeometry(.14,.1,.22,8,1,true),K.white,x,.11,z,0,0,0,true).cyl(.1,.1,.02,S.built,x,.14,z,8).add(new T.CylinderGeometry(.152,.152,.025,8,1,true),K.white,x,.215,z).rope([x-.14,.22,z],[x+.14,.22,z],-.13,.011,K.white,3);
 const sx=x+.34,sz=z+.12;b.beam([sx,0,sz],[sx+.1,.36,sz+.05],.024,.024,K.woodL).box(.1,.03,.03,c2,sx+.108,.375,sz+.054,0,0,.25).add(new T.BoxGeometry(.11,.16,.02),c2,sx-.012,.05,sz-.006,.14,0,-.27);}
/** A sandcastle with towers, walls, a keep with a club pennant, a moat, shells for windows, plus a bucket and spade. */
export function sandcastle(seed:number,s=1):Kit{const b=kb(),flag=pick([K.red,K.teal,K.orange,K.navy],seed,1),R=.5*s;
 mark(b,2.5*s,2.4*s,S.mark,0,0,rnd(seed,2),.006,9);b.cyl(R*1.5,R*1.85,.14*s,S.built,0,.07*s,0,10);
 b.cyl(.25*s,.3*s,.5*s,S.built,0,.39*s,0,8);for(let i=0;i<4;i++){const a=i*1.571+.4;b.box(.1*s,.08*s,.1*s,S.builtD,Math.cos(a)*.2*s,.68*s,Math.sin(a)*.2*s,0,-a);}
 for(let i=0;i<4;i++){const a=i*1.571+.785,x=Math.cos(a)*R*1.25,z=Math.sin(a)*R*1.25,h=(.36+.1*rnd(seed,i+5))*s,a2=a+1.571,x2=Math.cos(a2)*R*1.25,z2=Math.sin(a2)*R*1.25;
  b.cyl(.13*s,.17*s,h,S.built,x,.14*s+h/2,z,7).add(new T.ConeGeometry(.16*s,.2*s,7),S.builtD,x,.14*s+h+.1*s,z);
  b.box(Math.hypot(x2-x,z2-z)-.2*s,.2*s,.09*s,i%2?S.built:S.builtD,(x+x2)/2,.24*s,(z+z2)/2,0,-Math.atan2(z2-z,x2-x));}
 b.box(.16*s,.17*s,.03*s,S.wet,0,.225*s,R*.885+.05*s);shellOn(b,seed+3,.3*s,R*.9+.07*s,.07*s);
 b.beam([0,.64*s,0],[0,1.02*s,0],.022,.022,K.woodD);const cm=b.at();b.add(tris([0,1.0*s,0, 0,.86*s,0, .24*s,.93*s,0, 0,1.0*s,.001, 0,.86*s,.001, .24*s,.93*s,.001],[0,0,1]),flag).add(tris([0,1.0*s,0, 0,.86*s,0, .24*s,.93*s,0],[0,0,-1]),flag);b.cloth(cm,CLOTH_FLAG,.04*s,x=>[x/(.24*s),x/(.24*s)]);
 b.add(new T.RingGeometry(R*1.95,R*2.3,12),S.wet,0,.009,0,-Math.PI/2);
 b.cyl(.1*s,.14*s,.2*s,S.builtD,-R*2.6,.1*s,R*1.1,8);bucketSpade(b,seed+7,R*2.5,R*1.3);return b.done();}
const FLIPFLOP=[[K.orange,K.white],[K.sea,K.yellow],[K.pink,K.white],[K.teal,K.cream],[K.red,K.navy]] as const;
/** One flip-flop: lying flat (toe along +z by yaw), or stuck upright in the sand as a goalpost. */
function flipFlop(b:KitBuilder,seed:number,x:number,z:number,yaw:number,upright=false){const [c,st]=pick(FLIPFLOP,seed,1),g=new T.CylinderGeometry(.5,.5,.035,8).scale(.13,1,.29);
 if(upright){b.add(g,c,x,.2,z,Math.PI/2-.12,yaw).beam([x-.045,.26,z+.02],[x,.33,z+.03],.018,.018,st).beam([x+.045,.26,z+.02],[x,.33,z+.03],.018,.018,st);mark(b,.3,.24,S.ridge,x,z,0,.01,6);}
 else{const fx=Math.sin(yaw),fz=Math.cos(yaw),px=Math.cos(yaw),pz=-Math.sin(yaw);b.add(g,c,x,.02,z,0,yaw).beam([x+px*.05-fx*.02,.04,z+pz*.05-fz*.02],[x+fx*.08,.075,z+fz*.08],.018,.018,st).beam([x-px*.05-fx*.02,.04,z-pz*.05-fz*.02],[x+fx*.08,.075,z+fz*.08],.018,.018,st);}}
/** A kick-about pitch scuffed into the sand (long axis along z): broken touchlines, a halfway line and centre circle, worn
 *  goalmouths, two goals made of upright flip-flops, a ball, and the score kept as tally strokes. w x l in metres. */
export function miniPitch(seed:number,w=6,l=9):Kit{const b=kb(),hw=w/2,hl=l/2;
 const line=(x0:number,z0:number,x1:number,z1:number,k:number)=>{const n=Math.max(2,Math.round(Math.hypot(x1-x0,z1-z0)/1.1));for(let i=0;i<n;i++){if(rnd(seed,k*31+i)<.18)continue;const u0=(i+.06+.1*rnd(seed,k+i))/n,u1=(i+.94)/n,j=()=>(rnd(seed,k*7+i*3)-.5)*.05;
   b.add(ribbon([[x0+(x1-x0)*u0+j(),z0+(z1-z0)*u0],[x0+(x1-x0)*u1,z0+(z1-z0)*u1+j()]],()=>.16),i%3?S.mark:S.markD);}};
 line(-hw,-hl,hw,-hl,1);line(hw,-hl,hw,hl,2);line(hw,hl,-hw,hl,3);line(-hw,hl,-hw,-hl,4);line(-hw,0,hw,0,5);
 for(let i=0;i<12;i++){if(i===4||i===9)continue;const a0=i*Math.PI/6+.04,a1=(i+1)*Math.PI/6-.04,r=1;b.add(ribbon([[Math.cos(a0)*r,Math.sin(a0)*r],[Math.cos((a0+a1)/2)*r*1.02,Math.sin((a0+a1)/2)*r*1.02],[Math.cos(a1)*r,Math.sin(a1)*r]],()=>.14),S.mark);}
 mark(b,.3,.3,S.markD,0,0);
 // corner flags: a stick and a pennant at each corner, so the pitch reads from the play camera
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const){const x=sx*hw,z=sz*hl,c=sx*sz>0?K.orange:K.teal,lean=(rnd(seed,sx*3+sz+40)-.5)*.16;b.beam([x,0,z],[x+lean,1.05,z],.035,.035,K.woodL);
  {const m=b.at();for(const f of [1,-1])b.add(tris([0,1.03,0, 0,.8,0, .34,.915,0],[0,0,f]),c,x+lean,0,z,0,sx*.6);b.cloth(m,CLOTH_FLAG,.07,(px,_py,pz)=>{const u=Math.hypot(px-x-lean,pz-z)/.34;return [u,u];});}mark(b,.3,.26,S.ridge,x,z,0,.01,6);}
 for(const e of [-1,1]){const gz=e*hl;mark(b,2.2,1.3,S.mark,(rnd(seed,e+60)-.5)*.3,gz-e*.6,0,.006,8);mark(b,1.1,.7,S.markD,(rnd(seed,e+62)-.5)*.5,gz-e*.5,.4,.007,7);mark(b,.9,.3,S.ridge,.8*e,gz-e*1.35,.3*e,.009,6);
  for(const sd of [-1,1])flipFlop(b,seed+e*5+sd*11,sd*.85,gz,(e>0?Math.PI:0)+sd*.2,true);}
 for(let i=0;i<5;i++)mark(b,.5+rnd(seed,70+i)*.5,.25+rnd(seed,75+i)*.2,i%2?S.mark:S.markD,(rnd(seed,80+i)-.5)*w*.7,(rnd(seed,85+i)-.5)*l*.7,rnd(seed,90+i)*3,.006,6);
 b.kit(football(.115),hw*.35,.115,-hl*.3,rnd(seed,9)*6);mark(b,.34,.3,S.markD,hw*.35+.05,-hl*.3+.04,0,.007,7);
 // the score, scratched beside the halfway line: tally strokes for each side
 for(const [e,n] of [[-1,2+Math.floor(rnd(seed,11)*2)],[1,1+Math.floor(rnd(seed,12)*2)]] as const)for(let i=0;i<n;i++)b.add(ribbon([[hw+.5+i*.16,e*.55-.17],[hw+.54+i*.16,e*.55+.17]],()=>.055),S.markD);
 b.add(ribbon([[hw+.42,0],[hw+1.1,0]],()=>.05),S.markD);return b.done();}
const TOWELS=[[K.coral,K.cream,K.teal],[K.sea,K.white,K.yellow],[K.yellow,K.white,K.teal],[K.violet,K.pink,K.cream],[K.teal,K.cream,K.orange],[K.red,K.white,K.navy]] as const;
/** A towel with a bag and a few things on it: 6 palettes; stripes or a centre-circle towel; flip-flops, a sunhat, a bottle or a ball. */
export function towelSet(seed:number,palette?:number):Kit{const b=kb(),[c1,c2,c3]=TOWELS[(palette??Math.floor(rnd(seed,1)*TOWELS.length))%TOWELS.length],w=.95,l=1.85,pitch=rnd(seed,2)>.6;
 b.add(new T.PlaneGeometry(w,l,1,9),pitch?c1:(_x,y)=>Math.floor((y+l/2)/(l/9)+.001)%3===1?c2:c1,0,.018,0,-Math.PI/2,0);
 if(pitch){b.add(new T.RingGeometry(.2,.26,10),c2,0,.021,0,-Math.PI/2);mark(b,w,.06,c2,0,0,0,.021,4);mark(b,w,.07,c2,0,l/2-.1,0,.021,4);mark(b,w,.07,c2,0,-l/2+.1,0,.021,4);}
 b.add(tris([w/2,.02,l/2, w/2-.3,.024,l/2, w/2,.024,l/2-.34]),c2,0,.006,0);// a turned-up corner
 // the bag: a soft tote with two handles and a band
 {const x=-w*.2,z=-l*.33,ya=rnd(seed,3)-.5;b.add(new T.BoxGeometry(.44,.3,.2),(_x,y)=>y>.05&&y<.11?c2:c3,x,.17,z,0,ya).add(new T.TorusGeometry(.1,.016,4,7,Math.PI),c2,x,.32,z+.05,0,ya).add(new T.TorusGeometry(.1,.016,4,7,Math.PI),c2,x,.32,z-.05,0,ya);}
 const extra=Math.floor(rnd(seed,4)*4);
 if(extra===0){b.cyl(.2,.22,.02,K.woodL,w*.18,.04,l*.05,10).add(new T.SphereGeometry(.12,8,3,0,Math.PI*2,0,Math.PI/2),K.woodL,w*.18,.045,l*.05).cyl(.123,.123,.035,c3,w*.18,.07,l*.05,8);}
 else if(extra===1)b.kit(football(.1),w*.2,.12,l*.1,seed);
 else if(extra===2){b.cyl(.04,.045,.2,K.glass,w*.22,.12,l*.02,7).cyl(.025,.025,.04,c3,w*.22,.24,l*.02,6).box(.2,.035,.28,c2,w*.1,.04,l*.22,0,.3);}
 else{b.box(.24,.04,.3,K.cream,w*.15,.04,l*.1,0,-.3).box(.24,.012,.3,c3,w*.15,.064,l*.1,0,-.3);}
 flipFlop(b,seed+3,w/2+.2,l*.3,.25+rnd(seed,5));flipFlop(b,seed+3,w/2+.38,l*.36,-.3+rnd(seed,6)*.3);return b.done();}
/** A beach ball: six gores in three paints and white, white caps. */
export function beachBall(seed:number,r=.24):Kit{const b=kb(),cs=pick([[K.red,K.yellow,K.sea],[K.orange,K.teal,K.pink],[K.sea,K.yellow,K.coral]] as const,seed,1);
 b.add(new T.SphereGeometry(r,12,6),(x,y,z)=>{if(Math.abs(y)>r*.8)return K.white;const g=Math.floor((Math.atan2(z,x)+Math.PI)/(Math.PI/3)-.001);return g%2?K.white:cs[(g>>1)%3];},0,r,0,.4,rnd(seed,2)*6,.3);
 mark(b,r*2.4,r*2,S.mark,.03,.02,0,.006,7);return b.done();}
/** A kite resting on the sand, nose up on its spars, its tail and bows trailing along +z, the line on a spool. */
export function kite(seed:number,s=1):Kit{const b=kb(),[c1,c2]=pick([[K.red,K.yellow],[K.sea,K.white],[K.orange,K.teal],[K.violet,K.yellow]] as const,seed,1),L=1.15*s,W=.42*s,cx=.38*L;
 const N=[0,0,L-cx],T_=[0,0,-cx],A=[-W,0,0],B=[W,0,0],face=tris([...N,...A,0,0,0, ...N,0,0,0,...B, 0,0,0,...A,...T_, 0,0,0,...T_,...B]),col=(x:number,_y:number,z:number)=>(x>0)!==(z>0)?c1:c2,tilt=-.42;
 b.add(face,col,0,.3*s,0,tilt,0).add(face.clone(),col,0,.3*s,0,tilt,0,0,true).add(new T.BoxGeometry(.022,.022,L),K.woodD,0,.3*s+.012,(L/2-cx)*Math.cos(tilt),tilt,0).add(new T.BoxGeometry(W*2,.022,.022),K.woodD,0,.3*s+.014,0,tilt,0);
 b.add(new T.RingGeometry(.1*s,.15*s,8),K.white,0,.3*s+.02+Math.sin(-tilt)*.2*s,.2*s*Math.cos(tilt),-Math.PI/2+tilt,0);// a centre-circle mark
 const tz=-cx*Math.cos(tilt),pts:[number,number][]=[];for(let k=0;k<=7;k++){const u=k/7;pts.push([Math.sin(u*5+rnd(seed,2)*6)*.22*s*u,tz-.25*s-u*1.5*s]);}
 b.rope([0,.14*s,tz],[pts[0][0],.02,pts[0][1]],0,.012,K.rope,1);b.add(ribbon(pts,()=>.035,()=>.014),K.rope);
 for(let k=1;k<7;k+=2){const [x,z]=pts[k],c=k%4===1?c1:c2;b.add(tris([x,.02,z, x-.11*s,.02,z-.07*s, x-.11*s,.02,z+.07*s, x,.02,z, x+.11*s,.02,z-.07*s, x+.11*s,.02,z+.07*s]),c);}
 b.rope([W*.2,.3*s,L*.2],[.7*s,.05,.9*s],.02,.008,K.white,3).cyl(.07,.07,.12,K.woodL,.7*s,.06,.9*s,7).cyl(.085,.085,.02,c1,.7*s,.125,.9*s,7);return b.done();}

// -------------------------------------------------------------------------------------------------------- 3 grass-to-sand edge
const MARRAM=['#a9bf72','#8fae62','#c6cf8a','#7f9c5c'] as const;
/** A marram tuft into a builder: chunky blades fanning out and leaning downwind, pale dry tips, (seed) seed heads. */
export function beachGrassOn(b:KitBuilder,seed:number,x=0,z=0,s=1){const n=6+Math.floor(rnd(seed,1)*3),lean=rnd(seed,2)*6.28,lx=Math.sin(lean),lz=Math.cos(lean),c0=Math.floor(rnd(seed,3)*4);
 // each blade: one chunky flat triangle (both faces, so one side takes the light and the other the shade), root to a drooping tip
 for(let i=0;i<n;i++){const a=i*2.4+rnd(seed,10+i),L=(.42+.42*rnd(seed,20+i))*s,out=(.3+.5*rnd(seed,30+i))*L,ca=Math.cos(a),sa=Math.sin(a),w=.055*s,rx=x+ca*.05*s,rz=z+sa*.05*s,tip=[rx+ca*out+lx*L*.22,L*.86,rz+sa*out+lz*L*.22];
  const p=[rx-sa*w,0,rz+ca*w, rx+sa*w,0,rz-ca*w, ...tip],f:[number,number,number]=[ca,.35,sa];b.add(tris(p.slice(),f),MARRAM[(i+c0)%4]).add(tris(p.slice(),[-f[0],-f[1],-f[2]]),MARRAM[(i+c0+1)%4]);}
 if(rnd(seed,4)>.5)for(let i=0;i<2;i++){const a=lean+i*1.3-.5,h=(.62+.2*rnd(seed,40+i))*s,tx=x+Math.sin(a)*.16*s,tz=z+Math.cos(a)*.16*s;b.beam([x,0,z],[tx,h,tz],.024,.024,'#c6cf8a',3).add(new T.OctahedronGeometry(.05*s,0).scale(.7,2,.7),'#e0c88a',tx,h+.06*s,tz,.2,a);}
 return b;}
export function beachGrass(seed:number,s=1):Kit{return beachGrassOn(kb(),seed,0,0,s).done();}
/** A low dune plant into a builder: 0 a creeper with round leaves and pink / violet trumpets, 1 a succulent rosette, 2 sea daisies. */
export function dunePlantOn(b:KitBuilder,seed:number,x=0,z=0,s=1,kind=Math.floor(rnd(seed,1)*3)){
 if(kind===0){const a0=rnd(seed,2)*6.28,bend=(rnd(seed,3)-.5)*1.6,pts:[number,number][]=[],fl=pick([K.pink,K.violet,K.rose,K.white],seed,4);
  for(let k=0;k<=5;k++){const u=k/5,a=a0+bend*u;pts.push([x+Math.cos(a)*u*.75*s,z+Math.sin(a)*u*.75*s]);}
  b.add(ribbon(pts,()=>.035*s,()=>.02),K.leafD);
  pts.forEach((p,k)=>{for(const sd of [-1,1]){if((k+sd)%3===0)continue;const q=a0+bend*k/5+sd*1.3;b.add(new T.CircleGeometry(.085*s,6),k%2?K.leaf:K.leafL,p[0]+Math.cos(q)*.09*s,.03+.01*k,p[1]+Math.sin(q)*.09*s,-Math.PI/2+.25,q);}
   if(k%2===1)b.add(new T.ConeGeometry(.075*s,.06*s,6,1,true),fl,p[0],.085*s,p[1],Math.PI).add(new T.OctahedronGeometry(.026*s,0),K.yellow,p[0],.075*s,p[1]);});}
 else if(kind===1){const m=new KitBuilder();plantOn(m,seed,'rosette',.2,0,.8*s);b.kit(m.done(),x,0,z);}
 else{const m=new KitBuilder();plantOn(m,seed,'flowers',.2,0,.75*s);b.kit(m.done(),x,0,z);}
 return b;}
export function dunePlant(seed:number,s=1,kind?:number):Kit{return dunePlantOn(kb(),seed,0,0,s,kind).done();}
/** A patch of dune planting, one put: dense and tall at the back (-z, the grass side), thinning and shrinking toward +z (the sand).
 *  Turn it so +z points at the open sand. r = half width, n = how many plants. */
export function dunePatch(seed:number,r=1.5,n=7):Kit{const b=kb();
 for(let i=0;i<n;i++){const t=Math.pow(rnd(seed,i+1),1.5),x=(rnd(seed,i+20)-.5)*2*r,z=-r*.35+t*r*1.7,s=1.15-.55*t,k=rnd(seed,i+40);
  if(k<.62)beachGrassOn(b,seed+i*3.7,x,z,s);else if(k<.9)dunePlantOn(b,seed+i*5.1,x,z,s+.1,i===1&&rnd(seed,60)>.5?2:k<.8?0:1);else pebblesOn(b,seed+i,x,z,2,.3);}
 return b.done();}

// ---------------------------------------------------------------------------------------------------------------- 4 furniture
export const BEACH_CLOTHS=[[K.coral,K.cream,'sectors'],[K.sea,K.white,'rings'],[K.yellow,K.teal,'sectors'],[K.pink,K.cream,'rings'],[K.red,K.white,'sectors'],[K.violet,K.yellow,'sectors']] as const;
/** A beach parasol: the shared canopy (parasolCanopy) on a bamboo pole pushed into a little sand mound; 6 cloths. Tilt it with
 *  the mesh's rotation. cloth: pin a cloth (0 to 5), else by seed. */
export function beachParasol(seed:number,r=1.6,h=2.2,cloth?:number):Kit{const b=kb(),[c1,c2,mode]=BEACH_CLOTHS[(cloth??Math.floor(rnd(seed,1)*6))%6],top=h+.42;
 b.cyl(.028,.034,top,K.woodL,0,top/2,0,6);for(let i=1;i<4;i++)b.cyl(.04,.04,.03,K.wood,0,i*h/4,0,6);
 b.cyl(.1,.34,.1,S.built,0,.05,0,8);mark(b,1,.9,S.mark,.05,0,rnd(seed,2),.006,7);return parasolCanopy(b,r,h,c1,c2,mode).done();}
const LOUNGER_PAINTS=[[K.woodL,K.wood],[K.white,K.cream],[K.teal,K.tealD],[K.woodL,K.wood]] as const,LOUNGER_PADS=[[K.cream,K.coral],[K.white,K.sea],[K.yellow,K.white],[K.cream,K.teal],[K.pink,K.white]] as const;
/** A slatted sun lounger (head at -z, feet at +z): timber or painted frame, a raised back at one of three angles, a striped
 *  pad, sometimes a rolled towel at the foot. pad: pin the pad (0 to 4). */
export function lounger(seed:number,pad?:number):Kit{const b=kb(),[c,cd]=pick(LOUNGER_PAINTS,seed,1),[p1,p2]=LOUNGER_PADS[(pad??Math.floor(rnd(seed,2)*5))%5],w=.66,l=1.95,h=.3,ang=[.55,.8,1.05][Math.floor(rnd(seed,3)*3)],bl=.72,z0=-l/2+bl;
 for(const sx of [-1,1]){b.box(.05,.07,l-bl,cd,sx*w/2,h,z0+(l-bl)/2);for(const z of [z0+.12,l/2-.14])b.box(.05,h,.06,cd,sx*w/2,h/2,z);
  b.beam([sx*w/2,h,z0],[sx*w/2,h+Math.sin(ang)*bl,z0-Math.cos(ang)*bl],.05,.06,cd).beam([sx*w/2,h+Math.sin(ang)*bl*.62,z0-Math.cos(ang)*bl*.62],[sx*w/2,.02,z0-Math.cos(ang)*bl*.62-.12],.035,.04,cd);}
 for(let i=0;i<6;i++)b.box(w-.06,.022,.17,c,0,h+.045,z0+.11+i*(l-bl-.2)/5);
 for(let i=0;i<3;i++){const u=(i+.5)/3*bl;b.box(w-.06,.022,.17,c,0,h+.045+Math.sin(ang)*u,z0-Math.cos(ang)*u,ang,0,0);}
 b.add(new T.BoxGeometry(w-.14,.07,l-bl-.08,1,1,5),(_x,_y,z)=>Math.floor((z+2)/((l-bl-.08)/5)+.001)%2?p1:p2,0,h+.095,z0+(l-bl)/2);
 b.add(new T.BoxGeometry(w-.14,.07,bl-.06),p1,0,h+.095+Math.sin(ang)*bl*.5+Math.cos(ang)*.01,z0-Math.cos(ang)*bl*.5,ang,0,0);
 if(rnd(seed,4)>.5)lying(b,new T.CylinderGeometry(.075,.075,.42,7),p2,0,h+.2,l/2-.2,Math.PI/2);return b.done();}
/** A folding deck chair: a crossed timber frame and a striped canvas sling (front = +z). */
export function deckChair(seed:number):Kit{const b=kb(),[c1,c2]=pick([[K.red,K.white],[K.sea,K.white],[K.yellow,K.teal],[K.orange,K.cream],[K.teal,K.cream]] as const,seed,1),w=.56;
 for(const sx of [-1,1]){b.beam([sx*w/2,0,.42],[sx*w/2,1.0,-.42],.045,.035,K.wood).beam([sx*w/2,0,-.36],[sx*w/2,.5,.46],.045,.035,K.wood);}
 b.box(w+.05,.04,.04,K.woodD,0,1.0,-.42).box(w+.05,.04,.04,K.woodD,0,.5,.46).box(w+.05,.04,.04,K.woodD,0,.03,.42).box(w+.05,.04,.04,K.woodD,0,.03,-.36);
 const pos:number[]=[],row=(u:number):[number,number]=>[.97-.47*u-Math.sin(u*Math.PI)*.2,-.41+.86*u];
 for(let i=0;i<4;i++){const [y0,z0]=row(i/4),[y1,z1]=row((i+1)/4);for(let k=0;k<4;k++){const x0=-w/2+.03+k*(w-.06)/4,x1=x0+(w-.06)/4;pos.push(x0,y0,z0,x1,y0,z0,x1,y1,z1,x0,y0,z0,x1,y1,z1,x0,y1,z1);}}
 const stripe=(x:number)=>Math.floor((x+w/2)/((w-.06)/4)-.02)%2?c1:c2;b.add(tris(pos.slice()),stripe).add(tris(pos.slice(),[0,-1,0]),stripe,0,-.004,0);return b.done();}
export const LIFEGUARD={plank:{w:1.0,h:.24,y:1.52,z:.85}/* on the ladder's front: its rails ran over the letters */} as const;
/** A lifeguard's tower chair ("the keeper's chair": the lifeguard watches the whole beach like a goalkeeper watches the pitch):
 *  splayed white timber legs, braces, a ladder at the front, a bench with arm rests, a striped sun roof, a pennant with a ball
 *  dot, a lifebuoy and a rescue float on the sides. The name plank's lettering is the caller's sign quad (LIFEGUARD.plank). */
export function lifeguardChair(seed:number):Kit{const b=kb(),W=K.white,C=K.cream,f=.72,t=.5,H=1.75,acc=pick([K.red,K.orange,K.coral],seed,1);
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const)b.beam([sx*f,0,sz*f],[sx*t,H,sz*t],.09,.09,W);
 for(const sx of [-1,1]){b.beam([sx*f*.97,.25,-f*.97],[sx*t*1.02,H-.2,t*1.02],.05,.04,C).beam([sx*f*.97,.25,f*.97],[sx*t*1.02,H-.2,-t*1.02],.05,.04,C);}
 b.beam([-f*.9,.5,-f*.9],[f*.9,.5,-f*.9],.05,.05,C).box(t*2+.3,.07,t*2+.3,W,0,H+.035,0).box(t*2+.34,.05,.05,acc,0,H+.03,t+.16);
 // bench, back and arm rests
 b.box(t*2-.1,.06,.5,K.woodL,0,H+.42,-.12).box(t*2-.1,.5,.05,K.woodL,0,H+.72,-.4,.12).box(.06,.42,.06,W,-t+.02,H+.28,.1).box(.06,.42,.06,W,t-.02,H+.28,.1);
 for(const sx of [-1,1])b.box(.07,.05,.56,W,sx*(t-.02),H+.62,-.12).box(.06,.5,.06,W,sx*(t-.02),H+.3,-.38);
 // ladder
 for(const sx of [-1,1])b.beam([sx*.24,0,f+.5],[sx*.24,H+.05,t+.16],.05,.05,W);for(let i=1;i<6;i++){const u=i/6;b.box(.5,.04,.07,C,0,u*(H+.05),f+.5+(t+.16-f-.5)*u);}
 // sun roof on four posts: striped, tilted back
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const)b.beam([sx*(t-.02),H+.07,sz*(t-.05)],[sx*(t+.06),H+(sz>0?1.72:1.5),sz*(t+.02)],.045,.045,W);
 b.add(new T.BoxGeometry(t*2+.5,.05,t*2+.56,6,1,1),(x)=>Math.floor((x+2)/((t*2+.5)/6)+.001)%2?acc:W,0,H+1.64,0,-.21,0);
 // pennant with a ball dot, lifebuoy, rescue float
 b.beam([t+.1,H+1.5,-t-.02],[t+.1,H+2.5,-t-.02],.03,.03,W);const pm=b.at();b.add(tris([0,0,0, 0,-.3,0, .46,-.15,0],[0,0,1]),K.yellow,t+.1,H+2.48,-t-.02).add(tris([0,0,0, 0,-.3,0, .46,-.15,0],[0,0,-1]),K.yellow,t+.1,H+2.48,-t-.02).add(new T.CircleGeometry(.06,6),acc,t+.24,H+2.33,-t-.015).add(new T.CircleGeometry(.06,6),acc,t+.24,H+2.33,-t-.025,0,Math.PI);b.cloth(pm,CLOTH_FLAG,.08,x=>[(x-t-.1)/.46,(x-t-.1)/.46]);
 b.kit(lifebuoy(seed+2,.26),-t-.14,H-.45,0,-Math.PI/2);
 b.add(new T.SphereGeometry(.09,7,4).scale(1,3.2,1),K.orange,t+.13,H-.4,0,0,0,.08).beam([t+.13,H-.1,0],[t+.06,H,0],.015,.015,K.rope);
 b.box(LIFEGUARD.plank.w+.08,LIFEGUARD.plank.h+.06,.04,K.tealD,0,LIFEGUARD.plank.y,LIFEGUARD.plank.z-.03);return b.done();}
/** A surfboard rack: two forked posts, two rails, n boards leaning in a row (each its own paints and length). 2.9 m wide. */
export function surfRack(seed:number,n=4):Kit{const b=kb(),w=.72*n;
 for(const sx of [-1,1]){b.cyl(.06,.075,1.25,DRIFT,sx*w/2,.62,0,6).beam([sx*w/2,.2,-.02],[sx*w/2,.02,-.6],.06,.06,DRIFT_D).cyl(.07,.07,.05,K.rope,sx*w/2,1.02,0,6);}
 b.beam([-w/2-.12,1.05,0],[w/2+.12,1.08,0],.07,.07,DRIFT,6).beam([-w/2-.08,.32,.02],[w/2+.08,.3,.02],.06,.06,DRIFT,6);
 for(let i=0;i<n;i++){if(n>3&&i===Math.floor(rnd(seed,1)*n))continue;const x=-w/2+.36+i*.72;b.kit(surfboard(seed+i*13.1,1.85+rnd(seed,i+3)*.4),x,.02,.34,(rnd(seed,i+8)-.5)*.3,1,-.3);}
 return b.done();}
export const BEACH_SIGN={name:{w:2.0,h:.58,y:2.08},rules:{w:1.5,h:1.02,y:1.2},z:.05} as const;
/** A beach name board, readable from both sides: two driftwood posts, a painted name plank under a little pitched cap, a framed
 *  rules board below, a ball on one post, a lifebuoy on the other. The lettering is the caller's sign quads (BEACH_SIGN: the name
 *  and rules faces at z = +BEACH_SIGN.z and, turned round, at -BEACH_SIGN.z). */
export function beachSign(seed:number,paint:string=K.cream,trim:string=K.teal):Kit{const b=kb(),N=BEACH_SIGN.name,R=BEACH_SIGN.rules,px=N.w/2+.14;
 for(const sx of [-1,1])b.cyl(.075,.095,2.4+sx*.08,DRIFT,sx*px,(2.4+sx*.08)/2,0,6).cyl(.1,.2,.1,S.built,sx*px,.05,0,7);
 for(let i=0;i<3;i++)b.box(N.w+.12-(i===1?0:.06),N.h/3-.012,.08,i===1?paint:K.white,(i-1)*.012,N.y-N.h/2+N.h/6+i*N.h/3,0);
 b.box(N.w+.4,.05,.22,trim,0,N.y+N.h/2+.1,.09,.42).box(N.w+.4,.05,.22,trim,0,N.y+N.h/2+.1,-.09,-.42);
 b.box(R.w+.14,R.h+.14,.06,K.woodD,0,R.y,0).box(R.w,R.h,.08,K.chalk,0,R.y,0);
 for(const sx of [-1,1])b.beam([sx*(R.w/2+.07),R.y+R.h/2-.1,0],[sx*px,R.y+R.h/2,0],.04,.04,K.rope).beam([sx*(R.w/2+.07),R.y-R.h/2+.1,0],[sx*px,R.y-R.h/2+.05,0],.04,.04,K.rope);
 b.kit(football(.1),-px,2.42,0,seed).kit(lifebuoy(seed+1,.2),px,1.55,.08,0);return b.done();}
/** A rope-and-post path edge through the given points ([x,z] relative to the first, which is the kit's origin): chunky driftwood
 *  posts of uneven height with a rope wrap, a thick sagging rope between them. */
export function ropeFence(seed:number,pts:readonly (readonly [number,number])[]):Kit{const b=kb(),top:P3[]=[];
 pts.forEach(([x,z],i)=>{const h=.62+rnd(seed,i)*.22,lx=(rnd(seed,i+20)-.5)*.1,lz=(rnd(seed,i+30)-.5)*.1;b.beam([x,0,z],[x+lx,h,z+lz],.15,.15,DRIFT,6).add(new T.CylinderGeometry(.03,.085,.05,6),DRIFT_D,x+lx,h+.02,z+lz).cyl(.09,.09,.07,K.rope,x+lx*.8,h-.14,z+lz*.8,6).cyl(.1,.2,.07,S.built,x,.035,z,7);top.push([x+lx*.8,h-.14,z+lz*.8]);});
 for(let i=0;i<top.length-1;i++)b.rope(top[i],top[i+1],.14+rnd(seed,i+40)*.08,.028,K.rope,5);return b.done();}
export const ICE_STAND={panel:{w:1.2,h:.3,y:.72,z:.43}} as const;
/** An ice-lolly cart: a painted box on two wheels with a push bar, a striped roof with a scalloped valance, lids, a rack of lollies
 *  in kit colours, a big lolly and a football lolly as its sign, a cool box beside it. The front panel's lettering is the caller's
 *  sign quad (ICE_STAND.panel). */
export function iceStand(seed:number):Kit{const b=kb(),[c1,c2]=pick([[K.coral,K.cream],[K.sea,K.white],[K.pink,K.cream]] as const,seed,1);
 b.add(new T.BoxGeometry(1.4,.78,.82),(_x,y)=>y<-.18?K.teal:K.cream,0,.72,0).box(1.46,.05,.88,K.woodL,0,1.135,0).box(.5,.04,.6,K.metal,-.38,1.17,0).box(.5,.04,.6,K.metal,.38,1.17,0).box(.08,.05,.08,K.ink,-.38,1.2,.2).box(.08,.05,.08,K.ink,.38,1.2,.2);
 for(const sx of [-1,1]){b.add(new T.CylinderGeometry(.32,.32,.07,12),(_x,y)=>Math.abs(y)>.03?K.cream:K.ink,sx*.76,.32,-.1,0,0,Math.PI/2).add(new T.CylinderGeometry(.08,.08,.09,6),K.orange,sx*.77,.32,-.1,0,0,Math.PI/2);}
 b.box(.07,.34,.07,K.woodD,0,.17,.34).beam([-.62,1.0,-.41],[-.62,1.12,-.78],.035,.035,K.metal).beam([.62,1.0,-.41],[.62,1.12,-.78],.035,.035,K.metal).beam([-.66,1.12,-.78],[.66,1.12,-.78],.04,.04,K.woodL,6);
 for(const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]] as const)b.beam([sx*.68,1.15,sz*.4],[sx*.72,2.12,sz*.44],.035,.035,K.white);
 b.add(new T.BoxGeometry(1.72,.05,1.14,8,1,1),(x)=>Math.floor((x+2)/(1.72/8)+.001)%2?c1:c2,0,2.15,0,.08,0);
 for(let i=0;i<8;i++)b.add(new T.CylinderGeometry(.107,.107,.02,8,1,false,0,Math.PI),i%2?c2:c1,-.86+.1075+i*.215,2.1,.6,Math.PI/2,0,Math.PI);
 // the lolly rack on the counter, a big lolly and a football lolly as the sign
 for(let i=0;i<5;i++){const c=[K.orange,K.sea,K.pink,K.yellow,K.leafL][i];b.box(.07,.15,.04,c,-.2+i*.1,1.3,.28).box(.016,.09,.016,K.woodL,-.2+i*.1,1.2,.28);}b.box(.56,.03,.1,K.wood,0,1.16,.28);
 b.box(.02,.4,.02,K.woodL,-.6,2.38,.3).add(new T.BoxGeometry(.24,.42,.1),(_x,y)=>y>.05?K.pink:y>-.07?K.cream:K.orange,-.6,2.76,.3).add(new T.BoxGeometry(.24,.06,.1),K.pink,-.6,2.99,.3).box(.02,.34,.02,K.woodL,.58,2.34,.3).kit(football(.15),.58,2.62,.3,seed);
 b.box(.5,.32,.36,K.sea,1.15,.16,.2,0,-.3).box(.54,.06,.4,K.white,1.15,.35,.2,0,-.3).box(ICE_STAND.panel.w+.08,ICE_STAND.panel.h+.07,.03,c1,0,ICE_STAND.panel.y,ICE_STAND.panel.z-.012);return b.done();}

// -------------------------------------------------------------------------------------------------------------------- 6 lamps
export type LampKit={body:Kit;glow:Kit;/** the light's height over the foot */y:number;/** pool radius */r:number;halo:number};
/** A beach lamp. `post`: a leaning driftwood post with a paper lantern hung from its arm. `torch`: a bamboo torch with a woven
 *  cup and a flame. `jar`: a little storm lantern standing on the sand. `glow` (origin at the same foot) is the lit part: put it
 *  as its own piece and mark it `lit(mesh,1+DUSK_LIT,true)`, then call `glowSpot(x,y0+lamp.y,z,y0+.02,lamp.r,lamp.halo)`. */
export function beachLantern(seed:number,kind:'post'|'torch'|'jar'='post'):LampKit{const b=kb(),g=kb(),warm=pick(['#ffe2a0','#ffd98a','#ffe9b8'],seed,1);
 if(kind==='post'){const h=2.25+rnd(seed,2)*.25,lx=.07,ax=.62;
  b.beam([0,0,0],[lx,h,0],.13,.13,DRIFT,6).cyl(.1,.22,.08,S.built,0,.04,0,7).beam([lx,h-.12,0],[ax,h-.02,0],.05,.05,DRIFT_D).beam([lx,h-.55,0],[ax*.6,h-.07,0],.035,.035,DRIFT_D).cyl(.085,.085,.06,K.rope,lx*.8,h-.42,0,6);
  const ly=h-.42;b.beam([ax-.04,h-.03,0],[ax-.04,ly+.2,0],.014,.014,K.ink).cyl(.05,.09,.04,K.ink,ax-.04,ly+.18,0,7).cyl(.09,.05,.04,K.ink,ax-.04,ly-.18,0,7).add(new T.OctahedronGeometry(.03,0),acc(seed),ax-.04,ly-.24,0);
  for(let i=0;i<3;i++)b.add(new T.CylinderGeometry(.13-(i===1?0:.02),.13-(i===1?0:.02),.014,8,1,true),K.woodD,ax-.04,ly+(i-1)*.09,0);
  g.cyl(.1,.125,.16,warm,ax-.04,ly+.08,0,8).cyl(.125,.1,.16,warm,ax-.04,ly-.08,0,8);return {body:b.done(),glow:g.done(),y:ly,r:3.4,halo:.5};}
 if(kind==='torch'){const h=1.5+rnd(seed,2)*.2;b.cyl(.03,.036,h,K.woodL,0,h/2,0,6).cyl(.1,.2,.07,S.built,0,.035,0,7);for(let i=1;i<4;i++)b.cyl(.043,.043,.03,K.wood,0,i*h/4,0,6);
  b.add(new T.CylinderGeometry(.11,.045,.2,7,1,true),K.wood,0,h+.08,0).add(new T.CylinderGeometry(.11,.045,.2,7,1,true),K.woodD,0,h+.08,0,0,0,0,true).cyl(.115,.115,.03,K.rope,0,h+.17,0,7);
  g.add(new T.OctahedronGeometry(.085,0).scale(1,1.9,1),'#ffc65a',0,h+.3,0).add(new T.OctahedronGeometry(.05,0).scale(1,1.6,1),'#fff1c4',0,h+.26,0,0,.6);return {body:b.done(),glow:g.done(),y:h+.3,r:2.6,halo:.4};}
 b.cyl(.09,.1,.03,K.ink,0,.015,0,7).cyl(.05,.085,.05,K.ink,0,.265,0,7).add(new T.TorusGeometry(.075,.01,3,8,Math.PI),K.ink,0,.29,0);for(let i=0;i<4;i++){const a=i*1.571+.4;b.box(.014,.22,.014,K.ink,Math.cos(a)*.085,.14,Math.sin(a)*.085);}
 g.cyl(.075,.075,.2,warm,0,.14,0,7);return {body:b.done(),glow:g.done(),y:.2,r:1.7,halo:.3};}
const acc=(seed:number)=>pick([K.red,K.teal,K.orange],seed,7);
