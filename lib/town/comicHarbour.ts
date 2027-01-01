/**
 * Harbour kit for the comic look (Nov 28 2026; owner: "custom and different and not generic", reusable everywhere): the ferry dock,
 * the southern boardwalk and any quay. Same contract as comicMatchday.ts / comicPlaza.ts: every prop is ONE painted geometry (`Kit`),
 * one `put` into the 50 m chunk's paint batch (0 draw calls, 0 materials), deterministic by seed (`seedAt(x,z)`). A prop returns a
 * `HarbourProp`: `body`, and when it has them a lit kit (`glow`, lit at Sunset / Night), `spots` (glow pools), `signs` (lettering
 * quads: regions of the ONE harbour atlas), `solid` (colliders) and `noLand` (no-landing strips), all in the prop's own frame
 * (origin = foot, front = +z). comicHarbourDress.ts places them by data. Pure three.js (no DOM).
 *
 * Offers. Quay working kit: bollard (rope coil), cleat, cargo (crates + barrels), lobsterPots, netRack (a net hung to dry), fishBoxes
 * (ice + the catch), buoyRack, davit (a small crane with a load), kerb (timber wheel-guard with tyre fenders), plankPatch (replaced
 * boards), gullPost (a piling with a static gull), lifeRingPost, upturnedDinghy (a boat on trestles being repainted). Buildings and
 * boards: harbourHut (harbour master, lit window, tide board), ferryBooth (lit hatch, awning, timetable), matchdayBoard (the Matchday
 * Ferry's departures), harbourLamp (ship's lantern on a striped standard with a club pennant), ropeRail (queue posts + rope),
 * trolley (luggage), anchor (on a plinth with its plaque), bellPost (ship's bell), noDiving (sign), signalFlags (a hung line).
 * Football: seaMural (beans heading a ball over painted waves), kickCage (a dockside kick-about cage of nets with a mini goal).
 * Wording is ours (comicHarbourDress.ts HARBOUR_WORDS): each board teaches a bit of football.
 */
import * as T from 'three';
import {KitBuilder,CLOTH_FLAG,CLOTH_PENNANT,pennantA,COMIC_PAINT as K,rnd,pick,football,lifebuoy,crate,luggagePile,awning,type Kit,type P3} from './comicProps';
import {beanSil,BEAN_POSES,KIT_SETS} from './comicMatchday';
import {rigidFrame} from './dressReact';
/** Kick-react2: a rack's / cage's frame (posts + bars, its first vertices) moves at this share of the hanging buoys / mesh (the goals': ~0.1). */
const FRAME_GAIN=.1;

const PI=Math.PI,kb=()=>new KitBuilder();
/** Harbour paints: navy and white of a ferry line, signal red, weathered timber, tar, brass. */
export const HARB={navy:'#27446a',navyD:'#1c3150',white:'#f4f1e6',red:'#cf4a3e',redD:'#a93a31',wood:'#b08d68',woodG:'#9a8b78',woodD:'#7c6650',woodL:'#cdb08a',
 tar:'#3b3431',iron:'#39404a',brass:'#d9ab4c',rope:K.rope,ice:'#e4f3f6',fish:'#7f98ab',fishD:'#5b7486',net:'#5e7f6c',netL:'#7fa18b',buoy:['#e8563e','#f4cc4c','#f4f1e6','#ea8a3e'],
 sea:'#4d9fd0',seaD:'#3b7fb2',sky:'#bfe1ec',stone:'#cfc6b3',stoneD:'#aea38c',lit:'#ffe2a0',tyre:'#34302f'} as const;
const H=HARB;
/** The harbour signs atlas (1024 x 512, one texture and one material): region = [x, y, w, h] in pixels. */
export const HARBOUR_ATLAS={w:1024,h:512,board:[0,0,512,256],times:[512,0,256,256],tide:[768,0,96,256],anchor:[864,0,160,128],bell:[864,128,160,128],
 tickets:[0,256,384,64],master:[384,256,384,64],cage:[768,256,256,64],mural:[0,320,512,80],diving:[512,320,256,128],walk:[768,320,256,64],jetty:[768,384,256,64],
 crate1:[0,400,128,64],crate2:[128,400,128,64],bait:[256,400,256,48]} as const;
export type HarbourRegion=Exclude<keyof typeof HARBOUR_ATLAS,'w'|'h'>;
export type HarbourSign={r:HarbourRegion;w:number;h:number;x:number;y:number;z:number;yaw?:number;tilt?:number};
export type HarbourGlow={x:number;y:number;z:number;r:number;halo?:number};
export type HarbourProp={body:Kit;glow?:Kit;signs?:readonly HarbourSign[];spots?:readonly HarbourGlow[];
 /** colliders in the prop's frame: [dx, dz, w, d] */
 solid?:readonly (readonly [number,number,number,number])[];
 /** no parachute / jetpack landing: narrow strips [dx, dz, w, d, floor, top] in the prop's frame */
 noLand?:readonly (readonly [number,number,number,number,number,number])[]};

// ---------------------------------------------------------------------------------------------------------------- helpers
/** A two-sided flat square / rectangle facing +z (flags, plaques seen from both sides). */
const twoSided=(b:KitBuilder,w:number,h:number,c:string|((x:number,y:number)=>string),x:number,y:number,z:number,ry=0,sx=1,sy=1)=>{
 const col=typeof c==='string'?c:(px:number,py:number)=>c(px,py);
 b.add(new T.PlaneGeometry(w,h,sx,sy),col,x,y,z,0,ry);b.add(new T.PlaneGeometry(w,h,sx,sy).rotateY(PI),col,x,y,z,0,ry);return b;};
/** A rope coil lying on the deck: two flat rings. */
const coil=(b:KitBuilder,x:number,z:number,r=.26,c:string=H.rope)=>{b.add(new T.TorusGeometry(r,.035,4,12),c,x,.035,z,PI/2);b.add(new T.TorusGeometry(r*.62,.035,4,10),c,x,.07,z,PI/2);return b;};
/** A barrel standing at (x, z): staves, two dark hoops, a lid. */
const barrel=(b:KitBuilder,x:number,z:number,c:string,y=0,h=.78)=>{b.cyl(.25,.22,h*.5,c,x,y+h*.75,z,9).cyl(.22,.25,h*.5,c,x,y+h*.25,z,9);
 for(const f of [.2,.8])b.cyl(.255,.255,.05,H.tar,x,y+h*f,z,9);b.cyl(.2,.2,.02,H.woodD,x,y+h+.005,z,9);return b;};
