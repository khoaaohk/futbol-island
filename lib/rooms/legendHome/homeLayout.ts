import type {HomeLevel,HomePieceId} from './homeStory';
import {STILT_OPENINGS,STILT_SEAT} from '../../town/stilt/openings';
import {ONE,ONE_BALCONY,ONE_DOOR,ONE_HATCH,ONE_LADDER,ONE_LADDER_HOLE,ONE_LOFT,ONE_STAIR,ONE_STAIR_HOLE,ONE_WELL,oneRoofY} from '../../town/stilt/onePlan';
/**
 * Nando's home: measures, floors, collision and routes. PURE (no three.js, no DOM): tests/legend-home.cjs walks it in Node.
 * Room frame, the house of lib/town/stilt/door.ts turned a quarter (room -z = world -x, the sunset; room -x = world +z, the front door and the
 * island; room +x = the open sea; room +z = the long shore eastwards), so the sun stands where it stands outside. y up, metres. Three floors in one
 * load: ground 0, gallery 3.0 (an L along the closed sides; towards the sea the room is open to the thatch), loft 5.9 under the thatch. The stair is a real slope along the closed half of the +x wall; the ladder is a tap.
 * Nobody can fall: a floor is left only through the stair's two mouths or by the ladder.
 */
export type Pt={x:number;z:number};
export type Box={minX:number;maxX:number;minZ:number;maxZ:number};
/** One house, outside and inside: outline, floors, holes, stair, ladder, doors and the glass in the floor are onePlan.ts's. */
export const HOME=ONE;
/** The inner face of the roof over x. */
export const roofY=oneRoofY;
/** The open well between ground floor and gallery. */
export const WELL:Box=ONE_WELL;
/** The loft's floor. */
export const LOFT:Box=ONE_LOFT;
export const STAIR=ONE_STAIR;
/** The stair's height at z (0 at its foot, the gallery's floor at its top). */
export const stairY=(z:number)=>HOME.floors[1]*Math.min(1,Math.max(0,(z-STAIR.z0)/(STAIR.z1-STAIR.z0)));
/** The ladder comes up through a notch in the loft's floor, so that its foot stands back from the rail: 1.2 m free before it. */
export const LADDER={...ONE_LADDER,at:{x:1.6,z:1.98},on:{x:1.6,z:2.98}} as const;
export const LADDER_HOLE:Box=ONE_LADDER_HOLE;
/** The front door is in the -x wall (z = its middle), the balcony door in the -z wall. */
export const FRONT_DOOR=ONE_DOOR,BALCONY=ONE_BALCONY,HATCH=ONE_HATCH;
/** The hole in the gallery's floor over the stair. */
export const STAIR_HOLE:Box=ONE_STAIR_HOLE;
/** The place to sit with the feet over the water: where one stands, and where one sits. */
export const SEAT={x:-HOME.hw+STILT_SEAT.at*HOME.hw*2,z:-3.9,edge:-HOME.hd-.02} as const;
export type HomeStart='door'|'balcony'|'bed';
/** Where a visit can begin (a story may start at the bed later). `yaw`: 0 looks to +z, PI to the sea. */
export const STARTS:Readonly<Record<HomeStart,{level:HomeLevel;x:number;z:number;yaw:number;to?:Pt}>>={
 door:{level:0,x:-5.15,z:FRONT_DOOR.z,yaw:Math.PI/2,to:{x:1.54,z:-1.02}},
 balcony:{level:1,x:BALCONY.x,z:-4,yaw:0,to:{x:BALCONY.x,z:-3.2}},
 bed:{level:2,x:-.15,z:2.75,yaw:Math.PI*.6}};
