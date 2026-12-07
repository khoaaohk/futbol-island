import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
/**
 * Harbour dressing for the comic look (Nov 28 2026): the FERRY DOCK and the southern BOARDWALK, dressed BY DATA with the harbour kit
 * (comicHarbour.ts) plus shared kits (benches, bins, planters, a cafe set with its parasol, bunting). Only built with `?look=comic`
 * (world.ts calls dressHarbourComic); the shipped look's dock and boardwalk are untouched, and so are its rails, benches, planters,
 * the FERRY DOCK sign, the ferry, its gangway, lock / unlock, marker and boarding, the coin spot, the lawn lamps and every collider.
 * Everything is kits `put` into the chunk paint batches (0 draw calls) except ONE signs mesh a place (one 1024 x 512 atlas and one
 * material for all): +1 draw call a place, +1 texture.
 *
 * Ferry dock (x 210..238, z 190..215): a working corner by the bow (the harbour master's hut with its tide board, the ship's bell, a
 * davit, a dinghy on trestles, cargo, lobster pots, fish boxes, buoys, bollards at the mooring lines); the boarding lane (rope queue
 * rails to the gangway, the ferry ticket booth with its timetable, the Matchday Ferry departures board, trolleys); the west side (the
 * anchor on its plinth, a net hung to dry, the dockside kick-about cage); the south rail (the sea-wall mural of beans heading a ball,
 * the "No diving" sign, a timber kerb with tyre fenders on the chamfer); harbour lamps with club pennants and signal flags.
 * Boardwalk (x 49..210, z 207..215): harbour lamps along the south rail with signal flags and bunting between them, working clusters
 * in the rail's pockets, gulls on the rail posts, life rings, replaced planks, a cafe table, the name board at the west gate. The walk
 * line (the middle 5 m) and both station openings in the south rail stay clear.
 *
 * To dress another quay: add a HarbourDef (rows of `[kit, x, z, yaw, a, b]`, hung lines) and it is built.
 */
import * as T from 'three';import {bakedTexture} from './islandTextures';
import {releaseAfterUpload} from '../graphics/releaseAfterUpload';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {seedAt,glowSpot,planter,streetBin,streetBench,type Kit,type PotKind,type BenchKind} from './comicProps';
import * as Z from './comicPlaza';
import * as H from './comicHarbour';
import {DUSK_LIT} from '../graphics/machineNightGlow';
import {elevBuild,regionLift} from './elevation';
import type {BeachTools} from './comicBeachDress';
import {dressReact,quadTagger,type DressKind} from './dressReact';
import {JETTY_PATH,jettySide,EAST_PIER} from './eastPier';
import {withScatterFootprint} from './scatterFootprint';