const post=(b:KitBuilder,h:number,c:string,x=0,z=0,w=.14)=>b.box(w,h,w,c,x,h/2,z);
const fish=(b:KitBuilder,x:number,y:number,z:number,ry:number,s=1)=>{b.add(new T.OctahedronGeometry(1,0).scale(.05*s,.03*s,.16*s),(_x,yy)=>yy>0?H.fish:H.ice,x,y,z,0,ry);
 b.add(new T.ConeGeometry(.05*s,.08*s,3).rotateX(-PI/2),H.fishD,x+Math.sin(ry)*.19*s,y,z+Math.cos(ry)*.19*s,0,ry);return b;};

// ---------------------------------------------------------------------------------------------------------------- quay working kit
/** An iron mooring bollard (mushroom head) with a rope looped round it and a coil on the deck. 3 paints. */
export function bollard(seed:number,coiled=true):HarbourProp{const b=kb(),c=pick([H.tar,H.navyD,H.iron],seed,1),band=pick([H.white,H.brass,H.red],seed,2);
 b.cyl(.15,.18,.5,c,0,.25,0,8).cyl(.24,.2,.09,c,0,.54,0,8).cyl(.16,.16,.05,band,0,.08,0,8).cyl(.24,.24,.04,c,0,.04,0,8);
 b.add(new T.TorusGeometry(.17,.035,4,10),H.rope,0,.36,0,PI/2+.15).add(new T.TorusGeometry(.17,.035,4,10),H.rope,0,.44,0,PI/2-.12);
 if(coiled){const a=rnd(seed,3)*6.28;coil(b,Math.cos(a)*.55,Math.sin(a)*.55,.24);b.beam([0,.36,0],[Math.cos(a)*.3,.04,Math.sin(a)*.3],.06,.06,H.rope,4);}
 return {body:b.done(),solid:[[0,0,.46,.46]]};}
/** A deck cleat (two horns on a base) with a rope figure-eight: small, flat on the deck. */
export function cleat(seed:number):HarbourProp{const b=kb(),c=rnd(seed,1)>.5?H.iron:H.tar;
 b.box(.36,.05,.12,c,0,.025,0).box(.07,.1,.08,c,-.08,.09,0).box(.07,.1,.08,c,.08,.09,0).box(.5,.05,.07,c,0,.155,0);
 b.beam([-.2,.16,-.03],[.2,.16,.03],.035,.035,H.rope,4).beam([-.2,.16,.03],[.2,.16,-.03],.035,.035,H.rope,4);coil(b,.05,.38,.17);return {body:b.done()};}
/** Stacked crates and barrels waiting for the boat: three layouts by seed; one crate carries a stencil (atlas crate1 / crate2). */
export function cargo(seed:number):HarbourProp{const b=kb(),k=Math.floor(rnd(seed,1)*3),signs:HarbourSign[]=[];
 const box=(x:number,y:number,z:number,ry:number,w=.7,h=.5,d=.5,fill:'none'|'oranges'|'balls'='none')=>b.kit(crate(seed+x*7+y*3,fill,w,h,d),x,y,z,ry);
 if(k===0){box(-.4,0,0,0);box(.38,0,.02,.08);box(-.02,.5,0,-.1,.7,.5,.5,'balls');barrel(b,1.05,.15,H.navy);signs.push({r:'crate1',w:.5,h:.25,x:-.4,y:.26,z:.262});}
 else if(k===1){barrel(b,-.3,0,H.red);barrel(b,.25,-.08,H.woodD);barrel(b,-.02,.0,H.navy,.8,.7);box(.85,0,.05,.3,.6,.42,.45,'oranges');signs.push({r:'crate2',w:.42,h:.21,x:.85+.07,y:.22,z:.05+.23,yaw:.3});}
 else{box(0,0,0,0,.9,.55,.6);box(.05,.55,0,.2,.6,.4,.45);box(-.78,0,.1,-.15,.5,.36,.4,'oranges');b.beam([-.45,.02,.3],[.48,.98,.18],.05,.05,H.rope,4);signs.push({r:'crate1',w:.6,h:.3,x:0,y:.28,z:.312});}
 return {body:b.done(),signs,solid:[[k===1?.2:0,0,k===0?1.9:1.6,.75]]};}
/** Lobster pots: three netted half-barrel traps stacked 2 + 1, a marker buoy on a stick, a rope. */
export function lobsterPots(seed:number):HarbourProp{const b=kb(),pot=(x:number,y:number,z:number,ry:number,c:string)=>{
  b.box(.62,.04,.4,H.woodD,x,y+.02,z,0,ry);b.add(new T.CylinderGeometry(.2,.2,.6,6,1,true,0,PI).rotateZ(PI/2),(xx,yy)=>Math.floor((xx+.3)*10)%2?c:H.net,x,y+.04,z,0,ry,0,false);
  b.add(new T.CylinderGeometry(.2,.2,.6,6,1,true,0,PI).rotateZ(PI/2),H.net,x,y+.04,z,0,ry,0,true);for(const s of [-.29,.29])b.add(new T.CircleGeometry(.2,6,0,PI),H.netL,x+Math.cos(ry)*s,y+.04,z-Math.sin(ry)*s,0,ry+PI/2);};
 const c=pick([H.red,H.navy,'#3f8f8a'],seed,1);pot(-.33,0,0,.05,c);pot(.35,0,.04,-.08,c);pot(0,.24,.02,.12,c);
 const bc=pick(H.buoy,seed,2);b.add(new T.IcosahedronGeometry(.16,1).scale(1,1.2,1),(_x,y)=>y>0?bc:H.white,.85,.16,.2).beam([.85,.2,.2],[.85,1.1,.2],.03,.03,H.woodD).add(new T.PlaneGeometry(.2,.14),bc,.95,1.02,.2);
 coil(b,-.75,.35,.2);return {body:b.done(),solid:[[0,0,1.5,.6]]};}
