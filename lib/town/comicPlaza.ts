/**
 * Plaza / street-furniture kit for the comic look (Nov 28 2026 night; owner: "that's the level of details we need to have
 * everywhere", "custom and different and not generic"). Same contract as comicProps.ts / comicBeach.ts: every prop is ONE painted
 * geometry (`Kit`), one `put` into the 50 m chunk's paint batch (0 draw calls, 0 materials), deterministic by seed (`seedAt(x,z)`).
 * A plaza prop returns a `PlazaProp`: its body kit and, when it has them, a lit kit (glows at Sunset and Night: `1+DUSK_LIT`), glow
 * spots, lettering quads (regions of the ONE plaza signs atlas) and colliders, all in the prop's own frame (origin = foot, front
 * = +z). comicPlazaDress.ts places them by data (`PlazaDef`). Pure three.js geometry (no DOM): safe to import from tests.
 *
 * Offers: firstTouchFountain (our centrepiece: a golden boot cushioning a ball over a scarf-tiled basin), curvedBench, newsKiosk
 * ("The Back Page"), cafeSet, bikeRack, treePit (shade tree + iron grate + guard), plazaLamp (twin globe lamp with a club banner and
 * a flower basket), buntingLine, bulbString, bulbPole, clockPost (the Kick-Off Clock), noticePillar, standBoard, kickWall (painted
 * goal + bean keeper; mural on the back), keepyUppyPost, buskerSpot, flowerBed (kerb stones, leaf-shaped plants), pigeons, and the
 * flat ground pieces (plazaBorder, slabTiles, ballEmblem, ballRoundel, drainCover, chalkHopscotch, chalkTactics, kickCorner).
 */
import * as T from 'three';
import {KitBuilder,CLOTH_HUNG,CLOTH_PENNANT,pennantA,COMIC_PAINT as K,rnd,pick,football,bulb,awning,roundTable,tableSetting,bistroChair,parasol,barStool,plantOn,streetLamp,crate,type Kit,type P3} from './comicProps';
import {shadeTree} from './comicPlants';

const PI=Math.PI,kb=()=>new KitBuilder();
/** The plaza signs atlas (1024 x 512, one texture and one material for every plaza): region = [x, y, w, h] in pixels. */
export const PLAZA_ATLAS={w:1024,h:512,fascia:[0,0,512,72],mural:[0,72,512,120],plaque:[512,0,512,192],
 poster1:[0,192,160,224],poster2:[160,192,160,224],poster3:[320,192,160,224],poster4:[480,192,160,224],
 board1:[640,192,128,192],board2:[768,192,128,192],board3:[896,192,128,192],news1:[0,416,224,96],news2:[224,416,224,96],
 score:[448,416,192,96],clock:[640,384,192,64],rules:[832,384,192,128]} as const;
export type PlazaRegion=Exclude<keyof typeof PLAZA_ATLAS,'w'|'h'>;
/** A lettering quad in the prop's frame: centre, size, yaw (its face looks along (sin yaw, cos yaw)), optional lean back. */
export type SignQuad={r:PlazaRegion;w:number;h:number;x:number;y:number;z:number;yaw?:number;tilt?:number};
export type GlowAt={x:number;y:number;z:number;r:number;halo?:number};
export type PlazaProp={body:Kit;glow?:Kit;warm?:boolean;signs?:readonly SignQuad[];spots?:readonly GlowAt[];
 /** colliders in the prop's frame: [dx, dz, w, d], or [dx, dz, w, d, 1] for a ROUND one (cornerRadius = half its size; not grown by
  *  the prop's yaw, slid round by stepPlayer). play-snags Dec 7 2026: the round fountain was a 5 m square, the drum pillar a turned
  *  square and the curved bench four turned squares (a 1.26 m staircase of notches 0.35 m proud of the seat): walkers stuck in them. */
 solid?:readonly (readonly [number,number,number,number,number?])[];
 /** the colliders this prop had before play-snags (same frame): the seeded scatter passes keep clearing these (scatterFootprint.ts) */
 scatterSolid?:readonly (readonly [number,number,number,number])[]};
/** Club colour sets (ours): [main, second, dark]. */
export const CLUB_SETS=[[K.teal,K.cream,K.tealD],[K.coral,K.cream,'#b85a44'],[K.navy,K.yellow,'#274c70'],[K.yellow,K.navy,'#d4a52c'],[K.sea,K.white,K.navy]] as const;
export const PLAZA_PAINT={stone:'#d9cdb8',stoneD:'#b8a98f',stoneL:'#f3ead6',iron:'#3f4650',ink:'#2c2433',water:'#7fd0de',waterL:'#c9eef2',waterD:'#5fb0c4',gold:'#e8b23c',goldD:'#c08a2a',
 tileA:'#e6e7ee',tileB:'#dcd0c4',tileC:'#d9dce6'/* cool stone with one warm slab in three (Dec 28 2026; all three were the sand's colour) */,band:'#d98a66',bandD:'#b96a4c',patch:'#b2b6c2',crack:'#8b8e9c',chalk:'#fbf6ea',chalkP:'#f7b9cc',chalkB:'#a9dcf2',chalkY:'#fde28a',line:'#fdfaf0'} as const;
const C=PLAZA_PAINT;

// ------------------------------------------------------------------------------------------------------------ flat helpers
/** A flat polygon facing up (fan from the first point). */
function polyGeo(pts:readonly (readonly [number,number])[],y:number){const p:number[]=[],n:number[]=[];
 for(let i=1;i<pts.length-1;i++){const a=pts[0],b=pts[i],c=pts[i+1],up=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1])>0;
  const order=up?[a,b,c]:[a,c,b];for(const q of order){p.push(q[0],y,q[1]);n.push(0,1,0);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g;}
/** A two-sided triangle (a pennant, a flag). */
function triGeo(a:P3,b:P3,c:P3){const u=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),v=new T.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]),m=u.cross(v).normalize(),p:number[]=[],n:number[]=[];
 for(const q of [a,b,c]){p.push(q[0],q[1],q[2]);n.push(m.x,m.y,m.z);}for(const q of [a,c,b]){p.push(q[0],q[1],q[2]);n.push(-m.x,-m.y,-m.z);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g;}
const flat=(b:KitBuilder,w:number,d:number,c:string,x:number,z:number,y:number,ry=0)=>b.add(new T.PlaneGeometry(w,d),c,x,y,z,-PI/2,ry);
const disc=(b:KitBuilder,r:number,c:string,x:number,z:number,y:number,seg=12)=>b.add(new T.CircleGeometry(r,seg),c,x,y,z,-PI/2);
const ringFlat=(b:KitBuilder,r0:number,r1:number,c:string|((x:number,y:number,z:number)=>string),x:number,z:number,y:number,seg=24,start=0,len=PI*2)=>b.add(new T.RingGeometry(r0,r1,seg,1,start,len),c,x,y,z,-PI/2);
const poly=(b:KitBuilder,pts:readonly (readonly [number,number])[],c:string,y:number)=>b.addM(polyGeo(pts,y),c,new T.Matrix4());
const ngon=(n:number,r:number,cx:number,cz:number,turn=0):[number,number][]=>Array.from({length:n},(_,i)=>[cx+Math.sin(turn+i/n*PI*2)*r,cz+Math.cos(turn+i/n*PI*2)*r] as [number,number]);
/** A flat line from a to b (chalk, paint, a crack). */
const stroke=(b:KitBuilder,ax:number,az:number,bx:number,bz:number,w:number,c:string,y:number)=>{const dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);return flat(b,l,w,c,(ax+bx)/2,(az+bz)/2,y,-Math.atan2(dz,dx));};
/** A flat circle outline made of strokes. */
const circleLine=(b:KitBuilder,cx:number,cz:number,r:number,w:number,c:string,y:number,n=12,from=0,to=PI*2)=>{for(let i=0;i<n;i++){const a=from+(to-from)*i/n,e=from+(to-from)*(i+1)/n;stroke(b,cx+Math.cos(a)*r,cz+Math.sin(a)*r,cx+Math.cos(e)*r,cz+Math.sin(e)*r,w,c,y);}};