export const BODY=.3;
const b=(minX:number,maxX:number,minZ:number,maxZ:number):Box=>({minX,maxX,minZ,maxZ});
/** Furniture that stops a walker, per floor. */
export const SOLIDS:readonly (readonly Box[])[]=[
 [b(4.12,5.5,-.5,3.3),/* stair */b(3.75,5.5,-4.5,-2.35),/* hammock */b(2.06,3.34,-.42,.9),/* armchair */b(3.4,3.85,-.05,.4),/* radio crate */
  b(-5.5,-4.75,.95,4.5),/* counter */b(-3.75,-2.45,1.45,2.35),/* breakfast table */b(-5.5,-4.7,-4.1,-1.95),/* workbench */b(-.25,.65,-4.5,-3.78),/* boots */b(3.87,4.03,2.5,2.7),/* post */
  b(1.25,2.55,3.85,4.5),/* tactics board */b(-1.7,.3,4.02,4.5)/* book chest */,b(2.98,3.52,3.72,4.5)/* big plant */,b(-.5,.3,2.2,3)/* tea table */,b(-1.02,-.68,2.58,2.92),b(.45,.79,2.73,3.07)/* its stools */,
  /* the small things stand out of the ways, each with its own place: */b(3.12,3.72,.65,1.25)/* blankets */,b(1.22,1.96,0,.64)/* the cat */,b(-3.7,-3.3,2.42,2.82),b(-2.92,-2.52,1,1.4)/* stools at the table */,b(-5.5,-5.05,.2,.95)/* slippers, the cat's bowl */,b(-5.5,-5.15,-1.78,-1.36)/* rods */,b(-2.52,-2.08,-4.5,-3.92),b(4.98,5.5,-2.35,-1.86)/* rope */,b(-2.14,-1.7,4.02,4.5)/* football */,b(.45,1.1,3.84,4.5)/* cushion */],
 [WELL,STAIR_HOLE,b(LADDER.x-.38,LADDER.x+.38,2.31,2.62),b(-3.08,-2.6,-1.3,.3),/* bench */b(-5.5,-4.95,.55,1.25)/* crutch */,b(-3.35,-2.65,-4.24,-3.55)/* plant */,b(-2.35,-2.15,2.15,2.38),b(2.15,2.35,2.15,2.38)/* the loft's posts */],
 [LADDER_HOLE,b(-2.3,-.5,2.45,4.5),/* bed */b(.95,1.85,3.68,4.5),/* trunk */b(-.22,.42,3.92,4.5)/* ball crate */,b(-.5,-.14,2.95,3.4)/* stool */]];
