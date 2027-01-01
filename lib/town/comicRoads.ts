/**
 * Comic look road details (`?look=comic`, Nov 28 2026 night): the streets of the main island and Coral Cay painted and furnished BY
 * DATA from the road network world.ts already has (canonical streets, junctions, the zebras the kerbs drop for, the paths that cross a
 * street, the Coral Cay roundabout and boulevard). Nothing is placed by hand; `&roads=<n>` (0..1) thins it (0 = bare comic streets).
 *
 * Markings are hand-painted, not ruled: centre dashes and edge lines wobble a few cm and wear (three paint tones, gaps where the paint
 * has gone), stop lines behind each junction zebra on the approaching lane (traffic keeps right, as the Cay's give-way dashes say),
 * zebras where a path crosses a street, give-way "shark's teeth" at the roundabout, a few faded arrows.
 * Surface life: drain grates in the gutters, manhole covers (our football cover by the stadium), patched tarmac, tyre marks through
 * the junctions and round the ring, sand blown onto a road that ends at a beach, grass tufts on the lawn along the pavement (VERGE).
 * Kerbside furniture: bollards beside the path crossings, our own street signs (a ball in a warning triangle, a bike on a round plate),
 * bench + bin + planter groups and bike racks on the lawn just behind the pavement (never on the 2 m pavement itself).
 *
 * Cost: every flat mark is vertex-coloured triangles in ONE piece per 50 m chunk, put into the chunk paint batches (0 draw calls, no
 * shadow: flat, 9-16 mm over the street, the plaza kit's rule for ground pieces); furniture is kits `put` the same way. In comic the
 * shipped box dashes and junction zebras are not built (these replace them). Colliders: bollards, sign posts, benches, bins, planters,
 * racks; marks and tufts are walk-through.
 */
import * as T from 'three';
import {KitBuilder,seedAt,rnd,planter,streetBench,streetBin,edgeClump,COMIC_PAINT as K,type Kit} from './comicProps';
import {bikeRack} from './comicPlaza';
import {dressReact,type DressReactTools} from './dressReact';
import {BENCH_PITCHES,ROADSIDE_GROUPS_TURNED} from './benchFacing';

type Col=string|((x:number,y:number,z:number)=>string);
export type RoadRect={x:number;z:number;w:number;d:number;vertical:boolean;carriageway:number};
export type RoadsInput={
 roads:readonly RoadRect[];junctions:readonly {x:number;z:number}[];
 /** zebras across a street where a path meets it (townDepth sheetCrossings: real crossing points from the path data) */
 crossings:readonly {x:number;z:number;vertical:boolean}[];
 /** the street's drawn top at (x, z) (townDepth groundAt), null off the streets */
 ground:(x:number,z:number)=>{sort:string;y:number}|null;
 /** true where furniture must not stand (buildings + doors, pitches, the Island Line, obstacles, paths) */
 keepClear:(x:number,z:number,r:number)=>boolean;
 /** the Island Line within r */
 rail:(x:number,z:number,r:number)=>boolean;
 /** sand at (x, z) (a road end that runs onto a beach) */
 sand:(x:number,z:number)=>boolean;
 /** Coral Cay: the boulevard's centre line samples east of the ring (flat, y -0.01) and the roundabout */
 cay?:{line:readonly {x:number;z:number;tx:number;tz:number;s:number}[];ring:{x:number;z:number;roadInner:number;roadOuter:number};arms:readonly {x:number;z:number}[];sand:(x:number,z:number)=>boolean;
  /** the causeway's samples where it lands on the Cay, west of the ring (sand drift only) */shore:readonly {x:number;z:number;tx:number;tz:number;s:number}[]};
 /** the stadium (the football manhole covers: the streets nearest it, within 190 m) */
 stadium:{x:number;z:number};
};
export type RoadsTools={put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;obstacles:{x:number;z:number;w:number;d:number}[]}&DressReactTools;

/** Density tiers (a kind is built when its tier <= density): markings first, then the surface, then furniture, then small life. */
export const ROADS_TIER={dash:.15,edge:.15,zebra:.15,stop:.15,giveway:.15,manhole:.4,drain:.4,patch:.4,arrow:.4,bollard:.6,sign:.6,group:.6,bikes:.6,tyre:.8,sand:.8,tuft:.8} as const;
export type RoadMarkKind=keyof typeof ROADS_TIER;
export const ROADS_DENSITY=1;
/** Paint: fresh / worn / nearly gone road white; the kerb-side yellow; covers; patches; rubber. */
export const ROAD_PAINT={white:['#f3ecd4','#e2dac2','#c9c4b0'],yellow:['#efc54e','#d9b250'],iron:'#4c4f4d',ironL:'#6d716d',ironD:'#353836',patch:'#6a716c',seal:'#5a605c',
 rubber:'#5c625e',sand:'#e3cd9f',sandL:'#efdcb2',ball:'#f6f1e2',ballD:'#3a3c3e'} as const;
