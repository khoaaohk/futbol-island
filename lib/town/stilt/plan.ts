/**
 * THE HOUSE ON STILTS, its plan (?shore=1, Dec 31 2026): where one can stand, what is solid, where the posts are. Pure: no three.js, no page (tests/stilt-house.cjs).
 * Local metres: u = x - STILT_AT.x (east), v = z - STILT_AT.z (south, to the island); y is the world's. Five levels: the landing at the water, the walkway round the house, the deck with the
 * front door, the balcony of the tall house, the lookout on its ridge. At one place there may be three floors over one another and a swimmer below them all, so every question carries the
 * height it is asked from: a floor counts from STEP over the feet down; what is higher is overhead. Walls and rails are boxes with a floor and a top (the island's own roofObstacles).
 */
import {STILT_AT,STILT_LEVELS as L} from './door';
import {ONE,ONE_BALCONY,ONE_TERRACE,ONE_Y,oneRoofY} from './onePlan';
export const WATER=-.43,/** the feet of one who swims (waterDepth.ts SWIM_ROOT_Y) */SWIM=-1.43,STEP=.6,/** the sand under the house (lib/under/seaFloor.ts: 4.0 to 4.4 m of water on the whole bank) */BED=-4.55;
export type Rect=readonly [u0:number,u1:number,v0:number,v1:number];
/** Level floors. */
/** The north walk lies a step higher than the others. */
export const NORTH=.72;
/** The house itself: its walls' line, from onePlan.ts (the room's x is north, its z is east). */
export const HOUSE:Rect=[-ONE.hd,ONE.hd,-ONE.hw,ONE.hw];
/** All that lies to the south of the house keeps its own numbers and stands so much further out (house.ts K.shift). */
export const SOUTH=3.2;
const WEST=-ONE.hd-ONE_TERRACE.west.out,FRONT=ONE.hw+ONE_TERRACE.front.out;
export const TERRACE:readonly Rect[]=[[WEST,-ONE.hd,-ONE_TERRACE.west.x1,ONE.hw],[WEST,10.06,ONE.hw,FRONT],[ONE.hd,10.06,-4.8,ONE.hw]];
export const BALCONY:Rect=[-ONE.hd-ONE_BALCONY.out,-ONE.hd,-ONE_BALCONY.x1,-ONE_BALCONY.x0];
export const FLOORS:readonly {id:string;r:Rect;y:number}[]=[
 {id:'south',r:[-12.4,13.2,8.8,10.5],y:L.walk},{id:'north',r:[-10.6,12.4,-8.9,-7.2],y:NORTH},{id:'west',r:[-10.6,-9,-7.2,10.5],y:L.walk},{id:'east',r:[10.85,12.5,-7.2,10.5],y:L.walk},
 {id:'sunset',r:[-14.4,-9,6.6,12.4],y:L.walk},{id:'view',r:[10.6,15,8,13.4],y:L.walk},/* between the house and the west walk is open water: the place to sit with one's feet over it (openings.ts STILT_SEAT) */
 // nooks off the way: the net maker's landing to the north, a seat over the water to the west, a corner of pots to the east
 {id:'nets',r:[-5.2,-1.2,-10.5,-8.9],y:.42},{id:'seat',r:[-12,-10.6,-7.6,-5],y:.62},{id:'pots',r:[12.4,13.7,.4,3],y:.62},
 {id:'sunset-step',r:[-14.1,-9.8,12.4,13.3],y:.14},{id:'view-step',r:[11,14.6,13.4,14.3],y:.14},{id:'dock',r:[-7,-1,11.5,14.3],y:L.dock},
 /* the terrace round the house: toward the sunset as far as the place to sit, before the door, the yard to the east */{id:'terrace',r:TERRACE[0],y:L.deck},{id:'deck',r:TERRACE[1],y:L.deck},{id:'yard',r:TERRACE[2],y:L.deck},/* the net bench under its awning, out over the gap to the east walk */{id:'stall',r:[10,10.5,-4.5,-.95],y:L.deck},
 /* up: the stair's landing, the gallery over the kitchen window, a bay round the roof ladder's foot, the springboard; and the room's own balcony to the sunset */{id:'landing',r:[7,9,3.4,FRONT],y:L.up},{id:'gallery',r:[1.2,7,ONE.hw+.05,FRONT],y:L.up},{id:'balcony',r:BALCONY,y:L.up},{id:'bay',r:[1.5,4.6,FRONT,8.4],y:L.up},{id:'springboard',r:[7.45,8.1,FRONT,8.9],y:L.up},{id:'nest',r:[1.8,4.4,-1.15,1.15],y:L.nest}];