/** A fishing net hung to dry between two posts: the mesh as a grid of cords, a row of floats along the top, a folded bundle below. */
export function netRack(seed:number,w=2.4):HarbourProp{const b=kb(),h=2,top=1.85,nh=1.25,c=pick([H.net,'#466b8a','#7a5a45'],seed,1);
 for(const s of [-1,1])post(b,h,H.woodG,s*w/2,0,.12);b.box(w+.3,.1,.1,H.woodD,0,h-.05,0);const frame=b.verts();
 const n=Math.round((w-.2)/.24),m=5;for(let i=0;i<=n;i++){const x=-w/2+.1+i*(w-.2)/n,sag=Math.sin(i/n*PI)*.12;b.beam([x,top,0],[x,top-nh-sag,0],.026,.026,c);}
 for(let j=0;j<=m;j++){const y=top-j*nh/m;b.rope([-w/2+.1,y,0],[w/2-.1,y,0],.12*j/m,.014,c,4);}
 for(let i=0;i<6;i++)b.add(new T.IcosahedronGeometry(.07,0),i%2?H.buoy[3]:H.buoy[1],-w/2+.3+i*(w-.6)/5,top,.02);
 b.box(.9,.22,.4,c,(rnd(seed,2)-.5)*.6,.11,.15,0,rnd(seed,3)*.6);return {body:rigidFrame(b.done(),frame,FRAME_GAIN),solid:[[-w/2,0,.25,.25],[w/2,0,.25,.25]]};}
/** Fish boxes on a pallet: plastic boxes, the top one full of ice and the catch, a scoop. */
export function fishBoxes(seed:number):HarbourProp{const b=kb(),c=pick([[H.navy,H.red],[H.red,'#3f8f8a'],['#3f8f8a',H.navy]] as const,seed,1);
 b.box(.95,.1,.7,H.woodD,0,.05,0);const fb=(y:number,col:string,ry=0)=>{b.box(.78,.04,.5,col,0,y+.02,0,0,ry);for(const s of [-1,1]){b.box(.78,.2,.04,col,0,y+.12,s*.23,0,ry);b.box(.04,.2,.5,col,s*.37,y+.12,0,0,ry);}};
 fb(.1,c[0]);fb(.32,c[1],.06);b.box(.7,.12,.42,H.ice,0,.44,0,0,.06);for(let i=0;i<5;i++)fish(b,(rnd(seed,i)-.5)*.5,.53,(rnd(seed,i+5)-.5)*.24,rnd(seed,i+9)*6.28,1+rnd(seed,i+3)*.3);
 b.beam([.3,.56,.1],[.55,.8,.38],.035,.035,K.metal).box(.16,.05,.12,K.metal,.3,.56,.08);return {body:b.done(),solid:[[0,0,.95,.7]]};}
/** Buoys hanging in a rack: two posts, a bar, four floats in signal colours (striped), ropes. */
export function buoyRack(seed:number):HarbourProp{const b=kb(),w=2;for(const s of [-1,1])post(b,1.9,H.navy,s*w/2,0,.12);b.box(w+.2,.1,.1,H.white,0,1.85,0);const frame=b.verts();
 for(let i=0;i<4;i++){const x=-w/2+.35+i*(w-.7)/3,c=H.buoy[(i+Math.floor(rnd(seed,1)*4))%4],y=1.05+rnd(seed,i)*.2,r=.17+(i%2)*.04;
  b.beam([x,1.8,0],[x,y+r,0],.025,.025,H.rope,4).add(new T.IcosahedronGeometry(r,1).scale(1,1.25,1),(_x,yy)=>Math.abs(yy)<r*.25?H.white:c,x,y,0);}
 return {body:rigidFrame(b.done(),frame,FRAME_GAIN),solid:[[-w/2,0,.25,.25],[w/2,0,.25,.25]]};}
/** A small dock crane (davit): a post with a curved arm, a pulley, rope and hook with a crate in a net; a winch at its foot. */
export function davit(seed:number):HarbourProp{const b=kb(),c=pick([H.navy,H.red],seed,1);
 b.cyl(.1,.13,3,c,0,1.5,0,8).cyl(.3,.3,.12,H.tar,0,.06,0,8).beam([0,3,0],[.5,3.25,0],.12,.12,c).beam([.5,3.25,0],[1.35,3.1,0],.11,.11,c).beam([0,2.2,0],[.9,3.12,0],.06,.06,c);
 b.add(new T.TorusGeometry(.1,.03,4,8),H.brass,1.35,3.0,0).beam([1.35,2.95,0],[1.35,1.45,0],.03,.03,H.rope,4).add(new T.TorusGeometry(.07,.02,4,8),H.iron,1.35,1.4,0,0,PI/2);
 b.kit(crate(seed,'balls',.55,.4,.45),1.35,.85,0,.3);for(const s of [-1,1])b.beam([1.35,1.38,0],[1.35+s*.27,1.24,s*.2],.022,.022,H.rope);
 b.box(.4,.35,.3,H.iron,.05,.42,.3).add(new T.CylinderGeometry(.12,.12,.3,8).rotateZ(PI/2),H.rope,.05,.66,.3).beam([.27,.6,.3],[.42,.78,.38],.03,.03,K.metal);
 return {body:b.done(),solid:[[0,0,.5,.5]]};}
/** The quay's timber kerb (wheel guard) along x at z 0, with tyre fenders hung on its outer (+z) face every ~2.2 m. */
export function kerb(seed:number,len=8):HarbourProp{const b=kb(),n=Math.max(1,Math.round(len/2.2)),segs=Math.max(1,Math.round(len/1.6));
 for(let i=0;i<segs;i++){const l=len/segs;b.box(l-.02,.16,.2,pick([H.woodG,H.wood,H.woodD],seed+i,1),-len/2+l*(i+.5),.08,0);}
 for(let i=0;i<n;i++){const x=-len/2+len*(i+.5)/n+(rnd(seed,i)-.5)*.3;b.add(new T.TorusGeometry(.26,.09,5,10),H.tyre,x,-.18,.2,0,0).beam([x,.12,.12],[x,.08,.2],.03,.03,H.rope,4);}
 return {body:b.done()};}
