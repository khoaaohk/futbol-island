// Stadium 2 GROUND CONCOURSE dress (stadium-concourse, Dec 11 2026; owner, riding the ring: "We also need to fix this space to be more
// visual. have both walls be filled with things and not blank." + "yes go ahead with all those ideas"). PURE (no three.js): the plan
// of everything on the two walls, the floor and the ceiling of the covered ring under the lower deck, as a data table by quarter and
// distance along each wall. concourse.ts turns it into ONE paint mesh + ONE atlas mesh (drawn only while the camera is in the ring);
// the shop windows and the lesson panels' walk-up spots ride on the shops' own fronts (storeFronts.ts kind 'kiosk' / 'lesson').
//
// The ring: inner wall = the back of the lower deck (d = lowerBack; corners u = 14), outer wall = the outer block's inner face
// (d = outerStart; corners u = 24), 10 m apart, ceiling = the mid slab's underside (7.0 m). Lap order (clockwise from above, starting
// at the north end of the east side): E (z up) -> SE -> S (x down) -> SW -> W (z down) -> NW -> N (x up) -> NE -> E.
// Rules (tests/stadium2-concourse.cjs): nothing below 3.2 m stands more than 0.35 m proud of its wall; nothing covers a way in / out
// (passages, stair slot, corner tunnels and vomitories); no stretch of either wall longer than 12 m without something on it; the
// walk-up spots are >= 6 m apart; one colour per quarter (MLS GO variants: east green, north blue, west purple, south yellow).
import {s2Params,sideById,sideDepths,s2World,s2Corners,cornerDU,cornerXZ,cornerAxis,deckFrame,type SideId,type CornerQ} from './layout';

export type Quarter='east'|'north'|'west'|'south';
/** Quarter colours: `paint` = the wall bands / stripe / banners (the brand hex, toned for the island's lighting); `logo` = the band
 *  picture's cell (lib/stadium/dripfc.ts MLS_GO_BAND order: green, blue, yellow, purple). */
export const CONCOURSE_Q:Readonly<Record<Quarter,{paint:string;light:string;logo:0|1|2|3;name:string}>>={
 east:{paint:'#22b84a',light:'#8fe8a4',logo:0,name:'green'},
 north:{paint:'#3fa9d8',light:'#a9e3f7',logo:1,name:'blue'},
 west:{paint:'#8f6ad8',light:'#cdb8f4',logo:3,name:'purple'},
 south:{paint:'#d9cf3a',light:'#f1ec9c',logo:2,name:'yellow'},
};
/** The rules the plan is built to (and the test checks). */
/** ROUND4-Q1: a gate letter panel's clearance from an opening's edge (the entrance frames reach 0.78 m) */
export const GATE_LETTER_CLEAR=.9;
export const CONCOURSE_RULES={maxBlank:12,maxProud:.35,hangMin:3.2,ceiling:7,promptGap:6,walk:2.8,openingMargin:.4,
 /** the whole ring's cost (paint + atlas + kiosk fronts), pinned by the test */tris:9000,draws:4} as const;

export type Wall='in'|'out';
export type CSeg={wall:Wall;i:number;x0:number;z0:number;x1:number;z1:number;len:number;/** unit along (lap direction) */tx:number;tz:number;
 /** unit normal INTO the corridor */nx:number;nz:number;q:Quarter;side:SideId|null;corner:string|null;/** lap distance at p0 (this wall) */lap:number;
 /** openings (local along, metres) */open:[number,number][];/** the opening's name (same order as open) */openId:string[]};
export type CKind='stand'|'kiosk'|'window'|'mural'|'lesson'|'legends'|'badge'|'bay'|'gateletter';
export type CItem={kind:CKind;wall:Wall;seg:number;/** centre along the segment */at:number;w:number;q:Quarter;
 /** stand: 'food' | 'drinks'; kiosk: catalogue store id; lesson: COIN_QUEST spot id */ref?:string;npc?:string;/** polish2-P1: on the MID concourse's back wall */mid?:true};

const LB=()=>{const e=sideById('east');return sideDepths(e).lowerBack-e.inner;};
const OS=()=>{const e=sideById('east');return sideDepths(e).outerStart-e.inner;};
/** Lap order of the straight sides: the direction a runs and the corner that follows each. */
const LAP:readonly {side:SideId;up:boolean;next:string;nextUp:boolean}[]=[
 {side:'east',up:true,next:'se',nextUp:true},{side:'south',up:false,next:'sw',nextUp:false},{side:'west',up:false,next:'nw',nextUp:true},{side:'north',up:true,next:'ne',nextUp:false}];