/** Stairs and ladders: a straight line of the feet over the treads, from `a` (first number of the run) to `b`. axis: the way they run; `wet`: down into the sea. */
export type Ramp={id:string;r:Rect;axis:'u'|'v';a:number;b:number;kind:'stair'|'ladder'|'plank';wet?:boolean};
export const RAMPS:readonly Ramp[]=[
 {id:'front',r:[-1.9,.7,FRONT,8.85],axis:'v',a:L.deck,b:L.walk,kind:'stair'},{id:'back',r:[8.7,10.06,-7.2,-4.8],axis:'v',a:NORTH,b:L.deck,kind:'stair'},
 {id:'up',r:[7.15,8.65,-.7,3.4],axis:'v',a:L.deck,b:L.up,kind:'stair'},{id:'balcony-down',r:[-6.4,-5.8,BALCONY[3],6.9],axis:'v',a:L.up,b:L.deck,kind:'ladder'},
 {id:'roof-1',r:[2.5,3.6,6.05,FRONT],axis:'v',a:7.05,b:L.up,kind:'ladder'},{id:'roof-2',r:[2.5,3.6,1.15,6.05],axis:'v',a:L.nest,b:7.05,kind:'ladder'},
 {id:'dock',r:[-5.2,-2.8,10.5,11.5],axis:'v',a:L.walk,b:L.dock,kind:'stair'},
 {id:'sea-dock',r:[-4.8,-3.2,14.3,15.8],axis:'v',a:L.dock,b:SWIM,kind:'ladder',wet:true},{id:'sea-north',r:[0,1.5,-10.9,-8.9],axis:'v',a:SWIM,b:NORTH,kind:'ladder',wet:true},
 {id:'sea-east',r:[12.4,14.4,-4,-2.5],axis:'u',a:L.walk,b:SWIM,kind:'ladder',wet:true},{id:'sea-west',r:[-13.8,-10.6,-3.1,-1.7],axis:'u',a:SWIM,b:L.walk,kind:'plank',wet:true}];
/** Roofs: y over a place, inside its rectangle, as high as what is drawn there (tests/stilt-grid.cjs). `slip` = nobody stands on it: whoever lands there slides the way it falls (to the edge, at `to`), off it and softly down to the next floor or into the water.
 *  Cloth is never a floor, nor the steep straw, nor a boat. */