const BOUNDS:readonly Box[]=[b(-5.5,5.5,-4.3,4.5),b(-5.5,5.5,-4.5,4.5),b(-1.95,1.95,2.2,4.5)];
export type Piece={id:HomePieceId;level:HomeLevel;/** The middle of the thing. */at:[number,number,number];/** Its half size (tap box). */half:[number,number,number];/** Where one stands to look. */stand:Pt;/** The way it faces (yaw). */face:number;/** Camera distance of its close-up. */near:number};
const S=0,N=Math.PI,E=Math.PI/2,W=-Math.PI/2;// S: faces +z ... W: faces -x
const G=HOME.floors[1],L=HOME.floors[2];
export const SPOTS:readonly Piece[]=[
 {id:'whistle',level:0,at:[-5.34,1.6,.62],half:[.16,.3,.2],stand:{x:-4.5,z:.6},face:E,near:1.1},
 {id:'board',level:0,at:[1.9,1.28,4.12],half:[.62,.5,.2],stand:{x:1.9,z:3.2},face:N,near:1.7},
 {id:'cup',level:0,at:[-5.3,1.38,2.35],half:[.22,.35,.24],stand:{x:-4.25,z:2.7},face:E,near:1.25},
 {id:'kitchen',level:0,at:[-3.1,.98,1.9],half:[.6,.28,.42],stand:{x:-2.05,z:1.9},face:E,near:1.7},
 {id:'gloves',level:0,at:[-5.08,1.08,-2.3],half:[.3,.24,.3],stand:{x:-4.2,z:-2.1},face:E,near:1.15},
 {id:'net',level:0,at:[-5.3,1.72,-3.3],half:[.2,.8,.85],stand:{x:-4.2,z:-3.5},face:E,near:2.1},
 {id:'drawing',level:1,at:[-5.4,G+1.42,-3.8],half:[.12,.4,.5],stand:{x:-4.5,z:-3.3},face:E,near:1.5},
 {id:'boots',level:0,at:[.2,.74,-4.1],half:[.36,.24,.24],stand:{x:.2,z:-3.2},face:S,near:1.15},
 {id:'ferry',level:1,at:[-5.38,G+1.45,1.98],half:[.12,.62,.52],stand:{x:-4.35,z:1.9},face:E,near:1.9},
 {id:'tickets',level:1,at:[-5.4,G+1.4,-.62],half:[.1,.32,.34],stand:{x:-4.4,z:-.62},face:E,near:1.05},
 {id:'crutch',level:1,at:[-5.3,G+1.1,.75],half:[.22,.75,.6],stand:{x:-4.3,z:.4},face:E,near:1.9},
 {id:'rival',level:1,at:[-5.38,G+1.45,3.3],half:[.12,.62,.52],stand:{x:-4.35,z:2.95},face:E,near:1.9},
 {id:'armband',level:1,at:[-4.55,G+1.42,4.4],half:[.28,.28,.12],stand:{x:-4.35,z:3.45},face:N,near:1},
 {id:'team',level:1,at:[-3.25,G+1.45,4.4],half:[.55,.42,.12],stand:{x:-3.2,z:3.45},face:N,near:1.5},
 {id:'medals',level:1,at:[-1.95,G+1.42,4.38],half:[.45,.36,.14],stand:{x:-1.95,z:3.45},face:N,near:1.25},
 {id:'paper',level:1,at:[-.75,G+1.45,4.4],half:[.4,.5,.12],stand:{x:-.75,z:3.45},face:N,near:1.4},
 {id:'scarf',level:1,at:[.4,G+1.45,4.4],half:[.34,.6,.12],stand:{x:.4,z:3.45},face:N,near:1.7},
 {id:'lantern',level:1,at:[3.35,G+1.42,4.36],half:[.44,.55,.14],stand:{x:3.05,z:3.45},face:N,near:1.8},
 {id:'hooks',level:1,at:[3.35,G+1.5,4.37],half:[1.75,.62,.12],stand:{x:4,z:3.8},face:N,near:3},
 {id:'ball',level:2,at:[.1,L+.62,4.14],half:[.24,.26,.24],stand:{x:.32,z:3.45},face:N,near:1.1},
 {id:'letter',level:2,at:[.98,L+1.12,4.42],half:[.16,.24,.1],stand:{x:.8,z:3.35},face:N,near:.85},
 {id:'trunk',level:2,at:[1.4,L+.5,4.05],half:[.42,.4,.34],stand:{x:1.14,z:3.36},face:N,near:1.35},
 {id:'notebook',level:2,at:[-.32,L+.5,3.18],half:[.2,.16,.24],stand:{x:.2,z:3},face:E,near:.95}];
export const spotOf=(id:HomePieceId)=>SPOTS.find(s=>s.id===id)!;
/** Where Nando is at home on a floor (he comes up after you; the loft he leaves to you). */
export const NANDO_AT={0:{x:-3.95,z:-2.75,yaw:.9,work:-1.85},1:{x:-3.15,z:-2.5,yaw:-.2,work:Math.PI*.8}} as const;
/** Where he is when one comes in at the front door: at the water, in the picture. */
export const NANDO_HELLO={x:-1.5,z:-2.05} as const;
export const NEAR=.95,TALK=1.55;