const P=Math.PI,C=H.HARB;
type Prop=H.HarbourProp;
const shared=(p:Z.PlazaProp):Prop=>({body:p.body,glow:p.glow,spots:p.spots,solid:(p.scatterSolid??p.solid)?.map(([x,z,w,d])=>[x,z,w,d] as const)});/* play-snags: the plaza kits' colliders as before here (box form) */
const POTS:readonly PotKind[]=['terracotta','bucket','barrel','crate','glazed','tall'];
const PLANTS=['flowers','rosette','bushy','grass'] as const;
const BINS=['drum','slatted','dome'] as const;
const BENCHES:readonly BenchKind[]=['slatted','backless','scroll','log'];
/** The kits a row can name. a, b = the kit's own two numbers; leave them out for the seeded default. */
export const HARBOUR_KITS={
 // quay working kit
 bollard:(s:number,a?:number)=>H.bollard(s,a!==0),cleat:(s:number)=>H.cleat(s),cargo:(s:number)=>H.cargo(s),pots:(s:number)=>H.lobsterPots(s),net:(s:number,a?:number)=>H.netRack(s,a??2.4),
 fishbox:(s:number)=>H.fishBoxes(s),buoys:(s:number)=>H.buoyRack(s),davit:(s:number)=>H.davit(s),kerb:(s:number,a?:number)=>H.kerb(s,a??8),planks:(s:number,a?:number,b?:number)=>H.plankPatch(s,a??1.8,b??.7),
 gull:(s:number,a?:number)=>H.gullPost(s,a??1.3),gullOn:(s:number,a?:number)=>H.gullOn(s,a??1.08),ring:(s:number)=>H.lifeRingPost(s),dinghy:(s:number)=>H.upturnedDinghy(s),
 // buildings and boards
 hut:(s:number)=>H.harbourHut(s),booth:(s:number)=>H.ferryBooth(s),board:(s:number,a?:number)=>H.matchdayBoard(s,a??2.8),lamp:(s:number,a?:number,b?:number)=>H.harbourLamp(s,a??0,b===1?0:.45)/* b = 1: pool only, no halo (a long row) */,
 rail:(s:number,a?:number)=>H.ropeRail(s,a??6),trolley:(s:number)=>H.trolley(s),anchor:(s:number)=>H.anchor(s),bell:(s:number)=>H.bellPost(s),diving:(s:number)=>H.noDiving(s),
 name:(s:number,a?:number,b?:number)=>H.nameBoard(s,a===1?'jetty':'walk',b??2.4),
 // football
 mural:(s:number,a?:number)=>H.seaMural(s,a??8),rose:(s:number,a?:number)=>H.compassRose(s,a??1.6),cage:(s:number)=>H.kickCage(s),
 // shared kits: bench a = kind, b = paint; pot a = pot, b = plant; bin a = kind; cafe = table, chairs and a parasol
 bench:(_s:number,a?:number,b?:number):Prop=>({body:streetBench(BENCHES[(a??0)%4],{paint:[C.wood,C.navy,C.white,C.woodG][(b??0)%4]}),solid:[[0,0,1.8,.6]]}),
 pot:(s:number,a?:number,b?:number):Prop=>({body:planter(s,{pot:a===undefined?undefined:POTS[a%6],plant:b===undefined?undefined:PLANTS[b%4]}),solid:[[0,0,.6,.6]]}),
 bin:(_s:number,a?:number,b?:number):Prop=>({body:streetBin({kind:BINS[(a??0)%3],body:[C.navy,C.red,'#3f8f8a'][(b??0)%3],band:C.white}),solid:[[0,0,.5,.5]]}),
 cafe:(s:number):Prop=>({...shared(Z.cafeSet(s,true)),solid:[[0,0,.6,.6]],noLand:[[0,-.5,3.1,.5,2,3.2],[0,.5,3.1,.5,2,3.2]]}),
} as const;
export type HarbourKitName=keyof typeof HARBOUR_KITS;
/** [kit, x, z, yaw, a, b]: yaw turns the kit's front (+z) toward (sin yaw, cos yaw). */
export type HarbourRow=readonly [kit:HarbourKitName,x:number,z:number,yaw?:number,a?:number,b?:number];
/** A hung line: signal flags (harbour kit) or bunting (plaza kit), from (x0, z0) to (x1, z1) at height y. */
export type HarbourLine=readonly [kind:'flags'|'bunting',x0:number,z0:number,x1:number,z1:number,y:number,set?:number];
/** Density tiers (0 = bare, 1 = everything): the identity first (hut, booth, board, mural, cage, lamps, anchor, bell, name board). */
export const HARBOUR_TIER:Record<HarbourKitName,number>={hut:.15,rose:.15,booth:.15,board:.15,mural:.15,cage:.15,lamp:.15,anchor:.15,bell:.15,name:.15,
 bollard:.3,net:.3,pots:.3,cargo:.3,dinghy:.3,davit:.3,rail:.3,diving:.3,ring:.3,buoys:.3,cafe:.3,
 fishbox:.45,trolley:.45,gull:.45,gullOn:.45,bench:.45,kerb:.45,cleat:.6,planks:.6,bin:.6,pot:.6};