export type Roof={id:string;r:Rect;y:(u:number,v:number)=>number;slip?:(u:number,v:number)=>readonly [number,number]};
/** The one roof: its ridge runs from the sunset to the long shore; `grade` and heights are the room's own (onePlan.ts). */
export const TALL={ridgeV:0,ridge:ONE.ridge+ONE_Y,half:ONE.hw+ONE.over.x,grade:(ONE.ridge-ONE.eave)/ONE.hw,u0:-ONE.hd-ONE.over.z,u1:ONE.hd+ONE.over.z} as const;
/** The lean-to of red tiles on the closed side, under it his boards and oars. */
export const LOW={u0:ONE.hd+.02,u1:7.1,v0:-4.95,v1:-1.15,y0:5.3,grade:.36} as const;
/** The old ridge stands up a little at both ends. */
export const ridgeLift=(u:number)=>.36*(Math.abs(u)/5.6)**2.6;
/** The awning over the front door and the one over the net bench: where they hang; the drawn cloth and the slide on it are this one sum. */
export const SAIL:Rect=[-3.5,.95,ONE.hw+.1,7.95],STALL:Rect=[8.73,11.25,-4.45,-.95];
export const sailY=(u:number,v:number)=>{const s=(u-SAIL[0])/(SAIL[1]-SAIL[0]),t=(SAIL[3]-v)/(SAIL[3]-SAIL[2]);return 3.92+.52*t-.26*Math.sin(s*Math.PI)*Math.sin(Math.max(0,Math.min(1,t*1.1))*Math.PI*.9)-.09*Math.sin(s*Math.PI*2)**2*(1-t);};
export const stallY=(u:number,v:number)=>{const s=Math.max(0,Math.min(1,(u-STALL[0])/2.52)),t=(v-STALL[2])/3.5;return 4.28-.36*(u-STALL[0])-.20*Math.sin(s*Math.PI)**.8*(.45+.55*Math.sin(t*Math.PI))-.05*Math.sin(t*Math.PI)*s;};
/** The straw lies so high over the line of the rafters. */
export const STRAW_UP=.15;
/** The line of the rafters over a place. */
export const roofLine=(v:number)=>oneRoofY(v)+ONE_Y;
/** The boat full of earth with the trees, out to the north-east: the room looks to the open sea past it. */
export const EARTH_AT={u:8.8,v:-10.25} as const;
/** That boat: middle, half length, half beam, the height of the earth; the tree, its soil and vines are drawn round it (trees.ts). */
export const EARTH={...EARTH_AT,long:3.9,wide:.95,y:1.35} as const;
/** The palm in its tub at the corner of the yard. */
export const PALM={u:9.5,v:6.2,y:L.deck+.62,to:[.70,.72],length:8.3} as const;
const south=()=>[0,1] as const,north=()=>[0,-1] as const,east=()=>[1,0] as const;
export const ROOFS:readonly Roof[]=[
 {id:'thatch',r:[TALL.u0,TALL.u1,-TALL.half-.3,TALL.half],y:(u,v)=>{const d=Math.abs(v);return TALL.ridge+STRAW_UP-TALL.grade*d+ridgeLift(u)*(1-d/TALL.half*.35);},slip:(_,v)=>v>0?[0,1]:[0,-1]},
 {id:'tiles',r:[LOW.u0,LOW.u1,LOW.v0-.08,LOW.v1+.08],y:u=>LOW.y0+.1-LOW.grade*(u-LOW.u0)},
 {id:'awning',r:SAIL,y:sailY,slip:south},{id:'stall-awning',r:STALL,y:stallY,slip:east},
 {id:'earth-top',r:[EARTH_AT.u-4.15,EARTH_AT.u+4.15,EARTH_AT.v-1.15,EARTH_AT.v+1.05],y:()=>1.45,slip:north}];
const inR=(r:Rect,u:number,v:number,pad=0)=>u>=r[0]-pad&&u<=r[1]+pad&&v>=r[2]-pad&&v<=r[3]+pad;
export const rampY=(q:Ramp,u:number,v:number)=>{const [t0,t1,t]=q.axis==='u'?[q.r[0],q.r[1],u]:[q.r[2],q.r[3],v];return q.a+(q.b-q.a)*Math.max(0,Math.min(1,(t-t0)/(t1-t0)));};
/** The rectangle round all of it. */
export const BOUNDS:Rect=[-18.6,17.4,-11.5,17.8];
/** The ends of the boards stand out so far over the floor's line, and one stands on them too. */
export const LAP=.09;
/** How high the middle of a boat stands over the sea: its cabin's roof, its thwarts. */
const TOP={motor:1.95,long:.34,dinghy:.3} as const;
const onBoat=(b:(typeof BOATS)[number],u:number,v:number)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),du=u-b.u,dv=v-b.v,a=du*s+dv*c,q=du*c-dv*s;return (Math.abs(a)/(b.len/2))**2+(Math.abs(q)/(b.beam/2))**2<1;};
const boatTop=(u:number,v:number)=>{for(const b of BOATS)if(onBoat(b,u,v))return WATER+TOP[b.id];return 0;};
/** Small triangles of boards in the inner corners where walks meet: the corner, which way its two sides run, CORNER m each. */
export const CORNER=1;
export const CORNERS:readonly {u:number;v:number;du:1|-1;dv:1|-1;y:number}[]=[[-9,8.8,1,-1,L.walk],[10.85,8.8,-1,-1,L.walk],[-9,-7.2,1,1,NORTH],[10.85,-7.2,-1,1,NORTH],[-9,10.5,1,1,L.walk],[10.6,10.5,-1,1,L.walk],[-10.6,6.6,-1,-1,L.walk],[12.5,8,1,-1,L.walk]].map(([u,v,du,dv,y])=>({u,v,du:du as 1|-1,dv:dv as 1|-1,y}));
const inCorner=(c:(typeof CORNERS)[number],u:number,v:number)=>{const a=(u-c.u)*c.du,b=(v-c.v)*c.dv;return a>=0&&b>=0&&a+b<=CORNER*1.06;};
/** The floor for somebody whose feet are at `h` (Infinity: from the sky); NaN = none, the sea. */
export function floorFor(u:number,v:number,h:number){if(!inR(BOUNDS,u,v))return NaN;let y=NaN;const put=(q:number)=>{if(q<=h+STEP&&!(y>=q))y=q;};
 for(const f of FLOORS)if(inR(f.r,u,v,f.y<1?LAP:0))put(f.y);for(const c of CORNERS)if(inCorner(c,u,v))put(c.y);for(const r of RAMPS)if(inR(r.r,u,v))put(rampY(r,u,v));for(const r of ROOFS)if(inR(r.r,u,v))put(r.y(u,v));const b=boatTop(u,v);if(b)put(b);return y;}
