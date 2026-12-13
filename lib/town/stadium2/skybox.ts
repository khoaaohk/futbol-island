// stadium-skybox (Dec 11 2026; owner, standing on the east stand's upper aisle: "it's a skinny area to walk around, but doesn't lead to
// anything. can we change this area to a skybox where you can sit as VIP to watch the game?"). Lazy chunk (the new bowl's), pure (no
// three.js): one VIP SKYBOX on the EAST stand's upper level, centred on the halfway line (over the Main Entrance).
//
// What it is (side frame: d out from the pitch centre, a along, local heights; layout.ts adds the ground height):
//  - the upper cross aisle (d 48..51, 11.2 m) runs INTO it through a door at each end (a = +-13: two posts + a header with a VIP sign);
//  - behind the aisle the upper deck's rows 3-7 are cut over a = -13..13 (the same slot the rim stair uses), so the floor runs on flat to a
//    back wall at d 56 (row 8's front): a terrace 26 m x 8 m, open to the pitch and to the sky (no roof: the owner took the roofs off
//    because they blocked views). The cut rows' own end faces are its side walls;
//  - a glass balustrade on top of the aisle's red parapet (painted glass: vertex colour, no transparency), carpet, two rows of 18 VIP
//    armchairs (3 groups of 6, wider than the stand's seats, wine leather), a bar with a host behind it, two high tables;
//  - each armchair is a seat of the island's sit system (stadiumSeats.ts nearestSeat with the switch on asks `s2SkyboxSeat` through the
//    mounted bowl's hub): "Sit" / the seated pose / the stand view camera / "Stand up" are the island's; friends see each other seated
//    with no relay change (the wire carries the seated pose; stadiumSeatShare.ts snaps it onto the same seat table).
// Cost: static pieces on the bowl's shared paint (vertex colours): the floor, chairs, bar, glass, doors and signs join the 'inner' mesh, the
// back wall + its fascia the east stand's tall mesh (they drop out with the stand behind you, as the rows did): +0 draws, +0 programs /
// materials / textures; its own counted budget (`budget`, pinned by tests/stadium2-skybox.cjs). Nothing per frame.
import {s2Params,sideById,sideDepths,deckFrame,worldBox,s2World,upperRowTop,type S2Side} from './layout';
import type {Part} from './parts';
import type {Seat} from '../stadiumSeats';
import {S2N,S2N_OWN,S2N_WARM,type S2Mark} from './night';
/** night-N2 (NIGHT-SPEC N2.4; owner Dec 12: "VIP boxes read as warm lit boxes with a lit VIP sign"): the box's night marks (the bowl's
 *  paint() writes `night` into uv; 0 by day and at Sunset): the glass-light line S2N.vip warm, the interior (back wall, fascia, bar,
 *  armchairs, carpet) S2N.counter own colour, the gold VIP letters + the fascia's gold line lit in their own gold. */
export const SKY_NIGHT={glass:[S2N.vip,S2N_WARM] as S2Mark,room:[S2N.counter,S2N_OWN] as S2Mark,floor:[S2N.indoor.floor,S2N_OWN] as S2Mark,gold:[1,S2N_OWN] as S2Mark} as const;

/** The skybox's numbers (side frame). `a` = half its length; `back` = its back wall's front face, d; rows: the armchairs' seat points (d,
 *  the player's spot when seated: 0.4 m in front of the chair's back); groups of `perGroup` chairs `pitch` m apart, `gap` m between. */
