/**
 * Matchday dressing for the comic look (Nov 28 2026): the DRIP FC Stadium approach, dressed BY DATA with the matchday kit
 * (comicMatchday.ts) and the shared plaza kit (trees in grates, twin lamps, bike racks, bunting). Only built with `?look=comic`
 * (world.ts calls dressMatchdayComic); the shipped look's plaza is untouched, and so are its own benches, planters, flower beds,
 * national flags, lamps, the gate, its blocks, the stairs and every collider (sitters, kicks, the ball hunt and the greeters use them).
 * Everything is kits `put` into the chunk paint batches (0 draw calls) except ONE signs mesh a place (one 1024 x 1024 atlas, one
 * material for all): +1 draw call a place, +1 texture.
 *
 * "Stadium approach" (east of the bowl): the arrival end by the street (club arch, flags, the Welcome board with today's fixture, a
 * ticket booth, the fair-play pledge wall), the ramp (banner masts, twin lamps, bunting, trees in grates), the level forecourt
 * (the crest in the paving, painted wayfinding to gates A / B / C, the kit stall, the programme barrow, the Pie Wagon, face paint,
 * first aid, the lost-ball box, the Wall of Legends, the Laws totem, the keepy-uppy record, ball sizes by age) and the stadium's
 * outer wall (club mural, ticket windows with a queue maze, posters, gate plates, downpipes, wall lamps, a 4-3-3 tactics mural).
 * "West steps": a welcome at the head of the stair from West Beach station.
 *
 * To dress another ground: add a MatchdayDef (rows of `[kit, x, z, yaw, a, b]`, hung lines) and it is built. Rows are deterministic
 * (seedAt(x,z)); colliders come from each prop's `solid` list; flat ground pieces, bunting and wall pieces are walk-through.
 * Elevation: `put` lifts each kit to the ground at its own spot; the signs, glow spots and hung lines take the same lift here.
 */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {seedAt,glowSpot,planter,streetBin,bollardBell,type Kit,type PotKind} from './comicProps';
import * as Z from './comicPlaza';
import * as M from './comicMatchday';
import {DUSK_LIT} from '../graphics/machineNightGlow';
import {elevBuild,regionLift} from './elevation';
import type {BeachTools} from './comicBeachDress';