/** Kick reactions (Dec 6 2026, lib/town/dressReact.ts): the reaction kind each kit plays when a ball hits it (propReactions.ts). Kits left out
 *  stay still: buildings, walls, murals, stone / heavy pieces, ground marks and kits without a collider (a ball never touches them). */
export const HARBOUR_REACT:Partial<Record<HarbourKitName,DressKind>>={bollard:'bollard',cargo:'crate',pots:'crate',fishbox:'crate',trolley:'crate',bin:['crate','clank']/* metal: kick-react2 */,buoys:'net',net:'net',cage:'net',ring:'lifebuoy',davit:'pole',bell:'pole',lamp:'lamp',
 board:'sign',name:'sign',diving:'sign',bench:'bench',cafe:'table',pot:'planter',rail:'fence',gull:'post'};
export const HARBOUR_LINES_TIER=.45;
/** Small pieces that shrink away 62 to 86 m from the camera (lib/graphics/farFade.ts): their own batch a chunk. */
export const HARBOUR_FAR_FADE:ReadonlySet<HarbourKitName>=new Set<HarbourKitName>(['cleat','planks','fishbox','pots','gull','gullOn','trolley','bin','pot','cargo','ring','bollard','buoys','kerb']);
/** Out of the shadow pass: flat deck pieces, thin rails and ropes, flat wall art, birds (their shadow is a speck). */
export const HARBOUR_NO_SHADOW:ReadonlySet<HarbourKitName>=new Set<HarbourKitName>(['rose','cleat','planks','kerb','rail','mural','gullOn','net']);
export type HarbourDef={id:string;
 /** 0..1, see HARBOUR_TIER (dev: `&harbour=<n>` overrides it for every place; 0 = bare) */
 density:number;floor:number;
 /** the dressed rectangle (tests: every row inside it) */
 box:readonly [minX:number,maxX:number,minZ:number,maxZ:number];
 rows:readonly HarbourRow[];lines?:readonly HarbourLine[]};

/** Our own wording (tests pin it). The ferry's run is the game's own: the Matchday Ferry takes graduates to the Matchday final. */
export const HARBOUR_WORDS={
 board:{head:'MATCHDAY FERRY',sub:'DEPARTURES',rows:[['MATCHDAY FINAL','when every path graduates'],["COACH'S EXAM",'on board'],['TROPHY CEREMONY','on arrival']],foot:'All aboard! Bring your boots.'},
 times:{head:'KNOW YOUR TIMES',rows:[['Match','2 x 45 min'],['Half-time','15 min'],['Extra time','2 x 15 min'],['Shoot-out','5 kicks each']],foot:'The referee adds stoppage time'},
 tide:'TIDE',anchor:{head:'THE ANCHOR',lines:['Our holding midfielder:','sits deep, keeps us steady']},bell:{head:'FULL TIME',lines:['Ring the bell','at the final whistle']},
 tickets:'FERRY TICKETS',master:'HARBOUR MASTER',cage:'DOCKSIDE KICK-ABOUT',mural:{line:'HEAD IT HOME!',sub:'Eyes open · forehead · attack the ball'},
 diving:{head:'NO DIVING',sub:"(that's a foul!)",foot:'Faking a foul = a yellow card'},walk:'THE BOARDWALK',jetty:'THE EAST JETTY',crate1:'HALF-TIME ORANGES',crate2:'MATCH BALLS',
} as const;

/** The ferry dock: x 210..238, z 190..215 (east edge (238,190)-(235,204), gangway opening z 204..207.2, chamfer (235,207.2)-(226.5,215)).
 *  Kept clear: the forecourt path (x 217.5..225 at the north edge), the diagonal walk to the gangway, the beach gate (x 222.5..225.5),
 *  the band from the boardwalk (z 207..213), the coin spot (228, 198), the shipped benches / planters / table. */