const cornerQ=(id:string)=>s2Corners().find(c=>c.id===id)!;
const cornerQuarter=(q:CornerQ,t:number):Quarter=>t<.5?(q.sx>0?'east':'west'):(q.sz>0?'south':'north');
/** Corner polyline t values: the facets' ends, the middle facet split at 0.5 (the quarter colour changes there). */
const CT=[0,.2,.4,.5,.6,.8,1];

let cache:{P:unknown;v:{segs:CSeg[];items:CItem[];mid:CItem[]}}|null=null;
/** The plan (cached per layout parameter set). */
export function concoursePlan(){const P=s2Params();if(cache&&cache.P===P)return cache.v;const v=build();cache={P,v};return v;}

function build(){const P=s2Params(),segs:CSeg[]=[],lap={in:0,out:0};
 const push=(wall:Wall,a:{x:number;z:number},b:{x:number;z:number},q:Quarter,side:SideId|null,corner:string|null,outX:number,outZ:number)=>{
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<1e-6)return;const tx=dx/len,tz=dz/len;let nx=-tz,nz=tx;
  // the inner wall faces OUT of the bowl (into the corridor), the outer wall faces IN
  const want=wall==='in'?1:-1;if((nx*outX+nz*outZ)*want<0){nx=-nx;nz=-nz;}
  segs.push({wall,i:segs.filter(s=>s.wall===wall).length,x0:a.x,z0:a.z,x1:b.x,z1:b.z,len,tx,tz,nx,nz,q,side,corner,lap:lap[wall],open:[],openId:[]});lap[wall]+=len;};
 for(const L of LAP){const s=sideById(L.side),D=sideDepths(s),ox=s.axis==='x'?s.out:0,oz=s.axis==='z'?s.out:0;
  for(const wall of ['in','out'] as Wall[]){const d=wall==='in'?D.lowerBack:D.outerStart,a0=L.up?-s.span:s.span,a1=-a0;
   push(wall,s2World(s,d,a0),s2World(s,d,a1),L.side as Quarter,L.side,null,ox,oz);}
  const q=cornerQ(L.next),ts=L.nextUp?CT:[...CT].reverse(),cxw=P.centre.x+q.sx*sideById('north').span,czw=P.centre.z+q.sz*sideById('east').span;
  for(const wall of ['in','out'] as Wall[]){const [dE,dN]=cornerDU(q,wall==='in'?LB():OS());
   for(let k=0;k+1<ts.length;k++){const a=cornerXZ(q,ts[k],dE,dN),b=cornerXZ(q,ts[k+1],dE,dN),m={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
    push(wall,a,b,cornerQuarter(q,(ts[k]+ts[k+1])/2),null,q.id,m.x-cxw,m.z-czw);}}}
 // OPENINGS: straight sides by `a` (passages both walls; the deck stair's slot on the outer wall), corners by sampling the gate axis
 for(const sg of segs){if(sg.side){const s=sideById(sg.side),L=LAP.find(l=>l.side===sg.side)!,al=(a:number)=>L.up?a+s.span:s.span-a;
   const add=(a0:number,a1:number,id:string)=>{const p=al(a0),r=al(a1);sg.open.push([Math.min(p,r),Math.max(p,r)]);sg.openId.push(id);};
   for(const p of s.passages)add(p.a-p.half,p.a+p.half,p.id);
   if(sg.wall==='out'){const F=deckFrame(s);if(F.stairs)add(F.stair.a0,F.stair.a1,'stair-'+s.id);}}
  else{const q=cornerQ(sg.corner!),A=cornerAxis(q),half=sg.wall==='in'?P.corner.vomHalf:P.corner.tunnelHalf,id=(sg.wall==='in'?'vom-':'tunnel-')+q.id;let o:number|null=null;
   for(let u=0;u<=sg.len+1e-9;u+=.05){const x=sg.x0+sg.tx*u,z=sg.z0+sg.tz*u,inside=Math.abs((x-A.x)*A.tx+(z-A.z)*A.tz)<half;
    if(inside&&o===null)o=u;if((!inside||u+.05>sg.len+1e-9)&&o!==null){sg.open.push([o,inside?sg.len:u]);sg.openId.push(id);o=null;}}}}
 return {segs,items:place(segs),mid:placeMid(segs)};}