/** Lift over the street's drawn top (m): paint, covers (over paint where they meet), sand over everything. */
/* layers never stack closer than 4 mm (1 mm apart z-fought into a saw-tooth at 10 m): a rim is a ring, not a disc under a disc */
const LIFT={paint:.012,patch:.008,cover:.016,detail:.021,sand:.026};

const worn=(seed:number)=>(x:number,_y:number,z:number)=>{const r=rnd(seed+Math.round(x*3)*1.3+Math.round(z*3)*2.1,4);return ROAD_PAINT.white[r<.62?0:r<.9?1:2];};

/** Grass a tuft beside a pavement needs all round it (m): its leaves, and the drawn edge of the lawn, which is ragged by about .3 m. */
export const VERGE={r:.75} as const;
/** Build every road detail. Returns the counts and the marks (tests). */
export function dressRoadsComic(t:RoadsTools,I:RoadsInput,density=ROADS_DENSITY){
 const on=(k:RoadMarkKind)=>ROADS_TIER[k]<=density;
 const chunks=new Map<string,{b:KitBuilder;x:number;z:number}>(),marks:{kind:RoadMarkKind;x:number;z:number;yaw?:number}[]=[],solids:{x:number;z:number;w:number;d:number}[]=[];
 let triangles=0,pieces=0;const ends:(string|number|boolean)[][]=[];
 const chunkOf=(x:number,z:number)=>{const ox=Math.floor(x/50)*50,oz=Math.floor(z/50)*50,k=ox+':'+oz;let c=chunks.get(k);if(!c){c={b:new KitBuilder(),x:ox,z:oz};chunks.set(k,c);}return c;};
 const yAt=(x:number,z:number,cayY?:number)=>cayY??(I.ground(x,z)?.y??-.01);
 /** A flat polygon (fan from the first point), each vertex on the street's top + lift. */
 const poly=(pts0:readonly (readonly [number,number])[],col:Col,lift:number,cayY?:number)=>{if(pts0.length<3)return;let area=0;for(let i=0;i<pts0.length;i++){const a=pts0[i],b=pts0[(i+1)%pts0.length];area+=a[0]*b[1]-b[0]*a[1];}
  const pts=area<0?[...pts0].reverse():pts0;/* CCW in (x, z); emitted reversed: front face up */const [cx,cz]=pts[0],c=chunkOf(cx,cz),pos:number[]=[],nor:number[]=[];
  for(let i=1;i<pts.length-1;i++)for(const [x,z] of [pts[0],pts[i+1],pts[i]]){pos.push(x-c.x,yAt(x,z,cayY)+lift,z-c.z);nor.push(0,1,0);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));c.b.addM(g,col,new T.Matrix4());};
 /** A rectangle centred at (x, z), `len` along (ux, uz), `wid` across it. */
 const rect=(x:number,z:number,ux:number,uz:number,len:number,wid:number,col:Col,lift:number,cayY?:number,skew=0)=>{const hx=ux*len/2,hz=uz*len/2,wx=-uz*wid/2,wz=ux*wid/2,sx=ux*skew,sz=uz*skew;
  poly([[x-hx-wx-sx,z-hz-wz-sz],[x+hx-wx-sx,z+hz-wz-sz],[x+hx+wx+sx,z+hz+wz+sz],[x-hx+wx+sx,z-hz+wz+sz]],col,lift,cayY);};
 /** A wobbly painted line from a to b (along a street), cut into pieces of ~1.5 m so it follows the camber; worn gaps. */
 const line=(ax:number,az:number,bx:number,bz:number,wid:number,seed:number,gaps:number,cayY?:number)=>{const L=Math.hypot(bx-ax,bz-az);if(L<.5)return;const ux=(bx-ax)/L,uz=(bz-az)/L,n=Math.max(1,Math.round(L/1.5));
  const wob=(s:number)=>.022*Math.sin(s*.37+seed)+.012*Math.sin(s*1.7+seed*2.3);
  for(let i=0;i<n;i++){if(rnd(seed,i)<gaps)continue;const s0=L*i/n,s1=L*(i+1)/n,w0=wob(s0),w1=wob(s1),k=wid*(.85+.3*rnd(seed,i+50))/2;
   const p=(s:number,o:number):[number,number]=>[ax+ux*s-uz*o,az+uz*s+ux*o];
   poly([p(s0,w0-k),p(s1,w1-k),p(s1,w1+k),p(s0,w0+k)],worn(seed+i),LIFT.paint,cayY);}};
 const mark=(kind:RoadMarkKind,x:number,z:number,yaw?:number)=>{marks.push(yaw===undefined?{kind,x,z}:{kind,x,z,yaw});};/* yaw: bench groups (tests/seat-view.cjs) */
 const nearJunction=(x:number,z:number,r:number)=>I.junctions.some(j=>Math.abs(x-j.x)<r&&Math.abs(z-j.z)<r);
 const nearCrossing=(x:number,z:number,r:number)=>I.crossings.some(k=>Math.hypot(k.x-x,k.z-z)<r);
 /** the nearest place to (along, the kerb on `side`) where a tuft stands on grass with VERGE.r m of grass all round it, clear of walls, doors and props; null: none within 10 m along the street */
 const verge=(a:number,side:number,h:number,P:(a:number,c:number)=>[number,number]):[number,number]|null=>{let best:[number,number]|null=null,far=1e9;const near=marks.filter(m=>m.kind==='tuft');
  for(let c=h+VERGE.r;c<=h+5;c+=.35)for(let k=-20;k<=20;k++){const d=Math.hypot(c-h,k*.5);if(d>=far)continue;const [x,z]=P(a+k*.5,side*c);let ok=!I.keepClear(x,z,VERGE.r)&&!near.some(m=>Math.hypot(m.x-x,m.z-z)<1.2);for(let q=0;ok&&q<8;q++)ok=I.ground(x+Math.cos(q*.785)*VERGE.r,z+Math.sin(q*.785)*VERGE.r)?.sort==='lawn';if(ok){best=[x,z];far=d;}}
  return best;};
 // ---- the main island's streets
 for(const r of I.roads){const v=r.vertical,c=v?r.x:r.z,lo=(v?r.z-r.d/2:r.x-r.w/2),hi=(v?r.z+r.d/2:r.x+r.w/2),h=r.carriageway/2,s0=seedAt(r.x,r.z);
  const P=(along:number,across:number):[number,number]=>v?[c+across,along]:[along,c+across];
  const ux=v?0:1,uz=v?1:0;
  const free=(along:number,clear:number)=>{const [x,z]=P(along,0);return !nearJunction(x,z,6+clear)&&!nearCrossing(x,z,clear+1.5)&&!I.rail(x,z,clear+3);};
  // centre dashes (2 m paint, 4 m gap, the shipped phase), hand-painted
  if(on('dash'))for(let a=Math.ceil((lo+8)/6)*6;a<hi-8;a+=6){if(!free(a,3))continue;const [x,z]=P(a,0),sk=(rnd(s0,a)-.5)*.04;
   if(rnd(s0,a+.5)<.08)continue;/* a dash that has gone */rect(x,z,ux,uz,1.9+rnd(s0,a+1)*.2,.12+rnd(s0,a+2)*.03,worn(s0+a),LIFT.paint,undefined,sk);mark('dash',x,z);}
  // edge lines on streets over 40 m, both sides, broken at junctions, crossings and the line
  if(on('edge')&&hi-lo>40)for(const side of [-1,1]){let a=lo+1,start:number|null=null;const o=side*(h-.45);
   for(;a<=hi-1;a+=.5){const ok=free(a,2.5);if(ok&&start===null)start=a;if((!ok||a>hi-1.5)&&start!==null){if(a-start>2){const [x0,z0]=P(start,o),[x1,z1]=P(a,o);line(x0,z0,x1,z1,.1,s0+side*7+start,.07);mark('edge',(x0+x1)/2,(z0+z1)/2);}start=null;}}}
  // drains in both gutters (every ~16 m, staggered), manholes in the lanes (every ~38 m), patches
  if(on('drain'))for(const side of [-1,1])for(let a=lo+9+(side>0?8:0);a<hi-6;a+=16){if(!free(a,2))continue;const [x,z]=P(a,side*(h-.22));drain(x,z,ux,uz);mark('drain',x,z);}
  if(on('manhole'))for(let a=lo+19+rnd(s0,3)*12;a<hi-8;a+=34+rnd(s0,a)*12){if(!free(a,3))continue;const [x,z]=P(a,(rnd(s0,a+4)<.5?-1:1)*2);
   manhole(x,z,Math.hypot(x-I.stadium.x,z-I.stadium.z)<190,rnd(s0,a+5)*6.28);mark('manhole',x,z);}
  if(on('patch'))for(let a=lo+14+rnd(s0,6)*20;a<hi-8;a+=45+rnd(s0,a+7)*30){if(!free(a,2))continue;const across=(rnd(s0,a+8)-.5)*(h*1.2),[x,z]=P(a,across),l=1.4+rnd(s0,a+9)*1.8,w=.9+rnd(s0,a+10)*1.1;
   patch(x,z,ux,uz,l,w);mark('patch',x,z);}
  // tufts beside the pavement (3D, small): every ~11 m where the dice say, never at a crossing or a junction. Dec 30 2026 (owner: "move these
  // flowers to the grass and not on the walkway and gutter area"): they stood on the kerb; now on the nearest grass behind the pavement (verge)
  if(on('tuft'))for(const side of [-1,1])for(let a=lo+5+rnd(s0,side+20)*6;a<hi-5;a+=7+rnd(s0,a+21)*9){if(!free(a,2.5)||rnd(s0,a+22)<.62)continue;const at=verge(a,side,h,P);if(!at)continue;const [x,z]=at;
   const k=edgeClump(seedAt(x,z),.62+rnd(s0,a+23)*.3,true);place(k,x,yAt(x,z)-.01,z,rnd(s0,a+24)*6.28);mark('tuft',x,z);}
  // a road that ends on a beach: blown sand over its last metres
  if(on('sand'))for(const end of [-1,1]){const a=end<0?lo:hi,[ex,ez]=P(a+end*2.5,0);if(nearJunction(ex,ez,9))continue;ends.push([+ex.toFixed(1),+ez.toFixed(1),I.ground(ex,ez)?.sort??'none',I.sand(ex,ez)]);if(!I.sand(ex,ez))continue;sandDrift(P,a,-end,h,s0+end);const [mx,mz]=P(a-end*1.5,0);mark('sand',mx,mz);}
 }
 // ---- junctions: stop lines on each approaching lane, arrows on some, tyre marks through the middle
 for(const j of I.junctions){const s=seedAt(j.x,j.z);
  for(const vertical of [true,false])for(const side of [-1,1]){const ax=vertical?j.x:j.x+side*7.7,az=vertical?j.z+side*7.7:j.z;
   if(!I.roads.some(r=>r.vertical===vertical&&Math.abs((vertical?r.x:r.z)-(vertical?j.x:j.z))<.001&&(vertical?az:ax)>(vertical?r.z-r.d/2:r.x-r.w/2)+2&&(vertical?az:ax)<(vertical?r.z+r.d/2:r.x+r.w/2)-2)){
    // a dead arm: where it looks onto a beach, sand has blown over the junction's pavement and the asphalt's edge
    const bx=vertical?j.x:j.x+side*9,bz=vertical?j.z+side*9:j.z;ends.push([bx,bz,I.ground(bx,bz)?.sort??'none',I.sand(bx,bz)]);
    if(on('sand')&&I.sand(bx,bz)){const P=(a:number,o:number):[number,number]=>vertical?[j.x+o,a]:[a,j.z+o];sandDrift(P,(vertical?j.z:j.x)+side*6,-side,4,s+side*11+(vertical?5:0));mark('sand',vertical?j.x:j.x+side*5,vertical?j.z+side*5:j.z);}
    continue;}
   if(I.rail(ax,az,5))continue;
   // traffic drives toward the junction (-side along the street) and keeps right: its lane is on the +side half (vertical: x > j.x for side 1)
   const lx=vertical?side:0,lz=vertical?0:-side,ux=vertical?0:1,uz=vertical?1:0;
   if(on('zebra')){const zx=vertical?j.x:j.x+side*6,zz=vertical?j.z+side*6:j.z;for(let n=-3;n<=3.01;n+=1.5){if(rnd(s,n*5+side)<.04)continue;
    rect(zx+(vertical?n:0),zz+(vertical?0:n),vertical?0:1,vertical?1:0,1.55+rnd(s,n+side)*.1,.64,worn(s+n*3+side),LIFT.paint,undefined,(rnd(s,n+side*2)-.5)*.05);}mark('zebra',zx,zz);}
   if(on('stop')){rect(ax+lx*2,az+lz*2,ux,uz,.32,3.7,worn(s+side*3+(vertical?1:0)),LIFT.paint,undefined,(rnd(s,side)-.5)*.05);mark('stop',ax+lx*2,az+lz*2);}
   if(on('arrow')&&rnd(s,side*5+(vertical?2:0))<.45){const bx=vertical?ax:ax+side*7,bz=vertical?az+side*7:az;arrow(bx+lx*2,bz+lz*2,vertical?0:-side,vertical?-side:0,s+side);mark('arrow',bx+lx*2,bz+lz*2);}}
  if(on('tyre')&&rnd(s,9)<.6)tyreArc(j.x,j.z,4.6,rnd(s,10)*4|0,s);
 }
 // ---- zebras where a path crosses a street (the shipped look has dropped kerbs there, no stripes), with bollards
 for(const k of I.crossings){const s=seedAt(k.x,k.z),ux=k.vertical?0:1,uz=k.vertical?1:0;if(I.rail(k.x,k.z,5))continue;
  if(on('zebra')){for(let n=-3.3;n<=3.31;n+=1.2){const x=k.vertical?k.x+n:k.x,z=k.vertical?k.z:k.z+n;if(rnd(s,n+9)<.04)continue;
    rect(x,z,ux,uz,2.5+rnd(s,n)*.15,.6,worn(s+n*7),LIFT.paint,undefined,(rnd(s,n+3)-.5)*.06);}mark('zebra',k.x,k.z);}
  if(on('bollard'))for(const across of [-1,1])for(const along of [-1,1]){const x=k.vertical?k.x+across*4.55:k.x+along*1.75,z=k.vertical?k.z+along*1.75:k.z+across*4.55;
   if(I.keepClear(x,z,.25))continue;dressReact(t,'bollard',()=>place(bollard(s+across*3+along),x,yAt(x,z),z,0));solid(x,z,.24,.24);mark('bollard',x,z);}
 }
 const backToPitch=(x:number,z:number,yaw:number)=>{const bx=-Math.sin(yaw),bz=-Math.cos(yaw);for(let t=1;t<=12;t+=.5){const px=x+bx*t,pz=z+bz*t;if(BENCH_PITCHES.some(p=>Math.abs(px-p.x)<=p.w/2&&Math.abs(pz-p.z)<=p.d/2))return true;}return false;};
 // ---- signs, bench groups and bike racks: on the lawn just behind the pavement (6.4-7.4 m off the centre line), spaced along each street
 for(const r of I.roads){const v=r.vertical,c=v?r.x:r.z,lo=(v?r.z-r.d/2:r.x-r.w/2),hi=(v?r.z+r.d/2:r.x+r.w/2),s0=seedAt(r.x+1,r.z-1);if(hi-lo<30)continue;
  const P=(along:number,across:number):[number,number]=>v?[c+across,along]:[along,c+across];
  const lawn=(along:number,across:number,len:number,dep:number)=>{for(const da of [-len/2,0,len/2])for(const dc of [0,dep]){const [x,z]=P(along+da,across+Math.sign(across)*dc);if(I.ground(x,z)?.sort!=='lawn'||I.keepClear(x,z,.5))return false;}return true;};
  if(on('sign'))for(let a=lo+12+rnd(s0,1)*20;a<hi-10;a+=55+rnd(s0,a)*35){const side=rnd(s0,a+1)<.5?-1:1;if(nearJunction(...P(a,0),9)||!lawn(a,side*6.5,.4,.3))continue;
   const [x,z]=P(a,side*6.5),face=v?(side>0?-Math.PI/2:Math.PI/2):(side>0?Math.PI:0)/* the plate faces the street */;dressReact(t,'sign',()=>place(streetSign(s0+a,rnd(s0,a+2)<.5?'ball':'bike'),x,yAt(x,z),z,face));solid(x,z,.2,.2);mark('sign',x,z);}
  if(on('group'))for(let a=lo+30+rnd(s0,3)*25;a<hi-20;a+=70+rnd(s0,a+3)*40){const side=rnd(s0,a+4)<.5?-1:1,across=side*7.0;if(nearJunction(...P(a,0),12)||!lawn(a,across,4.8,.8))continue;
   const [bx,bz]=P(a,across),street=v?(side>0?-Math.PI/2:Math.PI/2):(side>0?Math.PI:0)/* the bench faces the street */,
    // benches job (Dec 6 2026): a group with a pitch's touchline within 12 m behind it turns round to watch the pitch instead
    // benches3: or a listed group (benchFacing.ts ROADSIDE_GROUPS_TURNED) turns its back to the street to look over the lawn it stands on
    yaw=backToPitch(bx,bz,street)||ROADSIDE_GROUPS_TURNED.some(g=>Math.hypot(g.x-bx,g.z-bz)<1)?street+Math.PI:street,[nx,nz]=P(a+1.55,across),[px,pz]=P(a-1.6,across);
   dressReact(t,'bench',()=>place(streetBench((['slatted','backless','scroll','log'] as const)[Math.floor(rnd(s0,a+5)*4)],{paint:[K.wood,K.teal,K.coral,K.woodL][Math.floor(rnd(s0,a+6)*4)]}),bx,yAt(bx,bz),bz,yaw));solid(bx,bz,v?.6:1.8,v?1.8:.6);
   dressReact(t,['crate','clank'],()=>place(streetBin({kind:(['drum','slatted','dome'] as const)[Math.floor(rnd(s0,a+7)*3)],body:[K.navy,K.teal,K.coral][Math.floor(rnd(s0,a+8)*3)]}),nx,yAt(nx,nz),nz,yaw));solid(nx,nz,.5,.5);
   dressReact(t,'planter',()=>place(planter(seedAt(px,pz)),px,yAt(px,pz),pz,yaw));solid(px,pz,.6,.6);mark('group',bx,bz,yaw);}
  if(on('bikes'))for(let a=lo+50+rnd(s0,9)*30;a<hi-25;a+=120+rnd(s0,a+9)*60){const side=rnd(s0,a+10)<.5?-1:1,across=side*6.9;if(nearJunction(...P(a,0),12)||!lawn(a,across,2.4,.9))continue;
   const [x,z]=P(a,across),p=bikeRack(seedAt(x,z),2),yaw=v?(side>0?-Math.PI/2:Math.PI/2):(side>0?Math.PI:0);dressReact(t,['bike','clank'],()=>place(p.body,x,yAt(x,z),z,yaw));solid(x,z,v?.9:1.8,v?1.8:.9);mark('bikes',x,z);}
 }
 // ---- Coral Cay: the boulevard (flat, y -0.01) and the roundabout
 if(I.cay){const C=I.cay,R=C.ring,Y=-.01;
  const L=C.line,every=(i:number,m:number,o:number)=>i>0&&Math.floor((L[i].s+o)/m)!==Math.floor((L[i-1].s+o)/m);
  for(let i=0;i<L.length;i++){const p=L[i],s=seedAt(p.x,p.z),nx=-p.tz,nz=p.tx;if(every(i,16,4)&&on('drain'))for(const side of [-1,1]){const x=p.x+nx*side*3.78,z=p.z+nz*side*3.78;drain(x,z,p.tx,p.tz,Y);mark('drain',x,z);}
   if(every(i,36,11)&&on('manhole')){const x=p.x+nx*2*(i%2?1:-1),z=p.z+nz*2*(i%2?1:-1);manhole(x,z,false,rnd(s,1)*6.28,Y);mark('manhole',x,z);}
   if(every(i,47,30)&&on('patch')){patch(p.x+nx*1.1,p.z+nz*1.1,p.tx,p.tz,2.1,1.2,Y);mark('patch',p.x,p.z);}}
  // sand blown onto the kerb side where the Cay's street runs past sand (the causeway's landfall, the boulevard)
  if(on('sand'))for(const list of [C.shore,L])for(let i=1;i<list.length;i++){const p=list[i];if(Math.floor(p.s/7)===Math.floor(list[i-1].s/7))continue;const s=seedAt(p.x,p.z),nx=-p.tz,nz=p.tx;
   for(const side of [-1,1]){if(!C.sand(p.x+nx*side*8.5,p.z+nz*side*8.5)||rnd(s,side+40)<.3)continue;
    sandDrift((a,o)=>[p.x+nx*a+p.tx*o,p.z+nz*a+p.tz*o],side*4.6,-side,1.6,s+side);mark('sand',p.x+nx*side*4,p.z+nz*side*4);}}
  // give-way shark's teeth behind the Cay's give-way dashes, on each entering lane (apex toward the ring)
  if(on('giveway'))for(const a of C.arms){const l=Math.hypot(a.x-R.x,a.z-R.z),ox=(a.x-R.x)/l,oz=(a.z-R.z)/l,rx=oz,rz=-ox;
   for(const d of [.7,1.55,2.4,3.25]){const cx=R.x+ox*(R.roadOuter+1.45)+rx*d,cz=R.z+oz*(R.roadOuter+1.45)+rz*d;
    poly([[cx-ox*.42,cz-oz*.42],[cx+ox*.42+rx*.3,cz+oz*.42+rz*.3],[cx+ox*.42-rx*.3,cz+oz*.42-rz*.3]],worn(seedAt(cx,cz)),LIFT.paint,Y);}mark('giveway',R.x+ox*(R.roadOuter+1.45)+rx*2,R.z+oz*(R.roadOuter+1.45)+rz*2);}
  if(on('tyre'))for(let k=0;k<3;k++){const a0=k*2.1+.4,rr=(R.roadInner+R.roadOuter)/2+(k-1)*1.2,n=10;for(let i=0;i<n;i++){const q0=a0+i*.09,q1=q0+.085,w=.07*(1-Math.abs(i-n/2)/n*1.6);if(w<.02)continue;
    const p0:[number,number]=[R.x+Math.cos(q0)*rr,R.z+Math.sin(q0)*rr],p1:[number,number]=[R.x+Math.cos(q1)*rr,R.z+Math.sin(q1)*rr];
    for(const o of [-.75,.75])poly([[p0[0]+Math.cos(q0)*(o-w),p0[1]+Math.sin(q0)*(o-w)],[p1[0]+Math.cos(q1)*(o-w),p1[1]+Math.sin(q1)*(o-w)],[p1[0]+Math.cos(q1)*(o+w),p1[1]+Math.sin(q1)*(o+w)],[p0[0]+Math.cos(q0)*(o+w),p0[1]+Math.sin(q0)*(o+w)]],ROAD_PAINT.rubber,LIFT.patch,Y);}mark('tyre',R.x+Math.cos(a0)*rr,R.z+Math.sin(a0)*rr);}
 }
 // ---- finish: one flat piece per chunk
 for(const c of chunks.values()){const k=c.b.done();if(!k.triangles)continue;const m=t.put(k.geometry,'#ffffff',c.x,0,c.z);m.userData.vertexTint=k.tint;m.userData.depthOwn=true;m.userData.skipRoofObstacle=true;
  m.castShadow=false;m.userData.paintNoShadow=true;m.name='comic-road-marks';triangles+=k.triangles;pieces++;}
 return {density,triangles,pieces,chunks:chunks.size,solids,marks,ends,counts:marks.reduce((o,m)=>{o[m.kind]=(o[m.kind]??0)+1;return o;},{} as Record<string,number>)};

 // ---- helpers (hoisted)
 function place(k:Kit,x:number,y:number,z:number,ry:number){const m=t.put(k.geometry,'#ffffff',x,y,z);m.rotation.set(0,ry,0,'YXZ');m.userData.vertexTint=k.tint;m.userData.skipRoofObstacle=true;m.userData.depthOwn=true;triangles+=k.triangles;pieces++;return m;}
 function solid(x:number,z:number,w:number,d:number){const o={x,z,w,d};t.obstacles.push(o);solids.push(o);}
 function frame(x:number,z:number,ux:number,uz:number,len:number,wid:number,t:number,col:string,lift:number,cayY?:number){/* a rectangle's rim: four strips, no fill */const nx=-uz,nz=ux;
  rect(x+nx*(wid/2-t/2),z+nz*(wid/2-t/2),ux,uz,len,t,col,lift,cayY);rect(x-nx*(wid/2-t/2),z-nz*(wid/2-t/2),ux,uz,len,t,col,lift,cayY);
  rect(x+ux*(len/2-t/2),z+uz*(len/2-t/2),ux,uz,t,wid-2*t,col,lift,cayY);rect(x-ux*(len/2-t/2),z-uz*(len/2-t/2),ux,uz,t,wid-2*t,col,lift,cayY);}
 function patch(x:number,z:number,ux:number,uz:number,l:number,w:number,cayY?:number){rect(x,z,ux,uz,l,w,ROAD_PAINT.patch,LIFT.patch,cayY);frame(x,z,ux,uz,l+.14,w+.14,.07,ROAD_PAINT.seal,LIFT.patch,cayY);}
 function drain(x:number,z:number,ux:number,uz:number,cayY?:number){frame(x,z,ux,uz,.95,.5,.06,ROAD_PAINT.ironL,LIFT.cover,cayY);rect(x,z,ux,uz,.83,.38,ROAD_PAINT.ironD,LIFT.cover,cayY);
  for(let i=-3;i<=3;i++)rect(x+ux*i*.105,z+uz*i*.105,ux,uz,.04,.34,ROAD_PAINT.iron,LIFT.detail,cayY);}
 function manhole(x:number,z:number,football:boolean,turn:number,cayY?:number){const N=14,at=(r:number,i:number):[number,number]=>{const a=turn+i/N*6.2832;return [x+Math.cos(a)*r,z+Math.sin(a)*r];};
  for(let i=0;i<N;i++)poly([at(.36,i),at(.42,i),at(.42,i+1),at(.36,i+1)],ROAD_PAINT.ironL,LIFT.cover,cayY);/* the rim: a ring */
  poly(Array.from({length:N},(_,i)=>at(.36,i)),football?ROAD_PAINT.ball:ROAD_PAINT.iron,LIFT.cover,cayY);
  if(football){const pent=(cx:number,cz:number,r:number,a0:number)=>poly(Array.from({length:5},(_,k)=>[cx+Math.cos(a0+k*1.2566)*r,cz+Math.sin(a0+k*1.2566)*r] as [number,number]),ROAD_PAINT.ballD,LIFT.detail,cayY);
   pent(x,z,.085,turn);for(let i=0;i<5;i++){const a=turn+i*1.2566+.63;pent(x+Math.cos(a)*.27,z+Math.sin(a)*.27,.07,a);}}
  else for(let i=-2;i<=2;i++){const c=Math.cos(turn),s=Math.sin(turn);rect(x+c*i*.12,z+s*i*.12,-s,c,Math.sqrt(Math.max(0,.36*.36-(i*.12)**2))*1.8,.035,ROAD_PAINT.ironD,LIFT.detail,cayY);}}
 function arrow(x:number,z:number,ux:number,uz:number,seed:number){/* a straight-ahead arrow pointing along (ux, uz), faded */const col=(xx:number,yy:number,zz:number)=>{const r=rnd(seed+Math.round(xx*4)+Math.round(zz*4)*3,6);return ROAD_PAINT.white[r<.35?1:2];};
  const nx=-uz,nz=ux,P=(a:number,o:number):[number,number]=>[x+ux*a+nx*o,z+uz*a+nz*o];rect(x-ux*.5,z-uz*.5,ux,uz,2.4,.16,col,LIFT.paint);poly([P(.7,0),P(1.6,0),P(.7,.42)],col,LIFT.paint);poly([P(.7,0),P(.7,-.42),P(1.6,0)],col,LIFT.paint);}
 function tyreArc(cx:number,cz:number,r:number,quarter:number,seed:number){/* a turn's tyre marks: two arcs from one arm to the next */const a0=quarter*Math.PI/2,ox=cx+Math.cos(a0+Math.PI/4)*r*1.41,oz=cz+Math.sin(a0+Math.PI/4)*r*1.41;
  for(const o of [-.8,.8]){const rr=r+o,n=8;for(let i=0;i<n;i++){const q0=a0+Math.PI+i/n*Math.PI/2,q1=q0+Math.PI/2/n*.9,w=.06*(1-Math.abs(i-n/2+.5)/n*1.5)+rnd(seed,i)*.015;
   poly([[ox+Math.cos(q0)*(rr-w),oz+Math.sin(q0)*(rr-w)],[ox+Math.cos(q1)*(rr-w),oz+Math.sin(q1)*(rr-w)],[ox+Math.cos(q1)*(rr+w),oz+Math.sin(q1)*(rr+w)],[ox+Math.cos(q0)*(rr+w),oz+Math.sin(q0)*(rr+w)]],ROAD_PAINT.rubber,LIFT.patch);}}
  mark('tyre',cx,cz);}
 function sandDrift(P:(a:number,o:number)=>[number,number],end:number,inward:number,h:number,seed:number){/* low irregular fans of sand over the last 3 m, thinning inward */
  for(let k=0;k<7;k++){const a=end+inward*(.2+rnd(seed,k)*2.6),o=(rnd(seed,k+10)-.5)*h*1.8,r=.35+rnd(seed,k+20)*.7*(1-Math.abs(a-end)/3.2),pts:[number,number][]=[];if(r<.15)continue;
   for(let i=0;i<7;i++){const q=i/7*6.2832,rr=r*(.7+.5*rnd(seed,k*7+i));const [x,z]=P(a+Math.cos(q)*rr*1.6,o+Math.sin(q)*rr);pts.push([x,z]);}poly(pts,rnd(seed,k+30)<.5?ROAD_PAINT.sand:ROAD_PAINT.sandL,LIFT.sand);}}
}

