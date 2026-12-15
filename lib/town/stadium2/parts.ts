// Stadium 2 (stadium-S1): every visible piece and every collider, generated from layout.ts (one source: build rule 8, "collision ...
// generated from the same data as the visuals"). Pure (no three.js): mount.ts turns the pieces into a few merged meshes, the tests read
// the colliders and the boxes. World coordinates throughout (layout.ts adds the ground height, once).
import {s2CornerParts__steps,s2CornerColliders} from './corners';
import {S2C,S2C_WALK,S2C_DRESS} from './palette';// merge-b: the walk-in floor + wall roles on the passages / hall stair foot
import {concourseBayCuts,CONCOURSE_BAY} from './concourseData';// stadium-concourse: the machines' bay
import {s2SkyboxParts,s2SkyboxCut,s2SkyboxRow,S2_VIP_PARAPET} from './skybox';
import {s2StandsParts__steps,s2StandCards__steps,s2RooftopParts__steps,s2Drain} from './standsParts';
import {CONCOURSE_Q} from './concourseData';// POLISH2 P2: the quarter colours (wing-wall bands)
import {s2Params,sideDepths,lowerRowTop,upperRowTop,worldBox,s2World,spans,s2Gates,s2Stores,s2Facade,s2Forecourt,s2Platform,outYaw,deckFrame,deckBenchD,rimStair,s2Corners,inCornerCorridor,cornerAxis,cornerXZ,cornerDU,S2_TUNNEL,wingTop,s2RoofMasts,S2_ROOF_MAST,standAisles,type S2Side,type WBox,type SideId} from './layout';

/** Which mesh a piece joins (stadiumView, F1): 'outer' (the shell seen from outside: outer blocks, perimeter, gates, facade, store fronts,
 *  forecourt; drawn whenever the region is), 'inner' (the bowl: lower decks, concourse slab, lower crowd; drawn INSIDE / from the air /
 *  near a gate) or a side's tall mesh (upper deck, outer block above
 *  the concourse, roof: hidden while it would block the game camera). `far`: drawn near only (crowd cards, trusses). */
export type Group='outer'|'inner'|SideId;
export type BoxPart={kind:'box';group:Group;far:boolean;box:WBox;c:string;id?:string};
export type BeamPart={kind:'beam';group:Group;far:boolean;a:[number,number,number];b:[number,number,number];t:number;c:string};
export type CardPart={kind:'card';group:Group;far:boolean;x:number;y:number;z:number;w:number;h:number;yaw:number;c:string};
/** A label quad on the sign atlas (one material, one draw): text = the atlas cell. */
export type LabelPart={kind:'label';text:string;x:number;y:number;z:number;w:number;h:number;yaw:number};
/** stadium-shape: raw triangles (the corners' swept profiles: only the faces that can be seen) and an oriented box (yaw about y). */
export type MeshPart={kind:'mesh';group:Group;far:boolean;pos:number[];c:string;id?:string};
export type OBoxPart={kind:'obox';group:Group;far:boolean;x:number;z:number;yaw:number;w:number;d:number;y0:number;y1:number;c:string;id?:string};
export type Part=BoxPart|BeamPart|CardPart|MeshPart|OBoxPart;
/** Triangles a piece becomes in mount.ts (box / beam / oriented box 12, card 2, mesh its own). */
export const partTris=(p:Part)=>p.kind==='card'?2:p.kind==='mesh'?p.pos.length/9:12;
export type Collider={x:number;z:number;w:number;d:number;id:string};

const SEAT=['#d8cfbd','#cec4af'],SOFFIT_LIT='#ede6d6',LAMP='#fffbe8',/* stadium-open: palette roles lit / lamp */CONCRETE='#d9d1bf',CONCRETE_D='#bdb39d',STEEL='#e9e4d6',FRAME='#244d49',SHUTTER='#a59c8b',SHUTTER_D='#8d8474',
 PAVING='#cfc3a8',STEP_TOP='#cfc3a8',STEP_RISE='#a89d86',PLATFORM='#b9ad8f',STORE_SIGN='#f4efe2',PARTNER='#efe7d2',CROWD=['#d6453d','#2f6fb5','#f2c230','#2f9a5a','#f4f1e6','#7a4fa0','#e98a3a','#3a3a3a'];
/** stadium-shape: the big screen on the south rim (= stadiumSeats.ts SCREEN: z = `d`, its frame `lift` m over the rim; legs at +-`legs`).
 *  night-n4: and its twin on the north rim (z = -`d`), both facing the pitch; lift 1.3 (was .8: the frame's foot sat 2.7 m BELOW the rim
 *  since stadium-open raised it, so the parapet hid the score's bottom from the stands; now the frame clears the 1 m parapet). */
export const S2_SCREEN={d:83,lift:1.33,legs:7} as const;
/** POLISH2 P2 (audit E2: "the boards round the pitch are plain near-black strips"; the MLS GO name + mark are approved): sponsor-style
 *  panels on the pitch-side boards' faces, east + west only, every 12 m (8 a side, all on a board: stadiumSeats.ts stadiumSponsorLayout's
 *  side boards, local x +-35.5, z -48.5..-26.5 / -23.5..-1.5 / 1.5..23.5 / 26.5..48.5, 0.92 m tall), 3 cm proud toward the pitch. World;
 *  mount.ts buildLabels draws each as the label atlas's band-mark cell (0 textures, +2 triangles a panel on the label mesh). */
export function s2BoardMarks(){const P=s2Params(),C=P.centre,out:{x:number;y:number;z:number;w:number;yaw:number}[]=[];
 for(const sx of [-1,1])for(const z of [-42,-30,-18,-6,6,18,30,42])out.push({x:C.x+sx*(35.5-.03),y:P.baseY+.46,z:C.z+z,w:1.45,yaw:-sx*Math.PI/2});
 /* round3-merge (owner picture 2 (d): the near-side boards at the ends were bare): the north + south end boards (stadiumSponsorLayout: local z
    +-54, four 14 m boards centred x -22.5 / -7.5 / 7.5 / 22.5) take the same marks, one per board, 3 cm proud toward the pitch */
 for(const sz of [-1,1])for(const x of [-22.5,-7.5,7.5,22.5])out.push({x:C.x+x,y:P.baseY+.46,z:C.z+sz*(54-.03),w:1.45,yaw:sz>0?Math.PI:0});
 // night-n4 (owner Dec 12: "on the back / outside have the MLS GO logo"): the two big screens' OUTWARD backs carry the mark, S2_SCREEN_LOGO
 // m wide, centred on the frame's dark back (stadiumWorld.ts, ink #1d2b33), 3 cm proud, facing away from the pitch (rotations: never
 // mirrored). Same label mesh (+4 triangles, 0 draws / textures; glows with the labels at night, night.ts S2N.label). mount.ts deals the
 // cells green, blue, green, yellow ... in list order: the backs go in at 0 and 2 so both are the green (lead) mark.
 if(S2_SCREEN_BACK_ATLAS){const backs=s2ScreenBacks();out.splice(0,0,backs[0]);out.splice(2,0,backs[1]);}/* round3-R2: the backs' mark moved to pitchLogo.ts (the MLS GO art, no green box, 2.3 cm a texel) */
 return out;}
/** night-n4: the logo on each screen's back (world): south first (faces +z), then north (faces -z). */
/** round3-R2 (owner: "remove the green background behind the logo. also the logo is blurry"): false = the screen backs carry the MLS GO
 *  art from pitchLogo.ts s2PitchLogoAndBacks (mount.ts calls it once: ROUND3-R2.md) instead of the 113 px atlas cell on its band ground.
 *  Land together with that call (true = the old atlas mark). */
export const S2_SCREEN_BACK_ATLAS:boolean=false;
export const S2_SCREEN_LOGO=15;/* night-merge: x1.25 with the screen */
/** round3-R2 (ROUND3-SPEC R2.6; R-03: half the mark hidden behind the rim parapet from the ground): the mark's LOWER edge stands at least
 *  this many m over the rim (its centre is raised until it does; same atlas cell, +0 triangles). The mark's aspect = its label cell
 *  (mount.ts mark(): MW 113 x MH 62 px). */
export const S2_SCREEN_LOGO_FOOT=6,S2_SCREEN_LOGO_ASPECT=113/62;
/** round3-R2 (ROUND3-SPEC R2.2; E-05 / A-08 / R-15: the 8 bank backs read as black slabs on the roof line): the frame slab's BACK face in
 *  the wall colour (the lens side keeps its dark frame, the struts stay dark). One line back to '#53605f' = the old look. */
const S2_BANK_BACK:string=S2C.wall;
/** week-W3: the bank back's light border (m) and its inset panel's colour (the ink's soft tone: a dark panel framed in the wall colour) */
export const S2_BANK_FRAME=.42,S2_BANK_PANEL:string=S2C.inkSoft;
/** week-W3: the lamp banks' struts (foot on the rim -> head under the grid) as the last s2Parts() laid them (tests/stadium2-screens.cjs) */
let BANK_STRUTS:{a:[number,number,number];b:[number,number,number]}[]=[];
export function s2BankStruts(){return BANK_STRUTS;}
export function s2ScreenBacks(){const P=s2Params(),C=P.centre,sc=S2_SCREEN,y=P.baseY+P.outer.top+Math.max(sc.lift+S2_SCREEN_FRAME_H/2,S2_SCREEN_LOGO_FOOT+S2_SCREEN_LOGO/S2_SCREEN_LOGO_ASPECT/2);
 return [1,-1].map(sg=>({x:C.x,y,z:C.z+sg*(sc.d+.25+.03),w:S2_SCREEN_LOGO,yaw:sg>0?0:Math.PI}));}