/** A patch of replaced boards on the deck (lighter / darker planks with nail dots): flat, breaks a long run of the same planks. */
export function plankPatch(seed:number,w=1.8,d=.7):HarbourProp{const b=kb(),n=Math.max(2,Math.round(d/.15));
 for(let i=0;i<n;i++){const z=-d/2+(i+.5)*d/n,l=w*(.6+rnd(seed,i)*.4),c=pick([H.woodL,H.woodG,'#c49a6c','#8f7660'],seed+i,2);b.add(new T.PlaneGeometry(l,d/n-.02),c,(rnd(seed,i+7)-.5)*(w-l),.012,z,-PI/2);
  for(const s of [-1,1])b.add(new T.CircleGeometry(.012,4),H.tar,s*l*.45,.014,z,-PI/2);}
 return {body:b.done()};}
/** A piling with a gull on top (static): tarred foot, weathered timber, rope collar; the gull faces a seeded way. */
export function gullPost(seed:number,h=1.3):HarbourProp{const b=kb(),a=rnd(seed,1)*6.28;b.cyl(.13,.15,h,H.woodG,0,h/2,0,7).cyl(.155,.155,.3,H.tar,0,.15,0,7).add(new T.TorusGeometry(.15,.03,4,8),H.rope,0,h*.7,0,PI/2);
 b.cyl(.14,.13,.04,H.woodD,0,h+.02,0,7);gull(b,0,h+.04,0,a);return {body:b.done(),solid:[[0,0,.3,.3]]};}
/** A gull standing (static), facing yaw: white body, grey wings, yellow beak, orange legs. */
export function gull(b:KitBuilder,x:number,y:number,z:number,yaw:number){const f=(d:number,u:number,s=0):P3=>[x+Math.sin(yaw)*d+Math.cos(yaw)*s,y+u,z+Math.cos(yaw)*d-Math.sin(yaw)*s];
 b.add(new T.IcosahedronGeometry(.1,0).scale(.8,.75,1.45),H.white,...f(0,.17),0,yaw).add(new T.IcosahedronGeometry(.065,0),H.white,...f(.13,.27),0,yaw);
 b.add(new T.ConeGeometry(.02,.09,4).rotateX(PI/2),K.yellow,...f(.21,.26),0,yaw);for(const s of [-1,1])b.add(new T.BoxGeometry(.03,.07,.24),'#9aa3ad',...f(-.03,.18,s*.075),0,yaw);
 b.add(new T.BoxGeometry(.08,.02,.1),'#6d7680',...f(-.17,.19),0,yaw);for(const s of [-1,1])b.beam(f(0,.09,s*.035),f(0,0,s*.035),.015,.015,K.orange);return b;}
/** A life ring on a striped post with a little cap and a coil of line. */
export function lifeRingPost(seed:number):HarbourProp{const b=kb();b.add(new T.BoxGeometry(.12,1.5,.12,1,3,1),(_x,y)=>Math.floor((y+.75)/.5)%2?H.white:H.red,0,.75,0).box(.2,.06,.2,H.navy,0,1.53,0);
 b.kit(lifebuoy(seed,.3),0,1.05,.07);b.box(.12,.06,.12,H.navy,0,.03,0);return {body:b.done(),solid:[[0,0,.25,.25]]};}
/** An upturned rowing boat on two trestles, half repainted: the hull (white topsides, red bottom), its keel, a paint pot and a brush. */
export function upturnedDinghy(seed:number):HarbourProp{const b=kb(),c=pick([H.red,H.navy,'#3f8f8a'],seed,1),L=1.55;
 for(const s of [-1,1]){const x=s*.85;b.beam([x,0,-.4],[x,.62,0],.06,.06,H.woodD).beam([x,0,.4],[x,.62,0],.06,.06,H.woodD).box(.12,.06,.9,H.wood,x,.64,0);}
 b.add(new T.SphereGeometry(1,10,4,0,PI*2,0,PI/2).scale(L,.42,.62).rotateX(PI),(_x,y)=>y>-.12?H.white:y>-.3?c:(rnd(seed,2)>.5?c:H.white),0,1.09,0);
 b.box(2.9,.06,.06,H.woodD,0,.68,0);b.box(.06,.05,1.2,H.woodD,0,.69,0);
 b.cyl(.09,.08,.16,c,.2,.08,.62,8).cyl(.07,.07,.01,c,.2,.165,.62,8).beam([.22,.17,.62],[.45,.03,.75],.025,.025,H.woodL);return {body:b.done(),solid:[[0,0,3.2,1.3]],noLand:[[0,-.32,3.4,.5,.5,1.2],[0,.32,3.4,.5,.5,1.2]]};}

// ---------------------------------------------------------------------------------------------------------------- buildings and boards
/** The harbour master's hut: plank walls in two blues, a red pitched roof with a chimney and a weathervane, a panelled door, a lit
 *  window, a porch light, the fascia board, and a tide board on its east (+x) side. Front = +z. */