export const FERRY_DOCK:HarbourDef={id:'ferry-dock',density:.8,floor:0,box:[209,239,189.5,215.5],
 rows:[
  // --- the working corner by the ferry's bow
  ['hut',234.2,192.4,-P/2],['bell',236.2,196.4,-P/2],['davit',236.6,190.9,0],['bollard',236.3,193.9,0,1],['bollard',234.5,202.6,0,1],['dinghy',230.4,192.0,.08],
  ['cargo',231.6,195.7,0],['pots',228.7,195.5,.2],['fishbox',233.7,197.4,.4],['buoys',226.6,190.8,0],['cleat',234.7,200.3,P/2],['ring',235.7,198.6,-P/2],
  ['planks',226,200.6,.3,2,.8],['rose',222.4,203.4,.2,1.7],['planks',232.5,190.9,0,1.6,.6],
  // --- the boarding lane to the gangway (z 204..207.2): rope queue rails, the ticket booth, the departures board, trolleys
  ['rail',228.4,203.5,0,5.4],['rail',228.4,207.8,0,3.6],['booth',228.2,210.3,P],['board',231.8,208.9,-P*.75],['trolley',232.6,200.8,-.8],
  ['kerb',230.4,210.75,.742,9.6],['diving',229.4,212.9,-P*.75],['cleat',227.3,214.1,0],['planks',222,209.6,0,2,.8],
  // --- the west side: anchor, net, kick-about cage
  ['anchor',212.8,193.6,P/2],['net',215.2,190.9,0,2.4],['cage',213.4,205.2,0],['bin',217.1,204.2,0,1,0],['pot',211,197.6,0,1,3],['planks',214,199.2,0,1.6,.6],
  // --- the south rail: the mural, a life ring
  ['mural',212.85,214.55,P,5.2],['bench',218.7,213.9,P,3,0],
  // --- lamps (club pennants in turn)
  ['lamp',210.8,190.8,0,0],['lamp',229.2,190.5,P,1],['lamp',235.2,200.0,P,2],['lamp',226.3,212.7,P,3],['lamp',220.7,214.3,P,4],
 ],
 lines:[['flags',229.2,190.5,235.2,200.0,3.3],['flags',220.7,214.3,226.3,212.7,3.3]]};
const SR=214.25;// the boardwalk's south edge, inside the rail (rail at z 214.65)
/** rc-23 (Dec 6 2026, bench re-audit S080): the boardwalk bench stood at (160, 213.7) between the two openings onto the South station,
 *  so turned to the sea (benches3) it looked into the station house's back wall 1.4 m off. Moved 26 m west to the open stretch between
 *  the life ring (130) and the lamp (140): rail, the coast line on its sea wall, then open water ahead. Its two pots stay by the station.
 *  The collider keeps the old footprint for the seeded scatter (scatterFootprint.ts; HARBOUR_ROW_FROM). */
const BOARDWALK_BENCH:HarbourRow=['bench',134,213.7,0,1,1];
/** Rows that moved: the spot they stood on before (the scatter passes keep clearing that footprint). */
const HARBOUR_ROW_FROM=new Map<HarbourRow,readonly [number,number]>([[BOARDWALK_BENCH,[160,213.7]]]);
/** The southern boardwalk: x 49..210, z 207..215 (rail z 214.65, open x 146.5..155.2 and 164.8..173.5 onto the South station). */
export const BOARDWALK:HarbourDef={id:'boardwalk',density:.8,floor:0,box:[48,211,206.5,215],
 rows:[
  ['name',50.2,207.85,P/2,0,1.8],
  ['lamp',60,SR,P,0,1],['lamp',80,SR,P,1,1],['lamp',100,SR,P,2,1],['lamp',120,SR,P,3,1],['lamp',140,SR,P,4,1],['lamp',180,SR,P,5,1],['lamp',200,SR,P,0,1],
  ['net',56,214.05,P,2.4],['cargo',73.5,213.9,P],['pots',90,213.95,P],['bollard',93.2,213.9],['fishbox',110,213.95,P],['buoys',128,214.05,P],['bollard',142.6,213.9,0,0],
  ['trolley',144,213.4,P*.55],['pot',157.4,214,0,0,0],['pot',162.6,214,0,4,1],['trolley',176.4,213.4,-P*.4],['cargo',186,213.9,P],['net',196,214.05,P,2.2],['bollard',199.2,213.9],['pots',205.6,213.95,P],
  BOARDWALK_BENCH,
  ['ring',70,214.3,P],['ring',130,214.3,P],['ring',190,214.3,P],
  ['gullOn',64,214.65],['gullOn',112,214.65],['gullOn',139,214.65],['gullOn',187,214.65],['gullOn',202,214.65],
  ['cleat',83,214.1],['cleat',122,214.1],['cleat',191.6,214.1],
  ['planks',68,210.6,0,1.8,.7],['planks',97,211.8,0,1.6,.6],['planks',133,209.8,0,2,.8],['planks',179,212,0,1.6,.6],['planks',201,210.2,0,1.8,.7],
  ['bin',107.3,207.8,0,0,1],['bin',171,207.8,0,2,0],['pot',63.4,207.7,0,2,0],['pot',66.6,207.7,0,5,2],['cafe',119,208.7],
 ],
 lines:[['flags',60,SR,80,SR,3.3],['bunting',80,SR,100,SR,3.1,0],['flags',100,SR,120,SR,3.3],['flags',120,SR,140,SR,3.3],['bunting',180,SR,200,SR,3.1,3]]};