const P=Math.PI,C=M.CLUB;
type Prop=M.MatchProp&{/** no parachute / jetpack landing on it: narrow strips [dx, dz, w, d, floor, top] in the prop's frame (world.ts roof props) */noLand?:readonly (readonly [number,number,number,number,number,number])[]};
const shared=(p:Z.PlazaProp):Prop=>({body:p.body,glow:p.glow,spots:p.spots,solid:p.solid});
const POTS:readonly PotKind[]=['terracotta','bucket','barrel','crate','glazed','tall'];
const PLANTS=['flowers','rosette','bushy','grass'] as const;
const BINS=['drum','slatted','dome'] as const;
const GATES=['A','B','C','D'] as const;
/** The kits a row can name. a, b = the kit's own two numbers (see each line); leave them out for the seeded default. */
export const MATCHDAY_KITS={
 // arrival
 arch:(s:number,a?:number,b?:number):Prop=>({...M.clubArch(s,a??16,b??6.4),noLand:[[0,0,(a??16)+1.5,.5,(b??6.4)-2.6,(b??6.4)+2.4]]}),flag:(s:number,a?:number,b?:number)=>M.clubFlag(s,a??7.6,b??0),mast:(s:number,a?:number)=>M.bannerMast(s,a??0),welcome:(s:number)=>M.welcomeBoard(s),
 // matchday life
 booth:(s:number)=>M.ticketBooth(s),programme:(s:number)=>M.programmeStand(s),stall:(s:number)=>M.kitStall(s),wagon:(s:number)=>M.pieWagon(s),facepaint:(s:number)=>M.facePaintTable(s),
 queue:(s:number,a?:number,b?:number)=>M.queueMaze(s,a??3,b??4.2),firstaid:(s:number)=>M.firstAidPost(s),lostballs:(s:number)=>M.lostBallBox(s),turnstile:(s:number)=>M.gateTurnstile(s),
 // football that teaches
 legends:(s:number,a?:number)=>M.legendsWall(s,a??7.4),totem:(s:number)=>M.lawsTotem(s),record:(s:number)=>M.recordBoard(s),sizes:(s:number)=>M.ballSizeChart(s),tactics:(s:number,a?:number,b?:number)=>M.tacticsMural(s,a??3.4,b??2.4),pledge:(s:number,a?:number)=>M.pledgeWall(s,a??5.2),
 // ground (flat, walk-through): crest a = radius; way a = gate letter (0 A, 1 B, 2 C, 3 D), b = length; stripes a x b
 crest:(s:number,a?:number)=>M.groundCrest(s,a??3.2),way:(s:number,a?:number,b?:number)=>M.wayMark(s,GATES[(a??0)%4],b??3.4),stripes:(s:number,a?:number,b?:number)=>M.laneStripes(s,a??2.6,b??2.2),
 // stadium wall (the row's x, z is on the wall face, yaw = the wall's outward side): poster a = design, b = 1 with a lamp; plate a = letter, b = arrow (-1, 0, 1)
 mural:(s:number,a?:number,b?:number)=>M.clubMural(s,a??7.2,b??2.7),windows:(s:number,a?:number)=>M.ticketWindows(s,a??3),poster:(s:number,a?:number,b?:number)=>M.posterFrame(s,a??0,b!==0),plate:(s:number,a?:number,b?:number)=>M.gatePlate(s,GATES[(a??0)%4],b??0),
 pipe:(s:number,a?:number)=>M.downpipe(s,a??4.9),wallLamp:(s:number)=>M.wallLamp(s),
 // shared kits (comicPlaza.ts, comicProps.ts): tree a = height, b = flags; lamp a = head, b = club set; bikes a = how many; pot a = pot, b = plant; bin a = kind
 tree:(s:number,a?:number,b?:number):Prop=>({...shared(Z.treePit(s,a??5.4,b??0)),noLand:[-2.3,0,2.3].map(dz=>[0,dz,7.8,.5,2,(a??5.4)+1.2] as const)})/* the crown is ~7.4 m across: three strips, each keeping landings 1 m off, cover it */,lamp:(s:number,a?:number,b?:number)=>shared(Z.plazaLamp(s,((a??0)%3) as 0|1|2,b??0)),bikes:(s:number,a?:number)=>shared(Z.bikeRack(s,a??3)),
 pot:(s:number,a?:number,b?:number):Prop=>({body:planter(s,{pot:a===undefined?undefined:POTS[a%6],plant:b===undefined?undefined:PLANTS[b%4]}),solid:[[0,0,.6,.6]]}),
 bin:(_s:number,a?:number,b?:number):Prop=>({body:streetBin({kind:BINS[(a??0)%3],body:[C.teal,C.red,C.blue][(b??0)%3],band:C.gold}),solid:[[0,0,.5,.5]]}),
 bollard:(s:number):Prop=>({body:bollardBell(s&1?C.teal:C.ink,C.gold),solid:[[0,0,.4,.4]]}),
} as const;
export type MatchdayKitName=keyof typeof MATCHDAY_KITS;
/** [kit, x, z, yaw, a, b]: yaw turns the kit's front (+z) toward (sin yaw, cos yaw). */
export type MatchdayRow=readonly [kit:MatchdayKitName,x:number,z:number,yaw?:number,a?:number,b?:number];
export type MatchdayLine=readonly [kind:'bunting'|'bulbs',x0:number,z0:number,x1:number,z1:number,y:number,set?:number];
/** Density tiers: a row is built when its kit's tier <= the place's `density` (0 = bare, 1 = everything). The identity of the
 *  place comes first (arch, crest, lamps, the wall, the stalls, the teaching pieces); small scattered things last. */
export const MATCHDAY_TIER:Record<MatchdayKitName,number>={arch:.15,crest:.15,mast:.15,lamp:.15,welcome:.15,mural:.15,windows:.15,legends:.15,totem:.15,wagon:.15,stall:.15,booth:.15,wallLamp:.15,turnstile:.15,
 tree:.3,flag:.3,pledge:.3,tactics:.3,record:.3,sizes:.3,way:.3,plate:.3,poster:.4,firstaid:.4,facepaint:.4,programme:.4,queue:.4,bikes:.6,bin:.6,pot:.6,bollard:.6,lostballs:.6,pipe:.6,stripes:.6};
