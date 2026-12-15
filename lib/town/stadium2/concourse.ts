// Stadium 2 GROUND CONCOURSE dress (stadium-concourse, Dec 11 2026): the plan of concourseData.ts as TWO meshes, both drawn only while
// the camera is in the ring (under the mid slab, between the walls, or in a way in), hidden everywhere else (pitch side, decks, air,
// outside: 0 draws there):
//  - PAINT: everything solid-coloured (wall bands, counters, awnings, frames, glazing panels, banners, ceiling light strips, the floor's
//    quarter stripe and paving joints) on the island's shared vertex-colour paint (the bowl's own material: +0 programs / materials);
//  - ATLAS: everything with words or pictures (MLS GO murals in the four colour variants, the lesson gallery, the Wall of Legends, menu
//    boards, overhead wayfinding signs, the seat-entrance plaques) on ONE 1024 x 1024 canvas atlas, on a clone of the stadium labels'
//    material (= world.ts sign(): the program the island's signs already link). Painted a cell group per frame, only once the camera
//    comes within 160 m of the bowl; the canvas is released after upload (GPU 4 MB, no mips: memory rule M3); kept after (flat over trips).
// The shop windows (kind 'kiosk') and the lessons' walk-up spots are on the shops' fronts (storeFronts.ts), opened by the same prompt.
// Nothing per frame but one visibility test (a few compares + the ring lookup) in the bowl's existing update.
import * as T from 'three';
import {s2Params,inS2Bowl,sideById,sideDepths,s2Corners,cornerDU,cornerXZ,s2World,deckFrame,type S2Side} from './layout';
import {S2C,S2C_WALK} from './palette';
import {concoursePlan,midOpen,RING_BORDER,RING_LANE,segAt,CONCOURSE_Q,CONCOURSE_LESSONS,CONCOURSE_LEGENDS,CONCOURSE_SIGNS,CONCOURSE_BAY,CONCOURSE_RULES,concourseTargets,CONCOURSE_TACTICS,TACTIC_BOARD,type CSeg,type Quarter,type Tactic} from './concourseData';
import {ringAt} from './interiorView';
import type {BrandArt} from '../../stadium/dripfc';
import {STADIUM_NAME_CAPS,BRAND_WORD} from '../../stadium/dripfc';/* Dec 14 2026: the stadium's name + mark words (the switch) */
import {s2NightWeight,S2N} from './night';// N1 night core: the ring is INDOORS (lit at night)
import {entranceMouths,ringMitre,RING_W} from './entrances';
import {s2Drain} from './standsParts';

// --- atlas layout (pixels; 1024 x 1024) ----------------------------------------------------------------------------------------
/** round3-merge (owner rule): one texel of wall art <= 2.5 cm (the 256 px mural cell <= 6.4 m across) */
export const S2_ART_TEXEL=.025;
/** week-W5 (fix 9): the tactics boards' words: 8 cells of 256 x 64 in two rows UNDER the old 1024 x 1024 layout (+128 rows: +0.5 MB
 *  + 1/3 mips = ~+0.67 MB GPU while the ring atlas is resident; no new texture / material / program). false = the old 1024 x 1024 canvas and
 *  the boards' title bands stay plain ink. */
export const S2_TACTIC_WORDS=true;
const AW=1024,AH=S2_TACTIC_WORDS?1152:1024;type Rect=readonly [number,number,number,number];
export const WORDS=['GATE A','GATE B','GATE C','GATE D','MAIN ENTRANCE','WEST GATE','TO PITCH','UPPER LEVEL','VIP SKYBOX','FOOD & DRINKS','SHOPS','SNACKS & PRIZES','LEARN THE GAME','WALL OF LEGENDS','HOT FOOD','COLD DRINKS','STADIUM NAME','EXIT'] as const;
export type Word=typeof WORDS[number];
const wordRect=(w:Word):Rect=>{const i=WORDS.indexOf(w);return i<16?[(i%4)*256,Math.floor(i/4)*48,256,48]:[384+(i-16)*256,192,256,48];};
const SMALL=['▲','◀','▶','↑','A','B','C','D'] as const;type Small=typeof SMALL[number];
const smallRect=(s:Small):Rect=>[SMALL.indexOf(s)*48,192,48,48];
const muralRect=(k:number):Rect=>[k*256,240,256,140];
const legendRect=(k:number):Rect=>[k*192,380,192,300];
const menuRect=(food:boolean):Rect=>[768,food?380:530,256,150];
const lessonRect=(k:number):Rect=>[(k%4)*256,680+Math.floor(k/4)*172,256,172];
/** week-W5: a tactics board's title + tip cell (k = CONCOURSE_TACTICS order) */
export const tacticRect=(k:number):Rect=>[(k%4)*256,1024+Math.floor(k/4)*64,256,64];
const LESSON_IDS=Object.keys(CONCOURSE_LESSONS);

// --- colours ---------------------------------------------------------------------------------------------------------------------
/** stadium-entrances: the ring's floor skin (entrances.ts RING_FLOOR_Y) sits over the paving (6 cm); every floor mark here rides on it */
const RF=.065;
/** ROUND4-Q1 (R2 indoor floors >= 5 mm between different colours; T1 found the joints 4 mm under the stripe, the border 2-3 mm under the
 *  joints / mats): the ring + mid floor marks' stack over their floor (m): border course, joints, the quarter stripe, mats / bay floor */
export const FLOOR_STACK={border:.005,joint:.010,stripe:.015,mat:.020,/** week-W5: the wayfinding chevrons */way:.025} as const;
/** ROUND4-Q1 item 6: a plate / sign on a vomitory wing wall: its strip this far off the wall (the wing band, parts.ts, is 3 cm proud: 15 mm over it; its words 5 mm behind the landing cap band at .075) */
const WING_PLATE=.045;
const K={ink:'#24312f',cream:'#f4efe2',white:'#fbf8f0',stone:'#cfc6b2',steel:'#5d6766',joint:'#a89f8b',glass:'#a8dcf0',glassD:'#2f5566',light:'#fff8e2',wood:'#b98d5a',
 awn:'#f4efe2',crate:['#e0703a','#f2c14e','#7fb85a'] as const};
/** week-W5: the tactics boards' paint (the lesson panels' pitch greens + kit colours: one look for every pitch drawing in the ring) */
const TB_C={grassA:'#4f9a55',grassB:'#5aa860',blue:'#2f6fb5',red:'#d6453d',keeper:'#f2c14e',run:'#ffd23f'} as const;
const LIGHT=(ny:number)=>ny<-.5?.62:ny>.7?1.03:.8;// mount.ts paint(): the bowl's baked light

/** polish2-P1: panel joints (design system: 0.06 m x field .86; drawn 0.1 m x .82 after the first pictures: the spec's value read as a
 *  hairline at play distance) */
const JW=.05,JOINT_SHADE=.82;
/** the mid back wall's face stands this far in front of the ring's outer-wall line (parts.ts / corners.ts: outerStart - .03) */
const MID_OFF=.035;
/** wall runs between openings (sorted, merged) */
export function runsOf(len:number,open:readonly (readonly [number,number])[]):[number,number][]{const cuts=[...open].sort((a,b)=>a[0]-b[0]),out:[number,number][]=[];let at=0;
 for(const [o0,o1] of cuts){if(o0>at+.05)out.push([at,o0]);at=Math.max(at,o1);}if(len>at+.05)out.push([at,len]);return out;}

/** Triangles of one kiosk front (storeFronts.ts buildKiosk): pinned here for the ring's budget (tests/stadium2-concourse.cjs). */
export const KIOSK_TRIS=28;

type V3=[number,number,number];
/** The arrays (pure: Node tests count them). paint: positions + colours; atlas: positions + uvs; probe: every piece's height range and
 *  how far it stands from its wall (the clear-width rule). */