/** The East Jetty's plaza (eastPier.ts: centre 343, 68, walkable radius 7.5; the lighthouse base 6.2 m square in the middle, the gashapon
 *  on its east side, benches north and south, the spiral arriving from the west). A different mix from the dock: a fishermen's end
 *  (buoys, lobster pots, fish boxes, the bell, a gull on a piling), lamps either side of the arrival with signal flags between them,
 *  and its own name board. The arrival (z 66.2..69.8 west of x 340) stays open. */
export const EAST_JETTY:HarbourDef={id:'east-jetty',density:.8,floor:0,box:[335,351,60,76],
 rows:[['name',339.3,64.0,-P/2,1,2.2],['lamp',337.8,65.6,1.14,2],['lamp',337.8,70.4,2.0,4],['bell',345.6,73.6,P],['fishbox',345.6,62.6,.3],['buoys',347,63.4,-.73],
  ['pots',347.2,72.6,-2.4],['bollard',349.4,65.4],['bollard',349.4,70.6,0,0],['gull',339.6,73.6,0,1.2],['cleat',346,61.8,.4],['cargo',340.4,74.2,0]],
 lines:[['flags',337.8,65.6,337.8,70.4,3.3]]};
/** East Jetty walkway and spiral (coverage pass, Nov 28): rail-side details on the rock flank OUTSIDE the rail (3.45 m off the centre
 *  line: the 4.8 m walkway and the kerb stay clear), every 16 m, alternating sides, clear of the kerb lamps (s = 10, 30, 50... on the
 *  kerb). An EAST JETTY board at the seawall entrance. Water all round: about half Kick-About Sands' density (.4). */
const J=(kit:HarbourKitName,s:number,side:number,a?:number,b?:number,d=3.45):HarbourRow=>{const p=JETTY_PATH.find(q=>q.s>=s)??JETTY_PATH[JETTY_PATH.length-1],q=jettySide(p,side*d);
 return [kit,+q.x.toFixed(2),+q.z.toFixed(2),+Math.atan2(-p.tz*side,p.tx*side).toFixed(3),a,b];};
const WALK_KITS:readonly (readonly [HarbourKitName,number?])[]=[['bollard'],['ring'],['pots'],['buoys'],['bollard',0],['net'],['ring'],['pots']];
export const EAST_JETTY_WALK:HarbourDef={id:'east-jetty-walk',density:.4,floor:0,box:[EAST_PIER.x0-1,EAST_PIER.cx+EAST_PIER.r0+6,EAST_PIER.cz-EAST_PIER.r0-6,EAST_PIER.z+6],
 rows:[J('name',8,1,1,2.2,3.6),...Array.from({length:17},(_,k)=>{const [kit,a]=WALK_KITS[k%WALK_KITS.length];return J(kit,20+k*16,k%2?1:-1,a);})]};