export const MATCHDAY_LINES_TIER=.4;
/** Small pieces that shrink away 62 to 86 m from the camera (lib/graphics/farFade.ts): their own batch a chunk. */
export const MATCHDAY_FAR_FADE:ReadonlySet<MatchdayKitName>=new Set<MatchdayKitName>(['pot','bin','bollard','queue','lostballs','programme','facepaint','pipe','poster','plate','way','stripes','bikes','record']);
/** Flat marks on the paving: painted, out of the shadow pass (they still receive shadows). */
export const MATCHDAY_FLAT:ReadonlySet<MatchdayKitName>=new Set<MatchdayKitName>(['crest','way','stripes']);
/** Out of the shadow pass too: pieces flat against the stadium wall and thin rails (their shadow is a sliver on the wall or under a texel). */
export const MATCHDAY_NO_SHADOW:ReadonlySet<MatchdayKitName>=new Set<MatchdayKitName>(['crest','way','stripes','mural','windows','poster','plate','pipe','tactics','queue','turnstile']);
export type MatchdayDef={id:string;
 /** 0..1, see MATCHDAY_TIER (dev: `&matchday=<n>` overrides it for every place; 0 = bare) */
 density:number;
 /** the walking surface's height above the ground datum, and the lower surface west of `low.x` (the bowl's apron) */
 floor:number;low?:{x:number;floor:number};
 /** the dressed rectangle (tests: every row inside it) */
 box:readonly [minX:number,maxX:number,minZ:number,maxZ:number];
 rows:readonly MatchdayRow[];lines?:readonly MatchdayLine[]};

/** Our own wording (tests pin it). The club and its fixture are the game's own (railComic.ts posters: Drip FC v Summit Goats). */
export const MATCHDAY_WORDS={
 arch:'WELCOME TO DRIP FC STADIUM',crest:'DFC',
 welcome:{head:'MATCHDAY',sub:"TODAY'S MATCH",home:'DRIP FC',away:'SUMMIT GOATS',when:'KICK-OFF 3 PM · GATES OPEN 2 PM',foot:'Two halves of 45 minutes · Gates A, B and C'},
 menu:{head:'MATCHDAY MENU',lines:['Pie and peas','Half-time oranges','Hot chocolate','Water'],foot:'Sip water all match long'},
 sizes:{head:'WHICH BALL IS YOURS?',rows:[['SIZE 3','up to age 8'],['SIZE 4','ages 8 to 12'],['SIZE 5','age 13 and up']],foot:'A lighter ball is easier to control. A common guide: your league may differ.'},
 record:{head:'KEEPY-UPPY RECORD',value:'54',foot:'Small touches · laces up · eyes on the ball'},
 laws:[{law:'LAW 2',name:'THE BALL',rule:['Round, and the','same ball for','both teams.']},{law:'LAW 11',name:'OFFSIDE',rule:['Never offside','from a throw-in,','goal kick or corner.']},
  {law:'LAW 12',name:'FOULS',rule:['Yellow card:','a caution.','Red: sent off.']},{law:'LAW 15',name:'THROW-IN',rule:['Both hands,','over the head,','feet on the ground.']}],
 pledge:{head:'OUR FAIR PLAY PLEDGE',lines:['I play fair.','I respect the referee.','I shake hands, win or lose.','I help a player back up.'],foot:'Add your hand!'},
 posters:[{head:'MATCH DAY',lines:['DRIP FC','v','SUMMIT GOATS'],foot:'TODAY · KICK-OFF 3 PM'},{head:'STADIUM TOUR',lines:['TUNNEL','DUGOUT','CENTRE SPOT'],foot:'ASK AT THE TICKET WINDOW'},
  {head:'JUNIOR DAY',lines:['BRING YOUR','BOOTS'],foot:'EVERY POSITION GETS A TURN'},{head:'KNOW THE LAW',lines:['A GOAL?','The WHOLE ball','must cross','the WHOLE line.'],foot:'LAW 10'}],
 tactics:{head:'THE 4-3-3',sub:'Four defend · three link · three attack'},mural:{line:'PLAY FAIR · PLAY TOGETHER',sub:'DRIP FC STADIUM'},legends:'WALL OF LEGENDS',
 plates:[['THE KEEPER','Last line, first pass'],['THE DEFENDER','Wins it, plays it simple'],['THE PLAYMAKER','Head up, picks the pass'],['THE STRIKER','Finishes the move']],
 fascia:{scarves:'SCARVES & SHIRTS',wagon:'THE PIE WAGON',tickets:'TICKETS',programmes:'PROGRAMMES',facepaint:'FACE PAINT',firstaid:'FIRST AID',lostballs:'LOST BALLS',windows:'TICKET WINDOWS · COLLECTIONS'},
} as const;