export function concourseArrays(){return s2Drain(concourseArrays__steps());}
/** w2b: the same arrays as a generator (yields between its passes: walls, openings, halls, ring skin, signs, the mid level, the halls' marks): identical output. */
export function* concourseArrays__steps(){const P=s2Params(),Y=P.baseY,{segs,items,mid:midItems}=concoursePlan(),pp:number[]=[],pc:number[]=[],pu:number[]=[],ap:number[]=[],au:number[]=[],probe0:{what:string;y0:number;y1:number;proud:number}[]=[];
 /* polish2-P1: `lit` may be an explicit factor (a role's own baked factor x a design-system shade, e.g. the panel joints = field x .86) */
 const col=(c:string,ny:number,lit:boolean|number)=>{const h=parseInt(c.slice(1),16),f=typeof lit==='number'?lit:lit?LIGHT(ny):1,s=(v:number)=>Math.pow(v/255,2.2)*f;return [s(h>>16&255),s(h>>8&255),s(h&255)] as V3;};
 // one triangle wound to face `n` (world), colour by its normal
 const tri=(a:V3,b:V3,c:V3,n:V3,colour:string,lit:boolean|number=true)=>{const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],x=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
  const flip=x[0]*n[0]+x[1]*n[1]+x[2]*n[2]<0,o=flip?[a,c,b]:[a,b,c],k=col(colour,n[1],lit),m=s2NightWeight({ny:n[1],h:0,kind:'mesh',tone:0,outward:false,indoor:true,facesPitch:false,role:NR});for(const v of o){pp.push(...v);pc.push(...k);pu.push(m[0],m[1]);}};
 /* N1 night: every face here is indoors; NR = the night role of what is being drawn ('strip' = a ceiling light, 'counter' = a stall) */
 let NR:string|undefined;
 const quad=(q:[V3,V3,V3,V3],n:V3,colour:string,lit:boolean|number=true)=>{tri(q[0],q[1],q[2],n,colour,lit);tri(q[0],q[2],q[3],n,colour,lit);};
 /** atlas quad: corners in order bottom-left, bottom-right, top-right, top-left (as seen from the front) */
 const aquad=(q:[V3,V3,V3,V3],r:Rect)=>{const e=.5,u0=(r[0]+e)/AW,u1=(r[0]+r[2]-e)/AW,v1=1-(r[1]+e)/AH,v0=1-(r[1]+r[3]-e)/AH,uv=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
  for(const i of [0,1,2,0,2,3]){ap.push(...q[i]);au.push(...uv[i]);}};
 /* polish2-P1: the MID concourse reuses the ring's plan lifted to its floor (`lift` = P.concourse.top; its back wall's face stands `liftOff`
    in front of the ring's outer-wall line: parts.ts / corners.ts draw it at outerStart - .03). Probes are the ring's (its own rules). */
 let lift=0,liftOff=0;const probe=(e:{what:string;y0:number;y1:number;proud:number})=>{if(!lift)probe0.push(e);};
 const W=(sg:CSeg,along:number,off:number,y:number):V3=>{const p=segAt(sg,along,off+(sg.wall==='out'?liftOff:0));return [p.x,Y+lift+y,p.z];};
 const N=(sg:CSeg):V3=>[sg.nx,0,sg.nz];
 /** ROUND4-Q1 (R4): from (px, pz) along (dx, dz) (in its own units) to the first outer-wall segment's line `inset` m into the corridor
  *  (its border course's inner edge); `open` = the hit lies in that segment's opening (mid: only the hall stairs' openings break the border) */
 const outW=segs.filter(s=>s.wall==='out'),outHit=(px:number,pz:number,dx:number,dz:number,inset:number,mid:boolean)=>{let best={o:1e9,open:false};
  for(const os of outW){const dn=dx*os.nx+dz*os.nz;if(dn>-1e-6)continue;const qx=os.x0+os.nx*inset,qz=os.z0+os.nz*inset,o=((qx-px)*os.nx+(qz-pz)*os.nz)/dn;if(!(o>0)||o>=best.o)continue;
   const hx=px+dx*o,hz=pz+dz*o,u=(hx-os.x0)*os.tx+(hz-os.z0)*os.tz;if(u<-.05||u>os.len+.05)continue;const op=mid?midOpen(os):os.open;best={o,open:op.some(([o0,o1])=>u>o0-.05&&u<o1+.05)};}
  return best.o<1e8?best:{o:mid?10-MID_OFF-RING_BORDER:10-RING_BORDER,open:false};};
 /** ROUND4-Q1: a point on the INNER wall's mitred chain (ends on the bisector with the neighbour: entrances.ts ringMitre) */
 const MT=new Map(ringMitre().map(m=>[m.sg.i,m.at])),WM=(sg:CSeg,along:number,off:number,y:number):V3=>{const p=MT.get(sg.i)!(along,off);return [p[0],Y+lift+y,p[1]];};
 /** is "along" increasing = to the right for someone facing this wall? (texts read left to right) */
 const rightward=(sg:CSeg)=>sg.tx*sg.nz-sg.tz*sg.nx>0;
 /** a flat panel on the wall */
 const wq=(sg:CSeg,a0:number,a1:number,y0:number,y1:number,p:number,colour:string,what='panel',lit:boolean|number=true)=>{quad([W(sg,a0,p,y0),W(sg,a1,p,y0),W(sg,a1,p,y1),W(sg,a0,p,y1)],N(sg),colour,lit);probe({what,y0:Y+y0,y1:Y+y1,proud:p});};
 const wa=(sg:CSeg,c:number,w:number,y0:number,y1:number,p:number,r:Rect,what='label')=>{const R=rightward(sg),l=R?c-w/2:c+w/2,rr=R?c+w/2:c-w/2;aquad([W(sg,l,p,y0),W(sg,rr,p,y0),W(sg,rr,p,y1),W(sg,l,p,y1)],r);probe({what,y0:Y+y0,y1:Y+y1,proud:p});};
 /** a block on the wall: front + top + both ends (its back is the wall) */
 const wb=(sg:CSeg,a0:number,a1:number,y0:number,y1:number,p0:number,p1:number,colour:string,what='block',top=true)=>{const n=N(sg),t:V3=[sg.tx,0,sg.tz];
  quad([W(sg,a0,p1,y0),W(sg,a1,p1,y0),W(sg,a1,p1,y1),W(sg,a0,p1,y1)],n,colour);if(top)quad([W(sg,a0,p0,y1),W(sg,a1,p0,y1),W(sg,a1,p1,y1),W(sg,a0,p1,y1)],[0,1,0],colour);
  quad([W(sg,a0,p0,y0),W(sg,a0,p1,y0),W(sg,a0,p1,y1),W(sg,a0,p0,y1)],[-t[0],0,-t[2]],colour);quad([W(sg,a1,p0,y0),W(sg,a1,p1,y0),W(sg,a1,p1,y1),W(sg,a1,p0,y1)],t,colour);
  probe({what,y0:Y+y0,y1:Y+y1,proud:p1});};
 const segFind=(wall:'in'|'out',i:number)=>segs.find(s=>s.wall===wall&&s.i===i)!;
 const Qc=(q:Quarter)=>CONCOURSE_Q[q];

 /* ROUND4-Q1: each vomitory's plaque home: the longest run of its opening over collinear facet parts (lap order), the plaque set's centre
    (the set spans c - 1.03 .. c + 1.68) as (segment, along) */
 const VOM_HOME=new Map<string,{i:number;c:number}>();{const parts:{sg:CSeg;o0:number;o1:number;id:string}[]=[];
  for(const sg of segs.filter(x=>x.wall==='in').sort((a,b)=>a.i-b.i))sg.open.forEach(([o0,o1],k)=>{if(sg.openId[k].startsWith('vom-'))parts.push({sg,o0,o1,id:sg.openId[k]});});
  for(const id of new Set(parts.map(p=>p.id))){const ps=parts.filter(p=>p.id===id),runs:{ps:typeof ps;len:number}[]=[];
   for(const p of ps){const r=runs[runs.length-1],q=r&&r.ps[r.ps.length-1];if(r&&q.o1>q.sg.len-.05&&p.o0<.05&&q.sg.nx*p.sg.nx+q.sg.nz*p.sg.nz>.9999){r.ps.push(p);r.len+=p.o1-p.o0;}else runs.push({ps:[p],len:p.o1-p.o0});}
   const best=runs.sort((a,b)=>b.len-a.len)[0];if(!best||best.len<2.8)continue;const f=best.ps[0],mid=best.len/2-.33/* the set's own centre */;
   VOM_HOME.set(id,{i:f.sg.i,c:f.o0+mid});}}
 /* week-W5 fix 9 (T3): a TACTICS BOARD (concourseData TACTIC_BOARD / CONCOURSE_TACTICS) on a core face: o = the face's foot point (world, on
    the face's plane), n = its normal, ur = the reader's right (unit, horizontal). Layers stand 6 mm apart (R2: >= 5 mm between colours),
    0.054 m proud at most; flat vertex colour (no light, no texture) + one atlas strip (title + tip). */
 const chevrons:{x:number;z:number;level:'ring'|'mid'}[]=[],TBS:{o:V3;n:V3;ur:V3;core:string;face:'end'|'side'}[]=[],tactics:{id:string;core:string;face:string;x:number;y:number;z:number;nx:number;nz:number;lap:number}[]=[];
 const tacticBoard=(b:{o:V3;n:V3;ur:V3},t:Tactic)=>{const B=TACTIC_BOARD,{o,n,ur}=b,at=(x:number,y:number,p:number):V3=>[o[0]+ur[0]*x+n[0]*p,o[1]+y,o[2]+ur[2]*x+n[2]*p];
  const R=(x0:number,x1:number,y0:number,y1:number,p:number,c:string)=>quad([at(x0,y0,p),at(x1,y0,p),at(x1,y1,p),at(x0,y1,p)],n,c);
  const hw=B.w/2,pc=B.pitch,py=(pc.y0+pc.y1)/2,X=(u:number)=>u*B.ux,Yv=(v:number)=>py+v*B.vy;
  NR='sign';/* N1 night: glows as the ring's other signs (own colour) */R(-hw,hw,B.y0,B.y1,.01,K.ink);/* the frame = the title band's ink (the ring's sign boards' colour) */
  R(-pc.hw,pc.hw,pc.y0,pc.y1,.018,K.white);/* the lines' white */const gi=.02,g0=pc.y0+gi,g1=pc.y1-gi,ge=pc.hw-gi;
  R(-ge,-.012,g0,g1,.024,TB_C.grassA);R(.012,ge,g0,g1,.024,TB_C.grassB);/* two halves = the halfway line between them */
  for(const sg of [-1,1]){const bx=ge-.28,bh=.38;R(sg>0?bx:-ge,sg>0?ge:-bx,py-bh,py+bh,.03,K.white);R(sg>0?bx+gi:-ge,sg>0?ge:-bx-gi,py-bh+gi,py+bh-gi,.036,sg>0?TB_C.grassB:TB_C.grassA);}/* the penalty areas */
  for(const [u0,v0,u1,v1,kind] of t.arrows){const x0=X(u0),y0=Yv(v0),x1=X(u1),y1=Yv(v1),L=Math.hypot(x1-x0,y1-y0),dx=(x1-x0)/L,dy=(y1-y0)/L,ex=-dy,ey=dx;
   const c=kind==='run'?TB_C.run:K.white,w=kind==='link'?.012:.022,r0=B.dot+.02,r1=kind==='link'?B.dot+.02:B.dot+.03,hl=kind==='link'?0:.12,hw2=.075,p=kind==='link'?.042:kind==='run'?.06:.054;/* runs over passes (two may meet at one spot) */
   const sx=x0+dx*r0,sy=y0+dy*r0,tx=x1-dx*r1,ty=y1-dy*r1,bx=tx-dx*hl,by=ty-dy*hl;
   quad([at(sx-ex*w,sy-ey*w,p),at(bx-ex*w,by-ey*w,p),at(bx+ex*w,by+ey*w,p),at(sx+ex*w,sy+ey*w,p)],n,c);
   if(hl)tri(at(bx-ex*hw2,by-ey*hw2,p),at(tx,ty,p),at(bx+ex*hw2,by+ey*hw2,p),n,c);}
  for(const [u,v,team] of t.dots){const cx=X(u),cy=Yv(v),r=B.dot,h=[0,1,2,3,4,5].map(i=>at(cx+r*Math.cos(i*Math.PI/3),cy+r*Math.sin(i*Math.PI/3),.048)),c=team==='r'?TB_C.red:team==='k'?TB_C.keeper:TB_C.blue;
   for(let i=1;i<5;i++)tri(h[0],h[i],h[i+1],n,c);}
  NR=undefined;
  /* the title + tip (one atlas strip, S2_TACTIC_WORDS); off = the band stays plain ink */
  if(S2_TACTIC_WORDS){const k=CONCOURSE_TACTICS.indexOf(t),r=tacticRect(k),ww=2*pc.hw-.08,hh=Math.min(B.band.y1-B.band.y0-.02,ww*r[3]/r[2]),w2=hh*r[2]/r[3],yc=(B.band.y0+B.band.y1)/2;
   aquad([at(-w2/2,yc-hh/2,.026),at(w2/2,yc-hh/2,.026),at(w2/2,yc+hh/2,.026),at(-w2/2,yc+hh/2,.026)],r);}};/* (mid level: the ring's probes do not apply; 0.054 m proud) */
 // 1. WALL BANDS (both walls, every segment, round the openings): the quarter's colour as a dado (0-1 m) with a cream line, and a high band
 yield;for(const sg of segs){const cuts=[...sg.open].sort((a,b)=>a[0]-b[0]);let at=0;const runs:[number,number][]=[];for(const [o0,o1] of cuts){if(o0>at+.05)runs.push([at,o0]);at=Math.max(at,o1);}if(sg.len>at+.05)runs.push([at,sg.len]);
  const q=Qc(sg.q);for(const [a0,a1] of runs){wq(sg,a0,a1,.02,1,.015,S2C.ink,'dado');/* stadium-polish: the dado is the building's ink on every quarter (the quarter's colour stays on the high band, the floor stripe, the frames, the banners and the signs: wayfinding, not wall paint) */wq(sg,a0,a1,1,1.1,.016,K.cream,'dado line');wq(sg,a0,a1,6.15,6.7,.015,q.paint,'high band');}
  // 8. SEAT ENTRANCES / ways out: a bright frame (white + the quarter colour) either side of every opening
  sg.open.forEach(([o0,o1],k)=>{const id=sg.openId[k],vom=id.startsWith('vom-'),H=vom?P.corner.vomCeil:6.98;
   for(const [e,sgn] of [[o0,-1],[o1,1]] as const){if(e<.05||e>sg.len-.05||sg.open.some(([p0,p1])=>sgn<0?Math.abs(p1-e)<.1:Math.abs(p0-e)<.1))continue;const a=e+sgn*.02,b=e+sgn*.55;wq(sg,Math.min(a,b),Math.max(a,b),.02,H,.03,q.paint,'entrance frame');
    const c=e+sgn*.62,d2=e+sgn*.78;wq(sg,Math.min(c,d2),Math.max(c,d2),.02,H,.03,K.white,'entrance frame');}
   if(vom&&o1-o0>1&&H+.75<=CONCOURSE_RULES.ceiling+1e-3/* stadium-join2: shape4's 7 m corner portals reach the slab: no head band / plaques over them (the corner signs say the way) */){wq(sg,o0>.05?o0-.55:0,o1<sg.len-.05?o1+.55:sg.len,H,H+.75,.03,q.paint,'vomitory head');/* ROUND4-Q1 item 5: clipped at the segment's end where the opening runs on into the next facet (two quarters' heads overlapped in one plane) */const hm=VOM_HOME.get(id),lt=('ABCD'[['ne','se','sw','nw'].indexOf(sg.corner!)]) as Small;
    /* ROUND4-Q1 (T6): the plaques ONCE per vomitory (each facet part drew its own set, off its band's end), centred on the opening's longest
       flat run (collinear facet parts, one plane); the letter plaque square (it was .45 x .5 of a square cell) */
    if(hm&&hm.i===sg.i){const c=hm.c;wa(sg,c-.75,.55,H+.1,H+.65,.05,smallRect('▲'),'plaque');wa(sg,c+.35,1.6,H+.1,H+.4,.05,wordRect('TO PITCH'),'plaque');wa(sg,c+1.45,.45,H+.145,H+.595,.05,smallRect(lt),'plaque');}}});}
 // stadium-fix13 (owner pictures: the hanging boards cut across the top of a phone's corridor view when walking under them): the boards
 // hang 6.2..6.85 m (were 5.75..6.55), 0.65 m deep, tight under the 7 m ceiling: the corridor camera (3.9 m over the floor) sees them later and smaller
 const HB0=6.2,HB1=6.85;
 // plaques hung in the opening planes of the straight-side ways (the slab is open over them: a board under the ceiling, both faces)
 const board=(x:number,z:number,ux:number,uz:number,w:number,y0:number,y1:number,front:[number,Rect,number][]|null,colour:string,back:[number,Rect,number][]|null=null)=>{
  const nx=-uz,nz=ux,c=(s:number,y:number,o=0):V3=>[x+ux*s+nx*o,Y+y,z+uz*s+nz*o];
  quad([c(-w/2,y0,.03),c(w/2,y0,.03),c(w/2,y1,.03),c(-w/2,y1,.03)],[nx,0,nz],colour);/* ROUND4-Q1 (T1: the plain back was drawn twice in one plane, ink under the cream border: 20 m2 of fights) */if(back)quad([c(-w/2,y0,-.03),c(w/2,y0,-.03),c(w/2,y1,-.03),c(-w/2,y1,-.03)],[-nx,0,-nz],colour);
  for(const s of [-w/2+.3,w/2-.3])for(const o of [.02,-.02])quad([c(s-.03,y1,o),c(s+.03,y1,o),c(s+.03,6.99,o),c(s-.03,6.99,o)],[o>0?nx:-nx,0,o>0?nz:-nz],K.steel);/* rods */
  probe({what:'hanging board',y0:Y+y0,y1:Y+6.99,proud:9});
  const put=(list0:[number,Rect,number][],o:number)=>{const yy=(y0+y1)/2;
   /* ROUND4-Q1 (T6): the set scaled to lie inside the board, 5 cm clear of its ends (a corner tunnel's GATE + arrow ran past a 3.4 m board) */
   const ext=Math.max(...list0.map(([s0,r,w0])=>Math.abs(s0)+Math.min(w0,(y1-y0-.1)*r[2]/r[3])/2)),fs=Math.min(1,(w/2-.05)/ext),list=list0.map(([s0,r,w0])=>[s0*fs,r,w0*fs] as [number,Rect,number]);
   for(const [s,r,w0] of list){const ww=Math.min(w0,(y1-y0-.1)*r[2]/r[3])/* ROUND4-Q1 (T6): inside the board, 5 cm clear top + bottom (MAIN ENTRANCE / WEST GATE overran the 0.65 m boards) */,hh=ww*r[3]/r[2],L=o>0?s-ww/2:s+ww/2,Rr=o>0?s+ww/2:s-ww/2;
   aquad([c(L,yy-hh/2,o),c(Rr,yy-hh/2,o),c(Rr,yy+hh/2,o),c(L,yy+hh/2,o)],r);}};
  if(front)put(front,.05);else put([[0,wordRect('STADIUM NAME'),Math.min(2.4,(y1-y0-.2)*256/48,w-.7)]],.05);/* round3-merge: a face with no words of its own carries the name */if(back)put(back,-.05);
  /* polish2-P1 (audit B4: "the backs of the hanging signs are plain black rectangles"): a back with nothing on it is ink inside a 0.08 m
     cream border (the design system's sign rule), not a bare board */
  else{quad([c(-w/2,y0,-.03),c(w/2,y0,-.03),c(w/2,y1,-.03),c(-w/2,y1,-.03)],[-nx,0,-nz],K.cream);const e=.08;quad([c(-w/2+e,y0+e,-.038),c(w/2-e,y0+e,-.038),c(w/2-e,y1-e,-.038),c(-w/2+e,y1-e,-.038)]/* ROUND4-Q1: 8 mm over the cream border (4 mm fought at 120 m: hallE-09) */,[-nx,0,-nz],colour);put([[0,wordRect('STADIUM NAME'),Math.min(2.4,(y1-y0-.2)*256/48,w-.7)]],-.055/* ROUND4-Q1 (T6): 17 mm over the ink inset */);}};;
 yield;for(const sg of segs){if(!sg.side)continue;sg.open.forEach(([o0,o1],k)=>{const id=sg.openId[k],p=segAt(sg,(o0+o1)/2,0),w=Math.min(5.2,o1-o0-1);
  // the board faces the corridor: its +normal = the wall's normal (u = the wall's rightward direction for a reader facing it)
  const R=rightward(sg),ux=R?sg.tx:-sg.tx,uz=R?sg.tz:-sg.tz;
  const word:Word=id==='main'?'MAIN ENTRANCE':id==='gate-w'?'WEST GATE':id.startsWith('stair-')?'UPPER LEVEL':'TO PITCH';
  const items:[number,Rect,number][]=sg.wall==='in'?[[-1.5,smallRect('▲'),.6],[.4,wordRect('TO PITCH'),2.8]]:id.startsWith('stair-')?(sg.side==='east'?[[-1.3,wordRect('UPPER LEVEL'),2.3],[1.3,wordRect('VIP SKYBOX'),2.3]]:[[-1.5,smallRect('↑'),.6],[.4,wordRect('UPPER LEVEL'),2.8]]):[[0,wordRect(word),3.6]];
  board(p.x,p.z,ux,uz,w,HB0,HB1,items,K.ink);});}
 // corner tunnels (outer wall): the gate's name on a board in the opening plane
 yield;for(const sg of segs){if(sg.side||sg.wall!=='out')continue;sg.open.forEach(([o0,o1])=>{if(o1-o0<3)return;const p=segAt(sg,(o0+o1)/2,0),R=rightward(sg),ux=R?sg.tx:-sg.tx,uz=R?sg.tz:-sg.tz,
  g=({ne:'GATE A',se:'GATE B',sw:'GATE C',nw:'GATE D'} as Record<string,Word>)[sg.corner!];board(p.x,p.z,ux,uz,Math.min(4.2,o1-o0-.6),HB0,HB1,[[-.3,wordRect(g),2.8],[1.7,smallRect('▶'),.5]],K.ink);});}

 // 2-7. THE ITEMS
  let midStart=-1,midTris=0;const tally=(from:number)=>{midTris+=(pp.length+ap.length-from)/9;};
  /* round3-merge (owner picture 1 (a)): wall art (murals, badges, lessons, legends) lies wholly on its wall face: never across an opening
     (the hall stair's mouth, a gate, a passage) with .4 m clear; moved along its wall to the nearest free stretch. Kept in S2_ART_FIT. */
  const ART=['mural','badge','lesson','legends'],fitAt=(sg:CSeg,at:number,h:number)=>{const M2=.4,bad=(c:number)=>c-h<M2||c+h>sg.len-M2||sg.open.some(([o0,o1])=>c+h>o0-M2&&c-h<o1+M2);
   if(!bad(at))return at;for(let k=1;k<=400;k++)for(const sgn of [1,-1]){const c=at+sgn*k*.25;if(!bad(c))return c;}return at;};
  for(const it of [...items,...midItems]){const sg=segFind(it.wall,it.seg),c=ART.includes(it.kind)?fitAt(sg,it.at,it.w/2):it.at,h=it.w/2,q=Qc(it.q);lift=it.mid?P.concourse.top:0;liftOff=it.mid?MID_OFF:0;if(it.mid&&midStart<0)midStart=pp.length+ap.length;
  NR=it.kind==='stand'||it.kind==='kiosk'?'counter':undefined;
  if(it.kind==='stand'){const food=it.ref==='food';
   wq(sg,c-h,c+h,.02,3.1,.02,q.light,'stand back');
   wb(sg,c-h+.2,c+h-.2,0,1.02,.02,.33,K.wood,'counter',false/* week-W5: its top is under the counter top slab (wider + deeper, sitting on it): never seen */);wb(sg,c-h+.1,c+h-.1,1.02,1.1,.02,.35,K.cream,'counter top');
   if(!it.mid)for(let k=0;k<3;k++){const x=c-h+1+k*(it.w-2)/2;wb(sg,x-.25,x+.25,1.1,1.36,.06,.3,K.crate[k],'counter goods');}
   for(const s of [-1,1])wb(sg,c+s*h-(s>0?.16:0),c+s*h+(s<0?.16:0),0,3.62,.02,.22,K.ink,'stand post');
   // the awning: stripes sloping out and down (3.62 -> 3.3 m at 0.34 m out) + a valance
   const n=Math.max(4,Math.round(it.w/1)),sw=(it.w-.1)/n;for(let k=0;k<n;k++){const a0=c-h+.05+k*sw,a1=a0+sw,cc=k%2?K.awn:q.paint;
    quad([W(sg,a0,.02,3.62),W(sg,a1,.02,3.62),W(sg,a1,.34,3.32),W(sg,a0,.34,3.32)],[sg.nx*.7,.7,sg.nz*.7],cc);quad([W(sg,a0,.34,3.08),W(sg,a1,.34,3.08),W(sg,a1,.34,3.32),W(sg,a0,.34,3.32)],N(sg),cc);}
   probe({what:'awning',y0:Y+3.08,y1:Y+3.62,proud:.34});
   wq(sg,c-1.05,c+1.05,1.45,2.72,.03,K.ink,'menu frame');wa(sg,c,1.95,1.5,1.5+1.95*150/256,.05,menuRect(food),'menu');
   wq(sg,c-1.45,c+1.45,3.72,4.32,.03,K.ink,'header');wa(sg,c,2.6,3.78,3.78+2.6*48/256,.05,wordRect(food?'HOT FOOD':'COLD DRINKS'),'header');}
  else if(it.kind==='window'){wq(sg,c-h-.15,c+h+.15,1.75,4.65,.02,K.glassD,'window frame');wq(sg,c-h,c+h,1.9,4.5,.04,K.glass,'glazing',false);
   wq(sg,c-.04,c+.04,1.9,4.5,.05,K.cream,'mullion');wq(sg,c-h,c+h,3.17,3.25,.05,K.cream,'transom');wb(sg,c-h-.2,c+h+.2,1.66,1.76,.02,.2,K.cream,'sill');}
  else if(it.kind==='mural'){wq(sg,c-h,c+h,.95,6.0,.02,q.paint,'mural frame');wq(sg,c-h+.18,c+h-.18,1.13,5.82,.03,K.white,'mural ground');const lw=Math.min(it.w-.5,S2_ART_TEXEL*256),lh=lw*140/256,ly=(1.13+5.82)/2-lh/2;/* round3-merge (picture 1 (b)): <= 2.5 cm a texel (was 8.9 m over 256 px = 3.5 cm, and over the frame's top) */wa(sg,c,lw,ly,ly+lh,.05,muralRect(q.logo),'mural');}
  else if(it.kind==='badge'){wq(sg,c-h,c+h,1.25,4.8,.02,q.paint,'badge');wq(sg,c-h+.12,c+h-.12,2.4,3.9,.03,K.ink,'badge ground');wa(sg,c,it.w-.35,2.5,2.5+(it.w-.35)*140/256,.05,muralRect(q.logo),'badge');}
  else if(it.kind==='lesson'){const k=Math.max(0,LESSON_IDS.indexOf(it.ref!));wq(sg,c-h,c+h,.95,3.3,.02,K.ink,'lesson frame');wa(sg,c,it.w-.3,1.08,1.08+(it.w-.3)*172/256,.04,lessonRect(k),'lesson');
   wq(sg,c-1.35,c+1.35,3.42,3.98,.02,q.paint,'lesson header');wa(sg,c,2.4,3.47,3.47+2.4*48/256,.04,wordRect('LEARN THE GAME'),'lesson header');}
  else if(it.kind==='legends'){wb(sg,c-h,c+h,0,.5,.02,.3,K.stone,'legends plinth');wq(sg,c-h,c+h,.5,4.75,.02,K.ink,'legends wall');wq(sg,c-h-.1,c+h+.1,4.75,4.9,.03,'#c9a94a','legends cap');
   const bw=(it.w-.4)/4;for(let k=0;k<4;k++){const x=c-h+.2+bw*(k+.5)*1,R=rightward(sg),xx=R?x:2*c-x;wa(sg,xx,bw-.12,.7,.7+(bw-.12)*300/192,.04,legendRect(k),'legend');}
   wa(sg,c,3.3,4.12,4.12+3.3*48/256,.05,wordRect('WALL OF LEGENDS'),'legends header');}
  else if(it.kind==='bay'){// the machines' bay (its recess is the bowl's: parts.ts): a bright frame, a back panel, the header
   const b=CONCOURSE_BAY,d=b.depth;wq(sg,c-h-.5,c-h,.02,b.h+.6,.03,q.paint,'bay frame');wq(sg,c+h,c+h+.5,.02,b.h+.6,.03,q.paint,'bay frame');wq(sg,c-h,c+h,b.h,b.h+.6,.03,q.paint,'bay frame');
   wq(sg,c-h+.05,c+h-.05,.02,b.h-.05,-d+.02,q.light,'bay back');wq(sg,c-2,c+2,b.h+.62,b.h+1.4,.03,K.ink,'bay header');/* ROUND4-Q1 (T6): the words' own board (they hung on the bare wall) */wa(sg,c,3.6,b.h+.66,b.h+.66+3.6*48/256,.05,wordRect('SNACKS & PRIZES'),'bay header');
   const f=[W(sg,c-h,-d+.03,RF+FLOOR_STACK.mat),W(sg,c+h,-d+.03,RF+FLOOR_STACK.mat),W(sg,c+h,1.6,RF+FLOOR_STACK.mat),W(sg,c-h,1.6,RF+FLOOR_STACK.mat)];quad(f as [V3,V3,V3,V3],[0,1,0],q.light);}
  else if(it.kind==='kiosk'){// the window itself is the shops' (storeFronts.ts); here: a quarter-colour surround and a floor mat
   wq(sg,c-h-.35,c-h,.02,4.1,.02,q.paint,'kiosk surround');wq(sg,c+h,c+h+.35,.02,4.1,.02,q.paint,'kiosk surround');wq(sg,c-h,c+h,3.95,4.25,.02,q.paint,'kiosk surround');
   const f=[W(sg,c-1,1.9,RF+FLOOR_STACK.mat),W(sg,c+1,1.9,RF+FLOOR_STACK.mat),W(sg,c+1,3.4,RF+FLOOR_STACK.mat),W(sg,c-1,3.4,RF+FLOOR_STACK.mat)];quad(f as [V3,V3,V3,V3],[0,1,0],q.paint);}
  else if(it.kind==='gateletter'){// stadium-entrances2: the gate's big letter on the facet either side of its tunnel (quarter colour, ink letter cell)
   const lt=({ne:'A',se:'B',sw:'C',nw:'D'} as Record<string,'A'|'B'|'C'|'D'>)[it.ref!]??'A',lw=Math.min(3,it.w-.6);
   wq(sg,c-h,c+h,1.15,5.85,.02,q.paint,'gate letter');wa(sg,c,lw,1.5,1.5+lw,.04,smallRect(lt),'gate letter');wa(sg,c,lw,4.85,4.85+lw*48/256,.04,wordRect(('GATE '+lt) as Word),'gate letter');}}
 lift=0;liftOff=0;if(midStart>=0)tally(midStart);

 NR=undefined;/* N1 night: the items' roles end here */
 // 11. THE HALLS (stadium-entrances2; owner Dec 12, inside the Main Entrance looking out): the Main Entrance and the West Gate passages
 //     (outer block, ring end d = outerStart .. the facade d = wall; walls at a = +-half) get a welcome supergraphic on the wall on your left
 //     going out (the MLS GO mark in the quarter's colour + MLS GO STADIUM), two quarter-colour banners on the other wall, a board at the
 //     ring end for arrivals (TO PITCH ahead, SHOPS / UPPER LEVEL to their sides) and an EXIT board inside the mouth for leavers (its back:
 //     MLS GO STADIUM for arrivals). All past the mouth's dark first metres (entrances.ts: the mat + 4 m), above the 1.1 m skirting.
 yield;for(const sd of ['east','west'] as const){const s=sideById(sd),m=s.passages[0];if(!m)continue;const D=sideDepths(s),q=Qc(sd as Quarter);
  const H=(d:number,a:number,y:number):V3=>{const p=s2World(s,d,m.a+a);return [p.x,Y+y,p.z];};
  const outV:[number,number]=s.axis==='x'?[s.out,0]:[0,s.out],aV:[number,number]=s.axis==='x'?[0,1]:[1,0];
  const left=-(outV[0]*aV[1]-outV[1]*aV[0])>0?1:-1;/* the a side on a leaver's left (facing out: right = (-fz, fx)) */
  const hw=m.half,d0=D.outerStart,voidAt=s.wall-(sd==='east'?3.4:2.8)-4.2;
  // the supergraphic on the leaver's left wall: panel in the quarter colour, white ground, the mark and the name (reads for a viewer facing it)
  {const a=left*(hw-.02),n:V3=[-left*aV[0],0,-left*aV[1]],e0=d0+1,e1=Math.min(voidAt,d0+10.2),rt:[number,number]=[n[2],-n[0]];/* viewer's right */
   const P2=(d:number,y:number,p:number):V3=>{const b=H(d,a-left*p,y);return b;};
   const dirR=(rt[0]*outV[0]+rt[1]*outV[1])>0?1:-1;/* +d (toward the facade) is the viewer's right? */
   const span=(c:number,w:number,y0:number,y1:number,p:number):[V3,V3,V3,V3]=>{const l=c-dirR*w/2,r=c+dirR*w/2;return [P2(l,y0,p),P2(r,y0,p),P2(r,y1,p),P2(l,y1,p)];};
   const c=(e0+e1)/2,w=e1-e0;quad(span(c,w,1.25,6.55,.02),n,q.paint);quad(span(c,w-.4,1.45,6.35,.03),n,K.white);probe({what:'hall supergraphic',y0:Y+1.25,y1:Y+6.55,proud:.03});
   const mw=Math.min(w-1.2,7.4,S2_ART_TEXEL*256);/* round3-merge: the 2.5 cm texel cap */aquad(span(c,mw,2.55,2.55+mw*140/256,.045),muralRect(q.logo));const ww=Math.min(w-1.6,5.6);aquad(span(c,ww,1.6,1.6+ww*48/256,.045),wordRect('STADIUM NAME'));}
  // two banners off the other wall (across the hall, both faces + a point), under the light strips' line
  for(const dd of [d0+4.5,d0+9]){const a0=-left*(hw-.35),a1=-left*(hw-1.75),t:V3=[outV[0],0,outV[1]];
   for(const sg2 of [1,-1]){const o=sg2*.012,n:V3=[t[0]*sg2,0,t[2]*sg2];quad([H(dd+o,a0,5.45),H(dd+o,a1,5.45),H(dd+o,a1,6.95),H(dd+o,a0,6.95)],n,q.paint);tri(H(dd+o,a0,5.45),H(dd+o,a1,5.45),H(dd+o,(a0+a1)/2,4.95),n,q.light);}
   probe({what:'hall banner',y0:Y+4.95,y1:Y+6.95,proud:9});}
  // the ring-end board, read by arrivals (its front faces the facade): SHOPS (the ring kiosks: -a) / TO PITCH (ahead) / UPPER LEVEL (the stair: +a)
  {const st=deckFrame(s).stair,stairA=Math.sign((st.a0+st.a1)/2)||1,b=H(d0+.8,0,0),u:[number,number]=[outV[1],-outV[0]];/* front normal = out: u = (nz, -nx) */
   const sA=(u[0]*aV[0]+u[1]*aV[1])>0?1:-1;/* +a along u? */const ux=u[0],uz=u[1],bw=2*hw-1.2,k=sA*stairA,f=Math.min(1,bw/10.8),e=5.15;
   const it:[number,Rect,number][]=([[-.95,smallRect('▲'),.45],[.55,wordRect('TO PITCH'),2.3],
    [k*(e-1.4),wordRect('UPPER LEVEL'),2.0],[k*(e-.2),smallRect(k>0?'▶':'◀'),.4],[-k*(e-1.25),wordRect('SHOPS'),1.6],[-k*(e-.2),smallRect(k>0?'◀':'▶'),.4]] as [number,Rect,number][]).map(([x,r,w])=>[x*f,r,w*f]);
   board(b[0],b[2],ux,uz,bw,5.75,6.55,it,K.ink);}
  // the EXIT board inside the mouth (front faces the ring: read by leavers), its back: MLS GO STADIUM (read by arrivals)
  {const b=H(s.wall-4.4,0,0),u:[number,number]=[-outV[1],outV[0]];board(b[0],b[2],u[0],u[1],Math.min(6,2*hw-2),5.75,6.55,[[-1.05,smallRect('▲'),.45],[.55,wordRect('EXIT'),2.3]],K.ink,[[0,wordRect('STADIUM NAME'),3.6]]);}}

 // 10. CEILING + FLOOR, 9. the floor stripe: along the INNER wall's segments (offsets into the corridor; the corridor is 10 m everywhere)
 const ins=segs.filter(s=>s.wall==='in');let dash=0;
 yield;for(const sg of ins){const q=Qc(sg.q),ext=sg.side?0:.25;
  // the stripe (0.5 m, the quarter's colour) 3.5 m out from the inner wall; corner pieces overlap their ends a little (no gaps at the facet joints)
  /* ROUND4-Q1 item 8 (gs-d2-ring-20: gaps + kinks + a loose square at every bend; neighbours of two quarters overlapping in one plane):
     MITRED at the facet joints (entrances.ts ringMitre: the shared bisector), one edge shared with the neighbour */
  for(const [o0,o1] of [[3.25,3.75]] as const)quad([WM(sg,0,o0,RF+FLOOR_STACK.stripe),WM(sg,sg.len,o0,RF+FLOOR_STACK.stripe),WM(sg,sg.len,o1,RF+FLOOR_STACK.stripe),WM(sg,0,o1,RF+FLOOR_STACK.stripe)],[0,1,0],q.paint);void ext;
  /* polish2-P1 (audit C1 / C2): the ring's paving reads as SLABS: entrances.ts ringSkin lays two-tone 6 x 5 m slabs in running bond (the
     inner lane's ends at 6 k, the outer lane's at 3 + 6 k); the joints here sit on the slabs' edges in the joint role (they were tan
     full-width lines every 3 m) plus the long joint between the lanes; the corners keep one joint per facet */
  /* ROUND4-Q1 (R4 / T3: every line ends on an edge, a border or another line): a joint across an OPENING of either wall (no border
     course there) runs to the floor's own edge (the inner wall line / RING_W); every facet's start (straight sides too) has its joint ON
     the mitre line, so the long lane joint and the cross joints of the last slab end on it */
  const yj=RF+FLOOR_STACK.joint,jq=(a:number,o0:number,o1:number)=>quad([W(sg,a-.03,o0,yj),W(sg,a+.03,o0,yj),W(sg,a+.03,o1,yj),W(sg,a-.03,o1,yj)],[0,1,0],S2C_WALK.joint);
  const os=segs.find(s=>s.wall==='out'&&s.i===sg.i)!/* the outer wall's facing segment (same index) */,inOpen=(a:number)=>sg.open.some(([o0,o1])=>a>o0-.05&&a<o1+.05),
   outOpen=(a:number)=>{const p=segAt(sg,a,10),u=(p.x-os.x0)*os.tx+(p.z-os.z0)*os.tz;return os.open.some(([o0,o1])=>u>o0-.05&&u<o1+.05);};
  {const t=(o:number,k:number):V3=>{const p=WM(sg,0,o,yj);return [p[0]+sg.tx*k,p[1],p[2]+sg.tz*k];},i0=inOpen(0)?0:RING_BORDER,p0=WM(sg,0,0,0),p1=WM(sg,0,1,0),
    h=outHit(p0[0],p0[2],p1[0]-p0[0],p1[2]-p0[2],RING_BORDER,false),i1=outOpen(0)||h.open?RING_W:h.o;/* the outer border's real inner edge (the outer facets do not line up with the inner ones) */
   quad([t(i0,-.03),t(i0,.03),t(i1,.03),t(i1,-.03)],[0,1,0],S2C_WALK.joint);}
  if(sg.side){
   for(let a=3;a<sg.len-.5;a+=3){const inner=a%6<1e-6,pa=segAt(sg,a,0),h=outHit(pa.x,pa.z,sg.nx,sg.nz,RING_BORDER,false);jq(a,inner?(inOpen(a)?0:RING_BORDER):RING_LANE,inner?RING_LANE:(outOpen(a)||h.open?RING_W:h.o));}
   quad([W(sg,0,RING_LANE-.03,yj),W(sg,sg.len,RING_LANE-.03,yj),W(sg,sg.len,RING_LANE+.03,yj),W(sg,0,RING_LANE+.03,yj)],[0,1,0],S2C_WALK.joint);}
  /* the 0.6 m BORDER COURSE (floorDark) at the inner wall's foot, between its openings (was a 0.25 m tan strip that read as a gap) */
  for(const [a0,a1] of runsOf(sg.len,sg.open))quad([W(sg,a0,0,RF+FLOOR_STACK.border),W(sg,a1,0,RF+FLOOR_STACK.border),W(sg,a1,RING_BORDER,RF+FLOOR_STACK.border),W(sg,a0,RING_BORDER,RF+FLOOR_STACK.border)],[0,1,0],S2C_WALK.floorDark);
  // light strips: two lines, 4 m lit / 2 m dark, bright (unlit colour: no light, no emissive)
  for(const off of [2.4,7.6]){const yC=6.975;for(let a=(dash%6);a<sg.len;a+=6){const a1=Math.min(sg.len,a+4);if(a1-a<.5)continue;
    NR='strip';quad([W(sg,a,off-.28,yC),W(sg,a1,off-.28,yC),W(sg,a1,off+.28,yC),W(sg,a,off+.28,yC)],[0,-1,0],K.light,false);NR=undefined;}}
  dash=(dash+Math.ceil(sg.len))%6;probe({what:'ceiling',y0:Y+6.97,y1:Y+6.98,proud:9});
  // banners (the quarter's colours) hanging across from the walls, alternating sides, every 12 m on straight runs; one per corner
  const ban=(a:number,fromInner:boolean)=>{const o0=fromInner?.35:8.25,o1=fromInner?1.75:9.65,n1:V3=[sg.tx,0,sg.tz],n2:V3=[-sg.tx,0,-sg.tz];
   for(const n of [n1,n2]){const s=n===n1?.012:-.012;quad([W(sg,a+s,o0,5.45),W(sg,a+s,o1,5.45),W(sg,a+s,o1,6.95),W(sg,a+s,o0,6.95)],n,q.paint);
    tri(W(sg,a+s,o0,5.45),W(sg,a+s,o1,5.45),W(sg,a+s,(o0+o1)/2,4.95),n,q.light);}
   probe({what:'banner',y0:Y+4.95,y1:Y+6.95,proud:9});};
  if(sg.side)for(let a=6,k=0;a<sg.len-2;a+=12,k++){if(sg.open.some(([o0,o1])=>a>o0-1&&a<o1+1))continue;ban(a,k%2===0);}else if(sg.len>3&&sg.open.length===0)ban(sg.len/2,true);}

 // the border course at the OUTER wall's foot too (between its openings)
 yield;for(const sg of segs.filter(s=>s.wall==='out'))for(const [a0,a1] of runsOf(sg.len,sg.open))quad([W(sg,a0,0,RF+FLOOR_STACK.border),W(sg,a1,0,RF+FLOOR_STACK.border),W(sg,a1,RING_BORDER,RF+FLOOR_STACK.border),W(sg,a0,RING_BORDER,RF+FLOOR_STACK.border)],[0,1,0],S2C_WALK.floorDark);

 /* week-W5 (audit wayfinding at child height): a FLOOR CHEVRON in front of every way in / out of the ring (to the pitch: the passages +
    the corner vomitories; out: the halls + the corner gate tunnels; up: the hall stairs' slots), centred on the opening's longest flat run,
    0.8-1.75 m into the corridor, apex to the mouth: one white road-marking V (2 quads), 5 mm over the kiosk mats (FLOOR_STACK.way) */
 const chev=(P0:(u:number,off:number)=>V3)=>{const arm=(sg:number)=>quad([P0(0,.8),P0(sg*.18,.8),P0(sg*.78,1.75),P0(sg*.6,1.75)],[0,1,0],K.white);arm(-1);arm(1);};
 yield;{const best=new Map<string,{sg:CSeg;c:number;len:number}>();for(const sg of segs)sg.open.forEach(([o0,o1],k)=>{const id=sg.wall+':'+sg.openId[k],b=best.get(id);if(!b||o1-o0>b.len)best.set(id,{sg,c:(o0+o1)/2,len:o1-o0});});
  for(const {sg,c} of best.values()){const y=RF+FLOOR_STACK.way;chev((u,off)=>W(sg,c+u,off,y));chevrons.push({x:segAt(sg,c,0).x,z:segAt(sg,c,0).z,level:'ring'});}}
 // 9. OVERHEAD SIGNS: boards across the side halves of the corridor, both faces: the next way in / out ahead and the next amenity ahead
 const T2=concourseTargets(),inner=ins,lapLen=inner.reduce((a,s)=>a+s.len,0);
 const lapAt=(x:number,z:number)=>{let best=1e9,lap=0;for(const s of inner){const u=Math.max(0,Math.min(s.len,(x-s.x0)*s.tx+(z-s.z0)*s.tz)),d=Math.hypot(x-s.x0-s.tx*u,z-s.z0-s.tz*u);if(d<best){best=d;lap=s.lap+u;}}return lap;};
 const tl=T2.map(t=>({...t,lap:lapAt(t.x,t.z)}));
 const sAt=CONCOURSE_SIGNS.map(spec=>{let sg:CSeg,along:number;
  if('side' in spec){sg=inner.find(s=>s.side===spec.side)!;const s=sideById(spec.side),up=spec.side==='east'||spec.side==='north';along=up?spec.a+s.span:s.span-spec.a;}
  else{const q=s2Corners().find(c=>c.id===spec.corner)!,[dE,dN]=cornerDU(q,19),p=cornerXZ(q,spec.t,dE,dN),lap=lapAt(p.x,p.z);sg=inner.find(s=>lap>=s.lap&&lap<=s.lap+s.len)!;along=lap-sg.lap;}
  return {sg,along,lap:sg.lap+along};});
 /* round3-merge (owner picture 1 (f): "GATE C / UPPER LEVEL" twice in a row): a face that says exactly what the previous board along the
    walker's way said (same gate + same amenity ahead, within SIGN_DUP m) is not drawn: one board per junction. Its back keeps its own words. */
 const SIGN_DUP=40,aheadAt=(lap:number,dir:1|-1,kind:'gate'|'amenity')=>{let best:typeof tl[number]|null=null,bd=1e9;for(const t of tl){if(t.kind!==kind)continue;let d=(t.lap-lap)*dir;if(d<0)d+=lapLen;if(d<3)continue;if(d<bd){bd=d;best=t;}}return best?best.word:'';};
 const dupFace=(k:number,dir:1|-1)=>{const me=sAt[k],key=aheadAt(me.lap,dir,'gate')+'|'+aheadAt(me.lap,dir,'amenity');
  for(let j=0;j<sAt.length;j++){if(j===k)continue;let d=(me.lap-sAt[j].lap)*dir;if(d<0)d+=lapLen;/* j is behind the walker going dir */if(d>0&&d<SIGN_DUP&&aheadAt(sAt[j].lap,dir,'gate')+'|'+aheadAt(sAt[j].lap,dir,'amenity')===key)return true;}return false;};
 yield;CONCOURSE_SIGNS.forEach((_spec,k)=>{const {sg,along}=sAt[k];
  const lap=sg.lap+along,fromInner=k%2===0,o0=fromInner?.7:5.8,o1=fromInner?4.2:9.3,y0=5.55,y1=6.65,mid=W(sg,along,(o0+o1)/2,0);
  const ahead=(dir:1|-1,kind:'gate'|'amenity')=>{let best:typeof tl[number]|null=null,bd=1e9;for(const t of tl){if(t.kind!==kind)continue;let d=(t.lap-lap)*dir;if(d<0)d+=lapLen;if(d<3)continue;if(d<bd){bd=d;best=t;}}return best!.word as Word;};
  // board across the corridor (u = the corridor's cross direction), its +normal = the lap direction
  const ux=sg.nx,uz=sg.nz,w=o1-o0,cx=mid[0],cz=mid[2];
  // two lines: the gate ahead (top) and the amenity ahead (bottom), each face its own direction
  const lines=(dir:1|-1):[number,Rect,number][]=>[[-1.3,smallRect('▲'),.4],[.25,wordRect(ahead(dir,'gate')),2.45]];
  const lines2=(dir:1|-1):[number,Rect,number][]=>[[-1.3,smallRect('▲'),.4],[.25,wordRect(ahead(dir,'amenity')),2.45]];
  // the front face (normal = +lap) is read by walkers going -lap; build two boards stacked (gate over amenity) sharing the rods
  const bx=-uz,bz=ux;/* board normal */const fwdIsLap=bx*sg.tx+bz*sg.tz>0;
  const dF=fwdIsLap?-1:1,dB=fwdIsLap?1:-1,offF=dupFace(k,dF),offB=dupFace(k,dB);if(offF&&offB)return;/* both faces repeat the last board: none here */
  board(cx,cz,ux,uz,w,y0+.56,y1,offF?null:lines(dF),K.ink,offB?null:lines(dB));
  board(cx,cz,ux,uz,w,y0,y0+.5,offF?null:lines2(dF),q2(sg.q),offB?null:lines2(dB));});
 // 12. THE MID CONCOURSE + THE HALL STAIRS (polish2-P1; audit D1-D3: "floor, back wall and ceiling nearly one colour with nothing on them",
 //     B2 / B3: the hall stair's blank walls). The floor is the DECK role (palette.ts s2Face: the slab's top); here, on the ring's plan
 //     lifted to the mid floor: 3 m cross joints, the quarter's stripe 1.5 m in from the parapet, a 0.6 m border course at the back wall;
 //     the back wall: the cream line over parts.ts's ink dado, panel joints every 4 m (field x .86), the quarter's 0.4 m cap band under the
 //     soffit; the vomitory blades: dado, cap band, an UPPER LEVEL sign; the hall stair: a string band along the flight, panel joints, the
 //     cap band in line with the concourse's, the MLS GO mark on the landing's end wall. Drawn with the ring's two meshes (visible from the
 //     ring up to the soffit: update()); no collider, nothing more than 0.35 m proud.
 yield;const midT0=pp.length+ap.length;{const M=P.concourse.top,SO=P.upper.soffit-M,FIELD=1.02/* palette s2Light: the lit back wall (tone lit) */,PAR=P.decks.rail.t+.05;
  lift=M;
  for(const sg of ins){const q=Qc(sg.q),ext=sg.side?0:.25,s0=PAR+1.5,s1=s0+.5;
   quad([WM(sg,0,s0,FLOOR_STACK.stripe),WM(sg,sg.len,s0,FLOOR_STACK.stripe),WM(sg,sg.len,s1,FLOOR_STACK.stripe),WM(sg,0,s1,FLOOR_STACK.stripe)],[0,1,0],q.paint);void ext;/* ROUND4-Q1: mitred, the ring's stack */
   /* ROUND4-Q1 (R4 / T3): each joint ends ON the back wall's border course (it ran 3.5 cm onto it; 12-14 cm at the corners), or at the wall
      itself across the hall stair's opening (no border there: it stopped 0.6 m short); a corner facet's joint lies on the mitre line */
   const yj=FLOOR_STACK.joint,mj=(px:number,pz:number,dx:number,dz:number,k0:[number,number])=>{const h=outHit(px,pz,dx,dz,MID_OFF+RING_BORDER,true),e=h.open?outHit(px,pz,dx,dz,MID_OFF,true).o:h.o,
     at=(o:number,k:number):V3=>[px+dx*o+k0[0]*k,Y+lift+yj,pz+dz*o+k0[1]*k];quad([at(PAR,-.03),at(PAR,.03),at(e,.03),at(e,-.03)],[0,1,0],S2C_WALK.joint);};
   if(sg.side){for(let a=3;a<sg.len-.5;a+=3){const pa=segAt(sg,a,0);mj(pa.x,pa.z,sg.nx,sg.nz,[sg.tx,sg.tz]);}}
   else{const p0=WM(sg,0,0,0),p1=WM(sg,0,1,0);mj(p0[0],p0[2],p1[0]-p0[0],p1[2]-p0[2],[sg.tx,sg.tz]);}}
  liftOff=MID_OFF;
  for(const sg of segs.filter(s=>s.wall==='out')){const q=Qc(sg.q),busy=midItems.filter(it=>it.seg===sg.i).map(it=>[it.at-it.w/2-.65,it.at+it.w/2+.65]);
   for(const [a0,a1] of runsOf(sg.len,midOpen(sg))){
    quad([W(sg,a0,0,FLOOR_STACK.border),W(sg,a1,0,FLOOR_STACK.border),W(sg,a1,RING_BORDER,FLOOR_STACK.border),W(sg,a0,RING_BORDER,FLOOR_STACK.border)],[0,1,0],S2C_WALK.floorDark);
    wq(sg,a0,a1,1,1.1,.016,K.cream,'mid dado line');wq(sg,a0,a1,SO-.4,SO-.03,.015,q.paint,'mid cap band');
    for(let a=Math.ceil((sg.lap+a0+.4)/4)*4-sg.lap;a<a1-.4;a+=4){if(busy.some(([b0,b1])=>a>b0&&a<b1))continue;wq(sg,a-JW,a+JW,1.1,SO-.4,.012,S2C.lit,'mid joint',JOINT_SHADE*FIELD);}}}
  liftOff=0;lift=0;
  const ups:V3=[0,1,0],sv=(s:S2Side,d:number,a:number,h:number):V3=>{const w=s2World(s,d,a,h);return [w.x,w.y,w.z];};
  /** a flat quad on a side-frame plane from 4 (d, a, h) corners, facing `n` */
  const SQ=(s:S2Side,c:[number,number,number][],n:V3,colour:string,lit:boolean|number=true)=>quad(c.map(([d,a,h])=>sv(s,d,a,h)) as [V3,V3,V3,V3],n,colour,lit);
  /** a sign: ink board w x .7 (bottom at local h y) centred on c (side frame), along unit u (world, horizontal), facing n; the word + an arrow
   *  pointing along world direction `to` (or ↑ when null) */
  const sign=(s:S2Side,c:[number,number,number],u:V3,n:V3,w:number,word:Word,to:V3|null)=>{const o=sv(s,c[0],c[1],c[2]),rt:V3=[n[2],0,-n[0]],k=u[0]*rt[0]+u[2]*rt[2]>0?1:-1,ur:V3=[u[0]*k,0,u[2]*k];
   const at=(x:number,y:number,p:number):V3=>[o[0]+ur[0]*x+n[0]*p,o[1]+y,o[2]+ur[2]*x+n[2]*p];
   quad([at(-w/2,0,.03),at(w/2,0,.03),at(w/2,.7,.03),at(-w/2,.7,.03)],n,K.ink);quad([at(-w/2,-.08,.025),at(w/2,-.08,.025),at(w/2,0,.025),at(-w/2,0,.025)],n,q2(sideQ(s)));
   const right=to?to[0]*rt[0]+to[2]*rt[2]>0:true,ar:Small=to?(right?'▶':'◀'):'↑',ww=Math.min(2.3,w-.9),aw=.42,ax=right?ww/2+.05:-ww/2-.05,wx=right?-aw/2-.05:aw/2+.05;
   const L=(cx:number,ww2:number,r:Rect)=>{const h=ww2*r[3]/r[2],y0=.35-h/2;aquad([at(cx-ww2/2,y0,.05),at(cx+ww2/2,y0,.05),at(cx+ww2/2,y0+h,.05),at(cx-ww2/2,y0+h,.05)],r);};
   L(wx,ww,wordRect(word));L(ax+(right?aw/2:-aw/2),aw,smallRect(ar));};
  for(const s of P.sides){const F=deckFrame(s);if(!F.stairs&&!F.voms.length)continue;const o=sv(s,0,0,0),dx=sv(s,1,0,0),ax=sv(s,0,1,0),dH:V3=[dx[0]-o[0],0,dx[2]-o[2]],aH:V3=[ax[0]-o[0],0,ax[2]-o[2]],
   neg=(v:V3):V3=>[-v[0],0,-v[2]],pq=q2(sideQ(s)),aisleH=F.aisleH;
   // the VOMITORY blades (D3): the face toward the concourse (stringer + landing, d = d1) and the landing's end (a = ae)
   for(const v of F.voms){const dir=v.dir,tread=P.decks.vom.tread*dir,af=v.af-dir*.03,aL=v.at-tread,h0=M+F.vomRise+.15,h1=aisleH+.15,top=(a:number)=>h0+(h1-h0)*Math.max(0,Math.min(1,(a-af)/(aL-af)));
    const aOf=(hh:number)=>af+(aL-af)*Math.max(0,Math.min(1,(hh-h0)/(h1-h0))),dF=v.d1+.075;
    const a1d=aOf(M+1.45),a1c=aOf(M+2.1);
    SQ(s,[[dF,a1d,M+.02],[dF,v.ae,M+.02],[dF,v.ae,M+1],[dF,a1d,M+1]],dH,K.ink);SQ(s,[[dF,a1d,M+1],[dF,v.ae,M+1],[dF,v.ae,M+1.1],[dF,a1d,M+1.1]],dH,K.cream);
    SQ(s,[[dF,a1c,top(a1c)-.6],[dF,aL,h1-.6],[dF,aL,h1-.2],[dF,a1c,top(a1c)-.2]],dH,pq);SQ(s,[[dF,aL,aisleH-.42],[dF,v.ae,aisleH-.42],[dF,v.ae,aisleH-.02],[dF,aL,aisleH-.02]],dH,pq);
    const aS=aOf(M+3.5);sign(s,[dF-.075+WING_PLATE-.025,aS,M+1.75],aH,dH,3.3,'UPPER LEVEL',dir>0?neg(aH):aH);/* ROUND4-Q1 item 6: its strip WING_PLATE off the wall (it lay in the 3 cm wing band's plane) */
    const eF=v.ae+dir*.03,nE:V3=dir>0?aH:neg(aH);
    SQ(s,[[v.d0,eF,M+.02],[v.d1,eF,M+.02],[v.d1,eF,M+1],[v.d0,eF,M+1]],nE,K.ink);SQ(s,[[v.d0,eF,M+1],[v.d1,eF,M+1],[v.d1,eF,M+1.1],[v.d0,eF,M+1.1]],nE,K.cream);
    SQ(s,[[v.d0,eF,aisleH-.42],[v.d1,eF,aisleH-.42],[v.d1,eF,aisleH-.02],[v.d0,eF,aisleH-.02]],nE,pq);
    sign(s,[(v.d0+v.d1)/2,v.ae+dir*.0,M+1.75],dH,nE,2.6,'UPPER LEVEL',dH);
    /* week-W5 fix 9: the core's two blank faces each take a tactics board (drawn below, in lap order): the END face (centred across
       d0..d1) and the SIDE face over the walkway (centred on the landing's full-height span at..ae) */
    {const rS=(n:V3,u:V3):V3=>{const rt:V3=[n[2],0,-n[0]],k=u[0]*rt[0]+u[2]*rt[2]>0?1:-1;return [u[0]*k,0,u[2]*k];};
     TBS.push({o:sv(s,(v.d0+v.d1)/2,eF,M),n:nE,ur:rS(nE,dH),core:s.id+(dir>0?'+':'-'),face:'end'});
     TBS.push({o:sv(s,dF,(v.at+v.ae)/2,M),n:dH,ur:rS(dH,aH),core:s.id+(dir>0?'+':'-'),face:'side'});}
    /* week-W5: the floor chevron at the flight's foot, pointing up it (centred across the treads, 0.8-1.75 m before the first riser) */
    {const dm=(v.d0+v.d1)/2;chev((u,off)=>sv(s,dm+u,v.af-dir*off,M+FLOOR_STACK.way));chevrons.push({x:sv(s,dm,v.af,M)[0],z:sv(s,dm,v.af,M)[2],level:'mid'});}}
   // the HALL STAIR (B2 / B3 / B5): the far wall (d = d1, facing the pitch) and the landing's end wall (a = a1, facing the climber)
   if(!F.stairs)continue;const S=F.stair,dW=S.d1-.03,nW=neg(dH),line=(a:number)=>M*Math.max(0,Math.min(1,(a-S.t0)/(S.t1-S.t0)));
   for(const [b,c,col] of [[0,1,K.ink],[1,1.1,K.cream]] as [number,number,string][]){
    /* round3-finish (owner picture 1 (iv): "the diagonal band + the jumping skirting" on the flat wall beside the stair): bands stay
       HORIZONTAL on a flat wall at one height: the skirting runs level along the hall floor and ends square where the flight's line
       meets its top (1.1 m), and runs level again along the landing; nothing climbs the wall with the flight */
    const aT=S.t0+(S.t1-S.t0)*Math.min(1,1.1/M);SQ(s,[[dW,S.a0,b],[dW,aT,b],[dW,aT,c],[dW,S.a0,c]],nW,col);SQ(s,[[dW,S.t1,M+b],[dW,S.a1,M+b],[dW,S.a1,M+c],[dW,S.t1,M+c]],nW,col);}
   SQ(s,[[dW,S.a0,P.upper.soffit-.4],[dW,S.a1,P.upper.soffit-.4],[dW,S.a1,P.upper.soffit-.03],[dW,S.a0,P.upper.soffit-.03]],nW,pq);
   for(let a=S.t0+2;a<S.a1-.5;a+=4){const y0=line(a)+1.1,y1=P.outer.top-.9;SQ(s,[[dW+.005,a-JW,y0],[dW+.005,a+JW,y0],[dW+.005,a+JW,y1],[dW+.005,a-JW,y1]],nW,S2C.wall,.64);}
   /* a mural over the upper half of the flight (B5: "one blank cream slab, about 10 m by 8 m"): quarter frame, white ground, the MLS GO mark */
   {const mw=6,cap=P.upper.soffit-.55/* round3-merge (owner picture 1 (a)): wholly under the soffit band, wholly over the flight's line */;let am=S.t0+.55*(S.t1-S.t0);for(let k=0;k<40&&line(am+mw/2)+1.5+3.2>cap;k++)am-=.25;const y0=line(am+mw/2)+1.5,y1=Math.min(y0+3.7,cap),o2=sv(s,dW,am,0),rt:V3=[nW[2],0,-nW[0]],k=aH[0]*rt[0]+aH[2]*rt[2]>0?1:-1,ur:V3=[aH[0]*k,0,aH[2]*k],
     at=(x:number,y:number,p:number):V3=>[o2[0]+ur[0]*x+nW[0]*p,o2[1]+y,o2[2]+ur[2]*x+nW[2]*p];
    quad([at(-mw/2,y0,.02),at(mw/2,y0,.02),at(mw/2,y1,.02),at(-mw/2,y1,.02)],nW,pq);quad([at(-mw/2+.18,y0+.18,.03),at(mw/2-.18,y0+.18,.03),at(mw/2-.18,y1-.18,.03),at(-mw/2+.18,y1-.18,.03)],nW,K.white);
    const lw=mw-.6,lh=Math.min(y1-y0-.5,lw*140/256),lw2=lh*256/140,ly=y0+(y1-y0-lh)/2;aquad([at(-lw2/2,ly,.05),at(lw2/2,ly,.05),at(lw2/2,ly+lh,.05),at(-lw2/2,ly+lh,.05)],muralRect(Qc(sideQ(s)).logo));}
   const aE=S.a1-.03,nE=neg(aH),dm=(S.d0+S.d1)/2,wE=S.d1-S.d0;
   for(const [b,c,col] of [[M,M+1,K.ink],[M+1,M+1.1,K.cream],[P.upper.soffit-.4,P.upper.soffit-.03,pq]] as [number,number,string][])SQ(s,[[S.d0,aE,b],[S.d1,aE,b],[S.d1,aE,c],[S.d0,aE,c]],nE,col);
   {const o2=sv(s,dm,aE,0),rt:V3=[nE[2],0,-nE[0]],k=dH[0]*rt[0]+dH[2]*rt[2]>0?1:-1,ur:V3=[dH[0]*k,0,dH[2]*k],at=(x:number,y:number,p:number):V3=>[o2[0]+ur[0]*x+nE[0]*p,o2[1]+y,o2[2]+ur[2]*x+nE[2]*p];
    const bw=Math.min(2.6,wE-1),y0=M+1.7,y1=M+5.2;quad([at(-bw/2,y0,.02),at(bw/2,y0,.02),at(bw/2,y1,.02),at(-bw/2,y1,.02)],nE,pq);quad([at(-bw/2+.12,y0+1.15,.03),at(bw/2-.12,y0+1.15,.03),at(bw/2-.12,y0+2.65,.03),at(-bw/2+.12,y0+2.65,.03)],nE,K.ink);
    const lw=bw-.35,lh=lw*140/256,ly=y0+1.25;aquad([at(-lw/2,ly,.05),at(lw/2,ly,.05),at(lw/2,ly+lh,.05),at(-lw/2,ly+lh,.05)],muralRect(Qc(sideQ(s)).logo));}
   void ups;void wE;}
  /* week-W5 fix 9 (T3): the TACTICS BOARDS, one idea each in CONCOURSE_TACTICS order round the lap */
  TBS.sort((a,b)=>lapAt(a.o[0],a.o[2])-lapAt(b.o[0],b.o[2]));TBS.forEach((b,k)=>{const t=CONCOURSE_TACTICS[k%CONCOURSE_TACTICS.length];tacticBoard(b,t);tactics.push({id:t.id,core:b.core,face:b.face,x:b.o[0],y:b.o[1],z:b.o[2],nx:b.n[0],nz:b.n[2],lap:lapAt(b.o[0],b.o[2])});});}
 midTris+=(pp.length+ap.length-midT0)/9;
 // 13. THE CORNER GATE PASSAGES (polish2-P1; audit B6 / C4: blank from floor to ceiling, "a wide blank wall" from the ring): the gate's letter
 //     panel on both walls 4 m in from the ring end (seen from the ring and walking in), in the gate's quarter colour (entrances.ts CAP_ROLE)
 yield;for(const Mo of entranceMouths()){if(Mo.rank!==2)continue;const F=Mo.F,lt=Mo.id.slice(-1).toUpperCase() as Small,q=Qc(({a:'north',b:'east',c:'south',d:'west'} as Record<string,Quarter>)[Mo.id.slice(-1)]);
  for(const sg of [-1,1]){const n:V3=[-F.ax*sg,0,-F.az*sg],a=sg*(Mo.inner-.03),dc=-Mo.depth-1.7/* polish2-merge (P1 C-05/C-08/C-12/C-15): centred in the 3.4-4.9 m stretch between the passage's nominal end and the ring line, in view from the ring */,o2:V3=[F.x+F.ox*dc+F.ax*a,Y,F.z+F.oz*dc+F.az*a],rt:V3=[n[2],0,-n[0]],k=F.ox*rt[0]+F.oz*rt[2]>0?1:-1,ur:V3=[F.ox*k,0,F.oz*k];
   const at=(x:number,y:number,p:number):V3=>[o2[0]+ur[0]*x+n[0]*p,o2[1]+y,o2[2]+ur[2]*x+n[2]*p],w=3.2,lw=2.6;
   quad([at(-w/2,1.15,.02),at(w/2,1.15,.02),at(w/2,5.85,.02),at(-w/2,5.85,.02)],n,q.paint);
   aquad([at(-lw/2,1.5,.04),at(lw/2,1.5,.04),at(lw/2,1.5+lw,.04),at(-lw/2,1.5+lw,.04)],smallRect(lt));const ww=2.8,wh=ww*48/256;aquad([at(-ww/2,4.85,.04),at(ww/2,4.85,.04),at(ww/2,4.85+wh,.04),at(-ww/2,4.85+wh,.04)],wordRect(('GATE '+lt) as Word));}}
 function sideQ(s:S2Side):Quarter{return s.id as Quarter;}
 function q2(q:Quarter){return CONCOURSE_Q[q].paint;}
 NR=undefined;return {paint:{pos:pp,col:pc,uv:pu},atlas:{pos:ap,uv:au},paintTris:pp.length/9,atlasTris:ap.length/9,midTris,probe:probe0,tactics,chevrons};}