export const COMIC_HARBOUR:readonly HarbourDef[]=[FERRY_DOCK,BOARDWALK,EAST_JETTY,EAST_JETTY_WALK];

/** Draws the harbour signs atlas (our own wording; the boards teach). Canvas calls kept to the plain 2D set. */
export function drawHarbourSigns(ctx:CanvasRenderingContext2D){const A=H.HARBOUR_ATLAS,W=HARBOUR_WORDS,NAVY=C.navy,RED=C.red,CREAM='#fdfaf0',GOLD='#f4cc4c',INK='#2c2433';
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,ital=(s:number)=>`italic 900 ${s}px system-ui, -apple-system, "Segoe UI", sans-serif`;
 const fit=(t:string,max:number,size:number,font:(s:number)=>string)=>{let s=size;ctx.font=font(s);while(s>8&&ctx.measureText(t).width>max){s-=1;ctx.font=font(s);}return s;};
 const text=(t:string,x:number,y:number,max:number,size:number,col:string,font=sans)=>{ctx.fillStyle=col;fit(t,max,size,font);ctx.fillText(t,x,y);};
 const ground=(r:readonly number[],col:string,rim?:string)=>{const [x,y,w,h]=r;ctx.fillStyle=col;ctx.fillRect(x,y,w,h);if(rim){ctx.strokeStyle=rim;ctx.lineWidth=4;ctx.strokeRect(x+6,y+6,w-12,h-12);}};
 const ball=(cx:number,cy:number,r:number)=>{ctx.fillStyle=CREAM;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=INK;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 {const [x,y,w,h]=A.board;ground(A.board,NAVY,GOLD);ctx.fillStyle=RED;ctx.fillRect(x+14,y+14,w-28,62);text(W.board.head,x+w/2,y+46,w-120,44,CREAM,ital);ball(x+38,y+45,16);ball(x+w-38,y+45,16);
  text(W.board.sub,x+70,y+96,110,18,GOLD);W.board.rows.forEach((r,i)=>{const yy=y+128+i*36;ctx.fillStyle='#1c3150';ctx.fillRect(x+20,yy-15,w-40,30);ctx.textAlign='left';text(r[0],x+30,yy,250,22,CREAM);ctx.textAlign='right';text(r[1],x+w-30,yy,190,17,GOLD);ctx.textAlign='center';});
  text(W.board.foot,x+w/2,y+h-22,w-60,18,CREAM);}
 {const [x,y,w,h]=A.times;ground(A.times,CREAM,NAVY);text(W.times.head,x+w/2,y+34,w-30,24,NAVY);ctx.fillStyle=RED;ctx.fillRect(x+20,y+52,w-40,4);
  W.times.rows.forEach((r,i)=>{const yy=y+82+i*34;ctx.textAlign='left';text(r[0],x+20,yy,110,17,INK);ctx.textAlign='right';text(r[1],x+w-20,yy,110,17,NAVY);ctx.textAlign='center';});text(W.times.foot,x+w/2,y+h-24,w-30,13,RED);}
 {const [x,y,w,h]=A.tide;ground(A.tide,CREAM);ctx.fillStyle=NAVY;ctx.fillRect(x+w-30,y,6,h);for(let i=0;i<=8;i++){const yy=y+40+i*26;ctx.fillRect(x+w-(i%2?40:56),yy,i%2?16:32,4);if(!(i%2))text(String(4-i/2),x+24,yy+2,30,18,i>5?RED:NAVY);}
  text(W.tide,x+w/2,y+16,w-8,18,RED);void h;}
 for(const [r,o] of [[A.anchor,W.anchor],[A.bell,W.bell]] as const){const [x,y,w,h]=r;ground(r,'#c9a94a',INK);text(o.head,x+w/2,y+34,w-24,22,INK);o.lines.forEach((l,i)=>text(l,x+w/2,y+68+i*24,w-20,14,INK));void h;}
 for(const [r,t,bg,ink] of [[A.tickets,W.tickets,NAVY,CREAM],[A.master,W.master,CREAM,NAVY],[A.cage,W.cage,RED,CREAM],[A.walk,W.walk,NAVY,CREAM],[A.jetty,W.jetty,NAVY,CREAM],[A.crate1,W.crate1,'#7c6650',CREAM],[A.crate2,W.crate2,'#7c6650',CREAM]] as const){
  const [x,y,w,h]=r;ground(r,bg);text(t,x+w/2,y+h/2+1,w-22,h*.55,ink,r===A.walk||r===A.jetty?ital:sans);}
 {const [x,y,w,h]=A.mural;text(W.mural.line,x+w/2,y+30,w-20,46,CREAM,ital);ctx.lineWidth=5;ctx.strokeStyle=NAVY;ctx.font=ital(46);ctx.strokeText(W.mural.line,x+w/2,y+30);ctx.fillStyle=CREAM;ctx.fillText(W.mural.line,x+w/2,y+30);
  ctx.fillStyle=NAVY;ctx.fillRect(x+40,y+56,w-80,22);text(W.mural.sub,x+w/2,y+67,w-100,16,CREAM);void h;}
 {const [x,y,w,h]=A.diving;ground(A.diving,CREAM,RED);text(W.diving.head,x+w/2,y+36,w-30,36,RED,ital);text(W.diving.sub,x+w/2,y+70,w-30,20,INK);text(W.diving.foot,x+w/2,y+h-24,w-30,15,NAVY);}
}

export const harbourProp=(row:HarbourRow):Prop=>{const [kit,x,z,,a,b]=row;return HARBOUR_KITS[kit](seedAt(x,z),a,b);};

/** Dress one place from its definition. Returns the counts (tests, the cost table). */
export function dressHarbour(t:BeachTools,d:HarbourDef,sign:{material:T.Material}|null,density=d.density){const quads:T.BufferGeometry[]=[],qt=quadTagger(t);let triangles=0,pieces=0,solids=0,spots=0,rows=0;
 const lift=(x:number,z:number)=>elevBuild.active?regionLift(x,z):0;
 const place=(k:Kit,x:number,y:number,z:number,ry:number,fade:boolean,flat:boolean)=>{const m=t.put(k.geometry,'#ffffff',x,y,z);m.rotation.set(0,ry,0,'YXZ');m.userData.vertexTint=k.tint;if(k.cloth)m.userData.cloth=k.cloth;m.userData.skipRoofObstacle=true;
  if(fade)m.userData.farFade=true;if(flat){m.castShadow=false;m.userData.paintNoShadow=true;}triangles+=k.triangles;pieces++;return m;};
 const drop=(p:Prop,x:number,y:number,z:number,yaw:number,fade=false,flat=false,from?:readonly [number,number])=>{const c=Math.cos(yaw),s=Math.sin(yaw),up=lift(x,z),at=(lx:number,lz:number):[number,number]=>[x+lx*c+lz*s,z-lx*s+lz*c];
  const body=place(p.body,x,y,z,yaw,fade,flat);if(p.glow)t.lit(place(p.glow,x,y,z,yaw,false,false),1+DUSK_LIT,false);
  if(p.noLand)body.userData.noLanding=p.noLand.map(([dx,dz,w,dd,f0,f1])=>{const [ox,oz]=at(dx,dz);return [ox-x,oz-z,w*Math.abs(c)+dd*Math.abs(s),w*Math.abs(s)+dd*Math.abs(c),f0,f1];});
  for(const [dx,dz,w,dd] of p.solid??[]){const [ox,oz]=at(dx,dz);const o={x:ox,z:oz,w:w*Math.abs(c)+dd*Math.abs(s),d:w*Math.abs(s)+dd*Math.abs(c)};t.obstacles.push(from?withScatterFootprint(o,{dx:from[0]-x,dz:from[1]-z,w:o.w,d:o.d}):o);solids++;}
  for(const g of p.spots??[]){const [gx,gz]=at(g.x,g.z);glowSpot(gx,up+y+g.y,gz,up+y+.03,g.r,g.halo??0);spots++;}
  for(const q of p.signs??[]){const [qx,qz]=at(q.x,q.z),r=H.HARBOUR_ATLAS[q.r],A=H.HARBOUR_ATLAS,g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv') as T.BufferAttribute;
   for(let i=0;i<uv.count;i++)uv.setXY(i,(r[0]+uv.getX(i)*r[2])/A.w,1-(r[1]+(1-uv.getY(i))*r[3])/A.h);
   qt.note(quads.length);quads.push(g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(qx,up+y+q.y,qz),new T.Quaternion().setFromEuler(new T.Euler(q.tilt??0,yaw+(q.yaw??0),0,'YXZ')),new T.Vector3(1,1,1))));}};
 for(const row of d.rows)if(HARBOUR_TIER[row[0]]<=density){rows++;dressReact(t,HARBOUR_REACT[row[0]],()=>drop(harbourProp(row),row[1],d.floor,row[2],row[3]??0,HARBOUR_FAR_FADE.has(row[0]),HARBOUR_NO_SHADOW.has(row[0]),HARBOUR_ROW_FROM.get(row)));}
 if(density>=HARBOUR_LINES_TIER)for(const [kind,x0,z0,x1,z1,y,set=0] of d.lines??[]){const to=[x1-x0,lift(x1,z1)-lift(x0,z0),z1-z0] as const,s=seedAt(x0+x1,z0+z1);
  drop(kind==='bunting'?shared(Z.buntingLine(s,to,.42,set)):H.signalFlags(s,to,.4),x0,d.floor+y,z0,0,false,true);}
 let signs:T.Mesh|null=null;
 if(quads.length&&sign){const geo=mergeGeometries(quads)!;quads.forEach(q=>q.dispose());signs=new T.Mesh(geo,sign.material);signs.name=`comic-harbour-signs-${d.id}`;signs.userData.skipRoofObstacle=true;signs.castShadow=false;qt.apply(signs);t.town.add(signs);}
 return {id:d.id,density,rows,pieces,triangles,solids,spots,quads:quads.length,signs};}