const W_=-147.93;// the east stand's outer wall face (stadiumSeats.ts standBack(east) = x -148; its colour band stands 6 cm proud)
/** The stadium approach: Stadium Plaza (paving x -140..-52, z -52..-8: level by the street, a ramp x -123..-76, the level forecourt)
 *  and the bowl's apron up to the east stand's wall. The gate lane (z -37..-23) stays open end to end. */
export const STADIUM_APPROACH:MatchdayDef={id:'stadium-approach',density:.7,floor:-.0375,low:{x:-140,floor:-.08},box:[-148,-52,-62,6],
 rows:[
  // --- arrival, by the street
  ['arch',-71,-30,P/2,16,6.4],['flag',-75,-42.6,0,7.6,0],['flag',-75,-17.4,0,7.6,1],['flag',-67,-42.6,0,7,2],['flag',-67,-17.4,0,7,0],
  ['welcome',-59.5,-19.3,P/2],['booth',-60.2,-42,P/2],['queue',-57,-42,0,2,3.2],['pledge',-69.6,-9.7,P,5.2],
  ['way',-62,-30,-P/2,0,3.4],['way',-62,-33.5,-P/2,2,3.4],['way',-62,-26.5,-P/2,1,3.4],
  ['mast',-56,-37.7,P/2,0],['mast',-56,-22.3,P/2,1],['bikes',-57.2,-12.6,0,3],['bin',-61.9,-39.4,0,2,0],['pot',-58.3,-39,0,4,0],['pot',-61.6,-21.9,0,2,2],['tree',-74.6,-46.2,0,5.6,1],
  ['bollard',-53.6,-44.6],['bollard',-53.6,-40.6],['bollard',-53.6,-19.4],['bollard',-53.6,-15.4],
  // --- the ramp
  ['mast',-82,-46.6,P/2,1],['mast',-82,-13.4,P/2,0],['lamp',-94,-46.6,P/2,0,0],['lamp',-94,-13.4,P/2,0,3],['mast',-106,-46.6,P/2,2],['mast',-106,-13.4,P/2,1],['lamp',-118,-46.6,P/2,1,3],['lamp',-118,-13.4,P/2,1,0],
  ['flag',-88,-21.6,0,7,1],['flag',-100,-38.4,0,7.4,0],['flag',-112,-21.6,0,7,2],['tree',-88,-41,0,5.4,0],['tree',-112,-41,0,5.8,2],['tree',-100,-19,0,5.6,1],['tree',-120.6,-19.4,0,5.2,0],
  // --- the forecourt: ground
  ['crest',-131.5,-30,-P/2,3.1],['way',-125.9,-30,-P/2,0,3.2],['way',-125.9,-34.8,-P/2-.55,2,3.2],['way',-125.9,-25.2,-P/2+.55,1,3.2],['stripes',-142.7,-34.4,0,2.6,2.3],['stripes',-142.7,-25.6,0,2.6,2.3],
  ['bollard',-123.4,-49],['bollard',-123.4,-41.4],['bollard',-123.4,-37.6],['bollard',-123.4,-22.4],['bollard',-123.4,-18.6],['bollard',-123.4,-11],
  ['mast',-129.6,-37.7,P/2,0],['mast',-129.6,-22.3,P/2,2],
  // --- the forecourt, north half: the Wall of Legends, the kit stall, the programme barrow, the Laws totem, the record board
  ['legends',-136.4,-51.1,0,7.4],['stall',-127.4,-46.4,0],['programme',-125.8,-41.4,P/2],['totem',-139.6,-41.9,0],['record',-133.3,-40.8,0],['bin',-131.6,-46.6,0,0,1],['pot',-140.9,-50.6,0,5,1],
  // --- the forecourt, south half: the Pie Wagon, ball sizes, face paint, first aid, lost balls
  ['wagon',-135.4,-11.6,P],['sizes',-137.6,-20.3,P],['facepaint',-127.5,-18.4,P*.85],['firstaid',-142.4,-17,P/2],['lostballs',-125.9,-9.8,P],['bin',-132.3,-14.6,0,1,2],['pot',-139.4,-9.4,0,3,3],
  // --- the gate: club turnstiles by its blocks
  ['turnstile',-145.02,-35.4,P/2],['turnstile',-145.02,-33.4,P/2],['turnstile',-145.02,-26.6,P/2],['turnstile',-145.02,-24.6,P/2],
  // --- the stadium's outer wall, north of the gate
  ['plate',W_,-39.9,P/2,0,-1],['wallLamp',W_,-38.3,P/2],['mural',W_,-47,P/2,7.2,2.7],['pipe',W_,-51,P/2,4.9],['wallLamp',W_,-52,P/2],['poster',W_,-53,P/2,0,0],['poster',W_,-55.3,P/2,1,1],['poster',W_,-56.8,P/2,2,0],['plate',W_,-58.3,P/2,2,1],
  // --- south of the gate: the ticket windows and their queue, posters, the tactics mural
  ['plate',W_,-20.1,P/2,0,1],['wallLamp',W_,-21.7,P/2],['poster',W_,-16.7,P/2,3,1],['poster',W_,-15.3,P/2,0,0],['windows',W_,-10,P/2,3],['queue',-144.9,-10,0,3,3.6],['pipe',W_,-5.3,P/2,4.9],['tactics',W_,-2.8,P/2,3.4,2.4],['plate',W_,3.7,P/2,1,1],
 ],
 lines:[['bunting',-82,-46.6,-94,-46.6,3.26,0],['bunting',-94,-46.6,-106,-46.6,3.26,3],['bunting',-106,-46.6,-118,-46.6,3.26,0],['bunting',-82,-13.4,-94,-13.4,3.26,3],['bunting',-94,-13.4,-106,-13.4,3.26,0],['bunting',-106,-13.4,-118,-13.4,3.26,3],
  ['bunting',-147.6,-38.3,-129.6,-37.7,3.3,0],['bunting',-147.6,-21.7,-129.6,-22.3,3.3,3],['bulbs',-129.1,-45.6,-129.6,-37.7,3.1,1]],
};
/** The head of the stair from West Beach station (the terrace's west edge: the trail runs z -20.75..-16.25). */
export const WEST_STEPS:MatchdayDef={id:'west-steps',density:.7,floor:-.06,box:[-286,-270,-32,-9],
 rows:[['welcome',-280.6,-12.4,-P/2],['mast',-283.7,-15.2,-P/2,0],['mast',-283.7,-21.8,-P/2,1],['flag',-281,-24.6,P,7.6,0],['bollard',-285,-15.8],['bollard',-285,-21.2],['pot',-283.6,-23.5,0,4,0],['bin',-279.6,-22.4,0,2,0],['tree',-281,-29.6,0,5.4,1],['bikes',-281.6,-27,P/2,2]],
 lines:[['bunting',-283.7,-15.2,-283.7,-21.8,3.4,0]]};