// --- the atlas painter (browser) ---------------------------------------------------------------------------------------------------
type Ctx=CanvasRenderingContext2D;
const FONT=(px:number,w=900)=>`${w} ${px}px system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`;
function fitText(g:Ctx,text:string,x:number,y:number,maxW:number,px:number,w=900){let s=px;g.font=FONT(s,w);while(g.measureText(text).width>maxW&&s>10){s-=2;g.font=FONT(s,w);}g.fillText(text,x,y);}
function paintWords(g:Ctx){g.textAlign='center';g.textBaseline='middle';
 for(const w of WORDS){const [x,y,cw,ch]=wordRect(w);g.fillStyle='#1d3b3a';g.fillRect(x,y,cw,ch);g.fillStyle='#ffe9a8';g.fillRect(x,y+ch-4,cw,4);g.fillStyle='#fff6e0';fitText(g,w==='STADIUM NAME'?STADIUM_NAME_CAPS:w,x+cw/2,y+ch/2,cw-16,30);}
 for(const s of SMALL){const [x,y,cw,ch]=smallRect(s);g.fillStyle='#1d3b3a';g.fillRect(x,y,cw,ch);
  if('ABCD'.includes(s)){g.fillStyle='#fff6e0';g.beginPath();g.arc(x+24,y+24,21,0,Math.PI*2);g.fill();g.fillStyle='#1d3b3a';g.font=FONT(30);g.fillText(s,x+24,y+26);}
  else{g.fillStyle='#ffd23f';g.save();g.translate(x+24,y+24);g.rotate(s==='◀'?-Math.PI/2:s==='▶'?Math.PI/2:0);g.beginPath();
   if(s==='↑'){g.moveTo(0,-18);g.lineTo(14,-2);g.lineTo(5,-2);g.lineTo(5,18);g.lineTo(-5,18);g.lineTo(-5,-2);g.lineTo(-14,-2);}else{g.moveTo(0,-17);g.lineTo(17,13);g.lineTo(-17,13);}g.closePath();g.fill();g.restore();}}}