/** the screen frame's height (stadiumWorld.ts: SCREEN.h + 1 = 13.15; its foot stands `lift` m over the rim on the legs) */
const S2_SCREEN_FRAME_H=16.19;/* night-merge: +25 % (stadium2Land.ts s2Screen) */
/** Deterministic 0..1 (the crowd fill, never Math.random: the build is reproducible). */
const hash=(i:number)=>{let h=Math.imul(i^0x9e3779b9,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return (h>>>0)/4294967296;};

/** stadium-fix5: the island crowd's seat table with the switch on (stadiumSeats.ts STANDS / spanSeats / standWorld, stadiumCrowd.ts
 *  crowdSeats key: copied, not imported, so this lazy chunk does not pull those first-load modules' exports across; tests/stadium2-pitch.cjs
 *  checks it seat for seat against crowdSeats()). Returns the seats the crowd never fills that carry a card. */
export const S2_CROWD_TABLE={rows:14,pitch:.6,aisle:2.2,seatDepth:.8,maxFill:.5,cardShare:.62,stands:[
 {id:'west',axis:'x',out:-1,inner:40,from:-56,to:56,aisles:[-39,-13,13,39],gap:[-5,5]},{id:'east',axis:'x',out:1,inner:40,from:-56,to:56,aisles:[-39,-21,21,39],gap:[-6,6]},
 {id:'north',axis:'z',out:-1,inner:57.5,from:-38,to:38,aisles:[-22,0,22],gap:null},{id:'south',axis:'z',out:1,inner:57.5,from:-38,to:38,aisles:[-22,0,22],gap:null}]} as const;
/** stadium-shape3: (x, z) in a corner vomitory's trench (its corridor, near that corner): the rows up to vomCeil are cut there. */
export function inCornerTrench(x:number,z:number,m=0){const P=s2Params(),C=P.centre;return s2Corners().some(q=>inCornerCorridor(q,x,z,P.corner.vomHalf+m)&&(x-C.x-q.sx*38)*q.sx>-12&&(z-C.z-q.sz*56)*q.sz>-12);}
/** The lower straight rows' card rule (the island crowd's seat table: a seat its fans never fill; not the first / last seat of a run):
 *  si = S2_CROWD_TABLE.stands index, i = row, sa = seat centre along, reach = the stand's half length. stadium-stands: shared with the seat table. */
export function lowerCardAt(si:number,i:number,sa:number,reach:number){const Q=S2_CROWD_TABLE,h3=(a:number,b:number,c:number)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v);};
 const w=.45+.4*(1-Math.abs(sa)/reach)+.15*(1-i/Q.rows);return !(h3(si,i,sa)/w<Q.maxFill||h3(sa+3.1,i+5,si+17)>=Q.cardShare);}
export function s2LowerCards(){return s2Drain(s2LowerCards__steps());}
/** w2b: the same list as a generator (yields per stand; the forEach became a for-of over entries(): same order, same values). */
export function* s2LowerCards__steps(){const P=s2Params(),Q=S2_CROWD_TABLE,out:{x:number;y:number;z:number;yaw:number;pick:number;sa:number;row:number;stand:string}[]=[];
 const h3=(a:number,b:number,c:number)=>{const v=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return v-Math.floor(v);};
 for(const [si,st] of Q.stands.entries()){yield;const reach=Math.max(Math.abs(st.from),Math.abs(st.to)),cuts:[number,number][]=st.aisles.map(a=>[a-Q.aisle/2,a+Q.aisle/2]);if(st.gap)cuts.push([st.gap[0],st.gap[1]]);cuts.sort((p,q)=>p[0]-q[0]);
  const seats:[number,number][]=[];let at:number=st.from;for(const [a,b] of cuts){if(a>at)seats.push([at,a]);at=Math.max(at,b);}if(st.to>at)seats.push([at,st.to]);
  const inward=st.axis==='x'?(st.out>0?-Math.PI/2:Math.PI/2):(st.out>0?Math.PI:0);
  for(const [a0,a1] of seats){const n=Math.max(0,Math.floor((a1-a0)/Q.pitch)),start=(a0+a1)/2-(n-1)*Q.pitch/2;
   for(let k=1;k<n-1;k++){const sa=start+k*Q.pitch;for(let i=0;i<Q.rows;i++){
    if(!lowerCardAt(si,i,sa,reach))continue;const d=st.inner+i+Q.seatDepth-.04,wx=st.axis==='x'?P.centre.x+d*st.out:P.centre.x+sa,wz=st.axis==='x'?P.centre.z+sa:P.centre.z+d*st.out;
    if(lowerRowTop(i)<=P.corner.vomCeil+1e-6&&inCornerTrench(wx,wz,S2_TUNNEL.wing+.5))continue;/* POLISH2 P2 (VERIFY #10): 0.5 m clear of the wing wall's outer face (was .3) */
    {const s=P.sides.find(q=>q.id===st.id);if(s&&s.passages.some(m=>Math.abs(sa-m.a)<m.half+S2_TUNNEL.wing+.5))continue;}/* POLISH2 P2: none on / against a passage's wing wall (the west table's gap is +-5 = the passage itself) *//* stadium-corners: + the wing wall *//* stadium-shape3: none in a corner vomitory's trench */
    out.push({x:wx,y:P.baseY+lowerRowTop(i)+.36,z:wz,yaw:inward,pick:h3(sa,i+9,si+29),sa,row:i,stand:st.id});}}}}
 return out;}

/** stadium-shape3 / shape4: the a ranges of a straight stand's lower row (d0..d1) cut by a corner passage (sampled every 5 cm from the end:
 *  the row stops where the passage's corridor first touches any of its front, middle or back line). */
export function rowCornerCut(s:S2Side,d0:number,d1:number):[number,number][]{const P=s2Params(),out:[number,number][]=[],C=P.centre;
 for(const sg of [-1,1] as const){let am:number|null=null;for(let a=s.span;a>=s.span-14;a-=.05){const hit=[d0,(d0+d1)/2,d1].some(d=>{const p=s2World(s,d,sg*a,0);
   return s2Corners().some(q=>inCornerCorridor(q,p.x,p.z,P.corner.vomHalf)&&(p.x-C.x-q.sx*38)*q.sx>-14&&(p.z-C.z-q.sz*56)*q.sz>-14);});if(hit)am=a;}
  if(am!==null)out.push(sg>0?[am-.05,s.span]:[-s.span,-am+.05]);}return out;}
/** stadium-corners: where a straight stand's lower row (d0..d1) meets a corner trench's straight side line (the corridor's near edge, layout
 *  cornerAxis +- vomHalf): per cut end `e` (the stand's end sign), the line's a at the row's front (aF) and back (aB). Exact (a line). */
export function rowTrenchEnds(s:S2Side,d0:number,d1:number):{e:1|-1;aF:number;aB:number}[]{const P=s2Params(),half=P.corner.vomHalf,out:{e:1|-1;aF:number;aB:number}[]=[];
 for(const q of s2Corners()){const A=cornerAxis(q),pe=s2World(s,s.inner,s.span,0),me=s2World(s,s.inner,-s.span,0),C=cornerXZ(q,.5,...cornerDU(q,0));
  const e:1|-1=Math.hypot(pe.x-C.x,pe.z-C.z)<Math.hypot(me.x-C.x,me.z-C.z)?1:-1;if(Math.min(Math.hypot(pe.x-C.x,pe.z-C.z),Math.hypot(me.x-C.x,me.z-C.z))>8)continue;
  const oAt=(d:number,a:number)=>{const p=s2World(s,d,a,0);return (p.x-A.x)*A.tx+(p.z-A.z)*A.tz;};
  const at=(d:number)=>{const o0=oAt(d,0),k=oAt(d,1)-o0;if(Math.abs(k)<1e-9)return e*s.span;const r=[(half-o0)/k,(-half-o0)/k];const v=e>0?Math.min(...r):Math.max(...r);return Math.max(-s.span,Math.min(s.span,v));};
  const aF=at(d0),aB=at(d1);if(e>0?Math.min(aF,aB)>=s.span-1e-6:Math.max(aF,aB)<=-s.span+1e-6)continue;out.push({e,aF,aB});}
 return out;}
const isDeck=(s:S2Side)=>s2Params().decks.sides.includes(s.id);
/** stadium-decks: the walking route's pieces (layout.ts deckFrame / s2Decks: the same numbers as the walk data), all in 'inner' (drawn with
 *  the bowl: inside / air / near a gate; never dropped by the camera: the floor a player stands on stays drawn while the side's tall mesh
 *  above is hidden), vertex colours on the shared paint. Counted on their own (layout `decks.budget`, tests/stadium2-walk.cjs). */