// ------------------------------------------------------------------------------------------------------------ ground
/** The scarf border: bars of two paints between two stone lines round a w x d rectangle.
 *  Origin = the rectangle's centre; lies at y. `band` m wide. */
export function plazaBorder(seed:number,w:number,d:number,y=.012,band=.9,set=0):Kit{const b=kb(),[c1,c2]=[[C.band,C.tileA],[K.teal,C.tileA],[K.navy,C.tileA]][set%3],hw=w/2,hd=d/2,bar=1.5;
 for(const s of [-1,1]){// the long sides (along x), then the short ones
  for(let x=-hw+band;x<hw-band-1e-6;x+=bar){const l=Math.min(bar,hw-band-x),i=Math.round((x+hw)/bar);flat(b,l-.05,band-.26,i%2?c1:c2,x+l/2,s*(hd-band/2),y);}
  flat(b,w-band*2,.09,C.stoneD,0,s*(hd-.06),y);flat(b,w-band*2,.09,C.stoneD,0,s*(hd-band+.06),y);
  for(let z=-hd+band;z<hd-band-1e-6;z+=bar){const l=Math.min(bar,hd-band-z),i=Math.round((z+hd)/bar);flat(b,band-.26,l-.05,i%2?c2:c1,s*(hw-band/2),z+l/2,y);}
  flat(b,.09,d-band*2,C.stoneD,s*(hw-.06),0,y);flat(b,.09,d-band*2,C.stoneD,s*(hw-band+.06),0,y);
  }// (the ball roundels in the corners were removed: owner, Nov 29 2026, 'keep it simpler')
 return b.done();}
/** Inset slab tiles in a grid of `cell` m (the paving's own joints stay visible in the gaps): three stone tones, a few patched
 *  slabs (a grey repair with a rim) and cracked ones (a zig-zag line), all by seed. `skip`: cells to leave bare (local x, z). */
export function slabTiles(seed:number,w:number,d:number,cell=3,y=.012,skip?:(x:number,z:number)=>boolean):Kit{const b=kb(),nx=Math.round(w/cell),nz=Math.round(d/cell),g=.08;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=-w/2+(i+.5)*cell,z=-d/2+(j+.5)*cell,s=seed+i*17.3+j*5.9,r=rnd(s,1);if(skip?.(x,z))continue;
  if(r<.52)flat(b,cell-g*2,cell-g*2,(i+j)%2?C.tileA:pick([C.tileB,C.tileC,C.tileA],s,2),x,z,y);
  if(r>.93){const px=x+(rnd(s,3)-.5)*.8,pz=z+(rnd(s,4)-.5)*.8,pw=.9+rnd(s,5)*.9,pd=.7+rnd(s,6)*.7;flat(b,pw+.12,pd+.12,C.crack,px,pz,y+.008);flat(b,pw,pd,C.patch,px,pz,y+.016);}
  else if(r>.86||(r<.07)){let px=x-cell*.4,pz=z+(rnd(s,7)-.5)*1.6;for(let k=0;k<5;k++){const qx=px+cell*.16,qz=pz+(rnd(s,8+k)-.5)*.7;stroke(b,px,pz,qx,qz,.05,C.crack,y+.008);px=qx;pz=qz;}}}
 return b.done();}
/** Our football emblem inlaid in the paving: a ball unwrapped. A navy rim, a cream field, ten rays in two club paints, five navy
 *  pentagons, an inner ring round whatever stands in the middle (r0). Radius r. */
export function ballEmblem(seed:number,r=6.4,r0=3,y=.016):Kit{const b=kb(),[c1,,]=pick(CLUB_SETS,seed,1),c2=K.coral===c1?K.teal:K.coral;
 ringFlat(b,r0,r-.4,C.tileA,0,0,y,40);ringFlat(b,r-.4,r,(x,yy)=>Math.floor((Math.atan2(yy,x)/PI+1)*20)%2?K.navy:'#3f6f9a',0,0,y,40);ringFlat(b,r0,r0+.28,K.navy,0,0,y+.008,32);
 for(let i=0;i<10;i++){const a=i/10*PI*2,p=(rr:number,da:number):[number,number]=>[Math.sin(a+da)*rr,Math.cos(a+da)*rr];
  if(i%2===0){poly(b,[p(r0+.55,0),p((r0+r)/2-.2,.2),p(r-.75,0),p((r0+r)/2-.2,-.2)],i%4===0?c1:c2,y+.008);}
  else{const m=(r0+r)/2+.25,[cx,cz]=p(m,0);poly(b,ngon(5,.62,cx,cz,a+PI),K.navy,y+.008);poly(b,ngon(5,.36,cx,cz,a+PI),C.tileA,y+.016);}}
 return b.done();}
/** A small inlaid football (the arrival spot, the border corners): rim, cream field, a centre pentagon and five rim patches. */
export function ballRoundel(seed:number,r=1.6,y=.014):Kit{const b=kb(),dark=pick([K.navy,K.tealD,K.navy],seed,1);
 disc(b,r,dark,0,0,y,20);disc(b,r*.9,C.line,0,0,y+.008,20);poly(b,ngon(5,r*.3,0,0,0),dark,y+.016);
 for(let i=0;i<5;i++){const a=i/5*PI*2,cx=Math.sin(a)*r*.72,cz=Math.cos(a)*r*.72;poly(b,ngon(5,r*.2,cx,cz,a+PI),dark,y+.016);stroke(b,Math.sin(a)*r*.3,Math.cos(a)*r*.3,Math.sin(a)*r*.55,Math.cos(a)*r*.55,r*.05,dark,y+.016);}
 return b.done();}
/** A drain cover: a square iron grate with slots, or a round cover with a ball cast into it. */
export function drainCover(seed:number,y=.014):Kit{const b=kb();
 if(rnd(seed,1)>.5){flat(b,.62,.62,C.iron,0,0,y);for(let i=0;i<5;i++)flat(b,.5,.045,C.ink,0,-.2+i*.1,y+.008);}
 else{disc(b,.4,C.iron,0,0,y,12);ringFlat(b,.27,.33,'#596270',0,0,y+.008,12);poly(b,ngon(5,.13,0,0,rnd(seed,2)*6),'#596270',y+.008);}
 return b.done();}
/** Chalk hopscotch: ten squares (single, double, single...), a rounded "home" and a pebble; along +z. */
export function chalkHopscotch(seed:number,y=.014):Kit{const b=kb(),s=.8,cols=[C.chalk,C.chalkP,C.chalkB,C.chalkY],w=.1;let z=0,k=0;
 const sq=(x:number,zz:number)=>{const c=cols[k++%4];for(const [ax,az,bx,bz] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])stroke(b,x+ax*s/2,zz+az*s/2,x+bx*s/2,zz+bz*s/2,w,c,y);
  for(let i=0;i<=(k%3);i++)flat(b,.05,.2,c,x-.1+i*.1,zz,y);/* the number, as tally strokes */};
 for(const row of [1,1,2,1,2,1,2]){if(row===1)sq((rnd(seed,k)-.5)*.06,z);else{sq(-s/2,z);sq(s/2,z);}z+=s;}
 circleLine(b,0,z-s/2,s*.8,w,C.chalkY,y,8,0,PI);disc(b,.07,'#8f98a8',.2,s*2.3,y+.02,6);return b.done();}