const hit=(x:number,z:number,o:Box,r:number)=>x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r;
/** The stair's mouth lets a walker in: the solid over it is skipped there. */
const mouth=(level:HomeLevel,x:number,z:number)=>Math.abs(x-STAIR.x)<STAIR.half-.18&&(level===0?z<STAIR.z0+.5&&z>STAIR.z0-BODY:level===1&&z>STAIR.z1-.5&&z<STAIR.z1+BODY);
export function blocked(level:HomeLevel,x:number,z:number,extra:readonly Box[]=[],r=BODY):boolean{
 const o=BOUNDS[level];if(x<o.minX+r||x>o.maxX-r||z<o.minZ+r||z>o.maxZ-r)return true;
 if(mouth(level,x,z))return false;
 for(const s of SOLIDS[level])if(hit(x,z,s,r))return true;for(const s of extra)if(hit(x,z,s,r))return true;return false;}
/** Push a walker out of what stops them (nearest side first). */
export function collide(level:HomeLevel,p:Pt,extra:readonly Box[]=[],r=BODY){
 const o=BOUNDS[level];const inside=()=>{p.x=Math.min(o.maxX-r,Math.max(o.minX+r,p.x));p.z=Math.min(o.maxZ-r,Math.max(o.minZ+r,p.z));};inside();
 if(mouth(level,p.x,p.z)){p.x=Math.min(STAIR.x+STAIR.half-.3,Math.max(STAIR.x-STAIR.half+.3,p.x));return;}
 for(let turn=0;turn<2;turn++){for(const list of [SOLIDS[level],extra])for(const s of list){if(!hit(p.x,p.z,s,r))continue;
   const l=p.x-(s.minX-r),g=s.maxX+r-p.x,n=p.z-(s.minZ-r),f=s.maxZ+r-p.z,m=Math.min(l,g,n,f);
   if(m===l)p.x=s.minX-r;else if(m===g)p.x=s.maxX+r;else if(m===n)p.z=s.minZ-r;else p.z=s.maxZ+r;}inside();}}
/** A walker: the floor they are on, or the stair between two. */
export type Walker={x:number;z:number;level:HomeLevel;stair:boolean};
export const heightOf=(w:Walker)=>w.stair?stairY(w.z):HOME.floors[w.level];
/** One step by (dx, dz): walls, furniture, the stair's mouths. The only code that changes a floor (besides the ladder). */
export function step(w:Walker,dx:number,dz:number,extra:readonly Box[]=[]){
 if(w.stair){w.x+=(STAIR.x-w.x)*.12+dx*.3;w.x=Math.min(STAIR.x+.22,Math.max(STAIR.x-.22,w.x));w.z+=dz;
  if(w.z<=STAIR.z0){w.stair=false;w.level=0;w.z=Math.min(w.z,STAIR.z0-.01);}else if(w.z>=STAIR.z1){w.stair=false;w.level=1;w.z=Math.max(w.z,STAIR.z1+.01);}return;}
 w.x+=dx;w.z+=dz;collide(w.level,w,extra);
 if(Math.abs(w.x-STAIR.x)<STAIR.half-.18&&(w.level===0&&w.z>STAIR.z0&&w.z<STAIR.z0+.5||w.level===1&&w.z<STAIR.z1&&w.z>STAIR.z1-.5))w.stair=true;}