export function s2DeckParts():Part[]{const P=s2Params(),K=P.decks,out:Part[]=[],TREAD=['#d6ccb6','#c9bea6'],RAIL='#53605f';
 const box=(b:WBox,c:string,far=false)=>{if(b.w>1e-3&&b.d>1e-3&&b.y1-b.y0>1e-3)out.push({kind:'box',group:'inner',far,box:b,c,id:'deck'});};
 const beam=(s:S2Side,d0:number,a0:number,h0:number,d1:number,a1:number,h1:number,t=.08)=>{const p=s2World(s,d0,a0,h0),q=s2World(s,d1,a1,h1);out.push({kind:'beam',group:'inner',far:false,a:[p.x,p.y,p.z],b:[q.x,q.y,q.z],t,c:RAIL});};
 const face=(s:S2Side,c:string,q:[number,number,number][],n:[number,number,number],id='stair')=>{const w=q.map(([d,a,h])=>s2World(s,d,a,h)),o=s2World(s,1,0,0),z=s2World(s,0,0,0),al=s2World(s,0,1,0);
  const want=[(o.x-z.x)*n[0]+(al.x-z.x)*n[1],n[2],(o.z-z.z)*n[0]+(al.z-z.z)*n[1]],e1=[w[1].x-w[0].x,w[1].y-w[0].y,w[1].z-w[0].z],e2=[w[2].x-w[0].x,w[2].y-w[0].y,w[2].z-w[0].z];
  const nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],ord=nn[0]*want[0]+nn[1]*want[1]+nn[2]*want[2]>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2],pos:number[]=[];
  for(const i of ord)pos.push(w[i].x,w[i].y,w[i].z);out.push({kind:'mesh',group:'inner',far:false,c,pos,id});};
 /** week-W5 (pays the mid concourse's tactics boards): a handrail POST as a capless 4-sided tube in the side frame (8 triangles; the
  *  12-triangle box's foot cap stands on the coping / landing and its head cap is inside the rail beam: never seen) */
 /** week-W5: a box in the side frame drawn as only the faces that can be seen (`keep`: d0 / d1 / a0 / a1 / top / bottom); a 'box' part is
  *  12 triangles whatever is buried */
 const sides=(s:S2Side,d0:number,d1:number,a0:number,a1:number,h0:number,h1:number,c:string,keep:readonly ('d0'|'d1'|'a0'|'a1'|'top'|'bottom')[])=>{
  if(keep.includes('d0'))face(s,c,[[d0,a0,h0],[d0,a1,h0],[d0,a1,h1],[d0,a0,h1]],[-1,0,0],'deck');if(keep.includes('d1'))face(s,c,[[d1,a0,h0],[d1,a1,h0],[d1,a1,h1],[d1,a0,h1]],[1,0,0],'deck');
  if(keep.includes('a0'))face(s,c,[[d0,a0,h0],[d1,a0,h0],[d1,a0,h1],[d0,a0,h1]],[0,-1,0],'deck');if(keep.includes('a1'))face(s,c,[[d0,a1,h0],[d1,a1,h0],[d1,a1,h1],[d0,a1,h1]],[0,1,0],'deck');
  if(keep.includes('top'))face(s,c,[[d0,a0,h1],[d1,a0,h1],[d1,a1,h1],[d0,a1,h1]],[0,0,1],'deck');if(keep.includes('bottom'))face(s,c,[[d0,a0,h0],[d1,a0,h0],[d1,a1,h0],[d0,a1,h0]],[0,0,-1],'deck');};
 const post=(s:S2Side,d:number,a:number,h0:number,h1:number,t=.06)=>{const r=t/2;
  face(s,RAIL,[[d-r,a-r,h0],[d-r,a+r,h0],[d-r,a+r,h1],[d-r,a-r,h1]],[-1,0,0],'stair-post');face(s,RAIL,[[d+r,a-r,h0],[d+r,a+r,h0],[d+r,a+r,h1],[d+r,a-r,h1]],[1,0,0],'stair-post');
  face(s,RAIL,[[d-r,a-r,h0],[d+r,a-r,h0],[d+r,a-r,h1],[d-r,a-r,h1]],[0,-1,0],'stair-post');face(s,RAIL,[[d-r,a+r,h0],[d+r,a+r,h0],[d+r,a+r,h1],[d-r,a+r,h1]],[0,1,0],'stair-post');};
 /** a stair's STRINGER along a (d from dIn..dOut: the side wall), from the first tread's nosing at `af` to the top `at`: its top = the nosing
  *  line + lip; bottom `base`; `tread` signed (the run's direction); `outSide` = which d face is the visible outside (+1: dOut... both drawn) */
 const stringer=(s:S2Side,dA:number,dB:number,af:number,at:number,rise:number,topH:number,tread:number,base:number,dir:number,toFloor:boolean,kind:string)=>{
  const lip=.15,h0=base+rise+lip,h1=topH+lip,aL=at-tread,dm=(dA+dB)/2,id='stair-'+kind+'-side';void toFloor;af=af-dir*.03;/* 3 cm before the first riser: its end face is not in the riser's plane */
  for(const [d,nd] of [[dA,-1],[dB,1]] as const)face(s,CONCRETE_D,[[d,af,base],[d,aL,base],[d,aL,h1],[d,af,h0]],[nd,0,0],id),face(s,CONCRETE_D,[[d,aL,base],[d,at,base],[d,at,h1],[d,aL,h1]],[nd,0,0],id);
  face(s,'#efe9dc',[[dA,af,h0],[dB,af,h0],[dB,aL,h1],[dA,aL,h1]],[0,0,1],id+'-cap');face(s,'#efe9dc',[[dA,aL,h1],[dB,aL,h1],[dB,at,h1],[dA,at,h1]],[0,0,1],id+'-cap');
  face(s,CONCRETE_D,[[dA,af,base],[dB,af,base],[dB,af,h0],[dA,af,h0]],[0,-dir,0],id);
  // the handrail on posts: posts every <= 3 m from the foot to the top (end posts at both), the rail .9 m over the coping
  const len=Math.abs(at-af),n=Math.max(2,Math.ceil(len/3)+1),rail=.9,hAt=(a:number)=>a*dir<=aL*dir?h0+(h1-h0)*(a-af)/(aL-af):h1;
  for(let k=0;k<n;k++){const a=af+(at-af)*(k===0?.04:k===n-1?.98:k/(n-1));post(s,dm,a,hAt(a),hAt(a)+rail);}
  /* night-C: the rail starts ON the posts' line (was h0+rail at 4 % up the flight: up to ~15 cm under the first post heads, so every capless
     post head stood above the rail and showed its open top: hall stairs + vom flights) */
  beam(s,dm,af+(at-af)*.04,hAt(af+(at-af)*.04)+rail,dm,aL,h1+rail);if(Math.abs(at-aL)>.5)beam(s,dm,aL,h1+rail,dm,at-(at-af)*.02,h1+rail);};
 for(const s of P.sides){if(!isDeck(s))continue;const F=deckFrame(s),{D,mid,aisleH}=F,S=F.stair,St=K.stair,R=K.rail;
  // ground -> mid stair: paved flat, solid treads (no void under them), the landing, a handrail along the open side
  /* stadium-corners (owner Dec 12, report 3: the hall stair "unfinished": no side walls, vertical stripes under the flight, a handrail of
     two floating lines with no posts, a sliver on the floor at the foot): every stair is a finished BODY: a solid STRINGER on each open side
     (the wall role, a cream coping `lip` over the nosing line), one handrail on posts (every <= `postGap` m + an end post each end), and a
     foot that is a flat face (no 6 cm box edge). Treads and landing are unchanged (the walk / collider data are the same numbers). */
  if(F.stairs){face(s,S2C_WALK.floor/* merge-b: the pale PAVING strip at the hall stair's foot is the ring's floor role */,[[S.d0,S.a0,.06],[S.d1,S.a0,.06],[S.d1,S.t0,.06],[S.d0,S.t0,.06]],[0,0,1]);
  /* the treads as faces (top + riser): their sides are behind the stringer / the outer block, their bottoms on the floor, their backs inside
     the next tread (a box per tread was 12 triangles, 8 of them never seen: they pay for the stringers and posts) */
  for(let k=1;k<=S.n;k++){const p0=S.t0+(k-1)*St.tread,p1=S.t0+k*St.tread;face(s,TREAD[k%2],[[S.d0,p0,St.rise*k],[S.d1,p0,St.rise*k],[S.d1,p1,St.rise*k],[S.d0,p1,St.rise*k]],[0,0,1],'deck');face(s,TREAD[k%2],[[S.d0,p0,St.rise*(k-1)],[S.d1,p0,St.rise*(k-1)],[S.d1,p0,St.rise*k],[S.d0,p0,St.rise*k]],[0,-1,0],'deck');}
  sides(s,S.d0,S.d1,S.t1,S.a1,0,mid,PAVING,['top','d0']);/* week-W5: the hall stair's landing block: its foot on the ring floor, its far side + end in the stair well's walls, its flight end inside the closed void under the treads: only the landing top + the face seen through the ring's slot */
  stringer(s,S.d0-R.t,S.d0+.02/* ROUND4-Q2 (R1): its stair-side face lay in the mid slab's end plane (d 64): 2 cm proud */,S.t0,S.t1,St.rise,mid,St.tread,0,1,true,'hall');}
  // mid concourse: a parapet on the pitch side (the slab itself is the floor)
  const pa=s.span-.05;for(const [p0,p1] of spans(-pa,pa,standAisles(s).lower)){sides(s,D.lowerBack-.1,D.lowerBack+R.t,p0,p1,mid-.55,mid+R.h-.1,CONCRETE_D,['d0','d1','a0','a1']);/* week-W5: its foot is under the mid floor, its top under the accent cap (wider, on it) */box(worldBox(s,D.lowerBack-.14,D.lowerBack+R.t+.04,p0,p1,mid+R.h-.1,mid+R.h),s.accent);}/* stadium-stands: open at the lower aisles' heads */
  // upper cross aisle (replaces rows 0-1)
  box(worldBox(s,D.upperFront,F.aisleBack,-s.span,s.span,P.upper.soffit,aisleH),PAVING);
  // vomitories (stadium-shape4: along the concourse against the parapet): solid treads, the landing slab bridging to the aisle (filled
  // down to the concourse over the stair's own strip), handrails on both sides and across the landing's end
  for(const v of F.voms){for(let k=1;k<=K.vom.treads;k++){const [p,q]=v.tread(k),h=mid+F.vomRise*k,fa=v.dir>0?p:q;face(s,TREAD[0],[[v.d0,p,h],[v.d1,p,h],[v.d1,q,h],[v.d0,q,h]],[0,0,1],'deck');face(s,TREAD[1],[[v.d0,fa,h-F.vomRise],[v.d1,fa,h-F.vomRise],[v.d1,fa,h],[v.d0,fa,h]],[0,-v.dir,0],'deck');}/* ROUND4-Q2 (sweep stair-40 / 111: alternating tread tones flickered as thin stripes from afar): one tread tone, the riser the darker one *//* stadium-corners: faces (the stringers close the sides) */
   box(worldBox(s,F.aisleBack,v.d1,v.la0,v.la1,aisleH-.5,aisleH),PAVING);sides(s,v.d0,v.d1,v.la0,v.la1,mid,aisleH-.5,CONCRETE_D,['d0','d1',v.dir>0?'a1':'a0']);/* week-W5: the core under the landing: its foot on the mid floor, its top under the landing slab, its end at the top tread inside the closed void under the flight (stringers + treads + first riser): never seen */
   /* stadium-corners: both sides are open: a stringer each side (3 cm proud of the treads' ends), the rail on posts on both; the landing keeps
      its end rails */
   stringer(s,v.d0-.03,v.d0+.12,v.af,v.at,F.vomRise,aisleH,K.vom.tread*v.dir,mid,v.dir,false,'vom');stringer(s,v.d1-.12,v.d1+.03,v.af,v.at,F.vomRise,aisleH,K.vom.tread*v.dir,mid,v.dir,false,'vom');
   beam(s,v.d1-.06,v.at,aisleH+1,v.d1-.06,v.ae,aisleH+1);beam(s,F.aisleBack+.1,v.ae-v.dir*.06,aisleH+1,v.d1,v.ae-v.dir*.06,aisleH+1);beam(s,F.aisleBack+.1,v.at+v.dir*.06,aisleH+1,v.d0,v.at+v.dir*.06,aisleH+1);
   for(const a of [v.ae-v.dir*.06])for(const d of [F.aisleBack+.1,v.d1-.06])post(s,d,a,aisleH,aisleH+1);}
  /* stadium-corners: the RIM STAIR's body (its steps stay in s2Parts): a stringer each side (outside the steps, where its side rails'
     colliders are: R.t), from the soffit under its slot to the nosing line + lip, a cream coping, a handrail on posts both sides */
  if(F.stairs){const RS=rimStair(s),lip=.15,rail=.9,geo=RS.steps,last=geo[geo.length-1],line:[number,number][]=[];
   const dMax=sideDepths(s).outerStart-.17;/* stop short of the rim's inner parapet (its box ends at the stair's sides) */for(const st of geo)if(st.d0<dMax)line.push([st.d0,st.h]);{const [pd,ph]=line[line.length-1],nd=Math.min(last.d1,dMax),nh=last.d1>dMax?ph+(P.outer.top-ph)*(nd-pd)/(last.d1-pd):P.outer.top;line.push([nd,nh]);}
   /* the nosing line's corners only (the slot's uniform flight, the rows' half steps, the last row's thirds: 3 straight runs) */
   const kept=line.filter((p,k)=>k===0||k===line.length-1||Math.abs((p[1]-line[k-1][1])/(p[0]-line[k-1][0]||1e-9)-(line[k+1][1]-p[1])/(line[k+1][0]-p[0]||1e-9))>1e-3);
   const bot=P.upper.soffit,id='stair-rim-side';
   for(const [a,e] of [[RS.a0-R.t,-1],[RS.a1+R.t,1]] as const){const ai=e<0?RS.a0:RS.a1,am=(a+ai)/2;
    for(let k=0;k+1<kept.length;k++){const [da,ha]=kept[k],[db,hb]=kept[k+1];
     face(s,CONCRETE_D,[[da,a,bot],[db,a,bot],[db,a,hb+lip],[da,a,ha+lip]],[0,e,0],id);face(s,CONCRETE_D,[[da,ai,ha-.4],[db,ai,hb-.4],[db,ai,hb+lip],[da,ai,ha+lip]],[0,-e,0],id);
     face(s,'#efe9dc',[[da,a,ha+lip],[db,a,hb+lip],[db,ai,hb+lip],[da,ai,ha+lip]],[0,0,1],id+'-cap');
     beam(s,da+(k===0?.08:0),am,ha+lip+rail,db-(k+2===kept.length?.08:0),am,hb+lip+rail);}
    /* (no end face at the foot: row 3's riser and the aisle's slab stand in front of it there) */
    const len=kept[kept.length-1][0]-kept[0][0],n=Math.ceil(len/3)+1,hAt=(d:number)=>{for(let k=0;k+1<kept.length;k++)if(d<=kept[k+1][0]+1e-6)return kept[k][1]+(kept[k+1][1]-kept[k][1])*(d-kept[k][0])/(kept[k+1][0]-kept[k][0]);return kept[kept.length-1][1];};
    for(let k=0;k<n;k++){const d=kept[0][0]+.08+(len-.16)*k/(n-1),h=hAt(d)+lip;post(s,d,am,h,h+rail);}}}
  // hang-out spots: two island benches (world.ts benchParts' pieces and colours) side by side, facing the pitch
  for(const sp of K.spots){if(sp.side!==s.id)continue;const d0=deckBenchD(s);
   for(const ac of [sp.a-1,sp.a+1]){box(worldBox(s,d0+.03,d0+.68,ac-1,ac+1,mid+.52,mid+.64),'#a67d55',true);box(worldBox(s,d0+.56,d0+.65,ac-1,ac+1,mid+.685,mid+1.135),'#a67d55',true);
    for(const da of [-.75,.75])box(worldBox(s,d0+.1,d0+.6,ac+da-.065,ac+da+.065,mid+.02,mid+.52),'#385a4e',true);}}}
 return out;}