/** A chalk tactics board on the ground: a half pitch, our four (rings) against their three (crosses), a pass and a run. */
export function chalkTactics(seed:number,y=.014):Kit{const b=kb(),w=.1,c=C.chalk,W=4.6,D=3.2;
 for(const [ax,az,bx,bz] of [[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])stroke(b,ax*W/2,az*D/2,bx*W/2,bz*D/2,w,c,y);
 for(const [ax,az,bx,bz] of [[-.75,-D/2,-.75,-D/2+.7],[-.75,-D/2+.7,.75,-D/2+.7],[.75,-D/2+.7,.75,-D/2]])stroke(b,ax,az,bx,bz,w,c,y);circleLine(b,0,D/2,.6,w,c,y,8,PI,PI*2);
 for(const [x,z] of [[-1.1,.5],[-.2,.1],[.9,.6],[.3,-.5]])circleLine(b,x+(rnd(seed,x)-.5)*.1,z,.15,.05,C.chalkB,y,6);
 for(const [x,z] of [[-.6,-.3],[.6,-.1],[0,-.8]]){stroke(b,x-.13,z-.13,x+.13,z+.13,.05,C.chalkP,y);stroke(b,x-.13,z+.13,x+.13,z-.13,.05,C.chalkP,y);}
 const arrow=(ax:number,az:number,bx:number,bz:number,col:string,dash:boolean)=>{const n=dash?4:1;for(let i=0;i<n;i++){const u=i/n,v=(i+(dash?.6:1))/n;stroke(b,ax+(bx-ax)*u,az+(bz-az)*u,ax+(bx-ax)*v,az+(bz-az)*v,.055,col,y);}
  const a=Math.atan2(bz-az,bx-ax);for(const s of [-1,1])stroke(b,bx,bz,bx-Math.cos(a+s*.5)*.24,bz-Math.sin(a+s*.5)*.24,.055,col,y);};
 arrow(-.2,.1,.75,.5,C.chalkY,false);arrow(.3,-.5,.55,-1.0,C.chalkY,true);arrow(-1.1,.5,-.9,-.7,C.chalkY,true);return b.done();}
/** The kick-about corner's paint in front of the kick wall (the wall stands at z = 0, play toward -z in this frame... i.e. the
 *  goal line is z = 0 and the box reaches to z = box): a goal area, a penalty spot with its arc, a keepy-uppy circle with footprints. */
export function kickCorner(seed:number,goal=4,box=2.2,y=.014):Kit{const b=kb(),w=.09,c=C.line;
 stroke(b,-goal/2,0,-goal/2,box,w,c,y);stroke(b,goal/2,0,goal/2,box,w,c,y);stroke(b,-goal/2-w/2,box,goal/2+w/2,box,w,c,y);disc(b,.11,c,0,box+1.3,y,8);circleLine(b,0,box+1.3,1.25,w,c,y,7,.25,PI-.25);
 const kx=goal/2+1.1,kz=box+2.1;circleLine(b,kx,kz,.85,w,K.yellow,y,12);for(const s of [-1,1]){b.add(new T.CircleGeometry(.1,6).scale(1,1.7,1),K.yellow,kx+s*.16,y,kz+s*.04,-PI/2,s*.15);}
 for(let i=0;i<3;i++)flat(b,.5,.09,K.yellow,kx-1.5,kz-.3+i*.3,y);/* stepping marks: left, right, left */
 void seed;return b.done();}

// ------------------------------------------------------------------------------------------------------------ centrepiece
/** A football boot (statue scale 1): heel at the origin, toe along +z. */
function bootKit(c:string,dark:string,stripe:string):Kit{const b=kb();
 b.box(.46,.1,1.42,dark,0,.13,.72);for(const [x,z] of [[-.14,.2],[.14,.2],[-.15,.85],[.15,.85],[-.12,1.2],[.12,1.2]])b.cyl(.035,.055,.09,stripe,x,.045,z,5);
 b.box(.44,.56,.5,c,0,.46,.27).box(.47,.1,.52,stripe,0,.77,.27).box(.44,.4,.52,c,0,.38,.76);
 b.add(new T.SphereGeometry(.25,8,5).scale(.9,.78,1.3),c,0,.36,1.14);b.box(.28,.3,.07,stripe,0,.66,.55,-.6);
 for(let i=0;i<3;i++){b.box(.3,.035,.07,K.white,0,.6-i*.012,.68+i*.14);for(const s of [-1,1])b.box(.02,.36,.1,stripe,s*.228,.38,.62+i*.15,.5);}
 b.box(.1,.16,.05,stripe,0,.62,.02);return b.done();}
export const FOUNTAIN={r:2.78,plaque:{w:.96,h:.36,z:3.25,y:.62,tilt:-.75}} as const;
/** The First Touch Fountain: a golden boot cushioning a ball on a stepped plinth, five ball spouts, a scarf-tiled basin with a
 *  cream coping, ripples where the jets land, a stone lectern with the name plaque on the +z side. ~1,900 triangles. */
export function firstTouchFountain(seed:number):PlazaProp{const b=kb(),R=2.6,[c1,c2]=pick([[K.teal,K.cream],[K.coral,K.cream]] as const,seed,1);
 b.cyl(R+.16,R+.2,.16,C.stoneD,0,.08,0,20);b.add(new T.CylinderGeometry(R,R+.08,.5,20,1,true),(x,_y,z)=>Math.floor((Math.atan2(z,x)/PI+1)*10+.5)%2?c1:c2,0,.39,0);
 b.cyl(R+.18,R+.18,.08,C.stoneL,0,.66,0,20);b.add(new T.CylinderGeometry(R-.32,R-.32,.3,20,1,true),C.waterD,0,.56,0,0,0,0,true);ringFlat(b,R-.32,R+.18,C.stoneL,0,0,.701,20);
 disc(b,R-.32,C.water,0,0,.5,20);
 b.cyl(.95,1.05,.5,C.stone,0,.7,0,8).cyl(1.02,1.02,.08,C.stoneL,0,.97,0,8).cyl(.66,.72,.5,C.stone,0,1.24,0,8).cyl(.82,.7,.12,C.stoneL,0,1.55,0,8);
 for(let i=0;i<5;i++){const a=i/5*PI*2+.3,sx=Math.sin(a),sz=Math.cos(a);b.kit(football(.13,K.navy),sx*.78,1.16,sz*.78);b.rope([sx*.86,1.16,sz*.86],[sx*1.85,.52,sz*1.85],-.34,.04,C.waterL,5);
  ringFlat(b,.2,.3,C.waterL,sx*1.85,sz*1.85,.505,8);ringFlat(b,.42,.48,C.waterL,sx*1.85,sz*1.85,.504,8);}
 ringFlat(b,1.2,1.27,C.waterL,0,0,.503,16);
 b.kit(bootKit(C.gold,C.goldD,K.navy),0,1.66,-1.12,0,1.75,-.42);b.kit(football(.5,K.navy),0,4.0,.82);
 // lectern + plaque backing
 const P=FOUNTAIN.plaque;b.box(.5,.5,.3,C.stone,0,.25,P.z).box(1.1,.06,.5,C.stoneD,0,P.y-.03,P.z,P.tilt+PI/2).box(1.02,.05,.42,K.navy,0,P.y-.012,P.z+.008,P.tilt+PI/2);
 return {body:b.done(),signs:[{r:'plaque',w:P.w,h:P.h,x:0,y:P.y+.02,z:P.z+.03,yaw:0,tilt:P.tilt}],solid:[[0,0,R*2-.2,R*2-.2,1],[0,P.z-.3,1.1,1.1]]/* the plaque's box reaches back to the basin: no 0.5 m slot between them */,scatterSolid:[[0,0,R*2-.2,R*2-.2],[0,P.z,1.1,.5]]};}

// ------------------------------------------------------------------------------------------------------------ furniture
/** A curved slatted bench on a circle of `radius` (the kit's origin is the circle's centre; the bench sits at +z and faces the
 *  centre), `arc` radians long: three seat slats, two back slats, iron legs, scrolled ends. 5 paints. */
export function curvedBench(seed:number,radius=4.9,arc=.8):PlazaProp{const b=kb(),n=Math.max(4,Math.round(radius*arc/.5)),paint=pick([K.wood,K.teal,K.coral,K.woodL,K.navy],seed,1),da=arc/n,solid:[number,number,number,number,number][]=[],scatterSolid:[number,number,number,number][]=[];
 for(let i=0;i<n;i++){const a=-arc/2+(i+.5)*da,at=(r:number):[number,number]=>[Math.sin(a)*r,Math.cos(a)*r];
  for(const [r,y,h,d] of [[radius-.17,.46,.045,.14],[radius,.46,.045,.14],[radius+.17,.47,.045,.14],[radius+.3,.72,.12,.04],[radius+.33,.9,.12,.04]] as const){const [x,z]=at(r);b.box((r+.02)*da+.012,h,d,paint,x,y,z,0,a);}
  if(i%2===0||i===n-1){const [x,z]=at(radius+.03);b.box(.06,.44,.5,C.iron,x,.22,z,0,a);const [bx,bz]=at(radius+.32);b.box(.05,.55,.05,C.iron,bx,.7,bz,0,a);}
  // one round collider per segment over the seat + backrest (radius-.24 .. radius+.4), 0.5 m apart: a smooth arc the walker slides along
  {const [x,z]=at(radius+.08);solid.push([x,z,.7,.7,1]);}
  if(i%2===0){const [x,z]=at(radius);scatterSolid.push([x,z,.9,.9]);}}
 for(const s of [-1,1]){const a=s*arc/2,x=Math.sin(a),z=Math.cos(a);b.box(.06,.05,.5,C.iron,x*(radius+.05),.66,z*(radius+.05),0,a);b.cyl(.05,.05,.07,K.yellow,x*(radius-.2),.66,z*(radius-.2),6);}
 return {body:b.done(),solid,scatterSolid};}
export const KIOSK={w:2.6,d:2,fascia:{w:2.5,h:.35,y:2.6,z:1.305}/* in front of the cornice, which ran across the letters */,news:{w:.7,h:.3,y:.62,z:1.025}} as const;
/** "The Back Page": a newspaper / snack kiosk. Board walls with corner posts, a lit hatch full of magazines, a counter with paper
 *  stacks and a sweets jar, a striped awning, a name fascia, a stepped roof with a football finial, magazine racks on both sides,
 *  a postcard spinner and a crate of balls. Front = +z. ~1,500 triangles; the hatch and the pendant bulbs are the lit kit. */
export function newsKiosk(seed:number):PlazaProp{const b=kb(),g=kb(),W=KIOSK.w,D=KIOSK.d,[c1,c2,cd]=pick([[K.teal,K.coral,K.tealD],[K.navy,K.yellow,'#274c70']] as const,seed,1),covers=[K.coral,K.yellow,K.sea,K.white,K.pink,K.leaf,K.orange,K.violet,K.cream];
 b.box(W+.14,.14,D+.14,C.stoneD,0,.07,0).box(W,2.3,D,c1,0,1.29,0).box(W+.05,.28,D+.05,cd,0,.28,0);
 for(const sx of [-1,1])for(const sz of [-1,1])b.box(.14,2.34,.14,K.cream,sx*(W/2-.02),1.31,sz*(D/2-.02));
 for(let i=1;i<6;i++){b.box(.025,1.9,.02,cd,-W/2+i*W/6,1.45,-D/2-.006);for(const s of [-1,1])if(i<5)b.box(.02,.75,.025,cd,s*(W/2+.006),.82,-D/2+i*D/5);}
 // hatch: dark recess, lit interior (glow), two shelves of covers, hanging magazines
 b.box(1.84,1.14,.04,cd,0,1.72,D/2+.004);g.box(1.7,1.0,.03,'#ffe2a6',0,1.72,D/2+.02);
 for(const [y,n] of [[1.98,7],[1.6,6]] as const){b.box(1.7,.04,.1,K.woodD,0,y-.15,D/2+.07);for(let i=0;i<n;i++){const x=-.72+i*(1.44/(n-1));b.box(.19,.26,.02,pick(covers,seed+i*3.1+y,2),x,y,D/2+.06,-.12);b.box(.19,.07,.022,pick(covers,seed+i*1.7+y,3),x,y+.08,D/2+.064,-.12);}}
 b.box(2.0,.07,.46,K.wood,0,1.1,D/2+.2).box(1.9,.5,.04,K.cream,0,.62,D/2+.01);for(const s of [-1,1])b.beam([s*.85,.78,D/2+.02],[s*.85,1.07,D/2+.38],.05,.05,cd);
 for(const [x,h] of [[-.7,.14],[-.38,.08]] as const){b.box(.3,h,.22,K.white,x,1.135+h/2,D/2+.24);b.box(.31,.02,.23,K.ink,x,1.135+h*.5,D/2+.24);}
 b.cyl(.085,.085,.2,K.glass,.6,1.235,D/2+.24,8).cyl(.09,.09,.04,K.red,.6,1.355,D/2+.24,8);for(let i=0;i<4;i++)b.cyl(.03,.03,.14,pick([K.pink,K.yellow,K.sea,K.orange],seed+i,4),.25+i*.05,1.2,D/2+.3+(i%2)*.05,5);
 // awning, fascia, roof
 b.kit(awning(W+.2,.95,.34,7,c2,K.cream),0,2.4,D/2);b.box(W+.1,.44,.3,K.navy,0,KIOSK.fascia.y,D/2+.145).box(W+.16,.05,.33,K.yellow,0,KIOSK.fascia.y+.24,D/2+.145);
 b.box(W+.5,.1,D+.5,K.cream,0,2.5,-.02);b.add(new T.CylinderGeometry(1.0,1.5,.36,8).scale(1.12,1,.9),c1,0,2.73,0);b.add(new T.CylinderGeometry(.45,1.0,.3,8).scale(1.12,1,.9),K.cream,0,3.06,0);
 b.add(new T.CylinderGeometry(.12,.45,.22,8).scale(1.12,1,.9),c2,0,3.32,0);b.cyl(.03,.03,.2,C.iron,0,3.5,0,5);b.kit(football(.17,K.navy),0,3.72,0);
 // side racks: three rows of magazines each side; a rolled-paper bucket; a postcard spinner; a crate of balls
 for(const s of [-1,1])for(let r=0;r<3;r++){b.box(.05,.03,1.3,K.woodD,s*(W/2+.03),1.25+r*.36,.1);for(let i=0;i<5;i++)b.box(.02,.26,.2,pick(covers,seed+s*7+r*3+i,5),s*(W/2+.05),1.4+r*.36,-.42+i*.26,0,0,s*.14);}
 b.cyl(.03,.03,1.5,C.iron,W/2+.7,.75,D/2+.1,5).cyl(.2,.2,.03,C.iron,W/2+.7,.02,D/2+.1,8);for(let r=0;r<3;r++)for(let i=0;i<4;i++){const a=i*PI/2+r*.5;b.box(.16,.22,.015,pick(covers,seed+r*5+i,6),W/2+.7+Math.sin(a)*.13,.75+r*.3,D/2+.1+Math.cos(a)*.13,0,a);}
 b.kit(football(.09,K.red),W/2+.7,1.58,D/2+.1);b.kit(crate(seed,'balls'),-W/2-.45,0,D/2-.1,.3);
 for(const s of [-1,1])g.kit(bulb(seed+s,true),s*.85,2.12,D/2+.62);
 const F=KIOSK.fascia,N=KIOSK.news;
 return {body:b.done(),glow:g.done(),signs:[{r:'fascia',w:F.w,h:F.h,x:0,y:F.y,z:F.z,yaw:0},{r:'news1',w:N.w,h:N.h,x:-.48,y:N.y,z:N.z+.012},{r:'news2',w:N.w,h:N.h,x:.48,y:N.y,z:N.z+.012}],
  spots:[{x:0,y:2.1,z:D/2+.7,r:4.2,halo:.5}],solid:[[0,.1,W+.2,D+.5],[W/2+.45,D/2+.1,.9,.4]]/* play-snags: the spinner's box reaches back to the kiosk (was a 0.4 m slot) */,scatterSolid:[[0,.1,W+.2,D+.5],[W/2+.7,D/2+.1,.4,.4]]};}
/** A café table set: a round table with a setting, two or three bistro chairs turned to it, sometimes a parasol. */
export function cafeSet(seed:number,shade=true):PlazaProp{const b=kb(),n=rnd(seed,1)>.45?3:2,a0=rnd(seed,2)*6.28;
 b.kit(roundTable(seed,.44));b.kit(tableSetting(seed+1),0,.74,0,a0);if(shade)b.kit(parasol(seed+2,1.35,2.4));
 for(let i=0;i<n;i++){const a=a0+i*(PI*2/n)+(rnd(seed,3+i)-.5)*.5,r=.78+rnd(seed,6+i)*.12;b.kit(bistroChair(seed+i*3.3),Math.sin(a)*r,0,Math.cos(a)*r,a+PI+(rnd(seed,9+i)-.5)*.4);}
 return {body:b.done(),solid:[[0,0,1,1]]};}
/** One bicycle along +x (wheels at x = +-.5), its own paint, sometimes a basket or a ball in a net bag. ~330 triangles. */
function bicycle(seed:number):Kit{const b=kb(),c=pick([K.coral,K.teal,K.yellow,K.sea,K.cream,K.red,K.violet],seed,1),r=.33,tyre=C.ink;
 for(const x of [-.5,.5]){b.add(new T.TorusGeometry(r,.03,4,12),tyre,x,r,0);b.add(new T.TorusGeometry(r*.5,.012,3,6),'#b7bfca',x,r,0);b.cyl(.035,.035,.08,C.iron,x,r,0,5);}
 const seat:P3=[-.17,.84,0],bb:P3=[-.05,.33,0],head:P3=[.34,.8,0],rear:P3=[-.5,r,0],front:P3=[.5,r,0];
 for(const [p,q] of [[rear,seat],[rear,bb],[bb,seat],[bb,head],[seat,head],[head,front]] as const)b.beam(p,q,.04,.04,c);
 b.beam(seat,[-.2,.93,0],.03,.03,C.iron).box(.26,.05,.11,C.ink,-.2,.95,0).beam(head,[.33,1.0,0],.03,.03,C.iron).beam([.33,1.0,-.24],[.33,1.0,.24],.035,.035,C.iron);
 for(const s of [-1,1])b.box(.06,.05,.09,C.ink,.33,1.0,s*.22);b.box(.16,.02,.07,C.ink,-.02,.33,.1);
 if(rnd(seed,2)>.5){b.box(.26,.2,.3,K.wood,.52,.86,0).box(.28,.03,.32,K.woodD,.52,.97,0);if(rnd(seed,3)>.4)b.kit(football(.1),.52,1.0,0);}
 else if(rnd(seed,3)>.5){b.box(.3,.03,.14,C.iron,-.52,.72,0);b.kit(football(.1,K.red),-.52,.84,0);}
 return b.done();}
/** A bike rack: `n` bikes leaning in a row of iron hoops (row along x), one hoop left empty. */
export function bikeRack(seed:number,n=3):PlazaProp{const b=kb(),gap=.72,x0=-(n*gap)/2;
 for(let i=0;i<=n;i++){const x=x0+i*gap;b.beam([x,0,-.3],[x,.8,-.3],.05,.05,K.teal).beam([x,0,.3],[x,.8,.3],.05,.05,K.teal).beam([x,.8,-.32],[x,.8,.32],.05,.05,K.teal);}
 for(let i=0;i<n;i++){if(i===1&&n>3&&rnd(seed,9)>.3)continue;const lean=(rnd(seed,i)-.5)*.3;b.kit(bicycle(seed+i*5.7),x0+(i+.5)*gap+lean*.2,0,(rnd(seed,i+4)-.5)*.2,PI/2+(rnd(seed,i+7)-.5)*.12,1,0);}
 return {body:b.done(),solid:[[0,0,n*gap+.3,1.7]]};}
/** A tree in the paving: a square iron grate with a slotted ring round the soil, a hooped tree guard in a club paint and a shade
 *  tree (comicPlants.ts: separate leaf masses, so its shadow is dappled). flags: 1 a ball stuck in the crown, 2 blossom. */
export function treePit(seed:number,h=5.4,flags=0):PlazaProp{const b=kb(),c=pick([K.teal,K.navy,K.coral,'#3f4650'],seed,1),y=.016;
 flat(b,1.7,1.7,C.iron,0,0,y);ringFlat(b,.36,.76,(x,yy)=>Math.floor((Math.atan2(yy,x)/PI+1)*8)%2?C.ink:'#596270',0,0,y+.008,16);disc(b,.36,K.soil,0,0,y+.008,10);
 for(const [x,z] of [[-.7,-.7],[.7,-.7],[.7,.7],[-.7,.7]])disc(b,.05,'#596270',x,z,y+.008,5);
 for(let i=0;i<6;i++){const a=i/6*PI*2;b.beam([Math.sin(a)*.3,0,Math.cos(a)*.3],[Math.sin(a)*.36,1.3,Math.cos(a)*.36],.035,.035,c);}
 for(const [yy,r] of [[.4,.32],[1.1,.36],[1.3,.38]] as const)b.add(new T.TorusGeometry(r,.022,4,10),c,0,yy,0,PI/2);
 const crown=shadeTree(seed,h,{ball:(flags&1)>0,blossom:(flags&2)>0,species:'street'});b.kit(crown);const body=b.done();body.noLand=crown.noLand;return {body,solid:[[0,0,.8,.8]]};}
export const PLAZA_LAMP={h:3.5,line:3.26} as const;
/** A plaza lamp with character: a twin-arm lamp (globe / swan / lantern heads by `kind`), a fluted base with a ball collar, a club
 *  banner on a bracket and a hanging flower basket. The glass is the lit kit; one glow spot with a halo. */
export function plazaLamp(seed:number,kind:0|1|2=0,set=0):PlazaProp{const b=kb(),g=kb(),[c1,c2,cd]=CLUB_SETS[set%CLUB_SETS.length],H=PLAZA_LAMP.h,k=(['globe','swan','lantern'] as const)[kind];
 let ly:number=H;for(const ry of [0,PI]){const L=streetLamp(k,{h:H,reach:.62,accent:c1,dark:cd});b.kit(L.body,0,0,0,ry);g.kit(L.glass,0,0,0,ry);ly=L.lens[1];}
 b.cyl(.11,.16,.5,cd,0,.25,0,8).cyl(.14,.14,.06,c2,0,.53,0,8);b.kit(football(.09,cd),0,H+.2,0);b.cyl(.1,.1,.05,c2,0,H-.5,0,6);
 // banner (toward +x) and basket (toward -x)
 b.beam([0,H-.55,0],[.55,H-.55,0],.03,.03,C.iron).beam([0,H-1.55,0],[.5,H-1.55,0],.025,.025,C.iron);
 {const m=b.at();b.addM(new T.PlaneGeometry(.42,.94,1,3),(_x,yy)=>yy>.16?c1:yy>-.16?c2:c1,new T.Matrix4().makeTranslation(.3,H-1.05,0));b.addM(new T.PlaneGeometry(.42,.94,1,3).rotateY(PI),(_x,yy)=>yy>.16?c1:yy>-.16?c2:c1,new T.Matrix4().makeTranslation(.3,H-1.05,-.004));
  b.cloth(m,CLOTH_HUNG,.06,(_x,y)=>[Math.sin(PI*(H-.58-y)/.94)*.8,0]);}// held top and bottom: the banner bellies
 b.beam([0,H-.9,0],[-.5,H-.8,0],.03,.03,C.iron);for(const s of [-1,1])b.beam([-.5,H-.8,0],[-.5+s*.13,H-1.16,0],.012,.012,C.ink);
 b.cyl(.2,.1,.2,K.woodD,-.5,H-1.25,0,7);const p=kb();plantOn(p,seed+3,rnd(seed,5)>.5?'flowers':'bushy',.2,0,.8);b.kit(p.done(),-.5,H-1.16,0);
 return {body:b.done(),glow:g.done(),warm:true,spots:[{x:0,y:ly,z:0,r:5.2,halo:.85}],solid:[[0,0,.34,.34]]};}
/** A striped pole for string lights (a ball on top). */
export function bulbPole(seed:number,h=3.1):PlazaProp{const b=kb(),[c1,c2]=pick(CLUB_SETS,seed,1);
 b.cyl(.1,.13,.3,C.iron,0,.15,0,6);for(let i=0;i<6;i++)b.cyl(.045,.045,(h-.3)/6,i%2?c1:c2,0,.3+(i+.5)*(h-.3)/6,0,6);b.kit(football(.1,K.navy),0,h+.08,0);return {body:b.done(),solid:[[0,0,.3,.3]]};}
/** Bunting from the origin to `to` (relative), sagging: a cord and pennants in club colours (two-sided). */
export function buntingLine(seed:number,to:P3,sag=.45,set=0):PlazaProp{const b=kb(),len=Math.hypot(to[0],to[1],to[2]),n=Math.max(5,Math.round(len/.55)),cols=[...CLUB_SETS[set%CLUB_SETS.length].slice(0,2),...CLUB_SETS[(set+1)%CLUB_SETS.length].slice(0,1),K.yellow];
 b.rope([0,0,0],to,sag,.014,C.ink,8);const ux=to[0]/len,uz=to[2]/len,h2=to[0]*to[0]+to[2]*to[2]||1,ride=Math.min(1,len/8),str=(x:number,z:number)=>Math.sin(PI*Math.max(0,Math.min(1,(x*to[0]+z*to[2])/h2)))*ride;
 b.cloth(0,CLOTH_PENNANT,0,(x,_y,z)=>[0,pennantA(str(x,z))]);// the cord sways and its sag breathes; each pennant rides on it and swings on its own
 for(let i=0;i<n;i++){const u=(i+.5)/n,x=to[0]*u,y=to[1]*u-Math.sin(u*PI)*sag,z=to[2]*u,w=.17,drop=.34+rnd(seed,i)*.06,m=b.at();
  b.addM(triGeo([x-ux*w,y,z-uz*w],[x+ux*w,y,z+uz*w],[x+(rnd(seed,i+40)-.5)*.05,y-drop,z]),cols[i%cols.length],new T.Matrix4());b.cloth(m,CLOTH_PENNANT,drop*.36,(px,py,pz)=>[(y-py)/drop,pennantA(str(px,pz))]);}
 return {body:b.done()};}
/** A string of bulbs from the origin to `to` (relative): the cord is the body, the bulbs the lit kit; a glow spot every third bulb
 *  (y = height above the floor at the origin, `floor` m below it). */
export function bulbString(seed:number,to:P3,sag=.4,floor=3,warm=true):PlazaProp{const b=kb(),g=kb(),len=Math.hypot(to[0],to[1],to[2]),n=Math.max(4,Math.round(len/.9)),spots:GlowAt[]=[];
 b.rope([0,0,0],to,sag,.014,C.ink,8);
 for(let i=0;i<n;i++){const u=(i+.5)/n,x=to[0]*u,y=to[1]*u-Math.sin(u*PI)*sag,z=to[2]*u;g.kit(bulb(seed+i*1.9,warm),x,y,z);if(i%3===1)spots.push({x,y:y-.08,z,r:3.4,halo:.5});}
 void floor;return {body:b.done(),glow:g.done(),spots};}
export const CLOCK={plate:{w:.6,h:.2,y:2.62,z:.1}/* clear of the post on both sides */} as const;
/** The Kick-Off Clock: a fluted post, a two-faced drum clock set to three o'clock, tick marks, scroll brackets, a ball finial and
 *  a name plate on both sides. */
export function clockPost(seed:number):PlazaProp{const b=kb(),[c1,c2,cd]=pick(CLUB_SETS,seed,1),Y=3.3;
 b.cyl(.16,.24,.5,cd,0,.25,0,8).cyl(.2,.2,.06,c2,0,.53,0,8).cyl(.075,.09,2.2,C.iron,0,1.65,0,6).cyl(.12,.12,.06,c2,0,2.78,0,8);
 b.add(new T.CylinderGeometry(.46,.46,.2,16),cd,0,Y,0,PI/2);b.add(new T.TorusGeometry(.46,.035,4,16),c2,0,Y,.1);b.add(new T.TorusGeometry(.46,.035,4,16),c2,0,Y,-.1);
 for(const s of [1,-1]){const ry=s>0?0:PI,z=s*.104;b.add(new T.CircleGeometry(.41,16),K.cream,0,Y,z,0,ry);
  for(let i=0;i<12;i++){const a=i/12*PI*2;b.box(i%3?.025:.045,i%3?.07:.11,.012,cd,Math.sin(a)*.34,Y+Math.cos(a)*.34,z+s*.006,0,0,-a);}
  b.box(.05,.3,.014,C.ink,0,Y+.13,z+s*.01).box(.2,.06,.014,C.ink,s*.09,Y,z+s*.012);b.cyl(.035,.035,.03,c1,0,Y,z+s*.012,6);}
 for(const s of [-1,1]){b.add(new T.TorusGeometry(.16,.02,4,8,PI),C.iron,s*.3,2.84,0,0,0,s>0?0:PI);}
 b.cyl(.03,.03,.14,C.iron,0,Y+.52,0,5);b.kit(football(.13,K.navy),0,Y+.7,0);const P=CLOCK.plate;b.box(P.w+.08,P.h+.08,.19,cd,0,P.y,0);
 return {body:b.done(),signs:[{r:'clock',w:P.w,h:P.h,x:0,y:P.y,z:P.z,yaw:0},{r:'clock',w:P.w,h:P.h,x:0,y:P.y,z:-P.z,yaw:PI}],solid:[[0,0,.5,.5]]};}
export const PILLAR={r:.7,poster:{w:.48,h:.672,y:1.5}} as const;
/** A notice pillar: an eight-sided drum on a dark base, four match posters (lettering quads) and four painted bills between them,
 *  a cornice, a stepped cap in a club paint and a ball finial. */
export function noticePillar(seed:number):PlazaProp{const b=kb(),[c1,c2,cd]=pick(CLUB_SETS,seed,1),R=PILLAR.r,ap=R*Math.cos(PI/8),signs:SignQuad[]=[],bills=[K.yellow,K.coral,K.sea,K.pink,K.leafL];
 b.cyl(R+.08,R+.12,.36,cd,0,.18,0,8).cyl(R,R,2.1,K.cream,0,1.41,0,8).cyl(R+.14,R+.02,.14,c2,0,2.53,0,8).cyl(.3,R+.1,.34,c1,0,2.77,0,8).cyl(.08,.3,.2,c2,0,3.04,0,8);b.kit(football(.14,K.navy),0,3.26,0);
 for(let i=0;i<8;i++){const a=(i+.5)*PI/4,sx=Math.sin(a),sz=Math.cos(a);
  if(i%2===0){signs.push({r:(['poster1','poster2','poster3','poster4'] as const)[i/2],w:PILLAR.poster.w,h:PILLAR.poster.h,x:sx*(ap+.012),y:PILLAR.poster.y,z:sz*(ap+.012),yaw:a});b.add(new T.PlaneGeometry(.2,.26),pick(bills,seed,i),sx*(ap+.008)+sz*.12,.82,sz*(ap+.008)-sx*.12,0,a,(rnd(seed,i)-.5)*.2);}
  else{b.add(new T.PlaneGeometry(.42,.56),pick(bills,seed,i+3),sx*(ap+.008),1.72,sz*(ap+.008),0,a,(rnd(seed,i)-.5)*.12);b.add(new T.PlaneGeometry(.3,.1),K.ink,sx*(ap+.012),1.84,sz*(ap+.012),0,a,(rnd(seed,i)-.5)*.12);
   b.add(new T.CircleGeometry(.11,8),K.white,sx*(ap+.012),1.62,sz*(ap+.012),0,a);b.add(new T.PlaneGeometry(.36,.4),pick(bills,seed,i+9),sx*(ap+.008),1.02,sz*(ap+.008),0,a,(rnd(seed,i+5)-.5)*.2);}}
 return {body:b.done(),signs,solid:[[0,0,1.5,1.5,1]],scatterSolid:[[0,0,1.5,1.5]]};}
export const STAND_BOARD={w:.56,h:.84,y:.86} as const;
/** A standing sign board (both faces carry the same lettering region): feet, a painted frame, a ball on top. */
export function standBoard(seed:number,region:PlazaRegion='board1'):PlazaProp{const b=kb(),S=STAND_BOARD,[c1]=pick(CLUB_SETS,seed,1);
 b.box(S.w+.1,S.h+.1,.05,c1,0,S.y,0).box(S.w,S.h,.06,K.cream,0,S.y,0);for(const s of [-1,1]){b.box(.05,.42,.05,C.iron,s*.22,.21,0).box(.07,.04,.4,C.iron,s*.22,.02,0);}b.kit(football(.07,K.navy),0,S.y+S.h/2+.12,0);
 return {body:b.done(),signs:[{r:region,w:S.w,h:S.h,x:0,y:S.y,z:.034,yaw:0},{r:region,w:S.w,h:S.h,x:0,y:S.y,z:-.034,yaw:PI}],solid:[[0,0,.7,.4]]};}

// ------------------------------------------------------------------------------------------------------------ football identity
export const KICK_WALL={len:6,h:2.5,t:.3,goal:3.7,mural:{w:5,h:1.17,y:1.42},rules:{w:.8,h:.533,y:1.5}} as const;
/** The Kick Wall: a rendered wall with a painted goal (posts, crossbar, net lines), "top bins" targets, a painted bean keeper,
 *  a coping with a stuck ball, pilasters; on the back a club-stripe mural with our wording. Front = +z. */
export function kickWall(seed:number):PlazaProp{const b=kb(),W=KICK_WALL,L=W.len,h=W.h,t=W.t,z=t/2,[c1,c2]=pick([[K.teal,K.coral],[K.navy,K.yellow]] as const,seed,1),g0=.36,gh=1.85,gw=W.goal;
 b.box(L,h,t,'#f3e7d0',0,h/2,0).box(L+.06,g0,t+.06,C.band,0,g0/2,0).box(L+.16,.1,t+.14,C.stoneD,0,h+.05,0);for(const s of [-1,1])b.box(.42,h+.2,t+.14,C.stone,s*(L/2+.1),(h+.2)/2,0).box(.5,.1,t+.22,C.stoneD,s*(L/2+.1),h+.25,0);
 // the goal
 b.box(gw-.1,gh,.012,'#dce8e2',0,g0+gh/2,z+.004);for(let i=1;i<10;i++)b.box(.028,gh,.012,'#aebfb8',-gw/2+i*gw/10,g0+gh/2,z+.008);for(let i=1;i<5;i++)b.box(gw-.1,.028,.012,'#aebfb8',0,g0+i*gh/5,z+.008);
 for(const s of [-1,1])b.box(.11,gh+.05,.03,K.white,s*gw/2,g0+gh/2,z+.014);b.box(gw+.11,.11,.03,K.white,0,g0+gh+.02,z+.014);
 for(const [x,y,c] of [[-gw/2+.42,g0+gh-.4,K.coral],[gw/2-.42,g0+gh-.4,K.coral],[-gw/2+.42,g0+.4,K.yellow],[gw/2-.42,g0+.4,K.yellow]] as const){b.add(new T.RingGeometry(.2,.3,12),c,x,y,z+.016);b.add(new T.CircleGeometry(.07,8),c,x,y,z+.016);}
 // the bean keeper, painted flat: body, arms out, gloves, eyes
 {const y=g0+.72,zz=z+.018;b.add(new T.CircleGeometry(.3,12).scale(1,1.45,1),c1,0,y,zz);b.add(new T.PlaneGeometry(.6,.14),c2,0,y-.02,zz+.003);
  for(const s of [-1,1]){b.add(new T.PlaneGeometry(.55,.12),c1,s*.5,y+.24,zz,0,0,s*.5);b.add(new T.CircleGeometry(.12,8),K.cream,s*.76,y+.38,zz+.003);b.add(new T.CircleGeometry(.04,6),K.ink,s*.1,y+.2,zz+.003);b.add(new T.PlaneGeometry(.13,.2),c1,s*.14,y-.48,zz);}}
 b.kit(football(.13),1.9,h+.23,0);
 // the back: club stripes behind the lettering
 b.add(new T.PlaneGeometry(L-.5,h-.9,12,1),(x)=>Math.floor((x+L)/((L-.5)/12))%3===0?c1:Math.floor((x+L)/((L-.5)/12))%3===1?'#f3e7d0':c2,0,W.mural.y,-z-.006,0,PI);b.add(new T.PlaneGeometry(W.mural.w+.2,W.mural.h+.06),K.navy,0,W.mural.y,-z-.012,0,PI);
 b.box(W.rules.w+.08,W.rules.h+.08,.03,K.navy,gw/2+.62,W.rules.y,z+.012);
 return {body:b.done(),signs:[{r:'mural',w:W.mural.w,h:W.mural.h,x:0,y:W.mural.y,z:-z-.02,yaw:PI},{r:'rules',w:W.rules.w,h:W.rules.h,x:gw/2+.62,y:W.rules.y,z:z+.032,yaw:0}],solid:[[0,0,L+.6,t+.3]]};}
export const SCORE_POST={w:.9,h:.45,y:2.1,z:.075} as const;
/** The keepy-uppy scoreboard post: a board with the record (lettering, both sides) under a little roof, and a ball on a cord
 *  hanging from a bracket at foot height: the classic keepy-uppy trainer. */
export function keepyUppyPost(seed:number):PlazaProp{const b=kb(),S=SCORE_POST,[c1,c2,cd]=pick(CLUB_SETS,seed,1);
 b.cyl(.1,.14,.3,cd,0,.15,0,6).cyl(.055,.055,2.4,C.iron,0,1.4,0,6).box(S.w+.12,S.h+.12,.14,cd,0,S.y,0).box(S.w+.3,.06,.3,c1,0,S.y+S.h/2+.12,0,0,0,0).box(S.w+.1,.05,.2,c2,0,S.y+S.h/2+.17,0);
 b.beam([0,1.6,0],[.75,1.72,0],.035,.035,C.iron).beam([.75,1.72,0],[.75,.62,0],.014,.014,K.rope);b.kit(football(.11,K.red),.75,.52,0);
 return {body:b.done(),signs:[{r:'score',w:S.w,h:S.h,x:0,y:S.y,z:S.z,yaw:0},{r:'score',w:S.w,h:S.h,x:0,y:S.y,z:-S.z,yaw:PI}],solid:[[0,0,.34,.34]]};}
/** The busker's spot: a round rug, a stool with a guitar leaning on it, an open case with coins, a little amp and a hat. */
export function buskerSpot(seed:number):PlazaProp{const b=kb(),c=pick([K.coral,K.teal,K.violet],seed,1);
 disc(b,1.25,c,0,0,.012,16);ringFlat(b,.95,1.08,K.cream,0,0,.022,16);ringFlat(b,.3,.38,K.cream,0,0,.022,10);
 b.kit(barStool(seed,.62),0,0,-.25);
 // guitar leaning on the stool
 {const g=kb();g.add(new T.CylinderGeometry(.2,.2,.09,10).scale(1,1,1.15),K.wood,0,.24,0,PI/2).add(new T.CylinderGeometry(.15,.15,.09,10),K.wood,0,.5,0,PI/2).add(new T.CircleGeometry(.06,8),K.ink,0,.33,.047);
  g.box(.05,.5,.03,K.woodD,0,.84,.02).box(.08,.12,.03,K.ink,0,1.13,.02);b.kit(g.done(),.34,.02,-.2,-.5,1,-.28);}
 // open case, coins; amp; hat
 b.box(.95,.1,.36,C.ink,-.5,.05,.75,0,.25).box(.9,.02,.31,K.red,-.5,.105,.75,0,.25).box(.95,.34,.04,C.ink,-.55,.2,.56,-.5,.25);
 for(let i=0;i<7;i++)b.cyl(.03,.03,.012,K.yellow,-.5+(rnd(seed,i)-.5)*.7,.125,.75+(rnd(seed,i+9)-.5)*.2,6);
 b.box(.4,.42,.26,C.ink,-.75,.21,-.3,0,.3).box(.32,.26,.02,K.metal,-.71,.24,-.17,0,.3).cyl(.15,.19,.1,K.woodD,.62,.05,.55,8).cyl(.26,.26,.015,K.woodD,.62,.012,.55,10);
 return {body:b.done(),solid:[[0,-.25,.5,.5]]};}
/** A pigeon (static): pecking, standing or puffed up; five plumages. ~60 triangles. */
export function pigeon(seed:number):Kit{const b=kb(),c=pick(['#8f98a8','#a9b0bd','#6f7887','#fdfaf0','#9a7d68'],seed,1),pose=Math.floor(rnd(seed,2)*3),s=.95+rnd(seed,3)*.25;
 b.add(new T.IcosahedronGeometry(.1,0).scale(.85,pose===2?.95:.75,1.5),c,0,.14,0);b.box(.1,.02,.16,pose===0?c:'#596270',0,.15,-.2,pose===0?-.5:.15);
 const hy=pose===0?.07:.27,hz=pose===0?.19:.1;b.add(new T.IcosahedronGeometry(.055,0),pose===2?c:'#5f8f86',0,hy,hz);b.add(new T.ConeGeometry(.018,.05,4),K.orange,0,hy-.01,hz+.07,PI/2);
 for(const x of [-.04,.04])b.box(.012,.08,.012,K.coral,x,.04,0);const k=b.done();k.geometry.scale(s,s,s);return k;}
/** A cluster of `n` pigeons within `r` m, facing all ways (static). */
export function pigeons(seed:number,n=5,r=.9):PlazaProp{const b=kb();for(let i=0;i<n;i++){const a=rnd(seed,i)*6.28,d=Math.sqrt(rnd(seed,i+20))*r;b.kit(pigeon(seed+i*2.3),Math.sin(a)*d,0,Math.cos(a)*d,rnd(seed,i+40)*6.28);}return {body:b.done()};}
/** A flower bed w x d (along x): kerb stones in two stone tones, soil, leaf-shaped plants (flowers, rosettes, bushes, grasses by
 *  seed; never two alike side by side) and a little club-colour marker stake. */
export function flowerBed(seed:number,w=6,d=1.2):PlazaProp{const b=kb(),n=Math.max(3,Math.round(w/.55)),kinds=['flowers','bushy','rosette','flowers','grass'] as const;
 for(let i=0;i<n;i++){const l=w/n;for(const s of [-1,1])b.box(l-.03,.2+(i%3===0?.02:0),.16,i%2?C.stone:C.stoneL,-w/2+(i+.5)*l,.1,s*(d/2-.08));}
 for(const s of [-1,1])for(let j=0;j<2;j++)b.box(.16,.2,(d-.32)/2-.03,j?C.stone:C.stoneL,s*(w/2-.08),.1,-(d-.32)/4+j*(d-.32)/2);
 b.box(w-.3,.14,d-.3,K.soil,0,.08,0);const m=Math.max(2,Math.round(w/1.15));
 for(let i=0;i<m;i++){const p=kb(),kind=kinds[(i+Math.floor(rnd(seed,1)*5))%5];plantOn(p,seed+i*4.1,kind,.3,0,1.25+rnd(seed,i+3)*.3);b.kit(p.done(),-w/2+(i+.5)*w/m+(rnd(seed,i+8)-.5)*.2,.15,(rnd(seed,i+12)-.5)*(d-.7));}
 b.box(.03,.4,.03,K.woodL,w/2-.4,.3,d/2-.3).box(.2,.13,.02,pick([K.yellow,K.coral,K.sea],seed,7),w/2-.4,.5,d/2-.3);
 return {body:b.done(),solid:[[0,0,w,d]]};}