function paintMurals(g:Ctx,img:BrandArt|null){for(let k=0;k<4;k++){const [x,y,w,h]=muralRect(k);g.fillStyle='#1d2b2b';g.fillRect(x,y,w,h);
 if(img){const cw=321,ch=176,s=Math.min((w-16)/cw,(h-12)/ch);g.drawImage(img,k*cw,0,cw,ch,x+(w-cw*s)/2,y+(h-ch*s)/2,cw*s,ch*s);}
 else{g.fillStyle='#fff6e0';g.textAlign='center';g.textBaseline='middle';fitText(g,BRAND_WORD,x+w/2,y+h/2,w-30,56);}}}
function paintMenus(g:Ctx){const M:[boolean,string,string[]][]=[[true,'HOT FOOD',['Fresh fruit cups','Veggie wraps','Warm pretzels','Popcorn']],[false,'COLD DRINKS',['Water','Orange juice','Lemonade','Milk']]];
 for(const [food,head,lines] of M){const [x,y,w,h]=menuRect(food);g.fillStyle='#2b3534';g.fillRect(x,y,w,h);g.fillStyle='#f4efe2';g.fillRect(x+6,y+6,w-12,h-12);
  g.fillStyle=food?'#d6453d':'#2f6fb5';g.fillRect(x+6,y+6,w-12,32);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';fitText(g,head,x+w/2,y+23,w-30,24);
  g.textAlign='left';lines.forEach((l,i)=>{const yy=y+56+i*24;g.fillStyle=['#e0703a','#f2c14e','#7fb85a','#4d9fd0'][i];g.beginPath();g.arc(x+24,yy,7,0,Math.PI*2);g.fill();g.fillStyle='#24312f';fitText(g,l,x+40,yy+1,w-56,19,700);});}}