function sideCuts(s:S2Side){return s.passages.map(p=>[p.a-p.half,p.a+p.half] as const);}

export function s2Parts(opts:{platform?:boolean;lowerCards?:boolean}={}):{parts:Part[];labels:LabelPart[]}{return s2Drain(s2Parts__steps(opts));}
/** w2b (Dec 15): the same build as a generator: yields between sub-steps (per side, per corner and inside it, per stands block) so the deferred
 *  mount (mount.ts s2World) can run it in time-boxed slices; s2Parts drains it in one go (the bake, Node, a near start): identical output. */
export function* s2Parts__steps(opts:{platform?:boolean;lowerCards?:boolean}={}):Generator<void,{parts:Part[];labels:LabelPart[]},unknown>{
 const P=s2Params(),parts:Part[]=[],labels:LabelPart[]=[];let seq=0;
 const box=(group:Group,b:WBox,c:string,far=false,id?:string)=>{if(b.w>1e-3&&b.d>1e-3&&b.y1-b.y0>1e-3)parts.push({kind:'box',group,far,box:b,c,id});};
 /* stadium-shape (the corners' triangles are paid by the roofs and by drawing only what can be seen): the stands' rows are faces, not
    boxes: a quad in the side frame (d out, a along, local h) wound to face its normal (nd, na, nh in the side frame), merged per colour */
 const acc=new Map<string,{group:Group;c:string;pos:number[]}>();
 const sq=(s:S2Side,group:Group,c:string,q:[number,number,number][],n:[number,number,number])=>{const w=q.map(([d,a,h])=>s2World(s,d,a,h)),o=s2World(s,1,0,0),z=s2World(s,0,0,0),al=s2World(s,0,1,0);
  const want=[(o.x-z.x)*n[0]+(al.x-z.x)*n[1],n[2],(o.z-z.z)*n[0]+(al.z-z.z)*n[1]],e1=[w[1].x-w[0].x,w[1].y-w[0].y,w[1].z-w[0].z],e2=[w[2].x-w[0].x,w[2].y-w[0].y,w[2].z-w[0].z];
  const nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],ord=nn[0]*want[0]+nn[1]*want[1]+nn[2]*want[2]>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
  const k=group+'|'+c;let e=acc.get(k);if(!e){e={group,c,pos:[]};acc.set(k,e);}for(const i of ord)e.pos.push(w[i].x,w[i].y,w[i].z);};
 /** one row of a deck as faces: riser (d0, hp..h), tread (d0..d1 at h), the ends at a0 / a1 unless they meet the corner (|a| = span) */
 const row=(s:S2Side,group:Group,c:string,d0:number,d1:number,a0:number,a1:number,bot:number,hp:number,h:number,skip?:Set<number>)=>{
  sq(s,group,c,[[d0,a0,hp],[d0,a1,hp],[d0,a1,h],[d0,a0,h]],[-1,0,0]);sq(s,group,c,[[d0,a0,h],[d0,a1,h],[d1,a1,h],[d1,a0,h]],[0,0,1]);
  for(const [a,e] of [[a0,-1],[a1,1]] as const)if(Math.abs(Math.abs(a)-s.span)>1e-6&&!skip?.has(a))sq(s,group,c,[[d0,a,bot||.06],[d1,a,bot||.06],[d1,a,h],[d0,a,h]],[0,e,0]);};/* from the passage paving's top (6 cm) */
 for(const s of P.sides){const D=sideDepths(s),cuts=sideCuts(s),T=s.id as Group,inward=outYaw(s)+Math.PI;
  const run=spans(-s.span,s.span,cuts);
  // LOWER DECK (base): one stepped box per row and run, seat colours alternating; a crowd card on ~30% of the seats (drawn near only)
  /* stadium-shape3 (sibling camera job, Dec 11): the corner vomitories' trench (half P.corner.vomHalf, rows up to vomCeil) reaches past
     the corner into this stand's end rows near the pitch; their colliders were cut there but the rows were drawn across the walk. The
     cut rows now stop at the trench (the row's own end face closes them: a finished edge in the seat colour). */
  /* stadium-corners (owner Dec 12, report 1: "ragged raw wedges" beside the corner's trench): a cut row now ends EXACTLY on the trench's
     straight side line (its tread a trapezoid, its riser to the line), with no end face: the corner's WING WALL (corners.ts) stands on that
     line and closes it; fix9's stepped diagonal walls and per-row paving patches are gone (the trench floor is one piece in corners.ts) */
  for(let i=0;i<P.lower.rows;i++){const d0=s.inner+i*P.lower.rowDepth,d1=d0+P.lower.rowDepth,hp=i?lowerRowTop(i-1):0,h=lowerRowTop(i);
   const te=h<=P.corner.vomCeil+1e-6?rowTrenchEnds(s,d0,d1):[];
   const vc:[number,number][]=te.map(t=>t.e>0?[Math.min(t.aF,t.aB),s.span] as [number,number]:[-s.span,Math.max(t.aF,t.aB)] as [number,number]);
   for(const t of te){const am=t.e>0?Math.min(t.aF,t.aB):Math.max(t.aF,t.aB);
    if(Math.abs(t.aF-am)>1e-4)sq(s,'inner',SEAT[i%2],[[d0,am,hp],[d0,t.aF,hp],[d0,t.aF,h],[d0,am,h]],[-1,0,0]);
    sq(s,'inner',SEAT[i%2],[[d0,am,h],[d0,t.aF,h],[d1,t.aB,h],[d1,am,h]],[0,0,1]);}
   /* stadium-fix9 (owner C: "raw stepped stand ends"): every lower row closes its end at the corner seam (|a| = span) where it is not cut */
   for(const e of [-1,1] as const)if(!vc.some(([c0,c1])=>e<0?c0<=-s.span+1e-6:c1>=s.span-1e-6))sq(s,'inner',lowerRowTop(i)<=P.corner.vomCeil+1e-6?CONCRETE_D:SEAT[i%2],[[d0,e*s.span,.06],[d1,e*s.span,.06],[d1,e*s.span,lowerRowTop(i)],[d0,e*s.span,lowerRowTop(i)]],[0,e,0]);
   const cutEnds=new Set([...vc.map(([c0,c1])=>c0<=-s.span+1e-6?c1:c0),...cuts.flat()]);/* + the passages' cut edges: their wing walls close them */
   for(const [a0,a1] of vc.length?spans(-s.span,s.span,[...cuts,...vc].sort((x,y)=>x[0]-y[0])):run){row(s,'inner',SEAT[i%2],d0,d1,a0,a1,0,i?lowerRowTop(i-1):0,lowerRowTop(i),cutEnds);if(i===P.lower.rows-1)sq(s,'inner',SEAT[i%2],[[d1,a0,0],[d1,a1,0],[d1,a1,lowerRowTop(i)],[d1,a0,lowerRowTop(i)]],[1,0,0]);
    // S1b: the lower deck's crowd is the island's crowd blocks (stadiumCrowd.ts on the switched seat table); `lowerCards` keeps the cards
    if(opts.lowerCards)for(let a=a0+.6;a<a1-.3;a+=1.2){if(hash(++seq)>.3)continue;const p=s2World(s,d0+.45,a,lowerRowTop(i));
     parts.push({kind:'card',group:'inner',far:true,x:p.x,y:p.y+.36,z:p.z,w:.5,h:.72,yaw:inward,c:CROWD[Math.floor(hash(seq*7+3)*CROWD.length)]});}}}
  /* stadium-corners (owner Dec 12: the passages' pitch-side mouths finished like the corner tunnels'): a WING WALL each side of a passage
     through the lower deck (on the cut line, `wing` m into the rows, a clean slope `rail` m over the rake up to the mid slab), a cream
     coping; the rows' stepped end faces there are gone */
  for(const p of s.passages){const wg=S2_TUNNEL.wing,D=sideDepths(s),n=4,top=(d:number)=>Math.min(P.concourse.top,wingTop(d-s.inner));
   for(const e of [-1,1] as const){const a=p.a+e*p.half,aw=a+e*wg;
    for(let k=0;k<n;k++){const da=s.inner+(D.lowerBack-s.inner)*k/n,db=s.inner+(D.lowerBack-s.inner)*(k+1)/n,ha=top(da),hb=top(db);
     sq(s,'inner',S2C.wall/* merge-b: the passage face in the wall role */,[[da,a,0],[db,a,0],[db,a,hb],[da,a,ha]],[0,-e,0]);sq(s,'inner',CONCRETE_D,[[da,aw,0],[db,aw,0],[db,aw,hb],[da,aw,ha]],[0,e,0]);
     sq(s,'inner','#efe9dc',[[da,a,ha],[db,a,hb],[db,aw,hb],[da,aw,ha]],[0,0,1]);
     /* POLISH2 P2 (audit E1, VERIFY #3: the wing walls read as blank grey slopes from the rows and the pitch): a 0.5 m band in the
        quarter's colour under the coping on both faces (3 cm proud), so the slope reads as a capped, banded parapet (the ink dado at
        the foot is entrances.ts's skirting) */
     const qc=CONCOURSE_Q[s.id].paint,ai=a-e*.03,ao=aw+e*.03;sq(s,'inner',qc,[[da,ai,ha-.5],[db,ai,hb-.5],[db,ai,hb],[da,ai,ha]],[0,-e,0]);sq(s,'inner',qc,[[da,ao,ha-.5],[db,ao,hb-.5],[db,ao,hb],[da,ao,ha]],[0,e,0]);}
    const r0=lowerRowTop(0);sq(s,'inner',CONCRETE_D,[[s.inner,a,r0],[s.inner,aw,r0],[s.inner,aw,top(s.inner)],[s.inner,a,top(s.inner)]],[-1,0,0]);}}/* over row 0's riser (the same plane: not coplanar with it) */
  // MID CONCOURSE slab (base) over the ground concourse
  box('inner',worldBox(s,D.lowerBack,D.outerStart,-s.span,s.span,P.concourse.top-P.concourse.thick,P.concourse.top),CONCRETE);/* stadium-fix5 (REVIEW-DEC11 #6, the grey triangle in 08): the slab stopped 4 m short of the outer wall (concourseBack 60 < outerStart 64): the upper deck's dark soffit showed through the slot; it now reaches the wall */
  // OUTER BLOCK: ground floor (base) with the passages and the store recesses cut out; above the concourse (tall)
  const storeCuts=s.stores.map(st=>[Math.min(st.a0,st.a1),Math.max(st.a0,st.a1)] as const);
  const outerTop=P.concourse.top;
  const deck=isDeck(s),F=deck?deckFrame(s):null,FS=F&&F.stairs?F:null,stairCut=FS?[[FS.stair.a0,FS.stair.a1] as const]:[];/* stadium-decks: the stair's slot in the outer block */
  const bays=concourseBayCuts(s.id);/* stadium-concourse: the machines' recessed bay (inside face) */
  for(const [a0,a1] of spans(-s.span,s.span,[...cuts,...storeCuts,...stairCut,...bays]))box('outer',worldBox(s,D.outerStart,s.wall,a0,a1,0,outerTop),CONCRETE_D);
  for(const [a0,a1] of bays){box('outer',worldBox(s,D.outerStart+CONCOURSE_BAY.depth,s.wall,a0,a1,0,outerTop),CONCRETE_D);box('outer',worldBox(s,D.outerStart,D.outerStart+CONCOURSE_BAY.depth,a0,a1,CONCOURSE_BAY.h,outerTop),CONCRETE_D);}
  if(FS)box('outer',worldBox(s,FS.stair.d1,s.wall,FS.stair.a0,FS.stair.a1,0,outerTop),CONCRETE_D);
  /* the lintel over a passage. stadium-decks (REVIEW-DEC11 #6 / FIX5 open: the lower concourse's "grey triangle"): it was the passage's
     ceiling, 0.6 m under the concourse ceiling for the whole 18.5 m, seen from the corridor as a dark wedge next to the wall top. The
     passage ceiling is now flush with the concourse slab's underside; only the facade's last metre keeps the clear height (the portal) */
  for(const p of s.passages){box('outer',worldBox(s,D.outerStart,s.wall-1,p.a-p.half,p.a+p.half,P.concourse.top-P.concourse.thick,outerTop),CONCRETE_D);box('outer',worldBox(s,s.wall-1,s.wall,p.a-p.half,p.a+p.half,p.h,outerTop),CONCRETE_D);}
  for(const [a0,a1] of storeCuts){box('outer',worldBox(s,D.outerStart,s.wall-P.store.recess,a0,a1,0,outerTop),CONCRETE_D);
   box('outer',worldBox(s,s.wall-P.store.recess,s.wall,a0,a1,P.store.sign.h1+.3,outerTop),CONCRETE_D);// the facade over the shop window
   box('outer',worldBox(s,s.wall-P.store.recess,s.wall,a0+.03,a1-.03,.02,.05),PAVING);/* stadium-decks (FIX5 #7 open item): the shutter bay's floor was the island's grass */
   /* stadium-fix5 (REVIEW-DEC11 #2, the flickering red pillar strip): the accent strips shared the facade's front plane and the recess's side
      walls with the outer block: now 3 cm proud of both (tests/stadium2-dress.cjs coplanar sweep) */
   /* ROUND4-Q2 (R1): their top lay in the ledge box's top plane and their foot in the block's bottom plane (0 mm): the top 2 cm under it, the back face 2 cm into the block (the foot stays on the ground: stadium2-layout) */
   box('outer',worldBox(s,s.wall-P.store.recess-.02,s.wall+.03,a0-.4,a0+.03,0,outerTop-.02),s.accent);box('outer',worldBox(s,s.wall-P.store.recess-.02,s.wall+.03,a1-.03,a1+.4,0,outerTop-.02),s.accent);}
  /* stadium-fix9 (owner D + F, Dec 11: "when standing on the roof, see through" / the mid concourse's outer block missing): the OUTER SHELL
     (the outer block over the concourse, its rooftop slab, the facade band) is 'outer': it is never dropped with the tall mesh (only
     the upper deck's rows / soffit are). The stair shaft is CLOSED: a roof slab over it (the rooftop is one solid slab all round) and a
     wall on its bowl side from the soffit to the rim (the upper rows' backs were seen through from the stair) */
  for(const [a0,a1] of spans(-s.span,s.span,stairCut))box('outer',worldBox(s,D.outerStart,s.wall,a0,a1,outerTop,P.outer.top),CONCRETE_D);
  if(FS){box('outer',worldBox(s,FS.stair.d1,s.wall,FS.stair.a0,FS.stair.a1,outerTop,P.outer.top),CONCRETE_D);
   box('outer',worldBox(s,D.outerStart,FS.stair.d1,FS.stair.a0,FS.stair.a1,P.outer.top-.45,P.outer.top),CONCRETE_D);
   sq(s,'outer',CONCRETE_D,[[D.outerStart,FS.stair.a0,P.upper.soffit],[D.outerStart,FS.stair.a1,P.upper.soffit],[D.outerStart,FS.stair.a1,P.outer.top-.45],[D.outerStart,FS.stair.a0,P.outer.top-.45]],[1,0,0]);}/* one face into the shaft (a box here held the follow camera inside it) */
  /* stadium-shape2: the rim stair (layout.ts rimStair: E / W): its step blocks (top + riser; on the rows also both sides), 'inner' like
     the aisle floor (never dropped with the tall mesh): faces on the shared paint */
  const RS=FS?rimStair(s):null;
  if(RS){let prev=deckFrame(s).aisleH;for(const st of RS.steps){if(st.geo){const lo=prev,hi=st.h,{a0,a1}=RS;
    sq(s,'inner',STEP_TOP,[[st.d0,a0,hi],[st.d0,a1,hi],[st.d1,a1,hi],[st.d1,a0,hi]],[0,0,1]);sq(s,'inner',STEP_RISE,[[st.d0,a0,lo],[st.d0,a1,lo],[st.d0,a1,hi],[st.d0,a0,hi]],[-1,0,0]);
    if(st.d0>=RS.slotEnd-1e-6)for(const [a,e] of [[a0,-1],[a1,1]] as const){const rt=upperRowTop(Math.floor(st.d0-D.upperFront+1e-6));sq(s,'inner',STEP_RISE,[[st.d0,a,rt],[st.d1,a,rt],[st.d1,a,hi],[st.d0,a,hi]],[0,e,0]);}}prev=st.h;}}
  if(RS)sq(s,T,SOFFIT_LIT,[[deckFrame(s).aisleBack,RS.a0,P.upper.soffit],[RS.slotEnd,RS.a0,P.upper.soffit],[RS.slotEnd,RS.a1,P.upper.soffit],[deckFrame(s).aisleBack,RS.a1,P.upper.soffit]],[0,0,-1]);/* stadium-fix9 (owner F): the soffit under the rim stair's slot (the mid concourse saw up through its open underside) */
  /* stadium-shape: the rim's finish (no roof any more): a cream cap on the rear wall over the upper deck's back row */
  /* week-W3 (pays for the rooftop's planted strip): the inner parapet as its SEEN faces (sq quads, side-local): no bottom (it stands on
     the rim deck) and no end where it meets the corner's parapet at the stand's end (+-span); the ends at the aisles / rim stair stay.
     Same faces, colour and light as the box (-2 to -6 triangles a run) */
  for(const [a0,a1] of spans(-s.span,s.span,[...(RS?[[RS.a0,RS.a1] as [number,number]]:[]),...standAisles(s).upper])){const d0=D.outerStart-.15,d1=D.outerStart+.35,h0=P.outer.top,h1=h0+P.outer.parapet,C='#efe9dc';
   sq(s,'outer',C,[[d0,a0,h1],[d1,a0,h1],[d1,a1,h1],[d0,a1,h1]],[0,0,1]);sq(s,'outer',C,[[d0,a0,h0],[d0,a1,h0],[d0,a1,h1],[d0,a0,h1]],[-1,0,0]);sq(s,'outer',C,[[d1,a0,h0],[d1,a1,h0],[d1,a1,h1],[d1,a0,h1]],[1,0,0]);
   if(a0>-s.span+1e-6)sq(s,'outer',C,[[d0,a0,h0],[d1,a0,h0],[d1,a0,h1],[d0,a0,h1]],[0,-1,0]);if(a1<s.span-1e-6)sq(s,'outer',C,[[d0,a1,h0],[d1,a1,h0],[d1,a1,h1],[d0,a1,h1]],[0,1,0]);}/* stadium-stands: + the upper aisles' stair heads *//* stadium-shape4: in 'outer' (never dropped with the tall mesh) *//* stadium-shape2: the rim walk's inner parapet (was a 0.3 m cap), open at the rim stair */
  /* POLISH2 P2 (the roof deck kind: an ink skirting always separates floor and wall): 0.2 m of ink at the foot of the inner parapet's
     rooftop face and of the outer parapet's inner face (2 cm proud), so the deck has an edge */
  for(const [a0,a1] of spans(-s.span,s.span,[...(RS?[[RS.a0,RS.a1] as [number,number]]:[]),...standAisles(s).upper]))sq(s,'outer','#244d49',[[D.outerStart+.37,a0,P.outer.top],[D.outerStart+.37,a1,P.outer.top],[D.outerStart+.37,a1,P.outer.top+.2],[D.outerStart+.37,a0,P.outer.top+.2]],[1,0,0]);
  sq(s,'outer','#244d49',[[s.wall-.02,-s.span,P.outer.top],[s.wall-.02,s.span,P.outer.top],[s.wall-.02,s.span,P.outer.top+.2],[s.wall-.02,-s.span,P.outer.top+.2]],[-1,0,0]);
  box('outer',worldBox(s,s.wall,s.wall+.08,-s.span,s.span,outerTop+.2,outerTop+1.1),s.accent);// a team-colour band on the facade
  let soff0=Infinity;// the soffit under the rows with no vomitory slot: one quad
  // UPPER DECK (tall): one box per row from the soffit, a parapet along its front; crowd cards (near only)
  for(let i=0;i<P.upper.rows;i++){const d0=D.upperFront+i*P.upper.rowDepth,d1=d0+P.upper.rowDepth;
   /* stadium-decks: on a deck side the two front rows are the cross aisle (deckParts) and the vomitories' slots are cut out of the rows over their stairs */
   const aisleRow=!!F&&d1<=F.aisleBack+1e-6,slots=F?[...F.voms.flatMap(v=>d0<D.lowerBack-1e-6?[[v.la0,v.la1] as const]:d0<v.d1-1e-6?[[v.a0,v.a1] as const]:[]),...(RS&&d1<=RS.slotEnd+1e-6?[[RS.a0,RS.a1] as const]:[]),...(s2SkyboxRow(s,d1)?s2SkyboxCut(s):[])/* stadium-skybox: rows 3-7 over the terrace */]:[];/* stadium-shape2: + the rim stair's slot (rows 3-7) */
   const firstRow=!!F&&d0<F.aisleBack+1e-6;
   if(!aisleRow)for(const [a0,a1] of spans(-s.span,s.span,slots)){row(s,T,SEAT[i%2],d0,d1,a0,a1,P.upper.soffit,firstRow?F!.aisleH:upperRowTop(i-1),upperRowTop(i),RS&&d1<=RS.slotEnd+1e-6?new Set([RS.a0,RS.a1]):undefined);/* stadium-corners: the rim stair's stringers close its slot (deckParts) */if(slots.length)sq(s,T,SOFFIT_LIT,[[d0,a0,P.upper.soffit],[d1,a0,P.upper.soffit],[d1,a1,P.upper.soffit],[d0,a1,P.upper.soffit]],[0,0,-1]);else soff0=Math.min(soff0,d0);}
   /* stadium-stands: the upper crowd cards moved onto the seat grid (standsParts.ts s2StandCards: never on a free seat beside an aisle) */}
  /* stadium-shape4: the vomitory slot's closing faces: the rows behind it (d1, soffit .. row 8's top) and the rows beside the treads (lowerBack, soffit .. row 5's top) */
  if(F)for(const v of F.voms){const r8=Math.round(v.d1-D.upperFront)-1,r5=Math.round(D.lowerBack-D.upperFront)-1,ta0=Math.min(v.af,v.at),ta1=Math.max(v.af,v.at);
   sq(s,T,CONCRETE_D,[[v.d1,v.a0,P.upper.soffit],[v.d1,v.a1,P.upper.soffit],[v.d1,v.a1,upperRowTop(r8)],[v.d1,v.a0,upperRowTop(r8)]],[-1,0,0]);
   sq(s,T,CONCRETE_D,[[D.lowerBack,ta0,P.upper.soffit],[D.lowerBack,ta1,P.upper.soffit],[D.lowerBack,ta1,upperRowTop(r5)],[D.lowerBack,ta0,upperRowTop(r5)]],[1,0,0]);}
  if(soff0<D.upperBack)sq(s,T,SOFFIT_LIT,[[soff0,-s.span,P.upper.soffit],[D.upperBack,-s.span,P.upper.soffit],[D.upperBack,s.span,P.upper.soffit],[soff0,s.span,P.upper.soffit]],[0,0,-1]);
  /* stadium-open (owner Dec 12: "the ceiling is way too low. this should feel more open"): the mid concourse reads bright: a light strip
     under the soffit across the concourse every bay (DRESS_RHYTHM 8 m; none over a vomitory's open slot), and its back wall lit with the
     ground ring's ink dado (0-1 m). 2 triangles a strip, 4 a wall run; +0 draws (the side's tall / outer meshes) */
  if(F){const y=P.upper.soffit-.03,mid=P.concourse.top,open=(a:number)=>F.voms.some(v=>a+.4>v.a0&&a-.4<v.a1);
   for(let a=-s.span+4;a<=s.span-4+1e-6;a+=8)if(!open(a))sq(s,T,LAMP,[[D.lowerBack+.7,a-.22,y],[D.outerStart-.7,a-.22,y],[D.outerStart-.7,a+.22,y],[D.lowerBack+.7,a+.22,y]],[0,0,-1]);
   for(const [a0,a1] of spans(-s.span,s.span,FS?[[FS.stair.a0,FS.stair.a1] as const]:[])){const d=D.outerStart-.03;
    sq(s,'outer',SOFFIT_LIT,[[d,a0,mid+1],[d,a1,mid+1],[d,a1,P.upper.soffit],[d,a0,P.upper.soffit]],[-1,0,0]);sq(s,'outer',FRAME,[[d,a0,mid],[d,a1,mid],[d,a1,mid+1],[d,a0,mid+1]],[-1,0,0]);}}
  if(F){const vip=s2SkyboxCut(s);for(const [a0,a1] of spans(-s.span,s.span,vip))box('inner',worldBox(s,D.upperFront-.3,D.upperFront,a0,a1,P.upper.soffit-.6,F.aisleH+P.decks.aisle.parapet),s.accent);
   /* polish2-merge (P4 D-11): over the VIP terrace the parapet is LOWER (S2_VIP_PARAPET): its 1 m band hid the near pitch from the terrace camera + seats (the walk rail stays 1.1 m) */
   for(const [a0,a1] of vip)box('inner',worldBox(s,D.upperFront-.3,D.upperFront,a0,a1,P.upper.soffit-.6,F.aisleH+S2_VIP_PARAPET),s.accent);}// stadium-decks: the aisle's parapet (drawn with the walk: 'inner')
  else box(T,worldBox(s,D.upperFront-.3,D.upperFront,-s.span,s.span,P.upper.soffit-.6,P.upper.frontY+P.upper.parapet),s.accent);
  // stadium-shape: NO ROOF (owner Dec 11), no corner walls: the corner stands (corners.ts) close the bowl
 yield;}/* w2b: a slice boundary per side */
 for(const e of acc.values())parts.push({kind:'mesh',group:e.group,far:false,c:e.c,pos:e.pos,id:'rows'});
 // GATES: posts, header beam, turnstile islands, a sign on the header (both faces)
 /* stadium-shape: the corner gates stand in the tunnel mouths on the corners' middle facets: the same pieces as oriented boxes in the
    gate's own frame (along = the facet, d = out) */
 for(const g of s2Gates()){if(g.passage)continue;const G=P.gate,h=g.width/2,yaw=Math.atan2(-g.alongZ,g.alongX);
  const ob=(a0:number,a1:number,d0:number,d1:number,y0:number,y1:number,c:string,id?:string)=>{const am=(a0+a1)/2,dm=(d0+d1)/2;
   parts.push({kind:'obox',group:'outer',far:false,x:g.x+g.alongX*am+g.outX*dm,z:g.z+g.alongZ*am+g.outZ*dm,yaw,w:a1-a0,d:d1-d0,y0:P.baseY+y0,y1:P.baseY+y1,c,id});};
  const W=(d:number,a:number,y:number)=>({x:g.x+g.alongX*a+g.outX*d,y:P.baseY+y,z:g.z+g.alongZ*a+g.outZ*d});
  for(const sgn of [-1,1]){const am=sgn*(h+G.post/2);ob(am-G.post/2,am+G.post/2,-G.post/2,G.post/2,0,G.postH,FRAME,g.id+'-post');}
  ob(-h-G.post,h+G.post,-.4,.4,G.headerY,G.headerY+.8,FRAME);
  /* stadium-fix2 (VERIFY-DEC11 #4 / #6): the turnstile islands read as bare grey cubes: a dark body in the posts' colour under a cream cap;
     the header carries no name (the dress's big arch name is the gate's one sign per face: "GATE A" showed twice) */
  /* stadium-fix5 (REVIEW-DEC11 #11: "two green bins"): every gate's turnstile = a steel cabinet under a dark cap with a hub and a drop arm
     reaching into the lane on each side (waist high, the island's turnstile read; same pieces at gates A-D; the arms are visual only:
     the colliders stay the cabinets, so the 2.3 m lanes keep their width) */
  for(const sgn of [-1,1]){const a0=sgn*G.turnstile.off-G.turnstile.w/2,a1=a0+G.turnstile.w,td=G.turnstile.d/2;ob(a0,a1,-td,td,0,G.turnstile.h-.14,STEEL,g.id+'-turnstile');
   ob(a0-.04,a1+.04,-td-.04,td+.04,G.turnstile.h-.14,G.turnstile.h,FRAME,g.id+'-turnstile-cap');
   for(const e of [-sgn]){/* stadium-shape4: the arm only on the lane side (the cabinet stands against the post) */const fa=e<0?a0:a1,hub=W(0,fa+e*.09,.92),tip=W(0,fa+e*.72,.92);
    ob(e<0?fa-.14:fa,e<0?fa:fa+.14,-.09,.09,.83,1.01,FRAME,g.id+'-turnstile-hub');
    parts.push({kind:'beam',group:'outer',far:false,a:[hub.x,hub.y,hub.z],b:[tip.x,tip.y,tip.z],t:.06,c:FRAME});}}}
 // MAIN ENTRANCE: its name over the passage (the MLS GO Stadium fascia above it is the old gate sign, moved by mount.ts)
 for(const s of P.sides)for(const m of s.passages){const p=s2World(s,s.wall+.64,m.a,m.h+.7);/* fix5: on the dress's portal head (proud .6, ph+.2..ph+1.2): it was buried inside it */labels.push({kind:'label',text:m.name,x:p.x,y:p.y,z:p.z,w:Math.min(7.2,m.half*1.2),h:Math.min(7.2,m.half*1.2)/8,yaw:outYaw(s)});}
 // STORE FRONTS: window ("glass" painted solid: build rule 5), door, sign zone (its own frame shape / colour), "Store partner" tag
 for(const st of s2Stores()){const s=P.sides.find(q=>q.id===st.side)!,flat=(r:{x:number;z:number;y:number;w:number;h:number},c:string,proud:number)=>{
   const along=s.axis==='x';box('outer',{x:r.x+(along?s.out*proud:0),z:r.z+(along?0:s.out*proud),w:along?.06:r.w,d:along?r.w:.06,y0:r.y-r.h/2,y1:r.y+r.h/2},c);};
  void flat;/* stadium-shape (owner Dec 11: "the stores / virtual shops should be here"): the bays carry the shops' own fronts (storeFronts.ts); the shutter flats are gone *//* stadium-fix2 (#12): the bays behind the forecourt shops read as empty blue panels: closed shutters in the facade's stone *//* stadium-join: the two shops stand on the forecourt (S2 storeFronts contractMounts, LAYOUT-CONTRACT bands): the facade bays keep glass + door, no STORE sign / partner tag */}
 // FASCIA frame + the empty partner frames under it (labelled "Store partner"; licensed art later via data, never in code)
 {const f=s2Facade(),s=P.sides.find(q=>q.id==='east')!,flat=(r:{x:number;z:number;y:number;w:number;h:number},c:string,proud:number)=>
   box('outer',{x:r.x+s.out*proud,z:r.z,w:.08,d:r.w,y0:r.y-r.h/2,y1:r.y+r.h/2},c);
  flat(f.frame,S2C_DRESS.signBlack,0);/* round4-merge (owner Dec 13): the fascia's frame black with the sign */
  for(const p of f.partners){flat({...p,w:p.w+.5,h:p.h+.5},FRAME,0);flat(p,PARTNER,.06);
   labels.push({kind:'label',text:p.label,x:p.x+s.out*.16,y:p.y,z:p.z,w:p.w*.7,h:p.w*.7/8,yaw:f.yaw});}}
 {const dk=s2DeckParts();yield;parts.push(...dk,...s2SkyboxParts()/* stadium-skybox (own budget) */);}yield;/* w2b: the decks and the skybox in two slices (same order) */
 parts.push(...yield* s2StandsParts__steps());yield;/* stadium-stands: aisle steps, chevrons, rooftop benches */
 parts.push(...yield* s2RooftopParts__steps());yield;/* POLISH2 P2: the roof deck's joints, walking lane, planters, corner roundels */
 for(const c of yield* s2StandCards__steps())parts.push({kind:'card',group:c.group,far:true,x:c.x,y:c.y,z:c.z,w:.5,h:.72,yaw:c.yaw,c:CROWD[Math.floor(c.pick*CROWD.length)%CROWD.length]});yield;
 {const c=yield* s2CornerParts__steps();parts.push(...c.parts);labels.push(...c.labels);}yield;// stadium-shape: the four corner stands
 // stadium-shape: the big screen stands on the south stand's rim (stadiumSeats.ts SCREEN with the switch on): two legs + a back brace
 // night-n4 (owner Dec 12: "two screens. one on the north and south end ... facing inwards"): the same legs + brace on the north rim
 for(const id of ['south','north'] as const){const s=P.sides.find(q=>q.id===id)!,sc=S2_SCREEN,legTop=P.outer.top+sc.lift+.4;for(const a of [-sc.legs,sc.legs]){box('outer',worldBox(s,sc.d-.3,sc.d+.3,a-.3,a+.3,P.outer.top,legTop),FRAME,false,'screen-leg');}
  box('outer',worldBox(s,sc.d+.25,sc.d+.55,-sc.legs-.3,sc.legs+.3,P.outer.top+.3,P.outer.top+sc.lift),FRAME,false,'screen-brace');}
 // night-n4 (owner Dec 12: bigger lamp BANKS tilted at the pitch, evenly placed, no more masts): EIGHT floodlight banks on the east /
 // west rims (layout.ts s2RoofMasts): a wide cream lamp grid in a dark frame on two raked struts, tilted down at the pitch (the lit lenses
 // + their halo are fieldLighting.ts's, stadiumSeats.ts MASTS: night glow on the shared lens material, no light). Raw faces on the shared
 // paint in 'outer': 0 draws.
 {const M=S2_ROOF_MAST,acc=new Map<string,number[]>();type V=[number,number,number];
  const slab=(c:string,o:V,ax:V[],h:number[],hide=0,back?:string)=>{/* night-n4: hide = the one face (along ax[2]) buried against the other slab: +1 front, -1 back; round3-R2: back = the colour of the face along -ax[2] (the bank's BACK, seen from the roof / plaza / town) */const get=(k:string)=>{const l=acc.get(k)??[];acc.set(k,l);return l;};const pt=(i:number,j:number,k:number):V=>[o[0]+ax[0][0]*h[0]*i+ax[1][0]*h[1]*j+ax[2][0]*h[2]*k,o[1]+ax[0][1]*h[0]*i+ax[1][1]*h[1]*j+ax[2][1]*h[2]*k,o[2]+ax[0][2]*h[0]*i+ax[1][2]*h[1]*j+ax[2][2]*h[2]*k];
   for(let a=0;a<3;a++)for(const sg of [-1,1]){if(a===2&&sg===hide)continue;const isBack=!!back&&a===2&&sg===-1,b=(a+1)%3,c2=(a+2)%3;
    /* week-W3 (WEEK-AUDIT-DEC14 fix 12, A-06: "their backs are blank grey slabs, the biggest objects seen from the roof walk and the
       plaza"): the BACK is a framed panel: a light border S2_BANK_FRAME m wide round a dark inset panel (5 flat quads instead of 1:
       +8 triangles a bank, paid by the struts' buried end caps below); vertex colour only */
    const rects:[number,number,number,number,string][]=isBack?(()=>{const bu=S2_BANK_FRAME/h[b],bv=S2_BANK_FRAME/h[c2];
     return [[-1,1,1-bv,1,back!],[-1,1,-1,-1+bv,back!],[-1,-1+bu,-1+bv,1-bv,back!],[1-bu,1,-1+bv,1-bv,back!],[-1+bu,1-bu,-1+bv,1-bv,S2_BANK_PANEL]] as [number,number,number,number,string][];})():[[-1,1,-1,1,c]];
    for(const [u0,u1,v0,v1,col] of rects){const e=get(col),q:V[]=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{const w=[0,0,0];w[a]=sg;w[b]=u;w[c2]=v;return pt(w[0],w[1],w[2]);});
    const n=ax[a].map(x=>x*sg),e1=q[1].map((x,i)=>x-q[0][i]),e2=q[2].map((x,i)=>x-q[0][i]),cr=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],ord=cr[0]*n[0]+cr[1]*n[1]+cr[2]*n[2]>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
    for(const i of ord)e.push(...q[i]);}}};
  /* week-W3 (pays for the framed backs): a strut = the beam mount.ts built (BoxGeometry(t, t, len) on lookAt(a, b, up y)) WITHOUT its two
     end caps: the foot's stands on the rim deck, the head's is buried in the frame slab (-4 triangles a strut, 16 struts); same sides */
  const strut=(a:V,b:V,t:number,e:number[])=>{const d=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],l=Math.hypot(d[0],d[1],d[2])||1,z=d.map(v=>v/l);let x=[z[2],0,-z[0]];const xl=Math.hypot(x[0],x[2])||1;x=x.map(v=>v/xl);
   const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],h=t/2,P=(o:V,i:number,j:number):V=>[o[0]+x[0]*h*i+y[0]*h*j,o[1]+x[1]*h*i+y[1]*h*j,o[2]+x[2]*h*i+y[2]*h*j];
   for(const [i0,j0,i1,j1,nx,ny] of [[1,-1,1,1,1,0],[-1,1,-1,-1,-1,0],[1,1,-1,1,0,1],[-1,-1,1,-1,0,-1]] as const){const q:V[]=[P(a,i0,j0),P(a,i1,j1),P(b,i1,j1),P(b,i0,j0)],n=[x[0]*nx+y[0]*ny,x[1]*nx+y[1]*ny,x[2]*nx+y[2]*ny];
    const e1=q[1].map((v,k)=>v-q[0][k]),e2=q[2].map((v,k)=>v-q[0][k]),cr=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
    for(const k of (cr[0]*n[0]+cr[1]*n[1]+cr[2]*n[2]>=0?[0,1,2,0,2,3]:[0,2,1,0,3,2]))e.push(...q[k]);}};
  BANK_STRUTS=[];for(const m of s2RoofMasts()){const f:V=[Math.sin(m.yaw),0,Math.cos(m.yaw)],r:V=[Math.cos(m.yaw),0,-Math.sin(m.yaw)],th=m.tilt,up:V=[f[0]*Math.sin(th),Math.cos(th),f[2]*Math.sin(th)],nn:V=[f[0]*Math.cos(th),-Math.sin(th),f[2]*Math.cos(th)];
   const H:V=[m.hx,m.hy,m.hz],at=(p:V,k:V,d:number):V=>[p[0]+k[0]*d,p[1]+k[1]*d,p[2]+k[2]*d];
   slab('#f7f3e3',H,[r,up,nn],[M.w/2,M.hh,.25],-1);slab('#53605f',at(H,nn,-.42),[r,up,nn],[M.w/2+.2,M.hh+.2,.17],1,S2_BANK_BACK);/* the lamp grid's cream face + its dark frame (the lenses are fieldLighting.ts's) */
   for(const ft of m.feet){const top=at(at(at(H,r,(ft.x-m.x)*r[0]+(ft.z-m.z)*r[2]/* the foot's own side (west banks face the other way: their r runs north) */),up,-1.2),nn,-.55);BANK_STRUTS.push({a:[ft.x,m.y0,ft.z],b:top});strut([ft.x,m.y0,ft.z],top,.3,acc.get('#53605f')??(acc.set('#53605f',[]),acc.get('#53605f')!));}}
  for(const [c,pos] of acc)parts.push({kind:'mesh',group:'outer',far:false,pos,c,id:'mast'});}
 // stadium-fix5 (REVIEW-DEC11 #8: "lower deck nearly empty, upper full"): the lower deck's own cards, on the seats the island's crowd
 // (stadiumCrowd.ts crowdSeats on the switched seat table) NEVER fills (its key >= CROWD_MAX_FILL .5): a card never stands in a fan. About
 // 40 % of the lower seats get one, so with the crowd's own 22-36 % the lower deck reads fuller than the upper (42 % cards). Near / inside only
 // (far: drawRange), 2 triangles each, in the 'inner' mesh: 0 draws, no per-frame work. tests/stadium2-pitch.cjs pins the seat table.
 yield; for(const c of yield* s2LowerCards__steps())parts.push({kind:'card',group:'inner',far:true,x:c.x,y:c.y,z:c.z,w:.5,h:.72,yaw:c.yaw,c:CROWD[Math.floor(c.pick*CROWD.length)%CROWD.length]});
 // FORECOURT paving + the stand-in platform (test flag only)
 if(opts.platform){const pl=s2Platform(),fc=s2Forecourt();
  box('outer',{x:(pl.minX+pl.maxX)/2,z:(pl.minZ+pl.maxZ)/2,w:pl.maxX-pl.minX,d:pl.maxZ-pl.minZ,y0:0,y1:pl.y-.02},PLATFORM);
  box('outer',{x:(fc.minX+fc.maxX)/2,z:(fc.minZ+fc.maxZ)/2,w:fc.maxX-fc.minX,d:fc.maxZ-fc.minZ,y0:fc.y-.03,y1:fc.y+.02},PAVING);}
 return {parts,labels};
}