/** Straight-side item positions by side `a` (the side frame's along-coordinate), per wall. */
type Spec={kind:CKind;a:number;w:number;ref?:string;npc?:string};
const W={stand:6,kiosk:3.4,window:2.4,mural:9.4,lesson:3,legends:8.2,badge:2.6,bay:12.4,gateletter:3.6} as const;
/** THE TABLE (owner's eleven ideas, placed): outer = shops / food / machines / windows; inner = murals, lessons, legends, badges. */
export const CONCOURSE_TABLE:Readonly<Record<SideId,{out:readonly Spec[];in:readonly Spec[]}>>={
 east:{out:[{kind:'stand',a:-48,w:W.stand,ref:'food',npc:'stadium-viewer-kwabena'},{kind:'window',a:-38.5,w:W.window},{kind:'kiosk',a:-29,w:W.kiosk,ref:'club-shop'},{kind:'window',a:-21,w:W.window},{kind:'stand',a:-13,w:W.stand,ref:'drinks'},
   {kind:'kiosk',a:26,w:W.kiosk,ref:'matchday-store'},{kind:'window',a:33.5,w:W.window},{kind:'stand',a:42,w:W.stand,ref:'food'},{kind:'window',a:51,w:W.window}],
  in:[{kind:'badge',a:-46,w:W.badge},{kind:'mural',a:-31,w:W.mural},{kind:'lesson',a:-17,w:W.lesson,ref:'store'},{kind:'lesson',a:17,w:W.lesson,ref:'coaches'},{kind:'mural',a:31,w:W.mural},{kind:'badge',a:46,w:W.badge}]},
 west:{out:[{kind:'stand',a:-48,w:W.stand,ref:'drinks',npc:'stadium-viewer-lumi'},{kind:'window',a:-38.5,w:W.window},{kind:'kiosk',a:-29,w:W.kiosk,ref:'matchday-store'},{kind:'window',a:-21,w:W.window},{kind:'stand',a:-12.5,w:W.stand,ref:'food'},
   {kind:'kiosk',a:25,w:W.kiosk,ref:'club-shop'},{kind:'window',a:32.5,w:W.window},{kind:'stand',a:42,w:W.stand,ref:'drinks'},{kind:'window',a:51,w:W.window}],
  in:[{kind:'badge',a:-46,w:W.badge},{kind:'mural',a:-31,w:W.mural},{kind:'lesson',a:-17,w:W.lesson,ref:'beach'},{kind:'lesson',a:17,w:W.lesson,ref:'wall-right'},{kind:'mural',a:31,w:W.mural},{kind:'badge',a:46,w:W.badge}]},
 north:{out:[{kind:'stand',a:-30,w:W.stand,ref:'food',npc:'stadium-viewer-rangi'},{kind:'kiosk',a:-16,w:W.kiosk,ref:'club-shop'},{kind:'stand',a:-2,w:W.stand,ref:'drinks'},{kind:'bay',a:12.5,w:W.bay},{kind:'stand',a:30,w:W.stand,ref:'food'}],
  in:[{kind:'mural',a:-28,w:W.mural},{kind:'badge',a:-15,w:W.badge},{kind:'lesson',a:-4.5,w:W.lesson,ref:'market-north'},{kind:'lesson',a:4.5,w:W.lesson,ref:'northwest'},{kind:'badge',a:15,w:W.badge},{kind:'mural',a:28,w:W.mural}]},
 south:{out:[{kind:'stand',a:-30,w:W.stand,ref:'drinks',npc:'stadium-viewer-zawadi'},{kind:'kiosk',a:-16,w:W.kiosk,ref:'matchday-store'},{kind:'stand',a:0,w:W.stand,ref:'food'},{kind:'kiosk',a:16,w:W.kiosk,ref:'club-shop'},{kind:'stand',a:30,w:W.stand,ref:'drinks'}],
  in:[{kind:'mural',a:-28,w:W.mural},{kind:'lesson',a:-10.5,w:W.lesson,ref:'parcel-north'},{kind:'legends',a:0,w:W.legends},{kind:'lesson',a:10.5,w:W.lesson,ref:'parcel-west'},{kind:'mural',a:28,w:W.mural}]},
};
/** Corners: one item on each wall's two end facets (lap order: the first facet = the side before, the last = the side after). */
const CORNER_ITEMS:Readonly<Record<string,{out:[Spec,Spec];in:[Spec,Spec]}>>={
 se:{out:[{kind:'kiosk',a:0,w:W.kiosk,ref:'club-shop'},{kind:'stand',a:0,w:W.stand,ref:'drinks'}],in:[{kind:'badge',a:0,w:W.badge},{kind:'badge',a:0,w:W.badge}]},
 sw:{out:[{kind:'stand',a:0,w:W.stand,ref:'food'},{kind:'kiosk',a:0,w:W.kiosk,ref:'matchday-store'}],in:[{kind:'badge',a:0,w:W.badge},{kind:'badge',a:0,w:W.badge}]},
 nw:{out:[{kind:'kiosk',a:0,w:W.kiosk,ref:'club-shop'},{kind:'stand',a:0,w:W.stand,ref:'drinks'}],in:[{kind:'badge',a:0,w:W.badge},{kind:'badge',a:0,w:W.badge}]},
 ne:{out:[{kind:'stand',a:0,w:W.stand,ref:'food'},{kind:'kiosk',a:0,w:W.kiosk,ref:'matchday-store'}],in:[{kind:'badge',a:0,w:W.badge},{kind:'badge',a:0,w:W.badge}]},
};
function place(segs:CSeg[]):CItem[]{const out:CItem[]=[];
 for(const sg of segs){if(sg.side){const s=sideById(sg.side),L=LAP.find(l=>l.side===sg.side)!,al=(a:number)=>L.up?a+s.span:s.span-a;
   for(const sp of CONCOURSE_TABLE[sg.side][sg.wall])out.push({kind:sp.kind,wall:sg.wall,seg:sg.i,at:al(sp.a),w:sp.w,q:sg.q,ref:sp.ref,npc:sp.npc});}}
 for(const [id,C] of Object.entries(CORNER_ITEMS))for(const wall of ['in','out'] as Wall[]){const mine=segs.filter(s=>s.wall===wall&&s.corner===id);
  [mine[0],mine[mine.length-1]].forEach((sg,k)=>{const sp=C[wall][k];out.push({kind:sp.kind,wall,seg:sg.i,at:sg.len/2,w:Math.min(sp.w,sg.len-.4),q:sg.q,ref:sp.ref});});
  /* stadium-entrances2 (owner Dec 12, the ring's corner bays "very blank"): the gate's big letter on the outer facet either side of the
     gate tunnel (the facet each approach along the ring faces), in its own quarter's colour (the colour changes at the portal centre line:
     CT's 0.5 split), on the facet's longest free run (no way in / out covered) */
  if(wall==='out')for(const sg of [mine[1],mine[mine.length-2]]){if(!sg)continue;const cuts=[...sg.open].sort((a,b)=>a[0]-b[0]);let at=0,best:[number,number]=[0,0];
   for(const [o0,o1] of [...cuts,[sg.len,sg.len] as [number,number]]){if(o0-at>best[1]-best[0])best=[at,o0];at=Math.max(at,o1);}
   /* ROUND4-Q1 (T6): clear of the openings' frames too (concourse.ts 8: 0.78 m each side; the letter lay 1 cm over them) */const mg=(e:number)=>sg.open.some(([o0,o1])=>Math.abs(o0-e)<.06||Math.abs(o1-e)<.06)?GATE_LETTER_CLEAR:CONCOURSE_RULES.openingMargin,m0=mg(best[0]),m1=mg(best[1]);
   const run=best[1]-best[0]-m0-m1;if(run<2)continue;out.push({kind:'gateletter',wall,seg:sg.i,at:(best[0]+m0+best[1]-m1)/2,w:Math.min(W.gateletter,run-.05),q:sg.q,ref:id});}}
 return out;}