/** What one slides off at that place, the feet at `h`: its height, the way down. null = one stands. */
export function slipAt(u:number,v:number,h:number):{y:number;du:number;dv:number}|null{const y=floorFor(u,v,h);if(!(Math.abs(y-h)<.4))return null;for(const r of ROOFS)if(r.slip&&inR(r.r,u,v)&&r.y(u,v)===y){const [du,dv]=r.slip(u,v);return {y,du,dv};}
 if(boatTop(u,v)===y)for(const b of BOATS)if(onBoat(b,u,v)){const c=Math.cos(b.yaw),s=Math.sin(b.yaw),side=(u-b.u)*c-(v-b.v)*s<0?-1:1,shut=[.2,.5,.8,1.1,1.4,1.7].some(k=>SOLIDS.some(q=>q.floor<y&&q.top>y+.3&&Math.abs(u+c*side*k-q.u)<q.w/2+.34&&Math.abs(v-s*side*k-q.v)<q.d/2+.34)),e=shut?-side:side;return {y,du:c*e,dv:-s*e};}return null;}
/** The floor one can stay on (no cloth, no straw, no boat), from `h` down. */
export function standFor(u:number,v:number,h:number){let q=h;for(let i=0;i<6;i++){const y=floorFor(u,v,q);if(!(y===y)||!slipAt(u,v,y))return y;q=y-STEP-.02;}return NaN;}
/** A swimmer swims under all of it, and gets on at the lowest part of a ladder. */
export const swimOn=(u:number,v:number)=>RAMPS.some(r=>r.wet&&inR(r.r,u,v)&&rampY(r,u,v)<-.5);
/** Metres to the nearest thing one could stand on at the water (the walkway, the landing, the ladders). */
export function outside(u:number,v:number){let d=1e9;const to=(r:Rect)=>{d=Math.min(d,Math.hypot(Math.max(r[0]-u,0,u-r[1]),Math.max(r[2]-v,0,v-r[3])));};for(const f of FLOORS)if(f.y<2)to(f.r);for(const c of CORNERS)if(inCorner(c,u,v))return 0;for(const r of RAMPS)if(r.wet)to(r.r);return d;}