/** The colliders (simple boxes, all axis-aligned): lower decks, outer blocks (round the passages / store recesses), corner walls, gate
 *  posts and turnstile islands. A player walks the forecourt, through any gate or the main entrance to the ground concourse, the
 *  corners and the pitch side; the decks above are not reachable (no stair or ramp is built in S1, so nothing is open to close). */
export function s2Colliders():Collider[]{const P=s2Params(),out:Collider[]=[];
 const add=(b:WBox,id:string)=>{if(b.w>1e-3&&b.d>1e-3)out.push({x:b.x,z:b.z,w:b.w,d:b.d,id});};
 for(const s of P.sides){const D=sideDepths(s),cuts=sideCuts(s);
  /* stadium-shape4: the lower deck row by row where a corner passage cuts its ends (rows with the same cut merge), so no collider stands in the 8 m passage */
  /* stadium-fix10 (owner A: a bike stopped on a lower aisle's row 1): the lower aisles are open in these boxes (the treads are standsWalk's
     walk surface; its step rule keeps the rows on foot): a ride's wider body met the row-2 box face while still at 1 m */
  const aisleCut:[number,number][]=standAisles(s).lower.map(([a0,a1])=>[a0,a1] as [number,number]);
  {let r0=P.stands.colliderFrom;/* stadium-stands: rows 0-1 are walked (standsWalk.ts) */const key=(i:number)=>JSON.stringify(rowCornerCut(s,s.inner+i*P.lower.rowDepth,s.inner+(i+1)*P.lower.rowDepth).map(c=>c.map(v=>Math.round(v*2)/2)));
   for(let i=r0+1;i<=P.lower.rows;i++){if(i<P.lower.rows&&key(i)===key(r0))continue;let vc:[number,number][]=[];for(let k=r0;k<i;k++)for(const c of rowCornerCut(s,s.inner+k*P.lower.rowDepth,s.inner+(k+1)*P.lower.rowDepth)){const o=vc.find(x=>x[0]<0===c[0]<0);if(!o)vc.push([...c]);else{o[0]=Math.min(o[0],c[0]);o[1]=Math.max(o[1],c[1]);}}
    for(const [a0,a1] of spans(-s.span,s.span,[...cuts,...vc,...aisleCut].sort((x,y)=>x[0]-y[0])))add(worldBox(s,s.inner+r0*P.lower.rowDepth,s.inner+i*P.lower.rowDepth,a0,a1,0,1),'lower-'+s.id);r0=i;}}
  const storeCuts=s.stores.map(st=>[Math.min(st.a0,st.a1),Math.max(st.a0,st.a1)] as const);
  const F0=isDeck(s)?deckFrame(s):null,F=F0&&F0.stairs?F0:null;/* stadium-decks: the stair's slot (its treads are walk surfaces + obstacles: world.ts via s2Cut) */
  const bays=concourseBayCuts(s.id);
  for(const [a0,a1] of spans(-s.span,s.span,[...cuts,...storeCuts,...(F?[[F.stair.a0,F.stair.a1] as const]:[]),...bays]))add(worldBox(s,D.outerStart,s.wall,a0,a1,0,1),'outer-'+s.id);
  for(const [a0,a1] of bays)add(worldBox(s,D.outerStart+CONCOURSE_BAY.depth,s.wall,a0,a1,0,1),'outer-'+s.id);
  if(F)add(worldBox(s,F.stair.d1,s.wall,F.stair.a0,F.stair.a1,0,1),'outer-'+s.id);
  for(const [a0,a1] of storeCuts)add(worldBox(s,D.outerStart,s.wall-P.store.recess,a0,a1,0,1),'store-back-'+s.id);
}
 out.push(...s2CornerColliders());/* stadium-shape: the corner stands (raster boxes round the vomitory and the gate tunnel) */
 /* stadium-shape4: no ground masts any more (the rim masts' bases are rails: layout.ts s2Decks) */
 /* stadium-shape: the corner gates' posts and turnstiles stand at an angle: each gets axis-aligned boxes INSIDE its footprint (posts:
    the inscribed square; turnstiles: two squares along the cabinet), so the lanes keep their width */
 /* stadium-shape4: the corner gates' posts AND turnstiles (against the posts) are part of the tunnel wall's raster (corners.ts: the corridor narrows to the 8.6 m lane at the mouth): no separate boxes, no pocket */
 return out;}
