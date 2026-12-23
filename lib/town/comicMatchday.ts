/**
 * Matchday kit for the comic look (Nov 28 2026; owner: "that's the level of details we need to have everywhere", "custom and
 * different and not generic"): the stadium approach. Same contract as comicProps.ts / comicPlaza.ts: every prop is ONE painted
 * geometry (`Kit`), one `put` into the 50 m chunk's paint batch (0 draw calls, 0 materials), deterministic by seed (`seedAt(x,z)`).
 * A prop returns a `MatchProp` (the plaza kit's shape): `body`, and when it has them a lit kit (`glow`, marked `1+DUSK_LIT`: lit at
 * Sunset and Night), `spots` (glow pools), `signs` (lettering quads: regions of the ONE matchday atlas) and `solid` (colliders), all
 * in the prop's own frame (origin = foot, front = +z). comicMatchdayDress.ts places them by data. Pure three.js (no DOM).
 *
 * Offers. Arrival: clubArch (banner portal with the drop crest), clubFlag (pole + swallow-tail flag), bannerMast (lamp with two
 * crest banners), welcomeBoard (today's fixture). Matchday life: ticketBooth, programmeStand, kitStall (hanging shirts and scarves),
 * pieWagon (menu board, a pie on the roof), facePaintTable, queueMaze, firstAidPost, lostBallBox. Football that teaches:
 * legendsWall (four bean silhouettes, one per position), lawsTotem (one Law a face, a whistle on top), recordBoard (keepy-uppy),
 * ballSizeChart (three real ball sizes), tacticsMural (a 4-3-3), pledgeWall (fair-play handprints). Ground (flat, merged, no
 * transparent quads): groundCrest, wayMark (arrow + block letter A / B / C), laneStripes. Stadium wall (origin at the wall's foot,
 * the wall face at z 0): clubMural, ticketWindows, posterFrame, gatePlate, downpipe, wallLamp.
 * Club identity: the stadium's own dark teal (#244d49, the gate sign), the gate's gold (#e2c766) and the white drop of the crest.
 */
import * as T from 'three';
import {leafMound} from './comicPlants';
import {KitBuilder,CLOTH_FLAG,CLOTH_HUNG,CLOTH_PENNANT,COMIC_PAINT as K,rnd,pick,football,bulb,awning,crate,planter,streetLamp,turnstile,hangingShirt,wallFrame,type Kit,type P3} from './comicProps';

const PI=Math.PI,kb=()=>new KitBuilder();
/** The matchday signs atlas (1024 x 1024, one texture and one material for every place): region = [x, y, w, h] in pixels. */
export const MATCH_ATLAS={w:1024,h:1296,arch:[0,0,640,96],crest:[640,0,128,160],record:[768,0,256,160],welcome:[0,96,384,256],menu:[384,96,256,256],sizes:[640,160,384,192],
 law1:[0,352,160,208],law2:[160,352,160,208],law3:[320,352,160,208],law4:[480,352,160,208],pledge:[640,352,384,208],
 poster1:[0,560,160,224],poster2:[160,560,160,224],poster3:[320,560,160,224],poster4:[480,560,160,224],tactics:[640,560,384,64],mural:[640,624,384,96],legends:[640,720,384,64],
 scarves:[0,784,384,60],wagon:[384,784,384,60],tickets:[768,784,256,60],programmes:[0,844,320,60],facepaint:[320,844,256,60],firstaid:[576,844,224,60],lostballs:[800,844,224,60],
 plate1:[0,904,256,48],plate2:[256,904,256,48],plate3:[512,904,256,48],plate4:[768,904,256,48],windows:[0,952,384,56],
 // the west side (the railway face, Nov 28): rows under the first 1024 px (the canvas is 1024 x 1296)
 westmural:[0,1024,1024,72],players:[0,1096,448,64],grounds:[448,1096,288,64],kitroom:[736,1096,288,64],tostation:[0,1160,448,64],tostation2:[448,1160,448,64],
 block1:[0,1224,128,72],block2:[128,1224,128,72],block3:[256,1224,128,72],block4:[384,1224,128,72],keeper:[512,1224,256,72],stoplook:[768,1224,256,72],ballstore:[896,1160,128,64]} as const;
export type MatchRegion=Exclude<keyof typeof MATCH_ATLAS,'w'|'h'>;
/** A lettering quad in the prop's frame: centre, size, yaw (its face looks along (sin yaw, cos yaw)). */
export type MatchSign={r:MatchRegion;w:number;h:number;x:number;y:number;z:number;yaw?:number;tilt?:number};
export type MatchGlow={x:number;y:number;z:number;r:number;halo?:number};
export type MatchProp={body:Kit;glow?:Kit;signs?:readonly MatchSign[];spots?:readonly MatchGlow[];
 /** colliders in the prop's frame: [dx, dz, w, d] */
 solid?:readonly (readonly [number,number,number,number])[]};
/** The club's paints: the stadium's own (gate sign teal, gate gold, the east stand's red, concrete, rails). */
export const CLUB={teal:'#244d49',tealL:'#3c7a72',gold:'#e2c766',goldD:'#c9a94a',cream:'#f4f1e6',red:'#d6453d',redD:'#b3362f',blue:'#2f6fb5',rail:'#315b50',iron:'#3f4650',ink:'#2c2433',stone:'#d8cfbd',stoneD:'#b9ad96',lit:'#ffe2a0',pitch:'#5f9a62',pitchL:'#6dab6e',pie:'#d9a25a',pieL:'#ecc17c'} as const;
const C=CLUB;
/** Shirt paints on the kit stall and the legends' bays: island clubs' sets [body, trim]. */
export const KIT_SETS=[[C.teal,C.gold],[C.red,C.cream],[C.blue,C.cream],[K.yellow,K.navy],[K.leaf,K.white],[K.coral,K.cream]] as const;