const POSES=[{lean:-1.05,arms:[2.5,2.95],legs:[-.5,.35]},{lean:.75,arms:[-.9,1.9],legs:[.8,-.3]},{lean:.1,arms:[-.6,.9],legs:[-.35,.7]},{lean:.35,arms:[1.2,-1.4],legs:[1.1,-.4]}];
const KITS:[string,string][]=[['#244d49','#e2c766'],['#d6453d','#f4f1e6'],['#2f6fb5','#f4f1e6'],['#f2c14e','#2f5f8f']];
function paintLegends(g:Ctx){for(let k=0;k<4;k++){const [x,y,w,h]=legendRect(k),[c1,c2]=KITS[k],p=POSES[k];g.fillStyle=c1;g.fillRect(x,y,w,h);g.fillStyle=c2;g.fillRect(x+8,y+8,w-16,8);
 // a bean silhouette in the job's pose (the old wall's keeper / defender / playmaker / striker), cream on the kit colour
 const cx=x+w/2,cy=y+120;g.save();g.translate(cx,cy);g.rotate(p.lean*.35);g.fillStyle='#f4f1e6';g.strokeStyle='#f4f1e6';g.lineCap='round';g.lineWidth=13;
 g.beginPath();g.ellipse(0,0,26,40,0,0,Math.PI*2);g.fill();g.beginPath();g.arc(0,-58,17,0,Math.PI*2);g.fill();
 for(const a of p.arms){g.beginPath();g.moveTo(0,-18);g.lineTo(Math.sin(a)*46,-18-Math.cos(a)*46);g.stroke();}
 for(const l of p.legs){g.beginPath();g.moveTo(0,32);g.lineTo(Math.sin(l)*44,32+Math.cos(l)*44);g.stroke();}g.restore();
 g.fillStyle='#fdfaf0';g.beginPath();g.arc(cx+(k===0?40:44),cy+(k===0?-70:80),11,0,Math.PI*2);g.fill();
 g.fillStyle='#24312f';g.fillRect(x+8,y+h-84,w-16,76);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#e2c766';fitText(g,CONCOURSE_LEGENDS[k][0],x+w/2,y+h-60,w-28,24);
 g.fillStyle='#f4efe2';fitText(g,CONCOURSE_LEGENDS[k][1],x+w/2,y+h-28,w-24,16,700);}}