export function harbourHut(seed:number):HarbourProp{const b=kb(),g=kb(),W=2.8,D=2.2,Hh=2.4,k=rnd(seed,1)<.5?0:1,c1=['#5f86a8','#6d9a96'][k],c2=['#7399ba','#81aca8'][k];/* two tones of one paint (Dec 23 2026: with white in turn the door, window and board left only two green scraps on a white front) */
 b.box(W+.1,.12,D+.1,H.stoneD,0,.06,0);
 // upright boards, 40 cm, two paints in turn (looks audit, Dec 22 2026: one box a wall has two triangles, so each wall was painted in two halves along its diagonal)
 for(const [len,out,a] of [[W+.1,D/2+.05,0],[W+.1,D/2+.05,PI],[D+.1,W/2+.05,PI/2],[D+.1,W/2+.05,-PI/2]] as const){const n=Math.round(len/.4),bw=len/n;
  for(let i=0;i<n;i++){const u=(i+.5)*bw-len/2;b.add(new T.PlaneGeometry(bw,Hh),i%2?c1:c2,u*Math.cos(a)+out*Math.sin(a),.12+Hh/2,-u*Math.sin(a)+out*Math.cos(a),0,a);}}
 for(const s of [-1,1])b.box(W+.5,.08,D/2+.42,H.red,0,.12+Hh+.34,s*(D/4+.1),s*.5);b.box(W+.5,.1,.12,H.redD,0,.12+Hh+.62,0);
 for(const s of [-1,1])for(const f of [0,PI])b.add(new T.ShapeGeometry(new T.Shape([new T.Vector2(-D/2-.05,0),new T.Vector2(D/2+.05,0),new T.Vector2(0,.6)])),H.white,s*(W/2+.01),.12+Hh,0,0,s*PI/2+f);
 b.box(.34,.7,.34,H.stoneD,.8,.12+Hh+.6,-.35).box(.4,.08,.4,H.tar,.8,.12+Hh+.98,-.35);
 b.beam([-.8,.12+Hh+.6,0],[-.8,.12+Hh+1.4,0],.03,.03,H.iron).box(.5,.04,.03,H.iron,-.8,.12+Hh+1.3,0).add(new T.ConeGeometry(.06,.14,4).rotateZ(-PI/2),H.iron,-.5,.12+Hh+1.3,0).add(new T.IcosahedronGeometry(.06,0),H.brass,-.8,.12+Hh+1.43,0);
 // door (left of centre), window (right), porch light over the door
 b.box(.86,1.86,.05,H.navy,-.65,1.05,D/2+.04).box(.7,.7,.02,H.navyD,-.65,1.4,D/2+.07).box(.7,.7,.02,H.navyD,-.65,.6,D/2+.07).add(new T.IcosahedronGeometry(.035,0),H.brass,-.35,1.05,D/2+.09);
 b.box(.98,.84,.06,H.white,.65,1.45,D/2+.04).box(1.1,.06,.16,H.white,.65,1.02,D/2+.08);g.box(.84,.7,.02,H.lit,.65,1.45,D/2+.075);b.box(.04,.7,.03,H.white,.65,1.45,D/2+.09).box(.84,.04,.03,H.white,.65,1.45,D/2+.09);
 b.box(.06,.1,.14,H.iron,-.65,2.12,D/2+.1);g.cyl(.07,.05,.12,H.lit,-.65,2.07,D/2+.2,6);b.cyl(.05,.11,.08,H.navy,-.65,2.16,D/2+.2,6);
 // a crate of floats and a coil by the door; tide board on the east side
 coil(b,-1.25,D/2+.45,.22);b.box(.12,2.3,.5,H.navy,W/2+.18,1.15,.3).box(.14,.08,.6,H.white,W/2+.18,2.33,.3);
 return {body:b.done(),glow:g.done(),solid:[[0,0,W+.1,D+.1]],spots:[{x:-.65,y:2.05,z:D/2+.25,r:2.6,halo:.4},{x:.65,y:1.4,z:D/2+.2,r:1.8}],
  signs:[{r:'master',w:2.2,h:.37,x:0,y:2.3,z:D/2+.07},{r:'tide',w:.32,h:.85,x:W/2+.25,y:1.25,z:.3,yaw:PI/2}],noLand:[[0,-.55,W+.6,.5,Hh,Hh+1.2],[0,.55,W+.6,.5,Hh,Hh+1.2]]};}
/** The ferry ticket booth: a little striped kiosk with a lit hatch on a brass counter, a striped awning, the fascia, a flag on the roof
 *  and the timetable board on its +x side. Front = +z. */
export function ferryBooth(seed:number):HarbourProp{const b=kb(),g=kb(),W=1.9,D=1.5,Hh=2.3,c=pick([H.navy,'#3f8f8a'],seed,1);
 b.box(W,Hh,D,(_x,y)=>y>Hh*.5-.05&&y<Hh*.5+.2?H.white:y<-.7?H.navyD:c,0,Hh/2,0);
 b.box(1.15,.75,.04,H.white,0,1.35,D/2+.01);g.box(1.0,.62,.02,H.lit,0,1.35,D/2+.025);b.box(1.3,.06,.36,H.brass,0,.96,D/2+.15).beam([-.5,.93,D/2],[-.5,.8,D/2+.3],.03,.03,H.iron).beam([.5,.93,D/2],[.5,.8,D/2+.3],.03,.03,H.iron);
 b.kit(awning(W+.1,.6,.32,6,H.white,H.red),0,2.0,D/2);b.box(W+.25,.14,D+.25,H.navyD,0,Hh+.07,0).box(W-.2,.36,D-.2,H.white,0,Hh+.32,0);
 b.beam([.6,Hh+.3,-.3],[.6,Hh+1.5,-.3],.035,.035,H.iron);twoSided(b,.42,.28,(x)=>x<0?H.red:H.white,.82,Hh+1.33,-.3,0,2,1);
 b.box(.06,1.8,1.0,H.navyD,W/2+.04,1.1,0);b.kit(football(.09,H.navyD),-.6,1.0,D/2+.18);
 return {body:b.done(),glow:g.done(),solid:[[0,0,W,D]],spots:[{x:0,y:1.35,z:D/2+.4,r:2.6,halo:.35}],
  signs:[{r:'tickets',w:1.68,h:.28,x:0,y:2.62,z:D/2-.09},{r:'times',w:.92,h:.92,x:W/2+.075,y:1.2,z:0,yaw:PI/2}],noLand:[[0,0,W+.6,.5,Hh,Hh+1.6]]};}
/** The Matchday Ferry departures board: a navy board under a little roof on two posts, two hooded lamps, lettering front and a
 *  painted back. Front = +z. */
export function matchdayBoard(seed:number,w=2.8):HarbourProp{const b=kb(),g=kb(),y0=1.15,h=1.4;
 for(const s of [-1,1]){b.box(.14,y0+h+.5,.14,H.navyD,s*(w/2+.08),(y0+h+.5)/2,0).box(.24,.12,.24,H.brass,s*(w/2+.08),.06,0);}
 b.box(w+.1,h+.1,.1,H.navyD,0,y0+h/2,0).box(w+.5,.08,.6,H.red,0,y0+h+.3,.05,-.18).box(w+.6,.12,.12,H.white,0,y0+h+.2,.3);
 for(const s of [-1,1]){b.beam([s*w*.3,y0+h+.12,.08],[s*w*.3,y0+h+.12,.4],.04,.04,H.iron).cyl(.05,.14,.1,H.navy,s*w*.3,y0+h+.08,.4,6);g.cyl(.08,.06,.04,H.lit,s*w*.3,y0+h+.02,.4,6);}
 b.kit(football(.12,H.navyD),0,y0+h+.48,.05);
 return {body:b.done(),glow:g.done(),signs:[{r:'board',w,h:w/2,x:0,y:y0+h/2,z:.056},{r:'board',w,h:w/2,x:0,y:y0+h/2,z:-.056,yaw:PI}],solid:[[-(w/2+.08),0,.25,.25],[w/2+.08,0,.25,.25]],spots:[{x:0,y:y0+h,z:.6,r:2.8,halo:.35}],noLand:[[0,.1,w+.8,.6,y0,y0+h+.8]]};}