// ---------------------------------------------------------------------------------------------------------------- helpers
type Pt=readonly [number,number];
/** A flat polygon (fan from the first point). mode 'z': upright in the xy plane facing +z; 'y': lying in the xz plane facing up. */
function fan(pts:readonly Pt[],mode:'z'|'y'){const p:number[]=[],n:number[]=[];
 for(let i=1;i<pts.length-1;i++){const a=pts[0],b=pts[i],c=pts[i+1],cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),ccw=mode==='z'?cross>0:cross<0;
  for(const q of ccw?[a,b,c]:[a,c,b]){if(mode==='z'){p.push(q[0],q[1],0);n.push(0,0,1);}else{p.push(q[0],0,q[1]);n.push(0,1,0);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g;}
/** A two-sided sheet through 3D points (fan): cloth, pennants. */
function sheetGeo(pts:readonly P3[]){const p:number[]=[],n:number[]=[],u=new T.Vector3(),v=new T.Vector3();
 for(let i=1;i<pts.length-1;i++){const a=pts[0],b=pts[i],c=pts[i+1];u.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);v.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);u.cross(v).normalize();
  for(const q of [a,b,c]){p.push(q[0],q[1],q[2]);n.push(u.x,u.y,u.z);}for(const q of [a,c,b]){p.push(q[0],q[1],q[2]);n.push(-u.x,-u.y,-u.z);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g;}
const sheet=(b:KitBuilder,pts:readonly P3[],c:string)=>b.addM(sheetGeo(pts),c,new T.Matrix4());
/** Upright shape facing +z (turned by ry), at z. */
const up=(b:KitBuilder,pts:readonly Pt[],c:string,x:number,y:number,z:number,ry=0)=>b.add(fan(pts,'z'),c,x,y,z,0,ry);
const rect=(b:KitBuilder,w:number,h:number,c:string,x:number,y:number,z:number,rz=0,ry=0)=>b.add(new T.PlaneGeometry(w,h),c,x,y,z,0,ry,rz);
const dot=(b:KitBuilder,r:number,c:string,x:number,y:number,z:number,seg=12,ry=0)=>b.add(new T.CircleGeometry(r,seg),c,x,y,z,0,ry);
/** Flat pieces on the ground (facing up) at height y. */
const lay=(b:KitBuilder,pts:readonly Pt[],c:string,y:number)=>b.add(fan(pts,'y'),c,0,y,0);
const layRect=(b:KitBuilder,w:number,d:number,c:string,x:number,z:number,y:number,ry=0)=>b.add(new T.PlaneGeometry(w,d),c,x,y,z,-PI/2,ry);
const layDisc=(b:KitBuilder,r:number,c:string,x:number,z:number,y:number,seg=16)=>b.add(new T.CircleGeometry(r,seg),c,x,y,z,-PI/2);
/** A box in n bands of two paints along y (a pylon, a scarf, a ruler) or along x (a counter front, a cloth). */
const bandsY=(b:KitBuilder,w:number,h:number,d:number,n:number,c1:string,c2:string,x:number,y:number,z:number,rz=0)=>b.add(new T.BoxGeometry(w,h,d,1,n,1),(_x,yy)=>Math.floor((yy+h/2)/h*n*.9999)%2?c2:c1,x,y,z,0,0,rz);
const bandsX=(b:KitBuilder,w:number,h:number,d:number,n:number,c1:string,c2:string,x:number,y:number,z:number,ry=0)=>b.add(new T.BoxGeometry(w,h,d,n,1,1),xx=>Math.floor((xx+w/2)/w*n*.9999)%2?c2:c1,x,y,z,0,ry);
/** The crest's drop (a circle with a pointed top), r = the circle's radius, centred on the circle. */
const dropPts=(r:number,cx=0,cy=0):Pt[]=>{const pts:Pt[]=[[cx,cy+r*2.05]];for(let i=0;i<=14;i++){const a=PI*.5-PI*.32-(PI*2-PI*.64)*i/14;pts.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}return pts;};
/** Block letters on a 3 x 5 grid of cells: [x0, y0, x1, y1] bars in cell units (x right, y up). */
const LETTERS:Record<string,readonly (readonly [number,number,number,number])[]>={
 A:[[0,0,1,5],[2,0,3,5],[0,4,3,5],[0,2,3,3]],B:[[0,0,1,5],[0,4,2.6,5],[0,2,2.6,3],[0,0,2.6,1],[2,2.6,3,4.4],[2,.6,3,2.4]],C:[[0,0,1,5],[0,4,3,5],[0,0,3,1]],D:[[0,0,1,5],[0,4,2.4,5],[0,0,2.4,1],[2,.7,3,4.3]]};
/** The bars of a letter `size` tall, centred: (cx, cy, w, h) in the letter's own plane. */
export const letterBars=(ch:string,size:number)=>(LETTERS[ch]??LETTERS.A).map(([x0,y0,x1,y1])=>{const u=size/5;return [((x0+x1)/2-1.5)*u,((y0+y1)/2-2.5)*u,(x1-x0)*u,(y1-y0)*u] as const;});
/** Bean poses for the silhouettes: body lean, two legs and two arms (angles from straight down, radians), the ball (in body sizes). */
export type BeanPose={lean:number;legs:readonly [number,number];arms:readonly [number,number];ball:readonly [number,number];rise?:number};
export const BEAN_POSES={keeper:{lean:-1.05,legs:[-.5,.35],arms:[2.5,2.95],ball:[1.55,.95],rise:.5},defender:{lean:.75,legs:[.8,-.3],arms:[-.9,1.9],ball:[1.25,-.9]},playmaker:{lean:.1,legs:[-.35,.75],arms:[-.8,.9],ball:[1.15,-1.05]},
 striker:{lean:-.28,legs:[-.75,1.35],arms:[-1.5,1.2],ball:[1.6,-.35]},cheer:{lean:0,legs:[-.22,.22],arms:[2.55,-2.55],ball:[0,0]},header:{lean:.12,legs:[-.3,.5],arms:[-1.1,1.1],ball:[.35,1.6],rise:.35}} as const;
/** One of OUR beans as a flat silhouette (a pill body with a headband, stub arms and legs), facing +z at z. s = body height / 0.8 m. */
export function beanSil(b:KitBuilder,cx:number,cy:number,z:number,s:number,col:string,band:string,p:BeanPose,ball:string|null=K.white){
 const bx=cx,by=cy+(p.rise??0)*s,ux=-Math.sin(p.lean),uy=Math.cos(p.lean),at=(lx:number,ly:number):Pt=>[bx+uy*lx+ux*ly,by-ux*lx+uy*ly];
 const put=(g:T.BufferGeometry,cc:string,x:number,y:number,dz:number,rz:number)=>b.add(g,cc,x,y,z+dz,0,0,rz);
 put(new T.CircleGeometry(.3*s,12).scale(1,1.35,1),col,bx,by,0,p.lean);
 {const [hx,hy]=at(0,.17*s);put(new T.PlaneGeometry(.56*s,.085*s),band,hx,hy,.004,p.lean);}
 for(const [k,a] of p.legs.entries()){const [hx,hy]=at((k?.1:-.1)*s,-.3*s),A=a+p.lean,L=.36*s;put(new T.PlaneGeometry(.12*s,L),col,hx+Math.sin(A)*L/2,hy-Math.cos(A)*L/2,-.002,A);
  put(new T.PlaneGeometry(.2*s,.09*s),band,hx+Math.sin(A)*L+Math.cos(A)*.04*s,hy-Math.cos(A)*L+Math.sin(A)*.04*s,.002,A);}
 for(const [k,a] of p.arms.entries()){const [hx,hy]=at((k?.27:-.27)*s,.08*s),A=a+p.lean,L=.3*s;put(new T.PlaneGeometry(.09*s,L),col,hx+Math.sin(A)*L/2,hy-Math.cos(A)*L/2,-.002,A);}
 if(ball&&(p.ball[0]||p.ball[1])){const x=bx+p.ball[0]*.4*s,y=by+p.ball[1]*.4*s;put(new T.CircleGeometry(.14*s,10),ball,x,y,.002,0);put(new T.CircleGeometry(.055*s,5),K.ink,x,y,.006,.3);}
}

// ---------------------------------------------------------------------------------------------------------------- arrival
/** The club gateway: two banded pylons with ball finials, a banner truss with pennants, the crest shield on top, two hanging
 *  lanterns. Spans along x (the walk passes under it along z); lettering on both faces. */
export function clubArch(seed:number,span=16,h=6.4):MatchProp{const b=kb(),g=kb(),hs=span/2,signs:MatchSign[]=[],spots:MatchGlow[]=[];
 for(const s of [-1,1]){const x=s*hs;b.box(1.5,.5,1.5,C.stone,x,.25,0).box(1.2,.16,1.2,C.goldD,x,.58,0);bandsY(b,.9,h-.66,.9,8,C.teal,C.cream,x,.66+(h-.66)/2,0);
  b.box(1.15,.22,1.15,C.gold,x,h+.11,0).kit(football(.36,C.teal),x,h+.58,0,seed+s);
  for(const k of [0,1])b.beam([x-s*.45,h-.5-k*1.4,0],[x-s*1.9,h-.5-k*1.4+(k?-.0:0),0],.1,.1,C.goldD);b.beam([x-s*.45,h-3.2,0],[x-s*1.9,h-1.9,0],.09,.09,C.teal);}
 b.box(span-.9,.16,.2,C.teal,0,h-.5,0).box(span-.9,.14,.2,C.teal,0,h-1.9,0).box(span-3.8,1.28,.09,C.teal,0,h-1.2,0).box(span-3.8,.07,.13,C.gold,0,h-.6,0).box(span-3.8,.07,.13,C.gold,0,h-1.8,0);
 const n=Math.round((span-3.8)/.7),w=(span-3.8)/n,cols=[C.gold,C.cream,C.red];for(let i=0;i<n;i++){const x=-(span-3.8)/2+w*i,m=b.at();sheet(b,[[x,h-1.97,0],[x+w,h-1.97,0],[x+w/2,h-2.55,0]],cols[i%3]);b.cloth(m,CLOTH_PENNANT,.2,(_x,y)=>[(h-1.97-y)/.58,0]);}
 b.box(2.3,2.7,.1,C.gold,0,h+.95,0).box(2.06,2.46,.14,C.teal,0,h+.95,0).cyl(.1,.1,.5,C.goldD,-.9,h-.2,0,6).cyl(.1,.1,.5,C.goldD,.9,h-.2,0,6);
 for(const f of [0,1]){const yaw=f*PI,zz=f?-.08:.08;signs.push({r:'crest',w:1.6,h:2,x:0,y:h+.95,z:zz,yaw},{r:'arch',w:8.2,h:1.23,x:0,y:h-1.2,z:f?-.055:.055,yaw});}
 for(const s of [-1,1]){const x=s*(hs-2.7),y=h-2.75;b.beam([x,h-1.95,0],[x,y+.3,0],.03,.03,C.ink).box(.4,.06,.4,C.ink,x,y+.27,0).box(.3,.05,.3,C.ink,x,y-.25,0);for(const [dx,dz] of [[-.17,-.17],[.17,-.17],[-.17,.17],[.17,.17]])b.box(.03,.5,.03,C.ink,x+dx,y,dz);
  g.box(.3,.44,.3,C.lit,x,y,0);spots.push({x,y,z:0,r:3.6,halo:.5});}
 return {body:b.done(),glow:g.done(),signs,spots,solid:[[-hs,0,1.5,1.5],[hs,0,1.5,1.5]]};}

/** A club flag on a pole: a swallow-tailed cloth, three designs. Built FLAT and flying (so its ground shadow is a plain flag shape);
 *  the wave, the lift in a gust and the droop in a lull are the cloth wind's (lib/graphics/clothWind.ts). */
export function clubFlag(seed:number,h=7.6,set=0):MatchProp{const b=kb(),L=2.5,top=h-.2,drop=1.5,n=7,[c1,c2,c3]=([[C.teal,C.gold,C.cream],[C.gold,C.teal,C.cream],[C.red,C.cream,C.gold]] as const)[set%3];
 b.cyl(.2,.26,.3,C.stone,0,.15,0,8).cyl(.05,.085,h,C.cream,0,h/2,0,6).add(new T.IcosahedronGeometry(.13,0),C.gold,0,h+.1,0);
 const P=(i:number,v:number):P3=>{const u=i/n;return [.06+u*L,top-v*drop-u*u*.2,0];},m=b.at();void seed;
 for(let i=0;i<n;i++){const last=i===n-1;sheet(b,[P(i,0),P(i+1,0),P(i+1,.36),P(i,.36)],c1);sheet(b,[P(i,.36),P(i+1,.36),P(i+1,.64),P(i,.64)],i<2&&set%3!==2?c3:c2);
  if(last)sheet(b,[P(i,.64),P(i+1,1),P(i,1)],c1);else sheet(b,[P(i,.64),P(i+1,.64),P(i+1,1),P(i,1)],c1);}
 b.cloth(m,CLOTH_FLAG,.3,x=>{const u=(x-.06)/L;return [Math.min(1,u*1.1),u];});
 return {body:b.done(),solid:[[0,0,.4,.4]]};}

/** A tall lamp with two crest banners (the drop painted on both faces of each cloth) and a ball collar. */
export function bannerMast(seed:number,set=0):MatchProp{const b=kb(),H=4.9,[c1,c2]=([[C.teal,C.gold],[C.gold,C.teal],[C.red,C.cream]] as const)[set%3],L=streetLamp(pick(['globe','lantern'] as const,seed,1),{accent:c2,dark:C.teal,h:H});
 b.kit(L.body).cyl(.13,.1,.12,C.gold,0,.9,0,6);
 for(const s of [-1,1]){const x=s*.5,y1=4.15,y0=2.35;b.box(.82,.05,.05,C.ink,s*.44,y1+.03,0).box(.82,.04,.04,C.ink,s*.44,y0+.26,0);
  const m=b.at();sheet(b,[[x-.3,y1,0],[x+.3,y1,0],[x+.3,y0+.28,0],[x-.3,y0+.28,0]],c1);sheet(b,[[x-.3,y0+.28,0],[x+.3,y0+.28,0],[x,y0,0]],c1);// face + point apart (motion audit: a fan through the point swayed the face under its still crest)
  for(const f of [0,1]){const zz=f?-.012:.012,ry=f*PI;up(b,dropPts(.17),K.white,x,3.2,zz,ry);dot(b,.075,c1,x,3.2,zz*1.6,8,ry);rect(b,.6,.09,c2,x,3.98,zz,0,ry);rect(b,.6,.06,c2,x,2.72,zz,0,ry);}
  // held on a rod top and bottom: the cloth between them bellies in and out, the point below the lower rod flicks
  // motion audit Nov 28: the face between the rods is held still (its corners are all on a rod, so it never bellied; only the
  // crest decals on it moved and slid through it); the point below the lower rod flicks
  b.cloth(m,CLOTH_HUNG,.07,(_x,y)=>[y<y0+.28?(y0+.28-y)/.28:0,0]);}
 return {body:b.done(),glow:L.glass,spots:[{x:L.lens[0],y:L.lens[1],z:L.lens[2],r:3.8,halo:.6}],solid:[[0,0,.36,.36]]};}

/** The Welcome board: today's fixture under a little roof, the crest on the back, flower tubs at its feet. */
export function welcomeBoard(seed:number):MatchProp{const b=kb();
 for(const s of [-1,1]){b.box(.18,3.3,.18,C.teal,s*1.78,1.65,0).box(.3,.12,.3,C.goldD,s*1.78,.06,0);if(s<0)b.kit(planter(seed+s,{pot:'barrel',plant:'flowers',scale:.85}),s*1.78,0,.52);else b.kit(football(.2,C.red),s*1.6,.2,.5,seed);}
 b.box(3.4,2.24,.1,C.gold,0,2.02,0).box(3.24,2.08,.14,C.cream,0,2.02,0);
 for(const s of [-1,1])b.box(4,.08,.62,C.teal,0,3.36,s*.24,s*.42).box(4,.05,.1,C.goldD,0,3.24,s*.5);b.box(4,.1,.1,C.gold,0,3.5,0).kit(football(.2,C.teal),0,3.72,0,seed);
 bandsX(b,3.1,1.9,.02,9,C.teal,C.tealL,0,2.02,-.08);
 return {body:b.done(),signs:[{r:'welcome',w:3.1,h:2.07,x:0,y:2.02,z:.075},{r:'crest',w:1.2,h:1.5,x:0,y:2.05,z:-.095,yaw:PI}],solid:[[0,0,3.9,.5]]};}

// ---------------------------------------------------------------------------------------------------------------- matchday life
/** A ticket booth: banded base, a lit window with a brass counter, striped awning, name fascia, stepped roof with a ball. */
export function ticketBooth(seed:number):MatchProp{const b=kb(),g=kb();
 bandsX(b,2.1,.9,2.1,7,C.teal,C.tealL,0,.45,0);b.box(2.2,.1,2.2,C.goldD,0,.05,0).box(2,1.9,2,C.cream,0,1.85,0).box(2.14,.08,2.14,C.goldD,0,.92,0);
 g.box(1.3,.9,.05,C.lit,0,1.75,1.01);for(const s of [-1,1]){g.box(.05,.62,.8,C.lit,s*1.01,1.8,0);b.box(.07,1.02,.07,C.teal,s*.68,1.75,1.03);}
 b.box(1.44,.07,.07,C.teal,0,2.23,1.03).box(1.44,.07,.07,C.teal,0,1.27,1.03).box(.05,.9,.04,C.teal,0,1.75,1.04).box(1.7,.07,.42,C.goldD,0,1.2,1.16);
 for(const s of [-1,1])b.beam([s*.7,1.18,1.3],[s*.7,.86,1.02],.05,.05,C.teal);
 b.kit(awning(1.9,.7,.28,6,C.red,C.cream),0,2.42,1.0).box(2.04,.44,.07,C.teal,0,2.62,1.02).box(2.1,.05,.1,C.gold,0,2.86,1.02);
 b.add(new T.CylinderGeometry(.95,1.62,.5,4),C.teal,0,3.05,0,0,PI/4).add(new T.CylinderGeometry(.14,.95,.5,4),C.tealL,0,3.55,0,0,PI/4).kit(football(.2,C.teal),0,3.98,0,seed);
 b.box(.5,.34,.4,K.woodD,-.55,1.4,1.14).box(.12,.2,.12,C.red,.5,1.33,1.18);
 return {body:b.done(),glow:g.done(),signs:[{r:'tickets',w:1.8,h:.42,x:0,y:2.62,z:1.06}],spots:[{x:0,y:1.8,z:1.5,r:2.6}],solid:[[0,0,2.2,2.2]]};}

/** The programme seller's barrow: stacks of programmes, a satchel, a name board on two posts. */
export function programmeStand(seed:number):MatchProp{const b=kb();
 b.box(1.6,.12,.85,C.teal,0,.86,0).box(1.5,.3,.75,C.tealL,0,.68,0);for(const s of [-1,1]){b.add(new T.CylinderGeometry(.32,.32,.07,10),C.ink,-.5,.32,s*.47,PI/2).add(new T.CylinderGeometry(.1,.1,.09,6),C.gold,-.5,.32,s*.47,PI/2);
  b.box(.06,.55,.06,C.teal,.68,.28,s*.34).beam([.8,.9,s*.3],[1.35,1.0,s*.3],.05,.05,C.goldD).box(.06,1.5,.06,C.teal,s*.72,1.67,-.38);}
 const cols=[C.red,C.cream,C.gold,C.blue];for(let i=0;i<5;i++){const n=2+Math.floor(rnd(seed,i)*4);for(let k=0;k<n;k++)b.box(.24,.045,.32,cols[(i+k)%4],-.62+i*.3,.945+k*.047,.08,0,(rnd(seed,i*9+k)-.5)*.25);}
 b.box(.3,.38,.02,cols[seed&1?0:3],.1,1.14,-.3,-.25).box(.36,.26,.14,K.woodD,.62,1.06,-.2).box(1.62,.36,.06,C.teal,0,2.25,-.38).box(1.7,.05,.09,C.gold,0,2.45,-.38);
 return {body:b.done(),signs:[{r:'programmes',w:1.56,h:.29,x:0,y:2.25,z:-.345},{r:'programmes',w:1.56,h:.29,x:0,y:2.25,z:-.415,yaw:PI}],solid:[[0,0,1.7,.95]]};}

/** The scarf and shirt stall: striped counter, five hanging shirts in island colours, scarves on the side rails, striped awning,
 *  name fascia, a string of lit bulbs, a crate of balls. */
export function kitStall(seed:number):MatchProp{const b=kb(),g=kb(),o=Math.floor(rnd(seed,1)*6);
 for(const sx of [-1,1])for(const sz of [-1,1])b.box(.1,2.62,.1,C.cream,sx*1.68,1.31,sz*.68);
 bandsX(b,3.4,.88,.08,10,C.teal,C.cream,0,.44,.66);b.box(3.5,.07,.5,C.goldD,0,.92,.5).box(3.4,.9,.06,C.tealL,0,.45,-.7).box(3.3,.05,.05,C.ink,0,2.3,-.5).box(3.6,.08,1.5,C.teal,0,2.66,0);
 for(let i=0;i<5;i++){const [body,trim]=KIT_SETS[(i+o)%6];b.kit(hangingShirt(body,trim,1.3),-1.3+i*.65,2.28,-.5+(i%2)*.03);}
 for(const s of [-1,1])for(let k=0;k<3;k++){const [c1,c2]=KIT_SETS[(k*2+o+(s>0?1:0))%6];b.box(.04,.04,1.3,C.ink,s*1.68,2.2,0);const m=b.at();bandsY(b,.03,1.0,.17,5,c1,c2,s*1.7,1.68,-.36+k*.36);b.cloth(m,CLOTH_HUNG,.07,(_x,y)=>[(2.18-y)/1,0]);}
 for(let i=0;i<4;i++){const [c1,c2]=KIT_SETS[(i+o+2)%6];b.box(.34,.1+i%2*.05,.3,c1,-1.25+i*.5,1.0+i%2*.025,.5).box(.34,.02,.09,c2,-1.25+i*.5,1.06+i%2*.05,.5);}
 b.kit(awning(3.6,1,.34,9,C.red,C.cream),0,2.64,.72).box(3.5,.5,.07,C.teal,0,2.98,.72).box(3.6,.05,.1,C.gold,0,3.25,.72).kit(football(.2,C.teal),2.0,.2,.5,seed).kit(football(.17,C.red),2.3,.17,.2,seed+1);
 const spots:MatchGlow[]=[];for(let i=0;i<4;i++){const x=-1.26+i*.84;g.kit(bulb(seed+i,true),x,2.5,.1);if(i%2===1)spots.push({x,y:2.4,z:.5,r:2.5});}b.box(3.3,.025,.025,C.ink,0,2.58,.1);
 return {body:b.done(),glow:g.done(),signs:[{r:'scarves',w:3.2,h:.5,x:0,y:2.98,z:.76}],spots,solid:[[0,0,3.5,1.6]]};}

/** The Pie Wagon: a painted trailer with a lit serving hatch, pies and cups on the counter, a striped awning, a chalk menu, a
 *  chimney and a big steaming pie on the roof. Serving side = +z. */
export function pieWagon(seed:number):MatchProp{const b=kb(),g=kb();
 b.box(4.4,1.9,2,C.cream,0,1.55,0).box(4.44,.52,2.04,C.red,0,.86,0).box(4.46,.06,2.06,C.gold,0,1.14,0).box(4.56,.14,2.14,C.red,0,2.57,0).box(3.9,.12,1.5,C.redD,0,2.7,0);
 for(const sx of [-1,1])for(const sz of [-1,1])b.add(new T.CylinderGeometry(.42,.42,.16,10),C.ink,sx*1.35,.42,sz*.94,PI/2).add(new T.CylinderGeometry(.17,.17,.18,6),C.gold,sx*1.35,.42,sz*.94,PI/2);
 b.beam([2.2,.62,0],[3.25,.5,0],.09,.09,C.iron).cyl(.05,.05,.5,C.iron,3.2,.25,0,6).box(.5,.3,.36,C.iron,2.45,.75,0);
 g.box(2.4,.95,.05,C.lit,-.5,1.78,1.01);b.box(2.56,.08,.08,C.red,-.5,2.3,1.03).box(.08,1.0,.08,C.red,-1.74,1.78,1.03).box(.08,1.0,.08,C.red,.74,1.78,1.03).box(2.8,.08,.52,C.goldD,-.5,1.26,1.22);
 for(const x of [-1.6,.6])b.beam([x,1.24,1.4],[x,.92,1.02],.05,.05,C.red);
 for(let i=0;i<3;i++){const x=-1.45+i*.42;b.cyl(.14,.1,.09,C.pie,x,1.345,1.26,8).cyl(.06,.145,.05,C.pieL,x,1.41,1.26,8);}
 for(let i=0;i<3;i++)b.cyl(.055,.045,.13,K.white,-.05+i*.17,1.365,1.3,6).cyl(.058,.058,.02,C.red,-.05+i*.17,1.44,1.3,6);
 b.kit(awning(2.9,.95,.3,7,C.gold,C.cream),-.5,2.44,1.0).box(3.5,.56,.08,C.teal,-.3,2.96,.62).box(3.6,.05,.11,C.gold,-.3,3.26,.62).box(1.06,1.06,.05,K.woodD,1.55,1.72,1.02).box(.96,.96,.05,K.chalk,1.55,1.72,1.035);
 b.cyl(.6,.46,.3,C.pie,1.45,2.9,-.25,10).cyl(.22,.64,.16,C.pieL,1.45,3.13,-.25,10).cyl(.09,.09,.75,C.iron,-1.85,3.1,-.5,6).cyl(.14,.1,.1,C.iron,-1.85,3.5,-.5,6);
 for(let i=0;i<3;i++)b.add(new T.IcosahedronGeometry(.13+i*.045,0),K.white,1.45+Math.sin(i*2.1)*.14,3.42+i*.28,-.25+Math.cos(i*1.7)*.1);
 b.cyl(.16,.16,.62,C.red,-2.42,.33,.5,8).cyl(.07,.1,.12,C.iron,-2.42,.7,.5,6).box(.7,.1,.5,K.woodD,-.5,.05,1.45).box(.7,.1,.4,K.wood,-.5,.16,1.4);
 return {body:b.done(),glow:g.done(),signs:[{r:'wagon',w:3.3,h:.52,x:-.3,y:2.96,z:.665},{r:'menu',w:.94,h:.94,x:1.55,y:1.72,z:1.065}],spots:[{x:-.5,y:1.8,z:1.7,r:3.1}],solid:[[.3,0,5.4,2.1]]};}

/** The face-paint table: striped cloth, six paint pots with brushes, a mirror, two stools, a name board on a pole with a pennant. */
export function facePaintTable(seed:number):MatchProp{const b=kb(),pots=[C.red,K.yellow,K.sea,K.leaf,K.white,K.violet];
 b.box(1.56,.06,.86,C.cream,0,.76,0);bandsX(b,1.5,.5,.8,8,C.red,C.cream,0,.48,0);for(const sx of [-1,1])for(const sz of [-1,1])b.box(.06,.74,.06,K.woodD,sx*.68,.37,sz*.34);
 for(let i=0;i<6;i++){const x=-.6+i*.19,z=.16+(i%2)*.1;b.cyl(.06,.055,.1,K.white,x,.84,z,6).cyl(.05,.05,.02,pots[(i+Math.floor(rnd(seed,1)*6))%6],x,.9,z,6);if(i%2===0)b.beam([x+.02,.9,z],[x+.14,1.08,z-.1],.022,.022,K.wood);}
 b.cyl(.03,.03,.5,C.goldD,.5,1.04,-.2,6).add(new T.CylinderGeometry(.25,.25,.04,12),C.gold,.5,1.42,-.2,PI/2-.18).add(new T.CircleGeometry(.21,12),K.glass,.5,1.42,-.172,-.18);
 for(const s of [-1,1]){b.cyl(.18,.16,.07,s<0?C.teal:C.gold,s*.48,.47,.82,8).cyl(.04,.06,.44,K.woodD,s*.48,.22,.82,6);}
 b.box(.06,2.4,.06,C.teal,-.9,1.2,-.4).box(1.4,.34,.05,C.teal,-.2,2.2,-.4).box(1.46,.04,.08,C.gold,-.2,2.39,-.4);{const m=b.at();sheet(b,[[-.9,2.9,-.4],[-.3,2.75,-.4],[-.9,2.6,-.4]],C.red);b.cloth(m,CLOTH_FLAG,.1,x=>[(x+.9)/.6,(x+.9)/.6]);}
 b.box(.3,.4,.02,K.white,-.35,.99,-.3,-.3);dot(b,.1,K.yellow,-.35,1.0,-.283,10);rect(b,.2,.03,C.red,-.35,1.02,-.28);
 return {body:b.done(),signs:[{r:'facepaint',w:1.34,h:.31,x:-.2,y:2.2,z:-.37},{r:'facepaint',w:1.34,h:.31,x:-.2,y:2.2,z:-.43,yaw:PI}],solid:[[0,0,1.6,.95]]};}

/** A queue rail maze: brass posts and red belts, `lanes` lanes along x, open at alternate ends (a zigzag). Posts collide; belts do not. */
export function queueMaze(seed:number,lanes=3,len=4.2,pitch=1.15):MatchProp{const b=kb(),solid:[number,number,number,number][]=[],n=Math.max(2,Math.round(len/1.4)),step=len/n,belt=seed&1?C.red:C.teal;
 for(let i=0;i<=lanes;i++){const z=(i-lanes/2)*pitch,inner=i>0&&i<lanes,skip=inner?(i%2?n-1:0):-1;
  for(let k=0;k<=n;k++){if(inner&&(i%2?k===n:k===0))continue;const x=-len/2+k*step;b.cyl(.04,.04,.98,C.gold,x,.49,z,5).cyl(.15,.18,.05,C.ink,x,.025,z,6);if(k===0||k===n)solid.push([x,z,.3,.3]);}
  for(let k=0;k<n;k++){if(k===skip)continue;b.box(step,.07,.014,belt,-len/2+(k+.5)*step,.9,z);}}
 return {body:b.done(),solid};}

/** The first-aid post: a white cabinet with the green cross, a stretcher, a cool box and water bottles (drink before you are thirsty). */
export function firstAidPost(seed:number):MatchProp{const b=kb(),g=kb(),G='#2f9a5a';
 b.box(1.2,2.1,.9,K.white,0,1.05,0).box(1.4,.1,1.1,G,0,2.15,0).box(1.24,.12,.94,G,0,.06,0).box(.5,.16,.03,G,0,1.55,.46).box(.16,.5,.03,G,0,1.55,.46).box(.03,1.9,.02,C.stoneD,0,1.05,.455).box(1.16,.42,.06,G,0,2.45,.3);
 b.box(.5,1.8,.04,K.orange,.92,.95,.05,0,0,-.14);for(const s of [-1,1])b.beam([.8+s*.25,.02,.05+.0],[1.05+s*.25,1.95,.05],.04,.04,K.woodD);
 b.box(.52,.34,.36,K.sea,-.95,.17,.2).box(.54,.06,.38,K.white,-.95,.37,.2).box(.6,.05,.3,C.stoneD,-.95,.75,-.2).box(.05,.75,.05,C.stoneD,-1.2,.37,-.2).box(.05,.75,.05,C.stoneD,-.7,.37,-.2);
 for(let i=0;i<3;i++)b.cyl(.045,.05,.2,K.glass,-1.12+i*.17,.875,-.2,6).cyl(.03,.03,.04,K.sea,-1.12+i*.17,.995,-.2,6);
 g.box(.34,.12,.12,'#d9ffd0',0,2.74,.3);void seed;
 return {body:b.done(),glow:g.done(),signs:[{r:'firstaid',w:1.1,h:.3,x:0,y:2.45,z:.335}],spots:[{x:0,y:2.3,z:.9,r:2}],solid:[[0,0,1.5,1.1]]};}

/** The lost-ball box: a slatted crate heaped with stray balls of every colour, one lost boot, a name board. */
export function lostBallBox(seed:number):MatchProp{const b=kb(),darks=[K.ink,C.red,K.navy,C.teal,K.orange,K.violet];
 for(const s of [-1,1]){for(let k=0;k<3;k++){b.box(1.4,.17,.05,k%2?K.wood:K.woodL,0,.12+k*.21,s*.5).box(.05,.17,1.0,k%2?K.woodL:K.wood,s*.7,.12+k*.21,0);}for(const t of [-1,1])b.box(.08,.74,.08,K.woodD,s*.7,.37,t*.5);}
 b.box(1.3,.04,.9,K.woodD,0,.3,0);for(let i=0;i<6;i++){const r=.13+rnd(seed,i)*.07,a=i*2.4,d=i<4?.36:.12;b.kit(football(r,darks[(i+Math.floor(rnd(seed,20)*6))%6]),Math.cos(a)*d*1.3,(i<4?.5:.74)+r*.4,Math.sin(a)*d*.8,i*1.3);}
 b.box(.06,1.7,.06,K.woodD,-.6,.85,-.56).box(.06,1.7,.06,K.woodD,.6,.85,-.56).box(1.4,.4,.05,C.teal,0,1.5,-.56).box(.12,.1,.28,C.red,.95,.05,.3,0,.5).box(.12,.16,.1,C.red,.9,.13,.2,0,.5);
 return {body:b.done(),signs:[{r:'lostballs',w:1.3,h:.35,x:0,y:1.5,z:-.53}],solid:[[0,0,1.5,1.1]]};}

// ---------------------------------------------------------------------------------------------------------------- football that teaches
/** The Wall of Legends: four painted bays, one of OUR beans in each as a silhouette (keeper, defender, playmaker, striker), a plate
 *  that names the job, a header board, two lit uplights. No real players. */
export function legendsWall(seed:number,w=7.4,h=3.3):MatchProp{const b=kb(),g=kb(),signs:MatchSign[]=[],bay=w/4,poses=[BEAN_POSES.keeper,BEAN_POSES.defender,BEAN_POSES.playmaker,BEAN_POSES.striker],o=Math.floor(rnd(seed,1)*6);
 b.box(w,h,.3,C.stone,0,h/2,0).box(w+.2,.12,.44,C.goldD,0,h+.06,0).box(w+.14,.3,.4,C.stoneD,0,.15,0).box(3.9,.7,.14,C.teal,0,h+.47,0).box(4.02,.06,.18,C.gold,0,h+.85,0);
 for(let i=0;i<4;i++){const x=-w/2+bay*(i+.5),[c1,c2]=KIT_SETS[(i+o)%6],y=.62+(h-.82)/2;b.box(bay-.14,h-.82,.03,c1,x,y,.16);rect(b,bay-.34,.05,c2,x,h-.36,.178);
  up(b,[[-bay/2+.07,.62],[bay/2-.07,.62],[bay/2-.07,1.0],[-bay/2+.07,1.35]],c2,x,0,.176);
  beanSil(b,x-.12,1.55,.182,1.25,C.cream,c2,poses[i]);signs.push({r:(['plate1','plate2','plate3','plate4'] as const)[i],w:bay-.2,h:(bay-.2)*48/256,x,y:.38,z:.21});}
 signs.push({r:'legends',w:3.7,h:.62,x:0,y:h+.47,z:.075});
 bandsX(b,w-.3,h-.8,.02,10,C.teal,C.tealL,0,h/2+.2,-.16);up(b,dropPts(.5),K.white,0,h/2,-.175,PI);
 const spots:MatchGlow[]=[];for(const s of [-1,1]){b.box(.34,.12,.24,C.ink,s*1.85,.06,.62);g.box(.26,.05,.16,C.lit,s*1.85,.14,.62);spots.push({x:s*1.85,y:1.5,z:.7,r:2.7});}
 return {body:b.done(),glow:g.done(),signs,spots,solid:[[0,0,w,.5]]};}

/** The Laws of the Game totem: a four-sided pillar, one Law a face (lettering) over its picture (ball, flag, cards, throw-in), a
 *  referee's whistle on top. */
export function lawsTotem(seed:number):MatchProp{const b=kb(),signs:MatchSign[]=[],R=.485;
 b.box(1.3,.35,1.3,C.stone,0,.175,0).box(.95,3.25,.95,C.teal,0,1.97,0).box(1.08,.14,1.08,C.gold,0,3.66,0).box(1.04,.08,1.04,C.gold,0,1.72,0);
 const face=(k:number,geo:T.BufferGeometry,c:string,lx:number,y:number,out=R,rz=0)=>{const a=k*PI/2;b.add(geo,c,Math.sin(a)*out+Math.cos(a)*lx,y,Math.cos(a)*out-Math.sin(a)*lx,0,a,rz);};
 for(let k=0;k<4;k++){const a=k*PI/2;signs.push({r:(['law1','law2','law3','law4'] as const)[k],w:.84,h:1.09,x:Math.sin(a)*(R+.012),y:2.75,z:Math.cos(a)*(R+.012),yaw:a});face(k,new T.PlaneGeometry(.8,1.1),[C.cream,C.gold,C.cream,C.gold][k],0,1.08,R+.004);}
 face(0,new T.CircleGeometry(.3,14),K.white,0,1.1,R+.01);face(0,new T.CircleGeometry(.1,5),K.ink,0,1.1,R+.014);for(let i=0;i<5;i++)face(0,new T.CircleGeometry(.055,5),K.ink,Math.sin(i*1.2566)*.21,1.1+Math.cos(i*1.2566)*.21,R+.014);
 face(1,new T.PlaneGeometry(.05,.9),K.woodD,-.22,1.08,R+.01);for(let i=0;i<4;i++)face(1,new T.PlaneGeometry(.22,.2),(i%3===0)?C.red:K.yellow,-.08+(i%2)*.22,1.42-Math.floor(i/2)*.2,R+.012);
 face(2,new T.PlaneGeometry(.3,.44),K.yellow,-.14,1.12,R+.01,.18);face(2,new T.PlaneGeometry(.3,.44),C.red,.14,1.04,R+.014,-.14);
 {const q=kb();beanSil(q,0,0,0,.72,C.teal,C.red,{lean:0,legs:[-.15,.15],arms:[2.75,-2.75],ball:[0,1.75]},K.white);const k=q.done();b.kit(k,-R-.012,1.0,0,-PI/2);k.geometry.dispose();}
 b.add(new T.CylinderGeometry(.3,.3,.36,12),K.metal,-.08,4.05,0,PI/2).box(.56,.17,.3,K.metal,.42,4.2,0).box(.2,.06,.2,K.ink,-.08,4.36,0).add(new T.TorusGeometry(.12,.025,4,8),C.goldD,-.42,4.05,0);void seed;
 return {body:b.done(),signs,solid:[[0,0,1.3,1.3]]};}

/** The keepy-uppy record board: the stadium record (lettering), five balls on a shelf, a ball on a spring, footprints to stand on. */
export function recordBoard(seed:number):MatchProp{const b=kb();
 for(const s of [-1,1])b.box(.1,2.7,.1,C.teal,s*.68,1.35,0);b.box(1.56,1.96,.08,C.gold,0,1.78,0).box(1.46,1.86,.12,C.ink,0,1.78,0).box(1.5,.05,.3,C.goldD,0,1.1,.14);
 for(let i=0;i<3;i++)b.kit(football(.13,[K.ink,C.red,C.teal][i]),-.45+i*.45,1.255,.16,i+seed);
 let p:P3=[0,2.78,0];for(let i=1;i<=6;i++){const q:P3=[(i%2?.09:-.09),2.78+i*.09,0];b.beam(p,q,.03,.03,K.metal);p=q;}b.kit(football(.17,C.teal),0,3.48,0,seed);
 layDisc(b,.85,C.teal,0,1.15,.012,14);layDisc(b,.7,C.tealL,0,1.15,.016,14);for(const s of [-1,1]){b.add(new T.CircleGeometry(.11,8).scale(1,1.9,1),C.cream,s*.17,.02,1.15,-PI/2);}
 return {body:b.done(),signs:[{r:'record',w:1.4,h:.875,x:0,y:2.2,z:.065}],solid:[[0,0,1.6,.3]]};}

/** Ball sizes by age: three balls of growing size on a shelf under the chart (lettering), a height ruler on the side. */
export function ballSizeChart(seed:number):MatchProp{const b=kb();
 for(const s of [-1,1])b.box(.1,2.5,.1,C.teal,s*1.12,1.25,0);b.box(2.5,1.36,.08,C.gold,0,1.86,0).box(2.4,1.26,.12,C.cream,0,1.86,0).box(2.5,.06,.46,C.goldD,0,.94,.2);
 [.15,.19,.235].forEach((r,i)=>b.kit(football(r,[C.red,C.teal,K.ink][i]),-.78+i*.78,.97+r,.2,seed+i));bandsY(b,.12,2.2,.06,11,C.red,C.cream,1.34,1.1,0);b.box(.3,.04,.08,C.teal,1.34,2.22,0);
 return {body:b.done(),signs:[{r:'sizes',w:2.3,h:1.15,x:0,y:1.86,z:.065}],solid:[[0,0,2.7,.5]]};}

/** A tactics-board mural on the wall: a striped pitch with its lines, eleven gold counters in a 4-3-3, three red runs, a lit
 *  picture lamp. Wall kit (z 0 = the wall face). */
export function tacticsMural(seed:number,w=4,h=2.9):MatchProp{const b=kb(),g=kb(),y0=1.05,cy=y0+h/2,W=K.white,lz=.075;
 b.box(w+.22,h+.22,.05,C.goldD,0,cy,.025);bandsY(b,w,h,.03,8,C.pitch,C.pitchL,0,cy,.055);
 for(const s of [-1,1]){rect(b,.04,h-.2,W,s*(w/2-.1),cy,lz);rect(b,w-.2,.04,W,0,cy+s*(h/2-.1),lz);rect(b,1.7,.04,W,0,cy+s*(h/2-.62),lz);for(const t of [-1,1])rect(b,.04,.52,W,t*.85,cy+s*(h/2-.36),lz);}
 rect(b,w-.2,.04,W,0,cy,lz);b.add(new T.RingGeometry(.36,.4,16),W,0,cy,lz);
 const spots433:Pt[]=[[0,-1.2],[-1.5,-.75],[-.5,-.85],[.5,-.85],[1.5,-.75],[-1,-.1],[0,-.25],[1,-.1],[-1.35,.75],[0,.95],[1.35,.75]];
 spots433.forEach(([x,y],i)=>{dot(b,.13,i?C.gold:K.orange,x*w/4,cy+y*h/2.9,lz+.008,10);dot(b,.07,C.teal,x*w/4,cy+y*h/2.9,lz+.012,8);});
 for(const [x0,yy0,x1,yy1] of [[0,-.25,-1.2,.6],[1,-.1,1.3,.6],[-.5,-.85,-.9,-.25]] as const){const ax=x0*w/4,ay=cy+yy0*h/2.9,bx=x1*w/4,by=cy+yy1*h/2.9,L=Math.hypot(bx-ax,by-ay),a=Math.atan2(bx-ax,by-ay),ux=(bx-ax)/L,uy=(by-ay)/L;
  rect(b,.05,L-.42,C.red,(ax+bx)/2,(ay+by)/2,lz+.004,-a);up(b,[[bx-ux*.12,by-uy*.12],[bx-ux*.34-uy*.1,by-uy*.34+ux*.1],[bx-ux*.34+uy*.1,by-uy*.34-ux*.1]],C.red,0,0,lz+.004);}
 dot(b,.07,W,-.08*w/4,cy-.2*h/2.9,lz+.014,8);b.beam([0,y0+h+.12,0],[0,y0+h+.32,.3],.04,.04,C.ink).box(1.3,.07,.14,C.teal,0,y0+h+.32,.32);g.box(1.2,.04,.1,C.lit,0,y0+h+.27,.32);void seed;
 return {body:b.done(),glow:g.done(),signs:[{r:'tactics',w:3.3,h:.55,x:0,y:.68,z:.03}],spots:[{x:0,y:2,z:1,r:2.8}]};}

/** The fair-play pledge wall: the pledge (lettering) in a ring of painted handprints in every colour, a tray of paint tins. */
export function pledgeWall(seed:number,w=5.2):MatchProp{const b=kb(),cols=[C.red,C.blue,K.yellow,K.leaf,K.orange,K.violet,C.teal,K.pink];
 b.box(w,2.7,.26,C.cream,0,1.35,0).box(w+.2,.12,.4,C.teal,0,2.76,0).box(w+.14,.26,.36,C.stoneD,0,.13,0).box(2.7,1.52,.03,C.teal,0,1.7,.135);
 for(const f of [0,1])for(let i=0;i<(f?12:16);i++){const side=i%2?1:-1,x=f?(-w/2+.4+rnd(seed,i+40)*(w-.8)):side*(1.55+rnd(seed,i)*(w/2-1.85)),y=.55+rnd(seed,i+7)*1.9,rz=(rnd(seed,i+3)-.5)*1.2,c=cols[(i+f*3)%8],zz=f?-.134:.134,ry=f*PI;
  b.add(new T.CircleGeometry(.09,8),c,x,y,zz,0,ry);for(let k=0;k<4;k++){const a=rz+(k-1.5)*.3;b.add(new T.PlaneGeometry(.04,.13),c,x-Math.sin(a)*.13*(f?-1:1),y+Math.cos(a)*.13,zz,0,ry,a);}}
 b.box(1.5,.05,.24,C.goldD,0,.82,.26);for(let i=0;i<5;i++)b.cyl(.07,.07,.13,K.metal,-.56+i*.28,.91,.26,6).cyl(.06,.06,.02,cols[i],-.56+i*.28,.98,.26,6);
 return {body:b.done(),signs:[{r:'pledge',w:2.6,h:1.41,x:0,y:1.7,z:.155}],solid:[[0,0,w,.5]]};}

// ---------------------------------------------------------------------------------------------------------------- ground (flat)
/** The crest inlaid in the paving: a gold ring, a teal field with rays, the white drop with a ball. Lies at y. */
export function groundCrest(seed:number,r=3.2,y=.012):MatchProp{const b=kb();b.add(new T.RingGeometry(r-.28,r,28),C.gold,0,y,0,-PI/2);layDisc(b,r-.28,C.teal,0,0,y,28);
 for(let i=0;i<12;i++){const a=i/12*PI*2+.26,a2=a+.13;lay(b,[[Math.cos(a)*(r-.5),Math.sin(a)*(r-.5)],[Math.cos(a2)*(r-.5),Math.sin(a2)*(r-.5)],[Math.cos(a+.065)*r*.5,Math.sin(a+.065)*r*.5]],C.tealL,y+.003);}
 lay(b,dropPts(r*.3,0,r*.12).map(([px,py])=>[px,-py] as Pt),K.white,y+.006);layDisc(b,r*.17,C.teal,0,-r*.12,y+.009,12);layDisc(b,r*.06,K.white,0,-r*.12,y+.012,5);void seed;return {body:b.done()};}
/** Wayfinding painted on the paving: an arrow along +z and a block letter (a gate) behind it, read by someone walking the arrow's way. */
export function wayMark(seed:number,ch='A',len=3.4,y=.012):MatchProp{const b=kb(),c=seed&1?C.cream:K.white,z1=len/2;
 layRect(b,.6,len-2.1,c,0,z1-1.05-(len-2.2)/2,y);lay(b,[[-.8,z1-1.12],[.8,z1-1.12],[0,z1+.1]],c,y);layRect(b,.42,len-2.2,C.teal,0,z1-1.0-(len-2.2)/2,y+.004);lay(b,[[-.62,z1-1.0],[.62,z1-1.0],[0,z1]],C.teal,y+.004);
 layDisc(b,.86,C.teal,0,-z1+.86,y,14);for(const [lx,ly,w,h] of letterBars(ch,1.05))layRect(b,w,h,c,-lx,-z1+.86+ly,y+.004);return {body:b.done()};}
/** A hatched keep-clear box in front of a turnstile pair: yellow bars at 45 degrees inside a border. w x d, lies at y. */
export function laneStripes(seed:number,w=2.6,d=2.2,y=.012):MatchProp{const b=kb(),c=K.yellow,n=Math.round((w+d)/.62);void seed;
 for(const s of [-1,1]){layRect(b,w,.09,c,0,s*d/2,y);layRect(b,.09,d,c,s*w/2,0,y);}
 for(let i=1;i<n;i++){const t=-w/2-d/2+i*(w+d)/n,x0=Math.max(-w/2,t-d/2),x1=Math.min(w/2,t+d/2);if(x1-x0<.3)continue;const L=(x1-x0)*Math.SQRT2;layRect(b,L,.08,c,(x0+x1)/2,(x0+x1)/2-t,y,-PI/4);}
 return {body:b.done()};}

// ---------------------------------------------------------------------------------------------------------------- stadium wall
/** The club mural: striped field, gold rays, the white drop with a ball, four cheering beans (one with a scarf), a lettered band. */
export function clubMural(seed:number,w=7.2,h=2.7):MatchProp{const b=kb(),y0=.75,cy=y0+h/2,z=.05,dy=cy+.28;
 b.box(w+.24,h+.24,.04,C.gold,0,cy,.02);bandsX(b,w,h,.03,12,C.tealL,'#5a9d92',0,cy,.04);
 for(let i=0;i<10;i++){const a=i/10*PI*2+.31;up(b,[[Math.cos(a)*.75,dy+Math.sin(a)*.75],[Math.cos(a+.2)*.75,dy+Math.sin(a+.2)*.75],[Math.cos(a+.1)*1.3,dy+Math.sin(a+.1)*1.3]],C.gold,0,0,z+.008);}
 up(b,dropPts(.5,0,dy-.2),K.white,0,0,z+.012);dot(b,.27,C.teal,0,dy-.2,z+.016,12);dot(b,.1,K.white,0,dy-.2,z+.02,5);
 const o=Math.floor(rnd(seed,1)*6);[-3.0,-1.85,1.85,3.0].forEach((x,i)=>{const [c1,c2]=KIT_SETS[(i+o)%6];beanSil(b,x,y0+1.42+(i%2)*.1,z+.012,1.5,i%2?C.cream:c1===C.teal?C.gold:c1,c2,i===1?BEAN_POSES.header:BEAN_POSES.cheer,i===1?K.white:null);
  if(i===3)bandsX(b,1.1,.15,.012,6,C.red,C.cream,x,y0+2.46,z+.016);});
 b.box(w,.07,.05,C.gold,0,y0+.9,z);
 return {body:b.done(),signs:[{r:'mural',w:3.3,h:.82,x:0,y:y0+.45,z:z+.03}]};}

/** A row of ticket windows set in the wall: lit glass behind bars, brass sills, panels, one long striped awning, a name fascia. */
export function ticketWindows(seed:number,n=3,pitch=1.7):MatchProp{const b=kb(),g=kb(),W=n*pitch+.4,spots:MatchGlow[]=[];
 b.box(W,2.5,.12,C.teal,0,1.45,.06).box(W+.1,.12,.18,C.goldD,0,.2,.09);
 for(let i=0;i<n;i++){const x=(i-(n-1)/2)*pitch;g.box(1.1,1.0,.04,C.lit,x,1.78,.125);for(const s of [-1,0,1])b.box(.04,1.0,.03,C.ink,x+s*.3,1.78,.16);b.box(1.24,.07,.05,C.gold,x,2.31,.15).box(1.24,.07,.05,C.gold,x,1.25,.15);
  for(const s of [-1,1])b.box(.07,1.1,.05,C.gold,x+s*.585,1.78,.15);b.box(1.34,.08,.32,C.goldD,x,1.2,.22).box(1.14,.8,.03,C.cream,x,.7,.13);bandsX(b,1.14,.16,.035,6,C.red,C.cream,x,.95,.132);
  dot(b,.13,C.gold,x,.62,.15,10);dot(b,.075,C.teal,x,.62,.154,5);if(i%2===0)spots.push({x,y:1.78,z:.9,r:2.3});}
 b.kit(awning(W-.1,.85,.3,n*2+1,C.red,C.cream),0,2.68,.12).box(W-.2,.62,.08,C.teal,0,3.12,.05).box(W-.1,.05,.12,C.gold,0,3.45,.06).box(W-.1,.05,.12,C.gold,0,2.8,.06);void seed;
 return {body:b.done(),glow:g.done(),signs:[{r:'windows',w:3.6,h:.525,x:0,y:3.12,z:.095}],spots};}

/** A framed match poster on the wall (four designs), every other one under a lit picture lamp. */
export function posterFrame(seed:number,k=0,lamp=true):MatchProp{const b=kb(),g=kb();b.kit(wallFrame(.9,1.26,k%2?C.goldD:C.teal),0,1.95,.03);void seed;
 if(lamp){b.beam([0,2.72,0],[0,2.82,.2],.035,.035,C.ink).box(.56,.06,.12,C.teal,0,2.82,.22);g.box(.48,.035,.09,C.lit,0,2.78,.22);}
 return {body:b.done(),glow:lamp?g.done():undefined,signs:[{r:(['poster1','poster2','poster3','poster4'] as const)[k%4],w:.88,h:1.23,x:0,y:1.95,z:.062}],spots:lamp?[{x:0,y:2,z:.7,r:1.7}]:undefined};}

/** A gate plate: a gold-rimmed roundel with the gate's block letter, an arrow underneath pointing along +x (dir 1) or -x (-1). */
export function gatePlate(seed:number,ch='A',dir=0):MatchProp{const b=kb(),y=2.75;b.add(new T.CylinderGeometry(.74,.74,.07,18),C.gold,0,y,.04,PI/2);dot(b,.62,C.teal,0,y,.08,18);void seed;
 for(const [lx,ly,w,h] of letterBars(ch,.74))rect(b,w,h,C.cream,lx,y+ly,.086);
 if(dir){b.box(1.3,.34,.04,C.teal,0,1.72,.02);rect(b,.7,.09,C.cream,-dir*.12,1.72,.045);up(b,[[dir*.5,1.72],[dir*.22,1.86],[dir*.22,1.58]],C.cream,0,0,.045);}
 return {body:b.done()};}

/** A downpipe with a hopper head, brackets and a shoe. */
export function downpipe(seed:number,h=4.9):MatchProp{const b=kb();b.cyl(.065,.065,h-.3,C.rail,0,(h-.3)/2+.15,.12,6).box(.32,.3,.26,C.rail,0,h,.15).box(.38,.05,.3,C.goldD,0,h+.16,.15);
 for(let y=.9;y<h-.3;y+=1.3)b.box(.24,.05,.16,C.ink,0,y,.1);b.beam([0,.2,.12],[0,.05,.3],.13,.13,C.rail);layRect(b,.4,.3,C.iron,0,.42,.012);void seed;return {body:b.done()};}

/** A wall lamp on a swan-neck bracket: a painted shade, a lit bowl, a pool on the paving. */
export function wallLamp(seed:number):MatchProp{const b=kb(),g=kb(),c=seed&1?C.gold:C.teal;b.box(.16,.3,.04,C.ink,0,3.05,.02).beam([0,3.05,.03],[0,3.42,.34],.04,.04,C.ink).beam([0,3.42,.34],[0,3.36,.6],.04,.04,C.ink);
 b.cyl(.07,.27,.2,c,0,3.28,.6,8).cyl(.04,.07,.06,C.ink,0,3.4,.6,6);g.cyl(.12,.09,.1,C.lit,0,3.16,.6,6);return {body:b.done(),glow:g.done(),spots:[{x:0,y:3.15,z:.65,r:3.1,halo:.45}]};}

/** A turnstile in club paint under a little hood with a lit strip (stands beside the gate's own blocks: no collider of its own). */
export function gateTurnstile(seed:number):MatchProp{const b=kb(),g=kb();b.kit(turnstile(C.teal,K.metal),0,0,0);
 b.box(.07,2.3,.07,C.teal,-.42,1.15,-.1).box(1.0,.08,.7,C.teal,0,2.32,.12).box(1.04,.05,.74,C.gold,0,2.38,.12);g.box(.7,.04,.1,C.lit,.05,2.27,.3);void seed;
 return {body:b.done(),glow:g.done(),spots:[{x:0,y:2.2,z:.5,r:1.8}]};}

// ---------------------------------------------------------------------------------------------------------------- the west side (railway face)
// Nov 28 2026 (owner shot 275: the stadium's west retaining wall from the train was bare). Wall pieces here are either HUNG (origin =
// a fixed height on the wall, comicMatchdayDress.ts `wallY`: the bank at the wall's foot rises and falls 1 m along it) or stand on the
// ground at the wall's foot (doors, beds, ivy, the ball store). Face at z 0, front +z, like the pieces above.
const IVY=['#4f7f4a','#6a9a55','#3f6b44','#86ad62'] as const,SOIL='#5a4a3c',DOORD='#1b3a37';
/** A two-tone ball in 20 triangles (the ball store's shelves, the yard). */
const miniBall=(b:KitBuilder,r:number,dark:string,x:number,y:number,z:number,turn=0)=>b.add(new T.IcosahedronGeometry(r,0),(_x:number,yy:number)=>Math.abs(yy)>r*.4?dark:K.white,x,y,z,turn*.7,turn);
/** The long mural (hung): the move from the back to the net. Keeper, defender, playmaker, striker (our beans, `BEAN_POSES`), the
 *  ball's path dotted from one to the next, the goal with the ball in the net, a lettered band along the top. */
export function westMural(seed:number,w=14,h=2.0):MatchProp{const b=kb(),y0=.7,cy=y0+h/2,z=.05,o=Math.floor(rnd(seed,1)*3),gx=w/2-1.55,gy=y0+.5;
 b.box(w+.26,h+.26,.04,C.gold,0,cy,.02);bandsX(b,w,h,.03,Math.round(w/1.75)*2,C.tealL,'#5a9d92',0,cy,.04);bandsX(b,w,.5,.034,Math.round(w/.7),C.pitch,C.pitchL,0,y0+.25,.041);
 b.box(w,.44,.036,C.teal,0,y0+h-.22,.042).box(w,.05,.05,C.gold,0,y0+h-.46,z);
 const xs=[-w/2+1.2,-w/2+4.0,-w/2+6.9,-w/2+9.8],poses=[BEAN_POSES.keeper,BEAN_POSES.defender,BEAN_POSES.playmaker,BEAN_POSES.striker],sets=[[K.yellow,K.navy],[C.cream,C.gold],[C.gold,C.teal],[C.cream,C.red]] as const;
 xs.forEach((x,i)=>{const [c1,c2]=sets[i?1+(i-1+o)%3:0];beanSil(b,x,y0+.98,z+.012,1.2,c1,c2,poses[i],i===3?K.white:null);
  const x1=i<3?xs[i+1]-.55:gx-.2;for(let k=1;k<=5;k++){const u=k/6;dot(b,.055,K.white,x+.6+(x1-x-.6)*u,y0+.52+Math.sin(u*PI)*(i%2?.62:.4),z+.014,6);}});
 for(const sx of [-.95,.95])b.box(.09,1.2,.03,K.white,gx+sx,gy+.6,z);b.box(1.99,.09,.03,K.white,gx,gy+1.2,z);
 for(let k=1;k<6;k++)rect(b,.022,1.15,C.cream,gx-.95+k*.317,gy+.6,z+.008);for(let k=1;k<4;k++)rect(b,1.85,.022,C.cream,gx,gy+k*.3,z+.008);
 dot(b,.15,K.white,gx+.4,gy+.72,z+.016,10);dot(b,.06,K.ink,gx+.4,gy+.72,z+.02,5);
 for(const sx of [-1,1]){up(b,dropPts(.13,sx*(w/2-.42),y0+h-.3),K.white,0,0,z+.012);}
 return {body:b.done(),signs:[{r:'westmural',w:5.4,h:.38,x:0,y:y0+h-.22,z:z+.03}]};}
/** A block number painted on the wall (hung): a cream panel in a teal rim lettered W1 to W4, an arrow bar under it (dir -1 / 0 / 1). */
export function blockNumber(seed:number,n=0,dir=0):MatchProp{const b=kb(),y=1.95;b.box(1.5,1.0,.04,C.teal,0,y,.02).box(1.36,.86,.02,C.cream,0,y,.045);void seed;
 if(dir){b.box(1.5,.3,.04,C.gold,0,y-.72,.02);rect(b,.7,.08,C.teal,-dir*.1,y-.72,.045);up(b,[[dir*.5,y-.72],[dir*.24,y-.6],[dir*.24,y-.84]],C.teal,0,0,.045);}
 return {body:b.done(),signs:[{r:(['block1','block2','block3','block4'] as const)[n%4],w:1.3,h:.73,x:0,y,z:.062}]};}
/** The way to the trains (hung): a long teal board in a gold rim with a little tram at one end. dir -1: the arrow points along -x. */
export function stationSign(seed:number,dir=-1):MatchProp{const b=kb(),y=1.75,tx=-dir*1.5;b.box(3.5,.62,.04,C.gold,0,y,.02).box(3.38,.5,.02,C.teal,0,y,.045);void seed;
 b.box(.5,.26,.02,C.cream,tx,y+.02,.06).box(.5,.07,.022,C.red,tx,y-.07,.062).box(.1,.1,.022,C.teal,tx-.12,y+.06,.064).box(.1,.1,.022,C.teal,tx+.12,y+.06,.064);dot(b,.045,K.ink,tx-.14,y-.14,.066,6);dot(b,.045,K.ink,tx+.14,y-.14,.066,6);
 return {body:b.done(),signs:[{r:dir<0?'tostation':'tostation2',w:2.5,h:.357,x:dir*.4,y,z:.062}]};}
/** A service door in the wall (stands on the ground): stone surround and lintel, a panelled door with a vent and a kick plate, a
 *  name board, a lit bulkhead lamp, a step, a broom and a bucket. k 0: the grounds team (teal), 1: the kit room (red). */
export function serviceDoor(seed:number,k=0):MatchProp{const b=kb(),g=kb(),c=k%2?C.red:C.teal,cd=k%2?C.redD:DOORD;void seed;
 b.box(1.62,2.42,.1,C.stone,0,1.21,.05).box(1.8,.2,.17,C.stoneD,0,2.5,.085).box(1.3,2.16,.03,C.ink,0,1.08,.105).box(1.14,2.02,.04,c,0,1.03,.125);
 b.box(.42,.7,.02,cd,-.27,1.52,.15).box(.42,.7,.02,cd,.27,1.52,.15).box(.96,.5,.02,cd,0,.66,.15).box(1.14,.2,.02,K.metal,0,.14,.15).box(.05,.22,.07,C.gold,.44,1.07,.17).box(1.72,.16,.62,C.stoneD,0,.04,.31);
 for(let i=0;i<3;i++)b.box(.7,.03,.02,C.ink,0,.55+i*.09,.165);
 b.box(1.26,.32,.05,C.teal,0,2.8,.03).box(.3,.12,.16,C.ink,0,3.07,.08);g.box(.24,.1,.1,C.lit,0,3.0,.13);
 b.beam([1.02,0,.34],[.94,1.5,.08],.035,.035,K.woodL).box(.3,.1,.08,K.woodD,1.02,.05,.36).cyl(.15,.12,.28,k%2?K.sea:K.orange,-1.05,.14,.4,8);
 return {body:b.done(),glow:g.done(),signs:[{r:k%2?'kitroom':'grounds',w:1.17,h:.26,x:0,y:2.8,z:.06}],spots:[{x:0,y:2.9,z:.8,r:2.5,halo:.35}]};}
/** The players' entrance (stands on the ground): double doors with lit glass in teal panelling between gold pilasters, a canopy on
 *  struts with a striped valance and two lit lanterns, the name fascia, a stud mat, a boot brush, a ball, two glazed pots. */
export function playersEntrance(seed:number):MatchProp{const b=kb(),g=kb(),W=3.2;
 b.box(W+.5,2.75,.12,C.stone,0,1.375,.06).box(W+.1,2.5,.04,C.teal,0,1.25,.13);
 for(const s of [-1,1]){b.box(1.05,2.1,.04,DOORD,s*.56,1.07,.16);g.box(.62,.8,.03,C.lit,s*.56,1.5,.185);for(const q of [-1,0,1])b.box(.03,.8,.02,C.ink,s*.56+q*.2,1.5,.205);
  b.box(.8,.5,.02,C.tealL,s*.56,.5,.185).box(.05,.5,.07,C.gold,s*.12,1.05,.21).box(.14,2.3,.14,C.gold,s*(W/2+.02),1.15,.2).cyl(.3,.22,.5,s<0?C.blue:C.red,s*(W/2+.6),.25,.6,8).cyl(.33,.3,.07,C.gold,s*(W/2+.6),.52,.6,8).add(new T.IcosahedronGeometry(.36,0).scale(1,1.15,1),IVY[s<0?0:1],s*(W/2+.6),.95,.6,0,seed+s);
  b.beam([s*(W/2+.2),1.85,.12],[s*(W/2+.2),2.66,1.3],.06,.06,C.ink).box(.04,.25,.04,C.ink,s*1.1,2.55,1.0);g.box(.16,.2,.16,C.lit,s*1.1,2.36,1.0);}
 b.box(W+.7,.1,1.5,C.teal,0,2.72,.75).box(W+.8,.06,1.6,C.gold,0,2.8,.78);bandsX(b,W+.7,.26,.03,13,C.cream,C.teal,0,2.56,1.5);
 b.box(W-.2,.5,.06,C.teal,0,3.15,.04).box(W-.1,.05,.1,C.gold,0,3.42,.05).box(W-.1,.05,.1,C.gold,0,2.9,.05);
 b.box(2.2,.07,.9,SOIL,0,.03,.95).box(.5,.2,.2,K.woodD,W/2+.1,.1,1.25);miniBall(b,.12,C.teal,-W/2-.1,.14,1.3,1);
 return {body:b.done(),glow:g.done(),signs:[{r:'players',w:2.9,h:.414,x:0,y:3.15,z:.075}],spots:[{x:0,y:2.3,z:1.3,r:3.4,halo:.5}],solid:[[-W/2-.6,.6,.6,.6],[W/2+.6,.6,.6,.6]]};}
/** Ivy on the wall (grows from the ground): three stems and chunky leaves, thinning upward. */
export function wallIvy(seed:number,w=2.6,h=2.4):MatchProp{const b=kb(),n=Math.round(w*h*1.9);
 for(let s=0;s<3;s++){const x=(s-1)*w*.3+(rnd(seed,s)-.5)*.3;b.beam([x,0,.04],[x+(rnd(seed,s+5)-.5)*.6,h*(.6+.3*rnd(seed,s+9)),.04],.06,.04,SOIL);}
 // leaf masses (flattened clumps, three greens), wide at the foot and thinning to a few shoots at the top, each with two leaves breaking its edge
 for(let i=0;i<n;i++){const v=Math.pow((i+.5)/n,1.25),u=rnd(seed,20+i),y=.25+v*(h-.4),x=(u-.5)*w*(1-.55*v),r=.3-.11*v+.07*rnd(seed,60+i),c=IVY[(i+Math.floor(rnd(seed,90+i)*3))%4];
  b.add(new T.OctahedronGeometry(r,1).scale(1.3-.5*rnd(seed,70+i),.75+.5*rnd(seed,80+i),.2),c,x,y,.08+.02*(i%3),0,0,rnd(seed,120+i)*3);
  for(let k=0;k<1;k++)b.leaf(.3,.2,IVY[(i+k+1)%4],x+(k?r*.7:-r*.6),y+(k?.5:-.3)*r,.1,-1.35,PI+(k?-1.1:1.2)+(rnd(seed,180+i+k)-.5)*.6);}
 return {body:b.done()};}
/** A planting bed at the wall's foot (on the ground): a timber kerb, soil, clipped ball bushes, grasses and flowers by seed. */
export function wallBed(seed:number,w=3):MatchProp{const b=kb(),d=.85,n=Math.max(2,Math.round(w/.78));
 b.box(w,.4,.07,K.woodD,0,.08,d).box(.07,.4,d,K.woodD,-w/2,.08,d/2).box(.07,.4,d,K.woodD,w/2,.08,d/2).box(w-.1,.34,d-.06,SOIL,0,.07,d/2);
 for(let i=0;i<n;i++){const x=-w/2+.32+(w-.64)*i/(n-1),kind=Math.floor(rnd(seed,i)*3),z=.34+rnd(seed,i+30)*.22;
  if(kind===0)leafMound(b,x,.46,z,.29+.09*rnd(seed,i+60),.95,seed*7+i,.22);
  else if(kind===1)for(let k=0;k<5;k++)b.leaf(.52,.13,IVY[(i+k)%4],x,.22,z,1.0+.3*rnd(seed,i*7+k),k*1.26+i);
  else for(let k=0;k<3;k++){const a=k*2.1+i,px=x+Math.cos(a)*.15,pz=z+Math.sin(a)*.1;b.leaf(.44,.07,IVY[0],px,.24,pz,1.5,a).add(new T.OctahedronGeometry(.1,0),[K.yellow,K.pink,K.white,K.coral][(i+k)%4],px,.68,pz);}}
 return {body:b.done()};}
/** The ball store (a lean-to against the wall, on the ground): a slab, teal posts, slatted sides, three shelves of balls behind a
 *  rail door with a padlock, a sloped roof with a gold edge, its name board. */
export function ballStore(seed:number):MatchProp{const b=kb(),W=2.2,D=.95,H=1.9,darks=[K.ink,C.red,K.navy,C.teal,K.orange],o=Math.floor(rnd(seed,1)*5);
 b.box(W+.1,.14,D+.1,C.stoneD,0,.03,D/2).box(W,H,.04,K.woodD,0,H/2,.03);
 for(const s of [-1,1]){for(const z of [.06,D-.06])b.box(.08,H,.08,C.teal,s*(W/2-.04),H/2,z);for(let k=0;k<5;k++)b.box(.03,.14,D-.16,K.woodL,s*(W/2-.04),.3+k*.34,D/2);}
 ([[.14,5,.16],[.74,5,.16],[1.34,4,.13]] as const).forEach(([y,n,r],q)=>{b.box(W-.12,.05,D-.1,K.wood,0,y,D/2);for(let i=0;i<n;i++)miniBall(b,r,darks[(i+q*2+o)%5],-W/2+.32+i*(W-.64)/(n-1),y+.03+r,D/2+(i%2?.1:-.08),i+q);});
 for(const y of [.1,H-.06])b.box(W-.1,.05,.04,C.teal,0,y,D-.04);b.box(.05,H-.1,.04,C.teal,0,H/2,D-.04).box(.1,.14,.05,C.gold,.1,.95,D-.01);
 b.box(W+.3,.07,D+.4,C.teal,0,H+.13,D/2+.08,.16).box(W+.3,.06,.06,C.gold,0,H+.01,D+.27).box(1.3,.34,.05,C.teal,0,H+.52,.04);
 return {body:b.done(),signs:[{r:'ballstore',w:1.2,h:.3,x:0,y:H+.52,z:.07}],solid:[[0,D/2,W,D]]};}
/** The groundsman's wheelbarrow: a tray of sand on one wheel, a rake and a fork standing in it, a sack of seed, a watering can. */
export function groundsBarrow(seed:number):MatchProp{const b=kb(),c=seed&1?C.teal:C.red;
 b.box(.72,.3,1.0,c,0,.62,0,-.08).box(.78,.04,1.06,C.gold,0,.78,0,-.08).box(.6,.1,.86,'#d8c79a',0,.73,0,-.08).add(new T.CylinderGeometry(.2,.2,.1,10),K.ink,0,.2,.62,0,0,PI/2);
 for(const s of [-1,1])b.beam([s*.3,.62,-.5],[s*.34,.74,-1.15],.04,.04,K.woodL).beam([s*.28,.5,-.3],[s*.28,0,-.38],.04,.04,K.ink).beam([s*.2,.5,.3],[s*.06,.2,.62],.04,.04,K.ink);
 b.beam([.15,.7,-.1],[.5,1.75,.25],.035,.035,K.woodL).box(.4,.04,.04,K.ink,.5,1.75,.25).beam([-.2,.7,.1],[-.5,1.6,-.2],.035,.035,K.wood);for(let k=0;k<4;k++)b.box(.025,.14,.025,K.ink,.35+k*.1,1.68,.25);
 b.box(.5,.26,.34,'#d9c9a3',.85,.13,.2,0,.4).box(.2,.1,.05,C.pitch,.92,.2,.36,0,.4).cyl(.14,.14,.28,K.metal,-.85,.14,.3,8).beam([-.85,.2,.4],[-.85,.36,.68],.05,.05,K.metal);
 return {body:b.done(),solid:[[0,-.1,.9,1.5]]};}
/** The line-marking machine: a white hopper with a red lid on four wheels, its handle, the white line it has just painted between
 *  two pegs and a string, a tin of paint. The line runs along -z. */
export function lineMarker(seed:number):MatchProp{const b=kb();void seed;
 b.box(.4,.34,.5,K.white,0,.42,0).box(.44,.05,.54,C.red,0,.61,0).box(.3,.1,.3,C.red,0,.2,0).box(.48,.04,.04,K.ink,0,1.0,.75);
 for(const s of [-1,1]){for(const z of [-.22,.22])b.add(new T.CylinderGeometry(.11,.11,.05,8),K.ink,s*.24,.11,z,0,0,PI/2);b.beam([s*.17,.5,.22],[s*.2,1.0,.75],.035,.035,K.metal);}
 layRect(b,.12,3.2,K.white,0,-1.85,.025);for(const z of [-3.6,.5])b.box(.05,.34,.05,K.woodL,.36,.17,z);b.beam([.36,.3,-3.6],[.36,.3,.5],.02,.02,C.cream).cyl(.1,.1,.2,K.metal,-.5,.1,-.3,8).cyl(.1,.1,.02,K.white,-.5,.21,-.3,8);
 return {body:b.done(),solid:[[0,0,.6,.7]]};}
/** Training kit left out: stacks of cones (n), a row of disc markers, three slalom poles in a base. */
export function coneStack(seed:number,n=3):MatchProp{const b=kb(),cols=[K.orange,K.yellow,C.red,C.blue],o=Math.floor(rnd(seed,9)*4);
 for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.5,z=(rnd(seed,i)-.5)*.3,c=cols[(i+o)%4],k=1+Math.floor(rnd(seed,i+3)*3);b.box(.34,.03,.34,c,x,.015,z);for(let j=0;j<k;j++)b.cyl(.035,.14,.34,j%2?K.white:c,x,.19+j*.1,z,6);}
 for(let i=0;i<4;i++)b.cyl(.09,.13,.05,cols[(i+o+1)%4],-.42+i*.28,.025,.62,6);
 for(let i=0;i<3;i++)b.cyl(.022,.022,1.5,i%2?K.yellow:C.red,n*.25+.45+i*.12,.75,-.1+i*.05,4);b.box(.5,.08,.3,K.ink,n*.25+.57,.04,-.05);
 return {body:b.done(),solid:[[0,0,n*.5+.2,.5]]};}
/** A low post-and-rail fence along the line (len along x; posts collide, rails do not): teal posts with gold caps, two cream rails,
 *  and with `board` a red "STOP · LOOK · LISTEN" board on its +z face. */
export function trackFence(seed:number,len=8,board=0):MatchProp{const b=kb(),n=Math.max(1,Math.round(len/2)),solid:[number,number,number,number][]=[];void seed;
 for(let i=0;i<=n;i++){const x=-len/2+i*len/n;b.box(.11,1.0,.11,C.teal,x,.5,0).box(.15,.05,.15,C.gold,x,1.02,0);solid.push([x,0,.2,.2]);}
 for(const y of [.82,.46])b.box(len,.07,.05,C.cream,0,y,0);if(board)b.box(1.5,.46,.05,C.red,0,.66,.05);
 return {body:b.done(),signs:board?[{r:'stoplook',w:1.4,h:.394,x:0,y:.66,z:.08}]:undefined,solid};}
/** The crossing keeper's hut: boarded walls on a teal dado, a pitched red roof with a gold ridge, a door, a lit window with a
 *  flower box, the name board, a stovepipe, a hand lantern on a hook and the keeper's red and green flags by the door. */
export function keeperHut(seed:number):MatchProp{const b=kb(),g=kb(),W=1.9,D=1.7,H=2.1,f=D/2;void seed;
 b.box(W+.2,.14,D+.2,C.stoneD,0,.05,0);bandsX(b,W,H,D,8,C.cream,'#e7dfca',0,H/2+.1,0);b.box(W+.06,.5,D+.06,C.teal,0,.37,0);
 for(const s of [-1,1]){b.box(W+.5,.07,D*.78,'#a3423a',0,H+.5,s*D*.31,s*.62);up(b,[[-D/2,H+.1],[D/2,H+.1],[0,H+.74]],C.cream,s*W/2,0,0,s*PI/2);}
 b.box(W+.5,.08,.1,C.gold,0,H+.78,0).cyl(.07,.07,.7,K.ink,.6,H+.75,-.35,6).cyl(.11,.09,.06,K.ink,.6,H+1.12,-.35,6);
 b.box(.72,1.7,.05,C.teal,-.45,.97,f+.01).box(.5,.6,.02,DOORD,-.45,1.35,f+.04).box(.5,.5,.02,DOORD,-.45,.6,f+.04).box(.05,.14,.06,C.gold,-.17,1.0,f+.05);
 g.box(.6,.6,.03,C.lit,.45,1.4,f+.02);b.box(.7,.06,.06,C.teal,.45,1.73,f+.03).box(.7,.06,.06,C.teal,.45,1.07,f+.03).box(.04,.6,.04,C.teal,.45,1.4,f+.045).box(.6,.04,.04,C.teal,.45,1.4,f+.045);
 b.box(.72,.14,.18,K.woodD,.45,.96,f+.1);for(let k=0;k<4;k++)b.add(new T.OctahedronGeometry(.08,0),[K.pink,K.yellow,K.coral,K.white][k],.2+k*.17,1.1,f+.1);
 b.box(1.36,.4,.05,C.teal,0,1.98,f+.03).beam([-.9,1.6,f+.02],[-.9,1.66,f+.3],.03,.03,K.ink);g.box(.12,.16,.12,C.lit,-.9,1.5,f+.3);
 for(const [x,c] of [[.98,C.red],[1.12,'#2f9a5a']] as const){b.beam([x,0,f+.1],[x+.08,1.25,f+.2],.03,.03,K.woodL);rect(b,.3,.22,c,x+.22,1.1,f+.2);rect(b,.3,.22,c,x+.22,1.1,f+.19,0,PI);}
  b.box(.66,.56,.03,DOORD,0,1.42,-f-.015).box(.74,.06,.05,C.teal,0,1.73,-f-.03).box(.74,.06,.05,C.teal,0,1.11,-f-.03).box(.04,.56,.04,C.teal,0,1.42,-f-.035);for(let k=0;k<3;k++)b.box(1.3,.16,.22,k%2?K.woodD:K.wood,-.1+k*.06,.2+k*.17,-f-.2);
 return {body:b.done(),glow:g.done(),signs:[{r:'keeper',w:1.3,h:.366,x:0,y:1.98,z:f+.06}],spots:[{x:.45,y:1.3,z:f+1.3,r:2.3,halo:.3}],solid:[[0,0,W+.2,D+.2]]};}
/** A gravel maintenance path (flat, level ground only; len along x): a pale bed between darker verges with stones in three tones. */
export function gravelPath(seed:number,w=1.6,len=9,y=.02):MatchProp{const b=kb(),tones=['#b3a791','#ddd2bb','#9c917e','#c9b79c'];
 layRect(b,len,w,'#b3a58c',0,0,y);layRect(b,len,w-.26,'#cbbfa6',0,0,y+.004);for(const z of [-.38,.38])layRect(b,len,.2,'#b9ac93',0,z,y+.007);
 for(let i=0;i<Math.round(len*2.6);i++){const x=(rnd(seed,i)-.5)*(len-.2),z=(rnd(seed,i+50)-.5)*(w-.2),r=.05+.06*rnd(seed,i+90);b.add(new T.CircleGeometry(r,5),tones[i%4],x,y+.011,z,-PI/2,i);}
 return {body:b.done()};}