/** week-W5: a tactics board's words cell: the title (gold, 900) over the tip (cream, 800), on the band's ink */
function paintTactic(g:Ctx,k:number){const [x,y,w,h]=tacticRect(k),t=CONCOURSE_TACTICS[k];g.fillStyle='#24312f';g.fillRect(x,y,w,h);g.textAlign='center';g.textBaseline='middle';
 g.fillStyle='#ffd23f';fitText(g,t.title,x+w/2,y+22,w-14,30);g.fillStyle='#f4efe2';fitText(g,t.tip,x+w/2,y+50,w-10,17,800);}
function paintLesson(g:Ctx,k:number){const [x,y,w,h]=lessonRect(k),id=LESSON_IDS[k],title=CONCOURSE_LESSONS[id];g.fillStyle='#f4efe2';g.fillRect(x,y,w,h);
 // a little pitch: stripes, lines, two teams' dots and the move's arrow (seeded by the panel)
 const px=x+10,py=y+10,pw=w-20,ph=92;for(let i=0;i<6;i++){g.fillStyle=i%2?'#4f9a55':'#5aa860';g.fillRect(px+i*pw/6,py,pw/6+1,ph);}
 g.strokeStyle='#ffffff';g.lineWidth=2;g.strokeRect(px+4,py+4,pw-8,ph-8);g.beginPath();g.moveTo(px+pw/2,py+4);g.lineTo(px+pw/2,py+ph-4);g.stroke();g.beginPath();g.arc(px+pw/2,py+ph/2,14,0,Math.PI*2);g.stroke();
 const r=(i:number)=>{let s=Math.imul(k*977+i*131,0x9e3779b1)>>>0;s^=s>>>15;return (s%1000)/1000;};
 const pts=[0,1,2].map(i=>[px+30+r(i)*(pw-60),py+18+r(i+7)*(ph-36)]);
 g.strokeStyle='#ffe066';g.lineWidth=4;g.setLineDash([8,6]);g.beginPath();g.moveTo(pts[0][0],pts[0][1]);g.lineTo(pts[1][0],pts[1][1]);g.stroke();g.setLineDash([]);
 for(const [i,[a,b]] of pts.entries()){g.fillStyle=i<2?'#2f6fb5':'#d6453d';g.beginPath();g.arc(a,b,8,0,Math.PI*2);g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();}
 g.fillStyle='#24312f';g.textAlign='center';g.textBaseline='middle';
 const words=title.split(' '),lines:string[]=[];let line='';g.font=FONT(22);for(const wd of words){const t=line?line+' '+wd:wd;if(g.measureText(t).width>w-20&&line){lines.push(line);line=wd;}else line=t;}lines.push(line);
 lines.slice(0,2).forEach((l,i)=>fitText(g,l,x+w/2,y+ph+30+(lines.length>1?i*24-4:6),w-20,22));
 g.fillStyle='#2f6fb5';g.font=FONT(13,800);g.fillText('FIND ITS BALL ON THE ISLAND',x+w/2,y+h-10);}