/** What is solid: middle, size, floor, top. `cam`: thick enough to stop the lens too (all are; thin rails are marked `rail` and stop only feet). */
export type Solid={id:string;u:number;v:number;w:number;d:number;floor:number;top:number;rail?:boolean};
const box=(id:string,r:Rect,floor:number,top:number,rail=false):Solid=>({id,u:(r[0]+r[1])/2,v:(r[2]+r[3])/2,w:r[1]-r[0],d:r[3]-r[2],floor,top,...(rail?{rail}:{})});
const under=(id:string,r:Rect,y:number)=>box(id,r,y-.16,y-.01);
export const SOLIDS:readonly Solid[]=[
 box('house',HOUSE,L.deck-.1,ONE.eave+ONE_Y),box('thatch-1',[-5.3,5.3,-4.3,4.3],ONE.eave+ONE_Y,7.7),box('thatch-2',[-5.3,5.3,-3.1,3.1],7.7,8.5),box('thatch-3',[-5.3,5.3,-1.6,1.6],8.5,9.6),
 under('gallery-slab',[1.25,7,ONE.hw+.1,FRONT-.05],L.up),under('balcony-slab',[BALCONY[0]+.05,BALCONY[1],BALCONY[2],BALCONY[3]-.35],L.up),under('landing-slab',[7,9,3.92,FRONT-.05],L.up),
 // the rails; the springboard, the ladders and the sides of the walkway stay open
 box('rail-gallery',[4.6,7.4,FRONT-.1,FRONT+.02],L.up,L.up+.95,true),box('rail-gallery-0',[1.2,1.55,FRONT-.1,FRONT+.02],L.up,L.up+.95,true),box('rail-gallery-w',[1.14,1.26,ONE.hw+.1,FRONT],L.up,L.up+.95,true),box('rail-bay',[1.5,4.6,8.32,8.44],L.up,L.up+.95,true),box('rail-bay-w',[1.44,1.56,FRONT-.05,8.4],L.up,L.up+.95,true),box('rail-bay-e',[4.54,4.66,FRONT-.05,8.4],L.up,L.up+.95,true),
 box('rail-landing',[8.94,9.06,3.4,FRONT],L.up,L.up+.95,true),box('rail-landing-s',[8.45,9,FRONT-.1,FRONT+.02],L.up,L.up+.95,true),
 box('rail-balcony-w',[BALCONY[0]-.04,BALCONY[0]+.08,BALCONY[2],4.85],L.up,L.up+.95,true),box('rail-balcony-n',[BALCONY[0],BALCONY[1],BALCONY[2]-.04,BALCONY[2]+.08],L.up,L.up+.95,true),box('rail-balcony-s',[-5.72,BALCONY[1],BALCONY[3]-.08,BALCONY[3]+.04],L.up,L.up+.95,true),
 box('rail-stair',[8.66,8.76,-.4,3.4],L.deck,L.up+.7,true),box('stair-foot',[7.2,8.6,1,1.9],L.deck,2.55),box('stair-head',[7.2,8.6,1.9,3.4],L.deck,3.15),
 // ropes where the walk ends over the water beside the way
 box('rail-view-n',[12.45,15,7.96,8.08],L.walk,L.walk+.95,true),box('rail-sunset-n',[-14.4,-10.6,6.56,6.68],L.walk,L.walk+.95,true),
 box('stall-bench',[10.0,10.5,-4.4,-1.5],L.deck,2.75),box('pipe',[3.85,4.25,4.9,5.3],6.9,8.4),box('table',[-12.17,-11.23,11.45,12.39],L.walk,1),
 // (nothing stands loose on a walk, a corner, a landing: Khoa, "remove the crate to easily walk by")
 box('rail-deck-w',[-6.5,-2.4,FRONT-.12,FRONT-.02],L.deck,L.deck+.95,true),box('rail-deck-e',[1.35,4.45,FRONT-.12,FRONT-.02],L.deck,L.deck+.95,true),box('rail-deck-ww',[-6.5,-6.38,1.2,FRONT],L.deck,L.deck+.95,true),
 // things of the house
 box('bench-view',[12.75,14.75,12.25,12.75],L.walk,1),box('goal',[10.3,11.45,10.8,13.25],L.walk,2.5,true),
 box('bench-sunset',[-11.95,-11.45,8.6,10.6],L.walk,1),box('palm',[9.03,9.97,5.73,6.67],L.deck,L.deck+.7),box('herbs',[-6.4,-5.95,1.25,4.1],L.deck,2.6),box('earth',[EARTH_AT.u-3.9,EARTH_AT.u+3.9,EARTH_AT.v-.95,EARTH_AT.v+.95],.3,2.1),box('tub-climber',[.98,1.42,6.92,7.34],L.deck,2.6),
 box('low-bench',[-4.5,-2.7,5.6,6.05],L.deck,2.2),box('pot-door-2',[-2.55,-2.1,5.7,6.15],L.deck,2.5),
 box('net-rack',[-5,-1.7,-10.4,-9.65],.42,1.6),box('seat',[-11.95,-11.55,-7.3,-5.3],.62,1.05),box('boards',[4.55,5.1,-4.7,-1.4],L.deck,3.2),box('pots',[13.2,13.6,.6,2.8],.62,1.4)];