/** polish2-P1 (POLISH2-SPEC P1.2, audit D1 / D2: the mid concourse "the flattest part of the whole stadium"): the MID concourse's back wall
 *  (= the ring's outer wall line lifted to the mid floor, P.concourse.top) carries the ring's kit, calmer: per straight side two counters
 *  (stand), two lesson boards and MLS GO marks (mural / badge), per corner two marks and the gate's letter; something every <= 12 m of
 *  wall (tests/stadium2-concourse.cjs). Paint + atlas only (no shop window: storeFronts' kiosks are the ring's), <= 0.35 m proud, no
 *  collider. The only opening in that wall is the hall stair's slot (E / W); the ring's passages / tunnels / bay are under the floor. */
const MID_TABLE:Readonly<Record<SideId,readonly Spec[]>>={
 east:[{kind:'badge',a:-46,w:W.badge},{kind:'stand',a:-34,w:W.stand,ref:'food'},{kind:'lesson',a:-21,w:W.lesson,ref:'store'},{kind:'mural',a:-8,w:W.mural},{kind:'stand',a:28,w:W.stand,ref:'drinks'},{kind:'lesson',a:40,w:W.lesson,ref:'coaches'},{kind:'badge',a:50,w:W.badge}],
 west:[{kind:'badge',a:-46,w:W.badge},{kind:'stand',a:-34,w:W.stand,ref:'drinks'},{kind:'lesson',a:-21,w:W.lesson,ref:'beach'},{kind:'mural',a:-8,w:W.mural},{kind:'stand',a:28,w:W.stand,ref:'food'},{kind:'lesson',a:40,w:W.lesson,ref:'wall-right'},{kind:'badge',a:50,w:W.badge}],
 north:[{kind:'badge',a:-31,w:W.badge},{kind:'stand',a:-20,w:W.stand,ref:'food'},{kind:'lesson',a:-8,w:W.lesson,ref:'market-north'},{kind:'mural',a:5,w:W.mural},{kind:'stand',a:18,w:W.stand,ref:'drinks'},{kind:'lesson',a:30,w:W.lesson,ref:'northwest'}],
 south:[{kind:'badge',a:-31,w:W.badge},{kind:'stand',a:-20,w:W.stand,ref:'drinks'},{kind:'lesson',a:-8,w:W.lesson,ref:'parcel-north'},{kind:'mural',a:5,w:W.mural},{kind:'stand',a:18,w:W.stand,ref:'food'},{kind:'lesson',a:30,w:W.lesson,ref:'parcel-west'}],
};
/** the mid back wall's openings (along, per out segment): only the hall stair's slot */
export const midOpen=(sg:CSeg)=>sg.open.filter((_,k)=>sg.openId[k].startsWith('stair-'));
function placeMid(segs:CSeg[]):CItem[]{const out:CItem[]=[];
 for(const sg of segs){if(sg.wall!=='out')continue;
  if(sg.side){const s=sideById(sg.side),L=LAP.find(l=>l.side===sg.side)!,al=(a:number)=>L.up?a+s.span:s.span-a;
   for(const sp of MID_TABLE[sg.side])out.push({kind:sp.kind,wall:'out',seg:sg.i,at:al(sp.a),w:sp.w,q:sg.q,ref:sp.ref,mid:true});}}
 /* corners (lap order, six facets 8 / 8 / 4 / 4 / 8 / 8 m): a badge on the first and last long facets, the gate's letter on the second */
 for(const C of s2Corners()){const mine=segs.filter(s=>s.wall==='out'&&s.corner===C.id),L=mine.length;if(L<6)continue;
  for(const [k,kind] of [[0,'badge'],[1,'gateletter'],[L-2,'mural'],[L-1,'badge']] as [number,CKind][]){const sg=mine[k],w=kind==='mural'?Math.min(5.4,sg.len-1.2):kind==='gateletter'?Math.min(W.gateletter,sg.len-1.2):W.badge;
   out.push({kind,wall:'out',seg:sg.i,at:sg.len/2,w,q:sg.q,ref:kind==='gateletter'?C.id:undefined,mid:true});}}
 return out;}