export type ConcourseMount={/** stadium-fix7: upload the sign atlas + link its program ahead of first sight (the paced stadium prepare; true = done) */prep(R:T.WebGLRenderer,C:T.Camera,S:T.Scene):boolean;/** probes: true = not drawn (A/B cost at one spot) */off:boolean;meshes:T.Mesh[];update:(cx:number,cy:number,cz:number)=>void;/** N1 night: the signs' glow (S2N.ringSign x the night factor) */night:(v:number)=>void;dispose:()=>void;stats:()=>{paintTris:number;atlasTris:number;on:boolean;atlas:string|null;steps:number}};
/** week-W5 fix 11: the meshes that make the ring's enclosed floors and walls (receive no sun shadow while the camera is in the ring) */
export const S2_RING_RECEIVERS:readonly string[]=['stadium2-concourse','stadium2-entrances','stadium2-outer','stadium2-inner','stadium2-east','stadium2-west','stadium2-north','stadium2-south'];
/** The ring state the shops' fronts read (storeFronts.ts extraOn: the kiosk windows draw only with the rest of the ring). */
export const CC={on:false};
export function mountConcourse(o:{town:T.Object3D;paint:T.Material;labels:T.Mesh|null;withBand:(fn:(img:BrandArt|null)=>void)=>void}):ConcourseMount{return s2Drain(mountConcourse__steps(o));}
/** w2b: the same mount as a generator: the arrays sliced (concourseArrays__steps); the meshes join the town in the LAST step (a build dropped half way added nothing). */
export function* mountConcourse__steps(o:{town:T.Object3D;paint:T.Material;labels:T.Mesh|null;withBand:(fn:(img:BrandArt|null)=>void)=>void}):Generator<void,ConcourseMount,unknown>{
 const P=s2Params(),A=yield* concourseArrays__steps(),LBk=sideDepths(sideById('east')).lowerBack-sideById('east').inner;
 yield;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(A.paint.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(A.paint.col,3));g.setAttribute('uv',new T.Float32BufferAttribute(A.paint.uv,2));/* N1 night: the glow marks */g.computeVertexNormals();g.computeBoundingSphere();
 const paintMesh=new T.Mesh(g,o.paint);paintMesh.name='stadium2-concourse';paintMesh.castShadow=false;paintMesh.receiveShadow=true;/* = the bowl's meshes (same program variant) */
 paintMesh.matrixAutoUpdate=false;paintMesh.updateMatrix();paintMesh.visible=false;paintMesh.userData.ownDraw=true;paintMesh.userData.skipRoofObstacle=true;o.town.add(paintMesh);
 const meshes:T.Mesh[]=[paintMesh];let atlasMesh:T.Mesh|null=null,tex:T.CanvasTexture|null=null,mat:T.Material|null=null,started=false,gone=false,raf=0,steps=0;
 const startAtlas=()=>{started=true;if(typeof document==='undefined'||!o.labels)return;const cv=document.createElement('canvas');cv.width=AW;cv.height=AH;const ctx=cv.getContext('2d');if(!ctx||typeof ctx.fillRect!=='function')return;
  let band:BrandArt|null=null,bandDone=false;o.withBand(img=>{band=img;bandDone=true;if(tex&&img){paintMurals(ctx,img);tex.needsUpdate=true;}});
  const jobs:(()=>void)[]=[()=>{ctx.fillStyle='#1d3b3a';ctx.fillRect(0,0,AW,AH);paintWords(ctx);},()=>paintMurals(ctx,band),()=>paintMenus(ctx),()=>paintLegends(ctx),...LESSON_IDS.map((_,k)=>()=>paintLesson(ctx,k)),...(S2_TACTIC_WORDS?[()=>CONCOURSE_TACTICS.forEach((_,k)=>paintTactic(ctx,k))]:[])];
  const tick=()=>{raf=0;if(gone)return;const j=jobs.shift();if(j){j();steps++;raf=requestAnimationFrame(tick);return;}
   tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;/* ROUND4-Q1 item 7 (sign text shimmer 148-299 at 15-35 m): mipmapped (+1/3 of this atlas: 4 -> 5.3 MB) */tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=1;tex.name='s2-concourse-atlas';
   const m=(o.labels!.material as T.MeshStandardMaterial).clone();m.map=tex;m.emissiveMap=tex;m.name='s2-concourse-signs';m.emissiveIntensity=S2N.ringSign*nightV;mat=m;
   const ag=new T.BufferGeometry();ag.setAttribute('position',new T.Float32BufferAttribute(A.atlas.pos,3));ag.setAttribute('uv',new T.Float32BufferAttribute(A.atlas.uv,2));ag.computeVertexNormals();ag.computeBoundingSphere();
   atlasMesh=new T.Mesh(ag,m);atlasMesh.name='stadium2-concourse-signs';atlasMesh.castShadow=false;atlasMesh.receiveShadow=false;/* = the labels mesh */atlasMesh.matrixAutoUpdate=false;atlasMesh.updateMatrix();
   atlasMesh.visible=paintMesh.visible;atlasMesh.userData.ownDraw=true;atlasMesh.userData.skipRoofObstacle=true;o.town.add(atlasMesh);meshes.push(atlasMesh);
   // MEMORY-RULES R6: the canvas is not held after upload once the band picture is in (a late picture repaints it first)
   const release=()=>{const t=tex;if(!t)return;const prev=t.onUpdate;t.onUpdate=()=>{prev?.call(t);t.onUpdate=null as unknown as ()=>void;requestAnimationFrame(()=>{cv.width=cv.height=1;});};};
   if(bandDone)release();else o.withBand(()=>release());};
  raf=requestAnimationFrame(tick);};
 let prepped=false,nightV=0;
 /* week-W5 fix 11 (audit B-05: long sun shadows + a 12 m wedge on the floor INSIDE the roofed ring): the bowl casts no shadow (mount.ts
    F4), so the sun's shadow map has nothing between it and the ring floor: a player / NPC / tree outside throws its shadow THROUGH the lower
    deck onto the ring. While the camera is in the ring (CC.on: the ring, its halls and corner gate tunnels) or in a passage under the lower
    stand (Main Entrance / West Gate, ring -> pitch; not the mid concourse, the stands or the pitch side) the enclosed RECEIVERS take no sun shadow: this mesh, the ring's floor skin + halls (stadium2-entrances)
    and the bowl's merged walls (stadium2-<group>); they keep their baked / painted shading. `receiveShadow` is a uniform in three r169
    (WebGLRenderer setProgram): +0 programs; flipped only when the state changes (never per frame). Leaving the ring restores every flag. */
 let rcv:T.Mesh[]|null=null,shaded=false;
 /** the straight sides' passages under the lower stand (ring -> pitch: Main Entrance + West Gate), under their 6.4 m head: roofed too */
 const PASS=P.sides.flatMap(sd=>sd.passages.map(pg=>{const o0=s2World(sd,0,0),d1=s2World(sd,1,0),a1=s2World(sd,0,1);return {ox:o0.x,oz:o0.z,dx:d1.x-o0.x,dz:d1.z-o0.z,ax:a1.x-o0.x,az:a1.z-o0.z,a:pg.a,half:pg.half,h:pg.h,d0:sd.inner,d1:sideDepths(sd).lowerBack};}));
 const inPass=(x:number,y:number,z:number)=>y<P.baseY+6.4&&PASS.some(q=>{const d=(x-q.ox)*q.dx+(z-q.oz)*q.dz,a=(x-q.ox)*q.ax+(z-q.oz)*q.az;return d>q.d0+.5&&d<q.d1&&Math.abs(a-q.a)<q.half;});
 const ringShadow=(inRing:boolean)=>{if(!rcv){rcv=[paintMesh];for(const c of o.town.children){const k=c as T.Mesh;if(k.isMesh&&S2_RING_RECEIVERS.includes(k.name)&&k.receiveShadow)rcv.push(k);}}
  for(const m of rcv)m.receiveShadow=!inRing;};
 const api:ConcourseMount={off:false,meshes,
  prep(R,C,S){if(prepped)return true;if(!tex||!atlasMesh)return false;const a=atlasMesh.visible,b=paintMesh.visible;atlasMesh.visible=paintMesh.visible=true;
   try{R.initTexture(tex);R.compile(atlasMesh,C,S);R.compile(paintMesh,C,S);}catch{/* a missed warm only */}atlasMesh.visible=a;paintMesh.visible=b;prepped=true;return true;},
  update(cx,cy,cz){if(gone)return;if(!started&&Math.hypot(cx-P.centre.x,cz-P.centre.z)<160)startAtlas();
   /* polish2-P1: the same two meshes also carry the MID concourse + hall stair dress: drawn from the ring floor up to the upper deck's
      soffit (the mid level and the hall stairs; the camera over the lower deck's back rows within 4 m of the mid's parapet line); CC (the
      ring's shop windows, storeFronts.ts) stays the ring only */
   const inB=!api.off&&inS2Bowl(cx,cz,-1.5),d=inB?ringAt(cx,cz).d:-1e9,on=inB&&cy<P.baseY+6.9&&d>LBk-3,show=on||inB&&cy<P.baseY+P.upper.soffit&&d>LBk-4;
   if(on!==CC.on)CC.on=on;{const sh=on||inB&&inPass(cx,cy,cz);if(sh!==shaded){shaded=sh;ringShadow(sh);}}if(show!==paintMesh.visible){paintMesh.visible=show;if(atlasMesh)atlasMesh.visible=show;}},
  night(v){nightV=v;if(mat)(mat as T.MeshStandardMaterial).emissiveIntensity=S2N.ringSign*v;},
  dispose(){gone=true;if(rcv&&shaded)ringShadow(false);if(raf)cancelAnimationFrame(raf);for(const m of meshes){m.removeFromParent();m.geometry.dispose();}tex?.dispose();mat?.dispose();CC.on=false;},
  stats:()=>({paintTris:A.paintTris,atlasTris:A.atlasTris,on:CC.on,atlas:tex?AW+'x'+AH:null,steps})};
 if(typeof window!=='undefined')(window as unknown as {__s2cc?:unknown}).__s2cc=api;// headless probes (switch on only)
 return api;}