/** A harbour lamp: striped standard on a chained base, a caged ship's lantern on a swan arm, a club pennant on a bracket. */
export function harbourLamp(seed:number,set=0,halo=.45):HarbourProp{const b=kb(),g=kb(),Hh=3.4,[c1,c2]=KIT_SETS[set%KIT_SETS.length];
 b.cyl(.2,.26,.36,H.navyD,0,.18,0,8).cyl(.07,.09,Hh,(_x,y)=>Math.floor((y+Hh/2)/.42)%2||y<-Hh/2+.8?H.navy:H.white,0,Hh/2,0,8).cyl(.12,.12,.06,H.brass,0,.38,0,8);
 for(let i=0;i<6;i++){const a=i/6*PI*2;b.add(new T.TorusGeometry(.05,.015,3,6),H.iron,Math.cos(a)*.24,.3,Math.sin(a)*.24,0,a);}
 b.beam([0,Hh,0],[0,Hh+.2,.3],.05,.05,H.navy).beam([0,Hh+.2,.3],[0,Hh+.08,.55],.05,.05,H.navy);
 const lx=0,ly=Hh-.3,lz=.55;b.cyl(.05,.2,.14,H.navy,lx,ly+.37,lz,6).add(new T.TorusGeometry(.05,.015,3,6),H.brass,lx,ly+.48,lz);g.cyl(.12,.1,.36,H.lit,lx,ly+.13,lz,6);
 for(let i=0;i<4;i++){const a=i/4*PI*2+PI/4;b.beam([lx+Math.cos(a)*.15,ly-.07,lz+Math.sin(a)*.15],[lx+Math.cos(a)*.15,ly+.32,lz+Math.sin(a)*.15],.025,.025,H.navyD);}
 b.cyl(.16,.12,.06,H.navyD,lx,ly-.08,lz,6);
 // club pennant (toward -z): a bracket and a swallow-less triangle in the set's two paints
 b.beam([0,Hh-.75,0],[0,Hh-.75,-.62],.03,.03,H.iron);const pen=new T.BufferGeometry();pen.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,-.42,0, 0,-.21,-.6, 0,0,0, 0,-.21,-.6, 0,-.42,0],3));pen.computeVertexNormals();
 {const m=b.at();b.add(pen,(_x,y)=>y>-.14?c1:y>-.28?c2:c1,0,Hh-.77,-.02);b.cloth(m,CLOTH_FLAG,.1,(_x,_y,z)=>[(-.02-z)/.6,(-.02-z)/.6]);}
 b.add(new T.TorusGeometry(.12,.03,4,8),H.rope,0,1.35,.07);
 return {body:b.done(),glow:g.done(),spots:[{x:lx,y:ly+.1,z:lz,r:3.4,halo}],solid:[[0,0,.4,.4]]};}
/** Queue rails: wooden posts with brass caps and a sagging rope between them, along x from 0 to len. */
export function ropeRail(seed:number,len=6):HarbourProp{const b=kb(),n=Math.max(1,Math.round(len/1.5)),solid:[number,number,number,number][]=[];
 for(let i=0;i<=n;i++){const x=i*len/n;b.cyl(.06,.07,.95,H.woodD,x,.475,0,6).add(new T.IcosahedronGeometry(.075,0),H.brass,x,.98,0).cyl(.13,.13,.05,H.tar,x,.025,0,6);solid.push([x,0,.18,.18]);
  if(i<n)b.rope([x,.88,0],[(i+1)*len/n,.88,0],.12,.025,pick([H.rope,H.red,H.navy],seed,1),4);}
 return {body:b.done(),solid};}
/** A luggage trolley (flat bed, two wheels, a handle) with a seeded pile of cases. */
export function trolley(seed:number):HarbourProp{const b=kb();b.box(1.1,.06,.62,H.navy,0,.28,0).box(.04,.7,.62,H.navy,-.55,.6,0);
 for(const s of [-1,1]){b.add(new T.CylinderGeometry(.16,.16,.05,10).rotateX(PI/2),H.tyre,.3,.16,s*.32).beam([-.55,.9,s*.28],[-.8,1.05,s*.28],.03,.03,H.iron);}
 b.beam([-.8,1.05,-.28],[-.8,1.05,.28],.035,.035,H.red).box(.05,.24,.05,H.iron,.45,.16,0);b.kit(luggagePile(seed),.05,.31,0,rnd(seed,2)*.4-.2);return {body:b.done(),solid:[[0,0,1.2,.7]]};}
/** An old anchor on a stone plinth with its plaque (atlas `anchor`) and a short chain draped to the deck. Front = +z. */
export function anchor(seed:number):HarbourProp{const b=kb(),c=pick([H.iron,H.tar],seed,1);
 b.box(1.3,.45,.8,H.stone,0,.225,0).box(1.4,.06,.9,H.stoneD,0,.48,0);const y=.5;
 b.beam([0,y+.2,0],[0,y+1.85,0],.13,.13,c).beam([-.6,y+1.6,0],[.6,y+1.6,0],.09,.12,H.woodD).add(new T.TorusGeometry(.13,.035,4,10),c,0,y+1.98,0);
 for(const s of [-1,1]){b.beam([0,y+.2,0],[s*.38,y+.32,0],.11,.11,c).beam([s*.38,y+.32,0],[s*.62,y+.72,0],.1,.1,c);b.add(new T.ConeGeometry(.17,.38,3).scale(1,1,.35),c,s*.6,y+.66,0,0,0,s*-.55);}
 for(let i=0;i<5;i++)b.add(new T.TorusGeometry(.06,.02,3,6),H.iron,.12+i*.09,y+1.92-i*.33,.02,0,i%2?PI/2:0);
 return {body:b.done(),solid:[[0,0,1.35,.85]],signs:[{r:'anchor',w:.9,h:.36,x:0,y:.26,z:.41}]};}