export const S2_SKYBOX={side:'east' as const,a:13,back:56,wallT:.3,
 /* stadium-stands (the upper ring clash): both armchair rows stand on the terrace behind the aisle's back line (51), so the cross aisle in front
    of the skybox stays a clear 2.55 m ring walk between the door posts (front row was on the aisle at 49.1) */
 rows:[51.45,52.45] as readonly number[],/* the second row clear of the bar + tables by >= .64 m (no pocket) */perGroup:6,groups:3,pitch:1.05,gap:1.5,
 chair:{seat:.45,back:1.05,arm:.68,armW:.14,cushion:.8,front:.35,depth:.4,backT:.22},
 door:{post:.3,clear0:48.25,clear1:50.8,h:2.5,head:.7},/* stadium-stands: the aisle runs 48.25 .. 50.8 under the door heads (>= 2.5 m clear) */
 bar:{d0:53.9,d1:54.55,a:4,h:1.08,cab:55.35},tables:[[-8,54.3],[8,54.3]] as readonly (readonly [number,number])[],
 /** the host at the bar: an existing stadium islander (their own talk; re-parked by cast.ts on the terrace floor, facing the pitch) */
 host:{npc:'stadium-guide-iris',d:54.95,a:0},
 /** its own counted budget (not the bowl's or the decks'): triangles, draws (0: it joins the bowl's meshes) */
 budget:{tris:2500,draws:0},
} as const;
const K=S2_SKYBOX;
const GLASS_D='#7fb3b8',RAILC='#53605f',CARPET='#2d3550',LEATHER='#8c2f39',LEATHER_D='#6f2430',ARM='#3b2b25',WOOD='#7a5638',
 TOP='#efe9dc',WALL='#e7e2d5'/* POLISH2 P2 (audit E4: "a brown slab seen from the upper rows, a colour that belongs nowhere else in the bowl"): the roof role (was wood brown #5a4636) */,FASCIA='#244d49',GOLD='#e3b341',SIGN='#1d2b2a',TABLE_TOP='#f4efe2',TABLE_LEG='#385a4e';

const side=()=>sideById(K.side);
/** The frame numbers the rest reads (the aisle's floor + back line, the upper deck's front). */
export function skyFrame(){const s=side(),F=deckFrame(s),D=sideDepths(s);return {s,F,D,floor:F.aisleH,front:D.upperFront,aisleBack:F.aisleBack};}
/** layout.ts / parts.ts hook: the along-side span the skybox takes out of a side's aisle back wall and upper rows (east only). */
/** polish2-merge (P4 D-11): the VIP terrace's front parapet height over the aisle floor (the aisle's own is 1 m) */
export const S2_VIP_PARAPET=.7;
export function s2SkyboxCut(s:S2Side):(readonly [number,number])[]{return s.id===K.side?[[-K.a,K.a]]:[];}
/** parts.ts hook: is upper row [d0, d1] cut over the skybox (rows 3-7: behind the aisle, in front of the back wall)? */
export const s2SkyboxRow=(s:S2Side,d1:number)=>s.id===K.side&&d1<=K.back+1e-6;
/** The groups' along-side spans (chair centres `k` and the group's ends). */
export function skyGroups(){const w=K.perGroup*K.pitch,tot=K.groups*w+(K.groups-1)*K.gap,out:{a0:number;a1:number;chairs:number[]}[]=[];
 for(let g=0;g<K.groups;g++){const a0=-tot/2+g*(w+K.gap),chairs:number[]=[];for(let k=0;k<K.perGroup;k++)chairs.push(a0+K.pitch*(k+.5));out.push({a0,a1:a0+w,chairs});}
 return out;}

type Rect={x:number;z:number;w:number;d:number;id:string};
/** The walk data (world; layout.ts s2Decks appends it): the terrace floor behind the aisle (a canopy at the aisle's height: the aisle's own
 *  canopy carries d 48..51), and height-banded rails (floor .. floor + 1.5 m at most: the "hidden" arrow reads them): the door posts, the side
 *  walls, the back wall, the armchairs' backs (one per group and row: the rows between are walkable), the bar + its returns, the tables. */