/** The posts: u, v, foot radius, top (the underside of what they carry). A swimmer goes round the thick ones. */
export type Post={u:number;v:number;r:number;top:number;/** how the top leans off its foot */du:number;dv:number};
const rnd=(i:number)=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s);};
/** The rows of trunks under the house: v. */
export const HOUSE_ROWS=[-5.05,-1.6,1.75,4.95,7.05] as const;
export const POSTS:readonly Post[]=(()=>{const o:Post[]=[],put=(u:number,v:number,top:number,r:number,lean=.3)=>{const i=o.length;o.push({u,v,r:r*(.85+.3*rnd(i+50)),top,du:(rnd(i)-.5)*lean,dv:(rnd(i+500)-.5)*lean});};
 // the house stands on four rows of old trunks, none quite straight
 for(const v of HOUSE_ROWS)for(let u=v<-2?-4.2:-6.2;u<=9.9;u+=v<-2?2.78:3.18)put(u+(rnd(u*7+v)-.5)*.24,v+(rnd(u*3+v)-.5)*.16,L.deck-.2,.165,.42);
 // the walk: few posts, now under its one edge, now under the other, in line with the house's own, so that the ways between them stay open
 const tall=(k:number,y:number,on:boolean)=>y-.12+(on?.86+.2*rnd(k):0);
 for(let i=0;i<8;i++){const u=-7.3+2.84*i,out=i%2===0;if(u>.2&&u<1.5)continue;put(u+(rnd(i+3)-.5)*.3,out?i%4===0?10.57:10.32:9,tall(i,L.walk,out&&i%4===0),.125,.5);}
 for(let i=0;i<8;i++){const u=-8.7+2.84*i,out=i%2===1;put(u+(rnd(i+7)-.5)*.3,out?-8.98:-7.4,tall(i,NORTH,out),.125,.5);}
 for(const [u,v,t] of [[-10.67,-7.3,1],[-9.15,-5.2,0],[-10.45,-1.2,0],[-9.15,2.2,0],[-10.45,5.6,0],[12.58,-7.3,1],[11.05,-4.8,0],[12.58,-2,1],[11.05,.6,0],[12.25,3.6,0],[11.05,6.6,0]] as const)put(u,v,tall(u+v,L.walk,!!t),.125,.45);
 for(const [u,v,t] of [[-14.2,3.6,1],[-10.95,3.66,0],[-14.2,9.05,1],[-11.9,9.9,0],[-9.6,9.9,0],[-13.9,6.4,0],[11.2,10.9,0],[12.9,10.9,0],[14.8,10.05,1],[14.8,5,1],[14.8,7.6,0],[12.6,8.4,0]] as const)put(u,v+SOUTH,tall(u,v>9.5?.14:L.walk,!!t),.125,.4);
 for(const [u,v,t] of [[-5,-10.35,.9],[-1.4,-10.35,1.1],[-11.85,-7.45,1],[-11.85,-5.15,0],[13.55,.55,0],[13.55,2.85,.95]] as const)put(u,v,(v<-10?.42:.62)-.12+t,.115,.4);
 // the boat full of earth behind the house, with its trees (green.ts)
 for(const d of [-3,0,3])put(EARTH_AT.u+d,EARTH_AT.v,.75,.13,.1);
 for(const [u,v,t] of [[-6.8,8.5,.8],[-6.8,10.9,1.1],[-4.95,10.9,0],[-3.05,10.9,0],[-1.2,10.9,1.1],[-1.2,8.5,.8]] as const)put(u,v+SOUTH,L.dock-.1+t,.12,.2);
 return o;})();