/** A ship's bell on a post with a bracket and a pull rope, its plaque below (atlas `bell`). Front = +z. */
export function bellPost(seed:number):HarbourProp{const b=kb(),c=pick([H.navy,H.red],seed,1);
 b.box(.16,2.4,.16,c,0,1.2,0).box(.3,.1,.3,H.brass,0,2.45,0).beam([0,2.25,0],[0,2.25,.55],.06,.06,H.iron).beam([0,2.0,0],[0,2.25,.3],.04,.04,H.iron);
 b.cyl(.1,.18,.26,H.brass,0,2.0,.55,10).cyl(.19,.19,.04,H.brass,0,1.86,.55,10).add(new T.IcosahedronGeometry(.04,0),H.iron,0,1.82,.55).beam([0,1.82,.55],[0,1.54,.57],.025,.025,H.rope,4)/* ends over the plaque */;
 b.box(.24,.12,.24,H.navyD,0,.06,0);return {body:b.done(),solid:[[0,0,.25,.25]],signs:[{r:'bell',w:.5,h:.4,x:0,y:1.3,z:.085}]};}
/** "No diving" sign on a short post (atlas `diving`). Front = +z. */
export function noDiving(_seed:number):HarbourProp{const b=kb();b.box(.1,1.6,.1,H.white,0,.8,0).box(1.02,.52,.05,H.red,0,1.5,0);
 return {body:b.done(),signs:[{r:'diving',w:.94,h:.47,x:0,y:1.5,z:.03},{r:'diving',w:.94,h:.47,x:0,y:1.5,z:-.055,yaw:PI}],solid:[[0,0,.2,.2]]};}
/** Signal flags on a line from the origin to `to` (hung like bunting: the dresser lifts it to its height): square flags in two-colour
 *  patterns (halves, quarters, border, cross, diagonal) like the real code flags, not spelling anything. */
export function signalFlags(seed:number,to:P3,sag=.4):HarbourProp{const b=kb(),L=Math.hypot(to[0],to[2]),n=Math.max(2,Math.floor(L/.62)),yaw=Math.atan2(to[0],to[2])-PI/2;
 b.rope([0,0,0],to,sag,.012,K.ink,8);const h2=to[0]*to[0]+to[2]*to[2]||1,ride=Math.min(1,L/8),str=(x:number,z:number)=>Math.sin(PI*Math.max(0,Math.min(1,(x*to[0]+z*to[2])/h2)))*ride;
 b.cloth(0,CLOTH_PENNANT,0,(x,_y,z)=>[0,pennantA(str(x,z))]);const pairs=[[H.red,H.white],[H.navy,H.white],[K.yellow,H.navy],[H.red,K.yellow],[H.white,H.navy],[K.yellow,H.red]] as const;
 for(let i=0;i<n;i++){const u=(i+.5)/n,x=to[0]*u,z=to[2]*u,y=to[1]*u-Math.sin(u*PI)*sag-.2,[c1,c2]=pairs[(i+Math.floor(rnd(seed,1)*6))%6],k=Math.floor(rnd(seed,10+i)*5);
  const col=(px:number,py:number)=>k===0?(px<0?c1:c2):k===1?((px<0)!==(py<0)?c1:c2):k===2?(Math.abs(px)>.09||Math.abs(py)>.09?c1:c2):k===3?(Math.abs(px)<.06||Math.abs(py)<.06?c2:c1):(px>py?c1:c2);
  const m=b.at();twoSided(b,.36,.36,col,x,y,z,yaw,3,3);b.cloth(m,CLOTH_PENNANT,.13,(px,py,pz)=>[(y+.18-py)/.36,pennantA(str(px,pz),((px-x)*to[0]+(pz-z)*to[2])/(L||1)/.18)]);}
 return {body:b.done()};}

// ---------------------------------------------------------------------------------------------------------------- football
/** The sea-wall mural: a low wall with a coping, painted sky and waves, three of OUR beans going up for a header (one ball arc), the
 *  lettered band (atlas `mural`). Origin at the wall's foot, face at z 0 facing +z. */
export function seaMural(seed:number,w=8,h=1.7):HarbourProp{const b=kb(),z=.012;
 b.box(w,h,.3,H.stone,0,h/2,-.15).box(w+.2,.12,.42,H.stoneD,0,h+.06,-.15);
 b.add(new T.PlaneGeometry(w-.16,h-.2,16,6),(x,y)=>{const wave=Math.sin(x*3.1+rnd(seed,1)*6)*.07;return y<-.2+wave?(y<-.45+wave?H.seaD:H.sea):y>h*.32?H.sky:'#d6ecf1';},0,h/2,z);
 /* the lawn side: two painted bands, the words again (Dec 23 2026: a bare wall) */b.add(new T.PlaneGeometry(w-.16,h*.5),H.seaD,0,h*.73,-.312,0,PI).add(new T.PlaneGeometry(w-.16,h*.42),H.sea,0,h*.26,-.312,0,PI);
 for(let i=0;i<6;i++){const x=-w/2+.6+i*(w-1.2)/5;b.add(new T.CircleGeometry(.09,6),H.white,x+(rnd(seed,i)-.5)*.3,h*.3,z+.002);}
 // sun, clouds, two gulls, a painted goal at the right end
 b.add(new T.CircleGeometry(.34,12),K.yellow,-w/2+.75,h-.5,z+.002);for(const [cx,cy,r] of [[-w*.18,h-.42,.2],[-w*.18+.26,h-.38,.24],[-w*.18+.52,h-.44,.17],[w*.05,h-.5,.15],[w*.05+.2,h-.47,.19]] as const)b.add(new T.CircleGeometry(r,8),H.white,cx,cy,z+.002);
 for(const [gx,gy] of [[-w*.05,h-.38],[w*.02,h-.3]] as const)for(const sd of [-1,1])b.add(new T.PlaneGeometry(.16,.025),K.ink,gx+sd*.07,gy+.02,z+.003,0,0,sd*.35);
 {const gx=w/2-.55;for(const sd of [-1,1])b.add(new T.PlaneGeometry(.06,.75),H.white,gx+sd*.4,.75,z+.003);b.add(new T.PlaneGeometry(.86,.06),H.white,gx,1.12,z+.003);}
 const kits=[KIT_SETS[1],KIT_SETS[3],KIT_SETS[2]],xs=[-w*.3,-w*.02,w*.27];
 xs.forEach((x,i)=>beanSil(b,x,.72,z+.004,1.15,kits[i][0],kits[i][1],i===1?BEAN_POSES.header:i===0?BEAN_POSES.cheer:BEAN_POSES.striker,i===1?H.white:null));
 for(let i=0;i<5;i++){const u=i/4;b.add(new T.CircleGeometry(.035,5),H.white,-w*.22+u*w*.2,1.25+Math.sin(u*PI)*.28,z+.003);}
 return {body:b.done(),signs:[{r:'mural',w:w*.5,h:w*.5*80/512,x:w*.18,y:h-.22,z:.02},{r:'mural',w:w*.5,h:w*.5*80/512,x:0,y:h-.36,z:-.325,yaw:PI}],solid:[[0,-.15,w,.34]]};}