export function s2SkyboxWalk(){const P=s2Params(),{s,floor}=skyFrame(),B=P.baseY,R=P.decks.rail,canopies:(Rect&{height:number})[]=[],rails:(Rect&{floor:number;top:number})[]=[];
 const rect=(d0:number,d1:number,a0:number,a1:number,id:string):Rect=>{const b=worldBox(s,d0,d1,a0,a1,0,1);return {x:b.x,z:b.z,w:b.w,d:b.d,id};};
 /* the walls' bands stop 1.5 m over the floor (a walker's jump apex is 1.15 m: blocking is the same) so the walk camera's "hidden" arrow,
    which reads these boxes, never shows over a player the dropped-out stand leaves visible (fix6's WALL_OCC idea, lower) */
 const band=(hi:number)=>({floor:B+floor-R.below,top:B+floor+hi}),wall=band(1.5),low=band(R.h);
 const {aisleBack}=skyFrame(),Dp=K.door,wT=.2,bw=K.back-K.wallT;
 canopies.push({...rect(aisleBack,K.back,-K.a,K.a,'sky-floor'),height:B+floor});
 for(const e of [-1,1]){const a0=e*K.a-Dp.post/2,a1=e*K.a+Dp.post/2,id=e<0?'n':'s';
  rails.push({...rect(skyFrame().front,Dp.clear0,a0,a1,'sky-door-'+id),...wall}/* stadium-stands: from the aisle front rail's back (shape4 moved it onto the drawn parapet): no gap */,{...rect(Dp.clear1,aisleBack,a0,a1,'sky-door-'+id),...wall},
   {...rect(aisleBack,bw,a0,a1,'sky-side-'+id),...wall});}
 rails.push({...rect(bw-wT,bw,-K.a,K.a,'sky-back'),...wall});
 for(const d of K.rows)for(const g of skyGroups())rails.push({...rect(d+K.chair.depth,d+K.chair.depth+K.chair.backT,g.a0-K.chair.armW/2,g.a1+K.chair.armW/2,'sky-chairs'),...low});
 const Bc=K.bar;rails.push({...rect(Bc.d0,Bc.d1,-Bc.a,Bc.a,'sky-bar'),...low});
 for(const e of [-1,1])rails.push({...rect(Bc.d1,bw-wT,e*Bc.a-wT/2,e*Bc.a+wT/2,'sky-bar-end'),...low});
 for(const [a,d] of K.tables)rails.push({...rect(d-.4,d+.4,a-.4,a+.4,'sky-table'),...low});
 return {canopies,rails};}