/** The mooring posts that stand out over the walk, with their lanterns: one goes round them too. */
(SOLIDS as Solid[]).push(...POSTS.flatMap((p,i)=>{const y=FLOORS.reduce((h,f)=>f.y<1&&inR(f.r,p.u,p.v,.15)?Math.max(h,f.y):h,-1);return y>-1&&p.top>y+.3?[box('post-'+i,[p.u-.1,p.u+.1,p.v-.1,p.v+.1],y-.2,p.top+.5)]:[];}));
/** Does a post stop a swimmer's body there? */
export const inPost=(u:number,v:number)=>POSTS.some(p=>(p.u-u)**2+(p.v-v)**2<(p.r+.24)**2);
/** Low rocks at the north-east corner (rocks.ts): middle, half width, top. A swimmer goes round them as round a boat. */
export const ROCKS=[{u:20.6,v:-9.6,r:2.1,top:.55},{u:17.7,v:-11.9,r:1.25,top:.12},{u:23.6,v:-7.6,r:1.35,top:.2},{u:22.6,v:-12.6,r:.95,top:-.02},{u:18.9,v:-7.1,r:.6,top:-.12}] as const;
/** What lies at the landing and beside the house: middle, turn (0 = the bow to the south), length, beam. They ride the swell; nobody stands on them. */
export const BOATS=[{id:'motor',u:-16.5,v:-5.4,yaw:.25,len:6.2,beam:2.2},{id:'long',u:.8,v:14.1,yaw:-.12,len:6.8,beam:1.55},{id:'dinghy',u:15.9,v:-1.0,yaw:.9,len:2.3,beam:1.7}] as const;
export const boatAt=(u:number,v:number,pad=0)=>BOATS.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),du=u-b.u,dv=v-b.v,a=du*s+dv*c,q=du*c-dv*s;return (Math.abs(a)/(b.len/2+pad))**2+(Math.abs(q)/(b.beam/2+pad))**2<1;})||ROCKS.some(r=>Math.hypot(u-r.u,v-r.v)<r.r*1.1+pad);
/** Open water to jump into: nothing of the house over it, no post, no boat. */
export const openWater=(u:number,v:number)=>!(floorFor(u,v,Infinity)>-9)&&outside(u,v)>.55&&!boatAt(u,v,.5)&&!POSTS.some(p=>(p.u-u)**2+(p.v-v)**2<.36);
/** Over the edge at a run, from `h`: into the water if there is any to be had that way, else down onto the next floor. Metres along (du, dv: a unit way), the height there; null = nowhere. */
export function leapFrom(u:number,v:number,du:number,dv:number,h:number,speed:number,/** the next floor is close under: down onto it, not over it into the sea */soft=false):{d:number;y:number;apex:number;time:number}|null{
 const high=h-WATER,apex=.45+Math.min(.75,high*.09),clear=(d:number,y:number)=>{for(let s=.25;s<d-.25;s+=.25){const t=s/d,a=h+(y-h)*t+apex*4*t*(1-t),f=floorFor(u+du*s,v+dv*s,Infinity);if(f>a-.12)return false;}return true;};
 const first=1.5+Math.min(speed,6)*.12;if(!soft)for(let d=first;d<=Math.min(11,3.2+high*.85);d+=.35)if(openWater(u+du*d,v+dv*d)&&clear(d,-.2))return{d,y:-.2,apex,time:.55+.085*high+.03*d};
 for(let d=1;d<=5;d+=.3){const f=standFor(u+du*d,v+dv*d,h-.4);if(f>-.3&&floorFor(u+du*(d+.35),v+dv*(d+.35),f)>-9&&!SOLIDS.some(s=>Math.abs(u+du*d-s.u)<s.w/2+.4&&Math.abs(v+dv*d-s.v)<s.d/2+.4&&f>s.floor-.3&&f<s.top)&&clear(d,f))return{d,y:f,apex:.35,time:.45+.07*(h-f)};}
 return null;}
/** Off the end of a cloth, the straw, a boat: softly onto the nearest floor that way, else into the water. */
export function slipOff(u:number,v:number,du:number,dv:number,h:number):{d:number;y:number;apex:number;time:number}{
 const free=(a:number,b:number,f:number)=>!SOLIDS.some(s=>Math.abs(a-s.u)<s.w/2+.36&&Math.abs(b-s.v)<s.d/2+.36&&f>s.floor-.3&&f<s.top);
 for(let d=.4;d<=3.4;d+=.15){const a=u+du*d,b=v+dv*d,f=standFor(a,b,h-.5);if(f>-.3&&standFor(u+du*(d+.3),v+dv*(d+.3),f)>-.3&&free(a,b,f))return{d,y:f,apex:.12,time:.35+.085*(h-f)};}
 for(let d=.6;d<=6;d+=.2)if(openWater(u+du*d,v+dv*d))return{d,y:-.2,apex:.2,time:.4+.085*(h-WATER)};
 return{d:1.2,y:-.2,apex:.2,time:.4+.085*(h-WATER)};}
export const world=(u:number,v:number)=>({x:STILT_AT.x+u,z:STILT_AT.z+v});