/** The dockside kick-about cage: posts and a top frame, nets on three sides (the front, +z, open), a mini goal against the back net, a
 *  ball and a painted line; the name plate on the front beam (atlas `cage`). Origin = the cage's centre. */
export function kickCage(seed:number,w=5,d=3.2,h=2.4):HarbourProp{const b=kb(),c=pick([H.navy,H.red],seed,1),net=H.net;
 for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1],[0,-1]] as const)b.box(.1,h,.1,c,x*w/2,h/2,z*d/2);
 for(const z of [-d/2,d/2])b.box(w+.1,.1,.1,c,0,h,z);for(const x of [-w/2,w/2])b.box(.1,.1,d+.1,c,x,h,0);const frame=b.verts();
 const grid=(x0:number,z0:number,x1:number,z1:number)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.round(L/.3);for(let i=1;i<n;i++){const u=i/n;b.beam([x0+(x1-x0)*u,.05,z0+(z1-z0)*u],[x0+(x1-x0)*u,h-.05,z0+(z1-z0)*u],.022,.022,net);}
  for(let j=1;j<8;j++){const y=j*h/8;b.beam([x0,y,z0],[x1,y,z1],.022,.022,net);}};
 grid(-w/2,-d/2,w/2,-d/2);grid(-w/2,-d/2,-w/2,d/2);grid(w/2,-d/2,w/2,d/2);
 const gw=1.6,gh=1.0,gz=-d/2+.45;for(const s of [-1,1])b.box(.07,gh,.07,H.white,s*gw/2,gh/2,gz);b.box(gw+.07,.07,.07,H.white,0,gh,gz);
 for(const s of [-1,1])b.beam([s*gw/2,gh,gz],[s*gw/2,.03,gz-.42],.04,.04,H.white);
 b.add(new T.PlaneGeometry(w-.2,.07),H.white,0,.012,.3,-PI/2).add(new T.RingGeometry(.5,.57,16),H.white,0,.012,.3,-PI/2);b.kit(football(.11),.6+rnd(seed,1)*.6,.11,.6);
 return {body:rigidFrame(b.done(),frame,FRAME_GAIN),signs:[{r:'cage',w:1.8,h:.45,x:0,y:h-.05,z:d/2+.06}],solid:[[0,-d/2,w,.14],[-w/2,0,.14,d],[w/2,0,.14,d]],noLand:[[0,-d/4-.2,w+.6,.5,h-.5,h+.6],[0,d/4+.2,w+.6,.5,h-.5,h+.6]]};}
/** A place-name board on two posts with a rope trim and a life ring (atlas `walk` or `jetty`). Front = +z. */
export function nameBoard(seed:number,region:'walk'|'jetty'='walk',w=2.4):HarbourProp{const b=kb(),y=1.55;for(const s of [-1,1])b.box(.14,y+.55,.14,H.woodD,s*(w/2+.05),(y+.55)/2,0).add(new T.IcosahedronGeometry(.1,0),H.brass,s*(w/2+.05),y+.62,0);
 b.box(w+.1,.5,.08,H.navy,0,y+.15,0);b.rope([-w/2,y-.16,.05],[w/2,y-.16,.05],.05,.025,H.rope,6);b.kit(lifebuoy(seed,.24),-w/2+.2,y-.5,.1);
 return {body:b.done(),signs:[{r:region,w:w-.1,h:(w-.1)*64/256,x:0,y:y+.15,z:.045},{r:region,w:w-.1,h:(w-.1)*64/256,x:0,y:y+.15,z:-.045,yaw:PI}],solid:[[-(w/2+.05),0,.22,.22],[w/2+.05,0,.22,.22]]};}
/** A gull standing on a rail post top (static): only the bird, at height h. */
export function gullOn(seed:number,h=1.08):HarbourProp{const b=kb();gull(b,0,h,0,rnd(seed,1)*6.28);return {body:b.done()};}
/** A compass rose inlaid in the deck (flat, walk-through): a ring, eight points in two paints, an N, a football at its heart. */
export function compassRose(seed:number,r=1.6):HarbourProp{const b=kb(),y=.012,c1=pick([H.navy,H.red],seed,1),c2=H.white;
 b.add(new T.RingGeometry(r*.92,r,24),c1,0,y,0,-PI/2).add(new T.RingGeometry(r*.8,r*.86,24),H.brass,0,y,0,-PI/2);
 for(let i=0;i<8;i++){const a=i*PI/4,L=i%2?r*.62:r*.95,wd=i%2?.12:.2,g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0, Math.sin(a+PI/2)*wd,0,Math.cos(a+PI/2)*wd, Math.sin(a)*L,0,Math.cos(a)*L, 0,0,0, Math.sin(a)*L,0,Math.cos(a)*L, Math.sin(a-PI/2)*wd,0,Math.cos(a-PI/2)*wd],3));g.computeVertexNormals();
  b.add(g,(x,_y,z)=>x*Math.cos(a)-z*Math.sin(a)>0?c1:c2,0,y+.002+(i%2?0:.001),0);}
 b.add(new T.PlaneGeometry(.12,.3),c1,-.07,y+.004,-r*1.12,-PI/2,0,.4).add(new T.PlaneGeometry(.06,.34),c1,0,y+.004,-r*1.12,-PI/2).add(new T.PlaneGeometry(.06,.34),c1,.08,y+.004,-r*1.12,-PI/2);
 b.add(new T.CircleGeometry(.2,10),H.white,0,y+.005,0,-PI/2).add(new T.CircleGeometry(.07,5),K.ink,0,y+.006,0,-PI/2);return {body:b.done()};}