/** polish2-P1: the ring floor's slab lanes (entrances.ts ringSkin lays the slabs; concourse.ts the joints + border courses): the border
 *  course width at both walls and the lane split, m from the inner wall */
export const RING_BORDER=.6,RING_LANE=5;

/** A wall segment by wall + index. */
export const segOf=(wall:Wall,i:number)=>concoursePlan().segs.find(s=>s.wall===wall&&s.i===i)!;
/** World point on a segment: `along` from p0, `off` out from the wall into the corridor. */
export function segAt(sg:CSeg,along:number,off=0){return {x:sg.x0+sg.tx*along+sg.nx*off,z:sg.z0+sg.tz*along+sg.nz*off};}
/** The yaw a store front needs to face the corridor (storeFronts.ts: the front faces (sin yaw, 0, -cos yaw)). */
export const frontYaw=(sg:CSeg)=>Math.atan2(sg.nx,-sg.nz);

/** The lessons on the gallery panels: COIN_QUEST spot ids (lib/town/coinQuest.ts) whose BALL_HUNT_LESSONS card the panel opens, with the
 *  title (the spot's teaching up to its first full stop: BallHuntLesson.tsx's own title rule; the test checks they match). */
export const CONCOURSE_LESSONS:Readonly<Record<string,string>>={store:'Look before it arrives',coaches:'Pick the open corner',beach:'Give and go',
 'wall-right':'First touch into space','market-north':'Make a triangle',northwest:'Step out of the shadow','parcel-north':'Two against one','parcel-west':'Get between them and your goal'};