/** Every visible piece (parts.ts s2Parts appends them). Boxes (12 triangles) and beams (the V's strokes, 12). */
export function s2SkyboxParts():Part[]{const P=s2Params(),{s,floor,front,aisleBack}=skyFrame(),out:Part[]=[],C=K.chair,Dp=K.door,bw=K.back-K.wallT,soffit=P.upper.soffit;
 /* night-N2: every piece of the box is lit at night (the room level), the glass / gold / carpet by their own rule */
 const nightOf=(c:string,h0:number):S2Mark=>c===GLASS_D?SKY_NIGHT.glass:c===GOLD?SKY_NIGHT.gold:c===CARPET||h0<floor-.01?SKY_NIGHT.floor:SKY_NIGHT.room;
 /* ROUND4-Q2 (R1: the furniture's bottoms lay in the carpet's bottom plane, 0 mm, never seen but a coplanar pair): pieces standing on the
    terrace start on the carpet's top (+2 cm); the door posts start 1 cm into the floor (they stand on the aisle as well as the carpet) */
 const box=(d0:number,d1:number,a0:number,a1:number,h0:number,h1:number,c:string,group:'inner'|'east'='inner',far=false)=>{const n=nightOf(c,h0);
  if(Math.abs(h0-floor)<1e-6&&c!==CARPET)h0=c===SIGN?floor-.01:floor+.02;out.push({kind:'box',group,far,box:worldBox(s,d0,d1,a0,a1,h0,h1),c,id:'skybox',night:n} as Part);};
 const beam=(d0:number,a0:number,h0:number,d1:number,a1:number,h1:number,t:number,c:string)=>{const p=s2World(s,d0,a0,h0),q=s2World(s,d1,a1,h1);out.push({kind:'beam',group:'inner',far:true,a:[p.x,p.y,p.z],b:[q.x,q.y,q.z],t,c,night:nightOf(c,h0)} as Part);};
 const e=1e-2,A=K.a-e;
 // the floor slab under the cut rows (soffit .. aisle floor: closes the slot seen from the mid concourse) + the carpet over the whole terrace
 box(aisleBack,bw,-A,A,soffit,floor,'#cfc3a8');
 box(front+.22,bw,-A,A,floor,floor+.02,CARPET);
 // the back wall (row 8's front, from the soffit to row 7's top: it closes the cut) + a fascia band with a gold line along its top
 const top=upperRowTop(7);box(bw,K.back,-A,A,soffit,top,WALL,'east');
 box(bw-.06,bw,-A+.3,A-.3,top-1.1,top-.25,FASCIA,'east');box(bw-.08,bw-.06,-A+.3,A-.3,top-.42,top-.34,GOLD,'east');
 /* POLISH2 P2 (audit D6: sitting in a VIP seat on the desktop the bottom third of the screen was a blank blue-grey band): the glass band
    over the parapet (1.0 .. 1.58 m) is gone; the parapet keeps a slim rail on its top (1.0 .. 1.06 m) and its inner face reads as a box
    front: ink below, the top 0.3 m glass-light (the same two boxes' worth of triangles) */
 /* polish2-merge (P4 D-11): the whole front is lower (S2_VIP_PARAPET .7): rail on it, the ink + glass-light faces scaled to it */
 box(front-.24,front-.08,-A,A,floor+S2_VIP_PARAPET,floor+S2_VIP_PARAPET+.06,RAILC);
 box(front+.02,front+.06,-A,A,floor+.08,floor+.44,SIGN);box(front+.02,front+.06,-A,A,floor+.44,floor+S2_VIP_PARAPET-.02,GLASS_D);
 // the two doors: posts + a header across the aisle at each end, the VIP sign on the header's outer face
 for(const sg of [-1,1]){const a0=sg*K.a-Dp.post/2,a1=sg*K.a+Dp.post/2;
  box(front+.2,Dp.clear0,a0,a1,floor,floor+Dp.h,SIGN);box(Dp.clear1,aisleBack+.02/* ROUND4-Q2: its end face off the aisle slab's (the post starts 1 cm into the floor) */,a0,a1,floor,floor+Dp.h,SIGN);box(front+.2,aisleBack,a0,a1,floor+Dp.h,floor+Dp.h+Dp.head,SIGN);
  vip(sg);}
 // the armchairs: a cushion, a back and an arm each side (arms shared between neighbours)
 for(const [r,d] of K.rows.entries())for(const g of skyGroups()){
  for(const a of g.chairs){box(d-C.front,d+C.depth,a-C.cushion/2,a+C.cushion/2,floor,floor+C.seat,r?LEATHER_D:LEATHER,'inner',true);
   box(d+C.depth,d+C.depth+C.backT,a-C.cushion/2-.04,a+C.cushion/2+.04,floor,floor+C.back,r?LEATHER_D:LEATHER,'inner',true);}
  for(let k=0;k<=K.perGroup;k++){const a=g.a0+k*K.pitch;box(d-C.front+.05,d+C.depth+C.backT,a-C.armW/2,a+C.armW/2,floor,floor+C.arm,ARM,'inner',true);}}
 // the bar: a wooden counter with a light top, its two returns to the back cabinet, the cabinet
 const Bc=K.bar;box(Bc.d0+.05,Bc.d1,-Bc.a,Bc.a,floor,floor+Bc.h-.06,WOOD,'inner',true);box(Bc.d0,Bc.d1+.05,-Bc.a-.05,Bc.a+.05,floor+Bc.h-.06,floor+Bc.h,TOP,'inner',true);
 for(const sg of [-1,1])box(Bc.d1+.05,bw-.02,sg*Bc.a-.1,sg*Bc.a+.1,floor,floor+Bc.h-.03,WOOD,'inner',true);
 box(Bc.cab,bw-.02,-Bc.a+.1,Bc.a-.1,floor,floor+.9,WOOD,'inner',true);
 // two high tables (the island's table colours: cream top, green post)
 for(const [a,d] of K.tables){box(d-.4,d+.4,a-.4,a+.4,floor+1.02,floor+1.07,TABLE_TOP,'inner',true);box(d-.05,d+.05,a-.05,a+.05,floor+.04,floor+1.02,TABLE_LEG,'inner',true);box(d-.25,d+.25,a-.25,a+.25,floor,floor+.04,TABLE_LEG,'inner',true);}
 return out;
 /** "VIP" in gold strokes on the door header's outer face (reads left to right from the aisle outside that door). */
 function vip(sg:number){const fa=sg*(K.a+Dp.post/2),a0=fa,a1=fa+sg*.04,h0=floor+Dp.h+.14,h1=h0+.42,mid=(front+.2+aisleBack)/2,dir=sg;/* a viewer outside the +a door looks -a (world -z): their right is +d; outside the -a door, -d */
  const at=(u:number)=>mid+dir*u,w=.06,sq=(u0:number,u1:number,v0:number,v1:number)=>box(Math.min(at(u0),at(u1)),Math.max(at(u0),at(u1)),Math.min(a0,a1),Math.max(a0,a1),v0,v1,GOLD,'inner',true);
  const fc=(fa+a1)/2;beam(at(-.62),fc,h1,at(-.45),fc,h0,w,GOLD);beam(at(-.45),fc,h0,at(-.28),fc,h1,w,GOLD);// V
  sq(-.12,-.04,h0,h1);// I
  sq(.12,.2,h0,h1);sq(.2,.46,h1-.07,h1);sq(.2,.46,(h0+h1)/2-.03,(h0+h1)/2+.04);sq(.4,.48,(h0+h1)/2,h1-.07);}// P
}