export const COMIC_MATCHDAY:readonly MatchdayDef[]=[STADIUM_APPROACH,WEST_STEPS];

/** Draws the matchday signs atlas (our own wording; the signs teach). Canvas calls kept to the plain 2D set. */
export function drawMatchdaySigns(ctx:CanvasRenderingContext2D){const A=M.MATCH_ATLAS,W=MATCHDAY_WORDS,TEAL=C.teal,GOLD=C.gold,CREAM='#fdfaf0',INK='#2c2433',RED=C.red;
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,ital=(s:number)=>`italic 900 ${s}px system-ui, -apple-system, "Segoe UI", sans-serif`,chalk=(s:number)=>`700 ${s}px "Chalkboard SE", "Marker Felt", "Trebuchet MS", sans-serif`;
 const fit=(t:string,max:number,size:number,font:(s:number)=>string)=>{let s=size;ctx.font=font(s);while(s>8&&ctx.measureText(t).width>max){s-=1;ctx.font=font(s);}return s;};
 const text=(t:string,x:number,y:number,max:number,size:number,col:string,font=sans)=>{ctx.fillStyle=col;fit(t,max,size,font);ctx.fillText(t,x,y);};
 const ground=(r:readonly number[],col:string,rim?:string)=>{const [x,y,w,h]=r;ctx.fillStyle=col;ctx.fillRect(x,y,w,h);if(rim){ctx.strokeStyle=rim;ctx.lineWidth=3;ctx.strokeRect(x+5,y+5,w-10,h-10);}};
 const ball=(cx:number,cy:number,r:number,a:string,b:string)=>{ctx.fillStyle=a;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=b;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 const drop=(cx:number,cy:number,r:number,col:string)=>{ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(cx,cy-r*2.05);ctx.lineTo(cx+r*.85,cy-r*.53);ctx.arc(cx,cy,r,-.56,Math.PI+.56);ctx.lineTo(cx,cy-r*2.05);ctx.fill();};
 ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 {const [x,y,w,h]=A.arch;ground(A.arch,TEAL);text(W.arch,x+w/2,y+h/2+2,w-150,50,CREAM,ital);drop(x+40,y+h/2+12,18,GOLD);drop(x+w-40,y+h/2+12,18,GOLD);}
 {const [x,y,w,h]=A.crest;drop(x+w/2,y+h*.62,w*.4,CREAM);text(W.crest,x+w/2,y+h*.63,w*.62,34,TEAL,ital);}
 {const [x,y,w,h]=A.record;ground(A.record,INK,GOLD);text(W.record.head,x+w/2,y+26,w-26,19,GOLD);text(W.record.value,x+w/2,y+84,w-30,78,CREAM);text(W.record.foot,x+w/2,y+h-18,w-24,12,'#a9d8e8');}
 {const [x,y,w,h]=A.welcome,B=W.welcome;ground(A.welcome,CREAM);ctx.fillStyle=TEAL;ctx.fillRect(x,y,w,56);text(B.head,x+w/2,y+29,w-120,38,CREAM,ital);drop(x+30,y+34,12,GOLD);drop(x+w-30,y+34,12,GOLD);
  text(B.sub,x+w/2,y+78,w-40,17,RED);text(B.home,x+w/2,y+112,w-40,38,TEAL,ital);text('v',x+w/2,y+142,40,18,INK);text(B.away,x+w/2,y+172,w-40,34,RED,ital);ctx.fillStyle=GOLD;ctx.fillRect(x+24,y+196,w-48,4);text(B.when,x+w/2,y+216,w-36,17,INK);text(B.foot,x+w/2,y+240,w-36,12,TEAL);void h;}
 {const [x,y,w,h]=A.menu,B=W.menu;ctx.clearRect(x,y,w,h);ground(A.menu,'#2e3b36');text(B.head,x+w/2,y+30,w-24,25,'#f4cc4c',chalk);ctx.fillStyle='#f6f1df';ctx.fillRect(x+30,y+50,w-60,2);B.lines.forEach((l,i)=>text(l,x+w/2,y+84+i*38,w-30,24,'#f6f1df',chalk));text(B.foot,x+w/2,y+h-18,w-24,14,'#a9dcf2',chalk);}
 {const [x,y,w,h]=A.sizes,B=W.sizes;ground(A.sizes,CREAM);ctx.fillStyle=TEAL;ctx.fillRect(x,y,w,40);text(B.head,x+w/2,y+21,w-30,24,CREAM);B.rows.forEach((r,i)=>{const cx=x+w*(i+.5)/3;ball(cx,y+78,14+i*5,INK,CREAM);text(r[0],cx,y+122,w/3-14,24,[RED,TEAL,INK][i]);text(r[1],cx,y+146,w/3-10,14,INK);});text(B.foot,x+w/2,y+h-14,w-16,10,TEAL);}
 const laws=[A.law1,A.law2,A.law3,A.law4];W.laws.forEach((l,i)=>{const [x,y,w,h]=laws[i];ground(laws[i],i%2?CREAM:GOLD,TEAL);text(l.law,x+w/2,y+34,w-26,30,RED);text(l.name,x+w/2,y+68,w-22,22,TEAL);ctx.fillStyle=TEAL;ctx.fillRect(x+20,y+88,w-40,3);l.rule.forEach((t,k)=>text(t,x+w/2,y+116+k*28,w-18,17,INK));void h;});
 {const [x,y,w,h]=A.pledge,B=W.pledge;ground(A.pledge,TEAL,GOLD);text(B.head,x+w/2,y+30,w-40,26,GOLD);B.lines.forEach((l,i)=>text(l,x+w/2,y+68+i*30,w-40,21,CREAM));text(B.foot,x+w/2,y+h-20,w-40,15,'#a9dcf2',chalk);}
 const posters=[A.poster1,A.poster2,A.poster3,A.poster4],pc=[[TEAL,GOLD,CREAM],[RED,CREAM,'#fff1c4'],['#f6efe0',TEAL,INK],[GOLD,TEAL,INK]] as const;
 W.posters.forEach((p,i)=>{const [x,y,w,h]=posters[i],[bg,hd,ink]=pc[i];ground(posters[i],bg,hd);text(p.head,x+w/2,y+32,w-24,25,hd);ctx.fillStyle=hd;ctx.fillRect(x+16,y+50,w-32,3);
  p.lines.forEach((l,k)=>text(l,x+w/2,y+78+k*(p.lines.length>3?24:30),w-22,l.length<3?16:p.lines.length>3?17:23,ink));if(i<3)ball(x+w/2,y+h-56,14,ink,bg);text(p.foot,x+w/2,y+h-20,w-22,11,hd);});
 {const [x,y,w,h]=A.tactics;ground(A.tactics,TEAL);text(W.tactics.head,x+62,y+h/2+1,104,34,GOLD,ital);text(W.tactics.sub,x+w/2+56,y+h/2+1,w-150,17,CREAM);}
 {const [x,y,w,h]=A.mural;ground(A.mural,GOLD);text(W.mural.line,x+w/2,y+38,w-30,34,TEAL,ital);text(W.mural.sub,x+w/2,y+h-20,w-40,15,TEAL);}
 {const [x,y,w,h]=A.legends;ground(A.legends,TEAL);text(W.legends,x+w/2,y+h/2+2,w-40,40,GOLD,ital);}
 const fas:[readonly number[],string,string,string][]=[[A.scarves,W.fascia.scarves,TEAL,CREAM],[A.wagon,W.fascia.wagon,TEAL,GOLD],[A.tickets,W.fascia.tickets,TEAL,GOLD],[A.programmes,W.fascia.programmes,TEAL,CREAM],[A.facepaint,W.fascia.facepaint,TEAL,'#f7b9cc'],
  [A.firstaid,W.fascia.firstaid,'#2f9a5a',CREAM],[A.lostballs,W.fascia.lostballs,TEAL,GOLD],[A.windows,W.fascia.windows,TEAL,CREAM]];
 for(const [r,t,bg,ink] of fas){const [x,y,w,h]=r;ground(r,bg);text(t,x+w/2,y+h/2+1,w-22,34,ink);}
 const plates=[A.plate1,A.plate2,A.plate3,A.plate4];W.plates.forEach((p,i)=>{const [x,y,w,h]=plates[i];ground(plates[i],INK);text(p[0],x+w/2,y+15,w-14,18,GOLD);text(p[1],x+w/2,y+35,w-14,13,CREAM);void h;});
}

export const matchdayProp=(row:MatchdayRow):Prop=>{const [kit,x,z,,a,b]=row;return MATCHDAY_KITS[kit](seedAt(x,z),a,b);};
const floorAt=(d:MatchdayDef,x:number)=>d.low&&x<d.low.x?d.low.floor:d.floor;

/** Dress one place from its definition. Returns the counts (tests, the cost table). */
export function dressMatchday(t:BeachTools,d:MatchdayDef,sign:{material:T.Material}|null,density=d.density){const quads:T.BufferGeometry[]=[];let triangles=0,pieces=0,solids=0,spots=0,rows=0;
 const lift=(x:number,z:number)=>elevBuild.active?regionLift(x,z):0;
 const place=(k:Kit,x:number,y:number,z:number,ry:number,fade:boolean,flat:boolean)=>{const m=t.put(k.geometry,'#ffffff',x,y,z);m.rotation.set(0,ry,0,'YXZ');m.userData.vertexTint=k.tint;m.userData.skipRoofObstacle=true;
  if(fade)m.userData.farFade=true;if(flat){m.castShadow=false;m.userData.paintNoShadow=true;}triangles+=k.triangles;pieces++;return m;};
 const drop=(p:Prop,x:number,y:number,z:number,yaw:number,fade=false,flat=false)=>{const c=Math.cos(yaw),s=Math.sin(yaw),up=lift(x,z),at=(lx:number,lz:number):[number,number]=>[x+lx*c+lz*s,z-lx*s+lz*c];
  const body=place(p.body,x,y,z,yaw,fade,flat);if(p.glow)t.lit(place(p.glow,x,y,z,yaw,false,false),1+DUSK_LIT,false);
  if(p.noLand)body.userData.noLanding=p.noLand.map(([dx,dz,w,dd,f0,f1])=>{const [ox,oz]=at(dx,dz);return [ox-x,oz-z,w*Math.abs(c)+dd*Math.abs(s),w*Math.abs(s)+dd*Math.abs(c),f0,f1];});
  for(const [dx,dz,w,dd] of p.solid??[]){const [ox,oz]=at(dx,dz);t.obstacles.push({x:ox,z:oz,w:w*Math.abs(c)+dd*Math.abs(s),d:w*Math.abs(s)+dd*Math.abs(c)});solids++;}
  for(const g of p.spots??[]){const [gx,gz]=at(g.x,g.z);glowSpot(gx,up+y+g.y,gz,up+y+.03,g.r,g.halo??0);spots++;}
  for(const q of p.signs??[]){const [qx,qz]=at(q.x,q.z),r=M.MATCH_ATLAS[q.r],A=M.MATCH_ATLAS,g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv') as T.BufferAttribute;
   for(let i=0;i<uv.count;i++)uv.setXY(i,(r[0]+uv.getX(i)*r[2])/A.w,1-(r[1]+(1-uv.getY(i))*r[3])/A.h);
   quads.push(g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(qx,up+y+q.y,qz),new T.Quaternion().setFromEuler(new T.Euler(q.tilt??0,yaw+(q.yaw??0),0,'YXZ')),new T.Vector3(1,1,1))));}};
 for(const row of d.rows)if(MATCHDAY_TIER[row[0]]<=density){rows++;drop(matchdayProp(row),row[1],floorAt(d,row[1]),row[2],row[3]??0,MATCHDAY_FAR_FADE.has(row[0]),MATCHDAY_NO_SHADOW.has(row[0]));}
 if(density>=MATCHDAY_LINES_TIER)for(const [kind,x0,z0,x1,z1,y,set=0] of d.lines??[]){const f0=floorAt(d,x0),to=[x1-x0,lift(x1,z1)+floorAt(d,x1)-lift(x0,z0)-f0,z1-z0] as const,s=seedAt(x0+x1,z0+z1);
  drop(shared(kind==='bunting'?Z.buntingLine(s,to,.42,set):Z.bulbString(s,to,.38,y,set===0)),x0,f0+y,z0,0);}
 let signs:T.Mesh|null=null;
 if(quads.length&&sign){const geo=mergeGeometries(quads)!;quads.forEach(q=>q.dispose());signs=new T.Mesh(geo,sign.material);signs.name=`comic-matchday-signs-${d.id}`;signs.userData.skipRoofObstacle=true;signs.castShadow=false;t.town.add(signs);}
 return {id:d.id,density,rows,pieces,triangles,solids,spots,quads:quads.length,signs};}

/** Every matchday place (world.ts, comic look only). One atlas texture and one material for all the lettering. */
export function dressMatchdayComic(t:BeachTools){let sign:{material:T.Material}|null=null;
 let density:number|undefined;if(typeof location!=='undefined'){const q=new URLSearchParams(location.search).get('matchday');if(q!==null&&q!==''&&Number.isFinite(+q))density=Math.max(0,Math.min(1,+q));}
 if(density===0)return [];
 if(typeof document!=='undefined'){const canvas=document.createElement('canvas');canvas.width=M.MATCH_ATLAS.w;canvas.height=M.MATCH_ATLAS.h;const ctx=canvas.getContext('2d');
  if(ctx){drawMatchdaySigns(ctx);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);
   const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9,alphaTest:.5});material.name='comic-matchday-signs';t.materials.push(material);t.nightSigns.push(material);sign={material};}}
 return COMIC_MATCHDAY.map(d=>dressMatchday(t,d,sign,density??d.density));}