/** Every harbour place (world.ts, comic look only). One atlas texture and one material for all the lettering. */
export function* dressHarbourComic__steps(t:BeachTools){let sign:{material:T.Material}|null=null;if(paceDue())yield;
 let density:number|undefined;if(paceDue())yield;if(typeof location!=='undefined'){const q=new URLSearchParams(location.search).get('harbour');if(q!==null&&q!==''&&Number.isFinite(+q))density=Math.max(0,Math.min(1,+q));}if(paceDue())yield;
 if(density===0)return [];if(paceDue())yield;
 if(typeof document!=='undefined'){/* tex-load (`&pb_tex=1`, lib/town/islandTextures.ts): the baked atlas, no canvas; null = drawn as before */const texture=bakedTexture('tex:comic-harbour:atlas')??(function drawComicAtlas(){const canvas=document.createElement('canvas');canvas.width=H.HARBOUR_ATLAS.w;canvas.height=H.HARBOUR_ATLAS.h;const ctx=canvas.getContext('2d');if(!ctx)return null;drawHarbourSigns(ctx);return new T.CanvasTexture(canvas);})();
  if(texture){texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);releaseAfterUpload(texture);
   const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9,alphaTest:.5});material.name='comic-harbour-signs';t.materials.push(material);t.nightSigns.push(material);sign={material};}}if(paceDue())yield;
 return COMIC_HARBOUR.map(d=>dressHarbour(t,d,sign,density??d.density));}
/** title-smooth: the same build in one call (other callers, tests); the warm uses dressHarbourComic__steps. */
export function dressHarbourComic(...a:Parameters<typeof dressHarbourComic__steps>){return drainSteps(dressHarbourComic__steps(...a));}