/** week-W5 (audit Dec 14 fix 9 / T3: "a 6 m blank slab in the walkway" x 8 on the mid concourse): a TACTICS BOARD on each of the eight
 *  blank faces of the four vomitory stair cores (per core: the landing's END face, seen head-on walking the loop, and its SIDE face over
 *  the walkway), one idea each, in this TEACHING ORDER round the lap (E -> S -> W -> N, the ring's lap): shape first, then keeping the
 *  ball (triangles, width, depth), moving it (switch, overlap, third man), then winning it back. A diagram = pitch coordinates u (-1 own
 *  goal .. +1 the goal we attack, drawn to the reader's right) x v (-1 .. +1 across); dots: 'b' our team (blue), 'r' the other team
 *  (red), 'k' our keeper (gold: keepers wear their own colour); arrows: 'pass' (white: the ball) / 'run' (yellow: a player); 'link' =
 *  a thin white line (the triangle's third side). Painted flat (vertex colour); the title + tip are the concourse atlas's TACTIC cells. */
export type TacticDot=readonly [number,number,'b'|'r'|'k'];
export type TacticArrow=readonly [number,number,number,number,'pass'|'run'|'link'];
export type Tactic={id:string;title:string;tip:string;dots:readonly TacticDot[];arrows:readonly TacticArrow[]};
export const CONCOURSE_TACTICS:readonly Tactic[]=[
 {id:'shape',title:'SHAPE: 2-3-1',tip:'Spread out in your 7-a-side shape',
  dots:[[-.92,0,'k'],[-.55,-.42,'b'],[-.55,.42,'b'],[-.12,-.7,'b'],[-.18,0,'b'],[-.12,.7,'b'],[.42,0,'b']],
  arrows:[[-.92,0,-.55,.42,'pass'],[-.12,-.7,.36,-.86,'run']]},
 {id:'triangles',title:'TRIANGLES',tip:'Always give two passing options',
  dots:[[-.1,0,'b'],[.32,-.42,'b'],[.32,.42,'b'],[.16,0,'r'],[.62,.05,'r']],
  arrows:[[-.1,0,.32,-.42,'pass'],[-.1,0,.32,.42,'pass'],[.32,-.42,.32,.42,'link']]},
 {id:'width',title:'WIDTH',tip:'Stretch the pitch: use the whole width',
  dots:[[-.25,0,'b'],[.05,-.86,'b'],[.05,.86,'b'],[.3,-.18,'r'],[.3,.18,'r']],
  arrows:[[-.25,0,.05,.86,'pass'],[.05,-.86,.55,-.86,'run'],[.05,.86,.55,.86,'run']]},
 {id:'depth',title:'DEPTH',tip:'One ahead and one behind the ball',
  dots:[[0,0,'b'],[.52,.12,'b'],[-.48,-.06,'b'],[.24,-.34,'r'],[.26,.36,'r']],
  arrows:[[0,0,.52,.12,'pass'],[0,0,-.48,-.06,'pass']]},
 {id:'switch',title:'SWITCH PLAY',tip:'Crowded side? Pass to the other side',
  dots:[[-.15,-.62,'b'],[.1,-.28,'b'],[-.05,.74,'b'],[.02,-.84,'r'],[.24,-.6,'r'],[.36,-.26,'r']],
  arrows:[[-.15,-.62,-.05,.74,'pass'],[-.05,.74,.45,.74,'run']]},
 {id:'overlap',title:'OVERLAP',tip:'Run round the outside of the ball',
  dots:[[.05,-.5,'b'],[-.45,-.86,'b'],[-.15,.25,'b'],[.32,-.46,'r'],[.34,.15,'r']],
  arrows:[[-.45,-.86,.62,-.86,'run'],[.05,-.5,.62,-.86,'pass']]},
 {id:'thirdman',title:'THIRD-MAN RUN',tip:'Pass, lay it off, a third player runs',
  dots:[[-.5,0,'b'],[.08,.3,'b'],[-.22,-.42,'b'],[.2,-.06,'r'],[-.02,.62,'r']],
  arrows:[[-.5,0,.08,.3,'pass'],[.08,.3,.55,-.5,'pass'],[-.22,-.42,.55,-.5,'run']]},
 {id:'press',title:'PRESS TOGETHER',tip:'Hunt the ball as a team, not alone',
  dots:[[.45,0,'r'],[.7,-.52,'r'],[.7,.52,'r'],[-.12,0,'b'],[-.15,-.5,'b'],[-.15,.5,'b']],
  arrows:[[-.12,0,.3,0,'run'],[-.15,-.5,.42,-.3,'run'],[-.15,.5,.42,.3,'run']]},
];
/** the board (local to its face: x across the face, y up from the mid floor; metres): one size, one height on all eight */
export const TACTIC_BOARD={w:2.2,y0:2.7,y1:5.0,/** the pitch (white lines + green) */pitch:{hw:1.02,y0:2.78,y1:4.34},/** the title band */band:{y0:4.42,y1:4.92},
 /** pitch u, v -> board x, y */ux:.92,vy:.66,dot:.095} as const;