/** The armchairs as seats of the island's sit system (world; y = the terrace floor, facing the pitch). Cached per layout. */
let seatCache:{P:unknown;seats:Seat[]}|null=null;
export function s2SkyboxSeats():Seat[]{const P=s2Params();if(seatCache&&seatCache.P===P)return seatCache.seats;const {s,floor}=skyFrame(),seats:Seat[]=[],yaw=Math.atan2(-s.out,0);
 for(const [r,d] of K.rows.entries())for(const [gi,g] of skyGroups().entries())for(const [k,a] of g.chairs.entries()){const p=s2World(s,d,a,floor);seats.push({id:`sky:${r}:${gi*K.perGroup+k}`,stand:'east',row:r,x:p.x,z:p.z,y:p.y,yaw});}
 seatCache={P,seats};return seats;}
/** The nearest free skybox seat for a player at (x, z) standing at world height `height` (on the terrace floor), or null. stadiumSeats.ts
 *  nearestSeat answers with this while the new bowl is on (the old bowl's seat grid is not offered): the local Sit prompt AND the friends'
 *  seated poses (stadiumSeatShare seatAt, reach 0.35 m). A box test first: nothing to do away from the skybox. */
export function s2SkyboxSeat(x:number,z:number,height:number,occupied?:ReadonlySet<string>,reach=2.1):Seat|null{
 const {s,floor}=skyFrame(),P=s2Params(),c=P.centre,d=(s.axis==='x'?x-c.x:z-c.z)*s.out,a=s.axis==='x'?z-c.z:x-c.x;
 if(d<K.rows[0]-reach||d>K.rows[K.rows.length-1]+reach||Math.abs(a)>K.a||Math.abs(height-(P.baseY+floor))>.3)return null;
 let best:Seat|null=null,bd=reach;for(const q of s2SkyboxSeats()){if(occupied?.has(q.id))continue;const m=Math.hypot(q.x-x,q.z-z);if(m<bd){bd=m;best=q;}}
 return best;}
/** The skybox's zone (world): on the terrace (d from the aisle's front to the back wall, |a| <= the doors, at the terrace floor). For the
 *  camera branch (stadium2-interior: a STAND zone; seated = the sit system's own camera) and the inside rules (flying). */
export function inS2Skybox(x:number,z:number,y:number){const {s,floor,front}=skyFrame(),P=s2Params(),c=P.centre,d=(s.axis==='x'?x-c.x:z-c.z)*s.out,a=s.axis==='x'?z-c.z:x-c.x;
 return d>=front&&d<=K.back&&Math.abs(a)<=K.a&&Math.abs(y-(P.baseY+floor))<1.5;}
/** cast.ts hook: the host's standing spot behind the bar (world, with its floor and the east stand's facing). */
export function s2SkyboxSpots(){const {s,floor}=skyFrame(),p=s2World(s,K.host.d,K.host.a,floor);return [{npc:K.host.npc,x:p.x,z:p.z,floor:p.y}];}