export const frontExit=(w:Walker,vx:number)=>w.level===0&&!w.stair&&w.x<-HOME.hw+BODY+.03&&Math.abs(w.z-FRONT_DOOR.z)<FRONT_DOOR.half&&vx<-.15;
export type HomeNear={kind:'look';id:HomePieceId}|{kind:'talk'}|{kind:'up'}|{kind:'down'}|{kind:'balcony'}|{kind:'sit'};
export const nearKey=(n:HomeNear|null)=>n?n.kind==='look'?'look:'+n.id:n.kind:'';
/** What a tap on the button would do here. */
export function nearest(w:Walker,nando:{x:number;z:number;level:number}|null):HomeNear|null{
 if(w.stair)return null;let best:HomeNear|null=null,bd=NEAR;
 for(const s of SPOTS){if(s.level!==w.level)continue;const d=Math.hypot(w.x-s.stand.x,w.z-s.stand.z);if(d<bd){bd=d;best={kind:'look',id:s.id};}}
 const to=(d:number,k:number,n:HomeNear)=>{if(d<k&&d-.25<bd){bd=d-.25;best=n;}};
 if(nando&&nando.level===w.level)to(Math.hypot(w.x-nando.x,w.z-nando.z)-.55,TALK-.55,{kind:'talk'});
 if(w.level===1){to(Math.hypot(w.x-LADDER.at.x,w.z-LADDER.at.z),.7,{kind:'up'});to(Math.hypot(w.x-BALCONY.x,w.z+4),.7,{kind:'balcony'});}
 if(w.level===0)to(Math.hypot(w.x-SEAT.x,w.z-SEAT.z),.75,{kind:'sit'});
 if(w.level===2)to(Math.hypot(w.x-LADDER.on.x,w.z-LADDER.on.z),.38,{kind:'down'});
 return best;}
export type Leg={x:number;z:number;/** 'walk' on a floor, 'stair' straight along it, 'ladder' the climb. */by:'walk'|'stair'|'ladder';level:HomeLevel};
type Finder=(from:Pt,to:Pt,blocked:(x:number,z:number)=>boolean)=>Pt[];
/** The whole way to a place on any floor. */
export function route(w:Walker,to:{level:HomeLevel}&Pt,find:Finder,extra:readonly Box[]=[]):Leg[]{
 const legs:Leg[]=[];let x=w.x,z=w.z,l:number=w.level;
 const walk=(px:number,pz:number)=>{const lv=l as HomeLevel;for(const p of find({x,z},{x:px,z:pz},(a,c)=>blocked(lv,a,c,extra)&&!mouth(lv,a,c)))legs.push({...p,by:'walk',level:lv});x=px;z=pz;};
 if(w.stair){const up=to.level>0,ez=up?STAIR.z1+.45:STAIR.z0-.45;legs.push({x:STAIR.x,z:ez,by:'stair',level:up?1:0});x=STAIR.x;z=ez;l=up?1:0;}
 for(let i=0;l!==to.level&&i<4;i++){
  if(l===0){walk(STAIR.x,STAIR.z0-.45);legs.push({x:STAIR.x,z:STAIR.z1+.45,by:'stair',level:1});z=STAIR.z1+.45;l=1;}
  else if(l===1&&to.level===0){walk(STAIR.x,STAIR.z1+.45);legs.push({x:STAIR.x,z:STAIR.z0-.45,by:'stair',level:0});z=STAIR.z0-.45;l=0;}
  else if(l===1){walk(LADDER.at.x,LADDER.at.z);legs.push({...LADDER.on,by:'ladder',level:2});x=LADDER.on.x;z=LADDER.on.z;l=2;}
  else{walk(LADDER.on.x,LADDER.on.z);legs.push({...LADDER.at,by:'ladder',level:1});x=LADDER.at.x;z=LADDER.at.z;l=1;}}
 walk(to.x,to.z);return legs;}
/** Openings to the outside (light falls through them): wall, the span along the wall, the heights. */
export type Opening={wall:'n'|'s'|'e'|'w';a:number;b:number;y0:number;y1:number;kind:'open'|'gable'|'window'|'door'|'round'};
const WALL={west:'n',east:'s',north:'e',south:'w'} as const;
/** The one list of lib/town/stilt/openings.ts (shares of a side), laid on this room's walls: the outside and the inside open at the same places. */
export const OPENINGS:readonly Opening[]=STILT_OPENINGS.map(o=>{const half=o.side==='west'||o.side==='east'?HOME.hw:HOME.hd,at=(v:number)=>-half+v*half*2;return {wall:WALL[o.side],a:at(o.from),b:at(o.to),y0:o.y0,y1:o.y1,kind:o.kind};});