/** The Wall of Legends' plates (the old gate's wall: lib/town/comicMatchdayDress.ts MATCHDAY_WORDS.plates; the test checks they match). */
export const CONCOURSE_LEGENDS:readonly (readonly [string,string])[]=[['THE KEEPER','Last line, first pass'],['THE DEFENDER','Wins it, plays it simple'],['THE PLAYMAKER','Head up, picks the pass'],['THE STRIKER','Finishes the move']];

/** The shop windows as storeFronts mounts (kind 'kiosk': a slim flush window from the shops' own atlas, the shops' prompt + panel). The
 *  lesson panels are pictures only this round: opening the island's ball-lesson card from here needs Town's lesson queue (a first-load
 *  hook) or a second parent for BallHuntLesson's chunk (+1 async chunk = +24 B gzip in the first-load webpack runtime: branch
 *  stadium2-concourse-lessons has it working). y = the ring's floor. */
export type ConcourseMount={store:string;x:number;y:number;z:number;yaw:number;kind:'kiosk';
 bay:{width:number;depth:number;door:{x:number;w:number;h:number};window:{x0:number;x1:number;h0:number;h1:number};sign:{w:number;h0:number;h1:number}}};
export function concourseMounts():ConcourseMount[]{const P=s2Params(),{segs,items}=concoursePlan();
 return items.filter(it=>it.kind==='kiosk').map(it=>{const sg=segs.find(s=>s.wall===it.wall&&s.i===it.seg)!,p=segAt(sg,it.at),w=it.w;
  const bay={width:w,depth:0,door:{x:0,w:0,h:0},window:{x0:-w/2+.15,x1:w/2-.15,h0:.95,h1:3.05},sign:{w:Math.min(2.4,w-.6),h0:3.25,h1:3.85}};
  return {store:it.ref!,x:p.x,y:P.baseY,z:p.z,yaw:frontYaw(sg),kind:'kiosk' as const,bay};});}

/** The vending + gashapon row's recessed bay in the north outer wall (lib/town/stadiumShops.ts: the row's back = the bay's back). */
export const CONCOURSE_BAY={side:'north' as SideId,a:12.5,half:6.2,depth:1,h:3.2};
/** parts.ts hook: the cuts this side's outer block takes for the bay (along a), or none. */
export const concourseBayCuts=(side:SideId):[number,number][]=>side===CONCOURSE_BAY.side?[[CONCOURSE_BAY.a-CONCOURSE_BAY.half,CONCOURSE_BAY.a+CONCOURSE_BAY.half]]:[];

/** NPCs at the counters (stand items with `npc`) and two standing at the busiest junctions: existing stadium cast, PARKED today on the
 *  forecourt (cast.ts), moved here with their own talks; a fixed spot each (no route). yaw: the island's (0 faces +z). */
/* stadium-entrances2 (owner Dec 12, inside the Main Entrance looking out: "a person-shaped shadow on the left wall at head height with nobody
   near"): Beatrix stood in the ring 3 m behind the hall's -z wall (a -9, 2.2 m off the outer wall); the bowl casts no shadows (mount.ts F4),
   so a low sun threw her through that wall onto the hall side. The two guides now GREET in the halls: 1.6 m in from the ring end, 1.4 m off
   the wall (beside the inner door frame), facing the way in (off < 0 = into the passage, face 'out' = toward the facade). */
export const CONCOURSE_STANDERS:readonly {npc:string;side:SideId;a:number;off:number;face?:'out'}[]=[{npc:'stadium-guide-beatrix',side:'east',a:-4.6,off:-1.6,face:'out'},{npc:'stadium-guide-iris',side:'west',a:3.6,off:-1.6,face:'out'}];
export function concourseNpcSpots():{npc:string;x:number;z:number;yaw:number}[]{const {segs,items}=concoursePlan(),out:{npc:string;x:number;z:number;yaw:number}[]=[];
 for(const it of items){if(!it.npc)continue;const sg=segs.find(s=>s.wall===it.wall&&s.i===it.seg)!,p=segAt(sg,it.at+1.2,1.15);
  out.push({npc:it.npc,x:p.x,z:p.z,yaw:Math.atan2(sg.nx*.6+sg.tx*.8,sg.nz*.6+sg.tz*.8)});}
 for(const st of CONCOURSE_STANDERS){const s=sideById(st.side),D=sideDepths(s),p=s2World(s,D.outerStart-st.off,st.a),i=s2World(s,st.face==='out'?s.wall:D.lowerBack,st.a);
  out.push({npc:st.npc,x:p.x,z:p.z,yaw:Math.atan2(i.x-p.x,i.z-p.z)});}
 return out;}