// ---- kerbside kits -------------------------------------------------------------------------------------------------------------------
/** A bollard: cream post, a club-colour band, a ball cap. 0.8 m. */
export function bollard(seed:number):Kit{const b=new KitBuilder(),band=[K.teal,K.coral,K.navy][Math.floor(rnd(seed,1)*3)];
 b.cyl(.085,.1,.78,K.cream,0,.39,0,8).cyl(.092,.092,.12,band,0,.58,0,8).add(new T.IcosahedronGeometry(.095,0),K.white,0,.84,0).cyl(.12,.12,.04,K.ink,0,.02,0,8);return b.done();}
/** Our street sign: a striped post with a plate, kid-readable symbols only (no words): 'ball' = a ball in a red-rimmed warning triangle
 *  ("balls about"), 'bike' = a bike on a round teal plate ("bikes and scooters welcome"). Faces +z. ~2.2 m. */
export function streetSign(seed:number,kind:'ball'|'bike'):Kit{const b=new KitBuilder(),H=2.05,z=.05;
 b.cyl(.04,.045,H,K.cream,0,H/2,0,6);for(let i=0;i<3;i++)b.cyl(.043,.043,.12,K.teal,0,.35+i*.5,0,6);b.add(new T.IcosahedronGeometry(.06,0),K.yellow,0,H+.02,0);
 if(kind==='ball'){const tri=(r:number,c:string,dz:number)=>b.add(new T.CylinderGeometry(r,r,.02,3),c,0,H-.32,z+dz,Math.PI/2,0,0);
  tri(.36,K.red,0);tri(.27,K.white,.012);b.add(new T.CylinderGeometry(.085,.085,.02,10),K.ink,0,H-.36,z+.024,Math.PI/2).add(new T.CylinderGeometry(.03,.03,.02,5),K.white,0,H-.36,z+.034,Math.PI/2);}
 else{b.add(new T.CylinderGeometry(.3,.3,.02,16),K.white,0,H-.32,z,Math.PI/2).add(new T.CylinderGeometry(.26,.26,.02,16),K.teal,0,H-.32,z+.012,Math.PI/2);
  for(const x of [-.12,.12])b.add(new T.TorusGeometry(.075,.014,4,10),K.white,x,H-.38,z+.026);b.beam([-.12,H-.38,z+.026],[0,H-.26,z+.026],.022,.012,K.white).beam([0,H-.26,z+.026],[.12,H-.38,z+.026],.022,.012,K.white).beam([-.03,H-.24,z+.026],[.05,H-.24,z+.026],.022,.012,K.white);}
 void seed;return b.done();}