/** stadium-entrances2: the Main Entrance's two greeters stand BESIDE the door frame (just outside the pylons: a = +-(half + 1.9), 2.4 m out
 *  of the wall line), not in the 12 m opening; each strolls 1.4 m along the facade and back. World points from the layout at run time. */
export function gateGreeterSpots():{npc:string;route:{x:number;z:number;pause:number}[]}[]{const s=sideById('east'),m=s.passages.find(p=>p.id==='main');if(!m)return [];
 const at=(d:number,a:number)=>{const p=s2World(s,s.wall+d,a);return {x:p.x,z:p.z};};
 return [['stadium-greeter-anouk',-1],['stadium-greeter-tomasz',1]].map(([npc,sg])=>{const a=(sg as number)*(m.half+1.9);
  return {npc:npc as string,route:[{...at(2.4,m.a+a),pause:7},{...at(3.2,m.a+a+(sg as number)*1.4),pause:4}]};});}
/** cast.ts hook: move the listed NPCs (only those the bowl parked) to their concourse spots. Returns the ids moved. */
export function parkConcourseCast(npcs:{id:string;x:number;z:number;yaw?:number;workYaw?:number;floor?:unknown}[],routes:Record<string,{x:number;z:number}[]>,parked:string[]){const moved:string[]=[];
 for(const sp of concourseNpcSpots()){if(!parked.includes(sp.npc))continue;const d=npcs.find(n=>n.id===sp.npc);if(!d)continue;
  d.x=sp.x;d.z=sp.z;d.floor=undefined;d.yaw=sp.yaw;d.workYaw=sp.yaw;if(routes[d.id])routes[d.id]=[{x:sp.x,z:sp.z}];moved.push(d.id);}
 return moved;}

/** Overhead signs: lap positions on the ring's centre line (side a or corner t). Each hangs on the side half nearer `wall`. */
export const CONCOURSE_SIGNS:readonly ({side:SideId;a:number}|{corner:string;t:number})[]=[
 {side:'east',a:-24},{side:'east',a:-9},{side:'east',a:24},{corner:'se',t:.3},{side:'south',a:20},{side:'south',a:-20},{corner:'sw',t:.7},
 {side:'west',a:24},{side:'west',a:9},{side:'west',a:-24},{corner:'nw',t:.3},{side:'north',a:-20},{side:'north',a:22},{corner:'ne',t:.7}];
/** Wayfinding targets on the ring (lap position on the inner wall's lap scale is not used: targets are world points + a kind). */
export type CTarget={word:string;kind:'gate'|'amenity';x:number;z:number;wall:Wall};
export function concourseTargets():CTarget[]{const P=s2Params(),out:CTarget[]=[],mid=(OS()+LB())/2;
 for(const q of s2Corners()){const [dE,dN]=cornerDU(q,mid),p=cornerXZ(q,.5,dE,dN),g={ne:'GATE A',se:'GATE B',sw:'GATE C',nw:'GATE D'}[q.id]!;out.push({word:g,kind:'gate',x:p.x,z:p.z,wall:'out'});}
 for(const id of ['east','west'] as SideId[]){const s=sideById(id),D=sideDepths(s),c=s2World(s,(D.lowerBack+D.outerStart)/2,0);out.push({word:id==='east'?'MAIN ENTRANCE':'WEST GATE',kind:'gate',x:c.x,z:c.z,wall:'out'});
  const F=deckFrame(s),st=s2World(s,(D.lowerBack+D.outerStart)/2,(F.stair.a0+F.stair.a1)/2);out.push({word:'UPPER LEVEL',kind:'amenity',x:st.x,z:st.z,wall:'out'});
  if(id==='east')out.push({word:'VIP SKYBOX',kind:'amenity',x:st.x,z:st.z,wall:'out'});}
 {const s=sideById(CONCOURSE_BAY.side),D=sideDepths(s),b=s2World(s,(D.lowerBack+D.outerStart)/2,CONCOURSE_BAY.a);out.push({word:'SNACKS & PRIZES',kind:'amenity',x:b.x,z:b.z,wall:'out'});}
 void P;return out;}
