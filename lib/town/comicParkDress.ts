import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
/**
 * Park dressing for the comic look (Nov 28 2026): Stadium Park's LILY POND and the lawns round it, dressed BY DATA with the park kit
 * (comicPark.ts) plus shared kits (benches). Only built with `?look=comic` (world.ts calls dressParksComic); the shipped look's park
 * is untouched, and so are its trails, the pond, its rim, water, swimming, koi, dragonflies, lily pads, reeds, rocks, the jetty, the
 * fishing stall, the two benches, the LILY POND and STADIUM PARK signs, the trees and orchards (kicks rustle them), the lamps, the
 * pond stair and every collider. Everything is kits `put` into the chunk paint batches (0 draw calls) except ONE signs mesh a place
 * (one 1024 x 512 atlas and one material for all): +1 draw call a place, +1 texture.
 *
 * Lily Pond Park (pond centre -150, 89): the east entrance (the LILY POND PARK board, a rose arch over the pond walk, the park map,
 * a drinking fountain, a flower bed planted as a football, clipped hedges and beds); the kick-about lawn north of the walk (jumpers
 * for goalposts, a rebound wall, a cone dribbling lane with its drill board, the small-sided games board); the bandstand under the
 * terrace wall north of the pond (a poplar, beds, benches); the picnic lawn by the pond stair (the keepy-uppy stump circle and its
 * board, picnic tables, a kite, the bug hotel, a sundial, bird boxes); the west bank (a weeping willow over the water, the duck house,
 * ducks); the sandy south shore (POND RULES, picnics on the grass); round the water: rushes and irises, water lilies, park lamps.
 *
 * To dress another park: add a ParkDef (rows of `[kit, x, z, yaw, a, b]`) and it is built.
 */
import * as T from 'three';import {bakedTexture} from './islandTextures';
import {releaseAfterUpload} from '../graphics/releaseAfterUpload';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {seedAt,glowSpot,streetBench,fingerpost,type Kit,type BenchKind} from './comicProps';
import * as K from './comicPark';
import {DUSK_LIT} from '../graphics/machineNightGlow';
import {elevBuild,regionLift} from './elevation';import {shore} from './shoreAll/gate';
import {pondEdge,PARK_POND,POND_Y} from './westParkLayout';
import {summitGround,SUMMIT_VISUAL_DROP,TERRACE,SUMMIT_PATHS} from './summitIsle';
import type {BeachTools} from './comicBeachDress';
import {dressReact,quadTagger} from './dressReact';import type {PropReactionKind} from '../graphics/propReactions';

const P=Math.PI,C=K.PARK;
type Prop=K.ParkProp;
const BENCHES:readonly BenchKind[]=['slatted','backless','scroll','log'];
const TREES:readonly K.TreeKind[]=['round','blossom','tall','willow'];
const SHRUBS:readonly K.ShrubShape[]=['ball','dome','cone','box'];
const BEDS:readonly K.BedScheme[]=['tulips','daisies','lavender','sunflowers','mixed','poppies','ball'];
/** The kits a row can name. a, b = the kit's own two numbers; leave them out for the seeded default. */
export const PARK_KITS={
 // trees and planting: tree a = kind (0 round, 1 blossom, 2 tall, 3 willow), b = height; shrub a = shape; bed a = scheme, b = width
 tree:(s:number,a?:number,b?:number)=>K.parkTree(s,b??5,TREES[(a??0)%4]),shrub:(s:number,a?:number,b?:number)=>K.shrub(s,SHRUBS[(a??0)%4],b??1),hedge:(s:number,a?:number)=>K.hedge(s,a??3),
 bed:(s:number,a?:number,b?:number)=>{const sc=BEDS[(a??4)%7];return K.flowerBed(s,b??(sc==='ball'?2.2:2.4),sc==='ball'?b??2.2:1.1,sc);},
 reeds:(s:number,a?:number)=>K.reeds(s,a??1),lily:(s:number,a?:number)=>K.lilyPads(s,a??4),
 // furniture
 ptable:(s:number)=>K.picnicTable(s),blanket:(s:number)=>K.picnicSet(s),kite:(s:number,a?:number)=>K.kite(s,a??8),fountain:(s:number)=>K.drinkFountain(s),
 duckhouse:(s:number)=>K.duckHouse(s),ducks:(s:number,a?:number)=>K.ducks(s,a??3,false),swim:(s:number,a?:number)=>K.ducks(s,a??3,true),birdbox:(s:number,a?:number)=>K.birdBox(s,a??2.4),
 lamp:(s:number)=>K.parkLamp(s),band:(s:number)=>K.bandstand(s,2.8),pergola:(s:number,a?:number)=>K.pergola(s,a??5.6),bugs:(s:number)=>K.bugHotel(s),sundial:(s:number)=>K.sundial(s),
 stones:(s:number,a?:number,b?:number)=>K.steppingStones(s,a??6,b??5),
 // boards
 name:(s:number)=>K.parkBoard(s,'name',2.6,.5,true,C.iron),map:(s:number)=>K.parkBoard(s,'map',1.2,1.2,true,C.iron),rules:(s:number)=>K.parkBoard(s,'rules',1.1,1.1,true,C.navy),
 drill:(s:number)=>K.parkBoard(s,'drill',1.2,.75,false,C.woodD),ssg:(s:number)=>K.parkBoard(s,'ssg',1.2,.75,true,C.teal),keepy:(s:number)=>K.parkBoard(s,'keepy',1.2,.75,false,C.woodD),
 // football
 jumpers:(s:number,a?:number)=>K.jumpers(s,a??3.2),rebound:(s:number)=>K.reboundWall(s),cones:(s:number,a?:number,b?:number)=>K.coneCourse(s,a??6,b??7),stumps:(s:number)=>K.stumpCircle(s),
 // hilltop (Summit Isle)
 topo:(s:number)=>K.toposcope(s),cairn:(s:number,a?:number)=>K.cairn(s,a??1.3),alpine:(s:number,a?:number)=>K.alpineClump(s,a??1),
 pennants:(s:number,a?:number,b?:number)=>K.pennantLine(s,a??10,b??0),
 finger:(_s:number,a?:number):Prop=>({body:fingerpost([[C.red,C.cream,C.iron],[C.teal,C.yellow,C.cream],[C.navy,C.cream,C.red]][(a??0)%3],2.3),solid:[[0,0,.3,.3]]}),
 sname:(s:number)=>K.parkBoard(s,'summit',2.6,.5,true,'#294f43'),
 tmap:(s:number)=>K.parkBoard(s,'trail',1.6,.6,true,'#294f43'),
 cname:(s:number)=>K.parkBoard(s,'cay',2.6,.5,true,C.navy),crules:(s:number)=>K.parkBoard(s,'cayRules',1.1,1.1,true,C.navy),
 fname:(s:number)=>K.parkBoard(s,'farm',2.6,.5,true,C.woodD),frules:(s:number)=>K.parkBoard(s,'farmRules',1.1,1.1,true,C.woodD),
 // shared: bench a = kind, b = paint
 bench:(_s:number,a?:number,b?:number):Prop=>({body:streetBench(BENCHES[(a??0)%4],{paint:[C.wood,C.iron,C.cream,C.teal][(b??0)%4],iron:C.ironD}),solid:[[0,0,1.8,.6]]}),
} as const;
export type ParkKitName=keyof typeof PARK_KITS;
/** [kit, x, z, yaw, a, b]: yaw turns the kit's front (+z) toward (sin yaw, cos yaw). */
export type ParkRow=readonly [kit:ParkKitName,x:number,z:number,yaw?:number,a?:number,b?:number];
/** Density tiers (0 = bare, 1 = everything): the identity first (name board, bandstand, arch, map, rules, willow, lamps, football). */
export const PARK_TIER:Record<ParkKitName,number>={name:.15,band:.15,pergola:.15,map:.15,rules:.15,lamp:.15,rebound:.15,stumps:.15,jumpers:.3,
 tree:.3,cones:.3,drill:.3,ssg:.3,keepy:.3,duckhouse:.3,fountain:.3,bugs:.3,sundial:.3,ptable:.3,bed:.3,
 topo:.15,sname:.15,pennants:.3,cairn:.3,finger:.3,alpine:.45,ducks:.45,kite:.45,blanket:.45,bench:.45,hedge:.45,shrub:.45,birdbox:.45,lily:.45,reeds:.45,stones:.6,swim:.6,tmap:.15,cname:.15,crules:.15,fname:.15,frules:.15};
/** Small pieces that shrink away 62 to 86 m from the camera (lib/graphics/farFade.ts): their own batch a chunk. */
export const PARK_FAR_FADE:ReadonlySet<ParkKitName>=new Set<ParkKitName>(['ducks','swim','blanket','cones','jumpers','stones','birdbox','lily','reeds','fountain','sundial','shrub','kite']);
/** Out of the shadow pass: flat pieces (pads, stones, blankets), thin blades and strings, things sitting on the water. */
export const PARK_NO_SHADOW:ReadonlySet<ParkKitName>=new Set<ParkKitName>(['pennants','lily','stones','blanket','kite','reeds','swim','jumpers','cones','duckhouse']);
/** Kits that stand on the pond's water (POND_Y), not on the lawn. */
/** Kick reactions (Dec 6 2026, lib/town/dressReact.ts): the reaction kind each kit plays when a ball hits it (propReactions.ts). Kits left out
 *  stay still: buildings, walls, murals, stone / heavy pieces, ground marks and kits without a collider (a ball never touches them). */
export const PARK_REACT:Partial<Record<ParkKitName,PropReactionKind>>={name:'sign',map:'sign',rules:'sign',drill:'sign',ssg:'sign',keepy:'sign',sname:'sign',tmap:'sign',cname:'sign',crules:'sign',fname:'sign',frules:'sign',finger:'sign',
 tree:'tree',hedge:'bush',shrub:'bush',bed:'planter',bench:'bench',ptable:'table',lamp:'lamp',birdbox:'post',bugs:'crate'};
export const PARK_ON_WATER:ReadonlySet<ParkKitName>=new Set<ParkKitName>(['lily','swim','duckhouse','reeds']);
/** The lawn's top (westPark.ts: the lawn lies at -0.112); kits stand a centimetre into it. */
export const PARK_LAWN_Y=-.1;
export type ParkDef={id:string;
 /** 0..1, see PARK_TIER (dev: `&park=<n>` overrides it for every place; 0 = bare) */
 density:number;
 /** the dressed rectangle (tests: every row inside it) */
 box:readonly [minX:number,maxX:number,minZ:number,maxZ:number];
 rows:readonly ParkRow[];
 /** the walked ground's drawn height under a row (a hill); absent: the park lawn (PARK_LAWN_Y) */
 ground?:(x:number,z:number)=>number};

/** Our own wording (tests pin it): every board teaches a bit of football, or how to enjoy the pond. */
export const PARK_WORDS={
 name:'LILY POND PARK',walk:'TO THE STADIUM',
 map:{head:'YOU ARE HERE',labels:['STADIUM','LILY POND','BANDSTAND','KICK-ABOUT','PICNIC LAWN','BEACH']},
 rules:{head:'POND RULES',lines:['Swim near the bank','Ducks have right of way','Leave the lilies be','Ball in the water? Wade, don\'t dive','Fish are friends, not footballs']},
 drill:{head:'CONE DRIBBLE',lines:['Little touches, both feet','Inside, outside, inside','Eyes up between cones','Back again: weaker foot!']},
 ssg:{head:'SMALL-SIDED GAMES',lines:['3 v 3, jumpers for posts','First to 3 goals wins','Everyone touches it','Winners stay on']},
 keepy:{head:'KEEPY-UPPY CIRCLE',lines:['Laces, thigh, head','Soft touches, ball low','Beat your best:','10 · 25 · 50!']},
 summit:'SUMMIT ISLE · 50 m',
 trail:{head:'SUMMIT TRAIL · 50 m UP',foot:'Warm up first, like before kick-off'},
 cay:'CAY CUP SANDS',cayRules:{head:'TOURNAMENT DAY',lines:['Warm up on the sand','Subs wait behind the line','Water at every break','Shake hands with the hosts','Swap shirts at full time']},
 farm:'CORAL CAY FARM · FRUIT FOR THE TEAM',farmRules:{head:'FARM RULES',lines:['Close the gate behind you','Walk round the crops','Fruit at half-time, not sweets','Water the beds, then the players','Tidy tools like a kit bag']},
 topo:{head:'WHAT CAN YOU SEE?',foot:'Look up before you pass!',marks:[['CORAL CAY',612,-160],['EAST JETTY',343,68],['FERRY DOCK',224,202],['STADIUM',-205,-30]] as const},
 rebound:'REBOUND WALL · PASS · CONTROL · PASS',bugs:'BUG HOTEL',duck:'DUCK HOUSE',band:'BANDSTAND',water:'WATER BREAK',sundial:'TIME FOR A KICK-ABOUT',
} as const;

/** A point on the pond's bank: `out` m out from the water's edge at `deg` (the pondEdge angle; negative out = in the water). */
const bank=(deg:number,out:number):[number,number]=>{const e=pondEdge(deg*P/180,out);return [+e.x.toFixed(2),+e.z.toFixed(2)];};
/** The yaw that turns a kit's front away from the pond's centre (faceIn: toward it). */
const faceOut=(x:number,z:number)=>+Math.atan2(x-PARK_POND.x,z-PARK_POND.z).toFixed(3),faceIn=(x:number,z:number)=>+Math.atan2(PARK_POND.x-x,PARK_POND.z-z).toFixed(3);
const onBank=(kit:ParkKitName,deg:number,out:number,turn:'in'|'out'|number=0,a?:number,b?:number):ParkRow=>{const [x,z]=bank(deg,out);
 return [kit,x,z,turn==='in'?faceIn(x,z):turn==='out'?faceOut(x,z):turn,a,b];};

/** Lily Pond Park: the pond and the lawns round it, x -210..-104, z 45..122. Kept clear: the trails, the pond walk and the rim (a walk),
 *  the pond stair and its walk, the jetty and the fishing stall, the shipped benches, trees, lamps and signs, the Island Line (south). */
export const LILY_POND:ParkDef={id:'lily-pond',density:.8,box:[-210,-103,44,122],
 rows:[
  // --- the east entrance off the south-east trail
  ['name',-106.6,91.4,P/2],['pergola',-108,84.7,1.753,6],['map',-106.6,78,P/2],['fountain',-109.4,91.2],['bed',-111,96.2,0,6,2.2],
  ['hedge',-107,94.9,P/2,2.4],['bed',-112.6,80.6,0,0],
  ['hedge',-105.1,81.2,0,2.2],['hedge',-105.1,87.6,0,2.2],['tree',-112.2,94.6,0,1,4.6],
  // --- the kick-about lawn north of the walk
  ['jumpers',-113.6,61.6,0],['jumpers',-113.6,76.4,P],['rebound',-108.4,68.8,-P/2],['cones',-119.2,69.4,0,6,6.4],['drill',-119.2,64.6,0],['ssg',-109.2,75.6,-.5],
  ['bench',-110.6,58.6,0,0,1],['lamp',-121.4,61.4],['birdbox',-117.4,58.2,0,2.4],['shrub',-107.8,61.4,0,1],['blanket',-110.6,63.4,.3],
  // --- the bandstand under the terrace wall
  ['band',-137.4,54.4,.2],['bench',-142.6,57.6,2.2,2,0],['bench',-132,59.4,-2.5,2,0],['lamp',-129.6,58.6],
  // --- the picnic lawn by the pond stair
  ['stumps',-195.6,68.6],['keepy',-195.6,65,0],['ptable',-201.2,73,.3],['ptable',-189.8,66.4,-.2],['kite',-200.4,67.4],['bugs',-200.2,77.4,P/2],
  ['sundial',-189.6,72],['birdbox',-193.6,75.6,0,2.6],['tree',-199.8,64.9,0,1,5.2],['bed',-191.6,64.9,0,2,2],
  ['blanket',-191.4,69.6,1.2],['shrub',-198.2,74.6,0,1],['bed',-195.6,73.4,0,3,2.2],
  // --- the west bank: the willow, the duck house, ducks
  onBank('tree',165,4.6,'in',3,6.6),onBank('duckhouse',174,-2.4,'out'),onBank('ducks',180,3.4,0,3),onBank('swim',158,-5,0,4),onBank('lamp',200,3.2),onBank('lamp',130,3.2),
  onBank('birdbox',185,6.4,0,2.6),
  // --- the sandy south shore and the south-east verge
  onBank('rules',74,3.4,'in'),onBank('blanket',98,4.2,.4),onBank('blanket',110,4.4,-.3),onBank('tree',48,4.6,0,1,5),onBank('lamp',20,3.2),onBank('swim',60,-6,0,3),
  // --- the verge round the rim (out 4.2 m): beds and hedges along the bank, shrubs, benches looking over the water
  ...([[28,'bed',0],[44,'shrub',1],[58,'hedge',3],[66,'shrub',2],[84,'bench',2],[90,'bed',5],[104,'shrub',0],[118,'bench',2],[124,'hedge',3],[138,'bed',1],[192,'shrub',2],
   [222,'bed',2],[230,'shrub',0],[268,'lamp',0],[318,'bed',4],[326,'shrub',3]] as const).map(([d,k,a])=>
   onBank(k,d,k==='bench'?3.6:k==='lamp'?3.2:4.4,k==='bench'?'in':'out',a,k==='bench'?(d>200?2:3):undefined)),
  // --- round the water: rushes and irises, water lilies
  ...[15,22,46,128,165,178,190,206,216,232,242,262,312,328,343].map(d=>onBank('reeds',d,-.7,0,1.3)),
  ...[30,140,200,252,330,100].map(d=>onBank('lily',d,-4)),
 ]};
{const S=(globalThis as {__fiStadium2Land?:{s2LilyRows:(r:ParkDef['rows'])=>ParkDef['rows']}|null}).__fiStadium2Land;if(S)(LILY_POND as {rows:ParkDef['rows']}).rows=S.s2LilyRows(LILY_POND.rows);}/* stadium-shuttle: clear of the Stadium Shuttle's Lily Pond stop; the entrance follows the moved pond walk */
/** Summit Isle's top (the terrace round the Summit 5s pitch, 50 m up; fence x 611..653, z 104.6..131.4): its name board where the trail
 *  arrives at the gate, a toposcope by the lookout naming what you can see, benches looking north over Coral Cay, cairns, fingerposts,
 *  alpine flowers along the terrace's edge. A different mix from the park: stone, timber and small flowers, no lawns' furniture. */
export const SUMMIT_TOP:ParkDef={id:'summit-top',density:.8/* heat: the NW view measures 0.70-0.82 BARE; `&park=0.3` keeps only the name board, toposcope, cairns and fingerposts */,box:[598,668,92,146],ground:(x,z)=>summitGround(x,z)-SUMMIT_VISUAL_DROP,
 rows:[
  ['sname',627.6,137.4,0],['finger',634.6,138.2,.3,0],['topo',618.6,99.6,0],['bench',623.8,99.4,P,3,0],['bench',630.4,99.2,P,3,0],['cairn',604.4,112,0,1.4],['cairn',660.4,122,0,1.1],
  ['finger',606,124.6,-1.2,1],['bench',659.8,112.4,P/2,3,0],
  // the hillside pass: pennant lines on the west rim (the train and the main island see it) and the north rim (Coral Cay does); yaw 0, a = span, b = heading
  ['pennants',605.4,118.5,0,9.4,P/2],['pennants',644.2,98,0,11,0],
  ...([[612,99.4],[636,99.2],[644,99.4],[652,100.2],[659.2,106],[659.4,129.6],[604.6,104],[604.8,130.2],[652.4,136.6],[620.2,137.6]] as const).map(([x,z]):ParkRow=>['alpine',x,z,0,1.1]),
 ]};
/** A point `out` m to one side of a Summit Isle trail (path p, sample i; side +1 / -1), and the yaw that faces the trail from there. */
const offTrail=(p:number,i:number,side:number,out:number):[number,number,number]=>{const P0=SUMMIT_PATHS[p],a=P0[Math.max(0,i-1)],b=P0[Math.min(P0.length-1,i+1)],c=P0[i],l=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/l*side,nz=-(b.x-a.x)/l*side;
 const x=+(c.x+nx*out).toFixed(2),z=+(c.z+nz*out).toFixed(2);return [x,z,+Math.atan2(c.x-x,c.z-z).toFixed(3)];};
const T_=(kit:ParkKitName,p:number,i:number,side:number,out:number,a?:number,b?:number,turn=0):ParkRow=>{const [x,z,y]=offTrail(p,i,side,out);return [kit,x,z,y+turn,a,b];};
/** The Summit trail (coverage pass, Nov 28): the trailhead at the sandbar landing (name board, trail map, fingerpost, a bench) and the
 *  climb (cairns, alpine cushions, two rest benches, a fingerpost half way). Rows stand 3.2 m or more off the tread. Heat: Summit Isle
 *  measured 0.70-0.82 BARE, so the density is low (.5: no stepping stones / swimming ducks; the tier list has nothing else here). */
export const SUMMIT_TRAIL:ParkDef={id:'summit-trail',density:.5,box:[596,722,14,172],ground:(x,z)=>summitGround(x,z)-SUMMIT_VISUAL_DROP,
 rows:[
  T_('sname',0,0,-1,4.6),T_('tmap',0,2,-1,3.4),T_('finger',0,4,1,3.4,1),T_('bench',0,7,-1,3.4,3,0),T_('alpine',0,5,1,3.6,1),T_('alpine',0,10,-1,4.6,.9),
  // the climb is steep: colliders (cairns, benches, fingerposts) only on the flat spots beside it (slope < 0.3), flowers anywhere off the tread
  T_('cairn',1,0,-1,3.4,1.2),T_('alpine',1,24,1,3.6,1),T_('alpine',1,48,-1,3.6,1.1),T_('alpine',1,72,1,3.6,1),T_('bench',1,102,-1,3.4,3,0),T_('alpine',1,126,-1,3.6,1.2),
  T_('cairn',1,144,1,4.6,1.4),T_('finger',1,162,1,3.4,2),T_('alpine',1,156,-1,3.6,1),
 ]};
void TERRACE;
/** Coral Cay beyond the café cove (coverage pass, Nov 28). The beach-soccer court's sand strip (court x 662-698, z -174.5..-147.5; the
 *  sand runs south to z -133): CAY CUP SANDS board, TOURNAMENT DAY rules (the court's stand and subs' benches are shipped), a water break, a warm-up cone lane, two lamps.
 *  The hostel yard and the zipline's landing: a bench by the landing (the queue waits here), flower beds and a bird box by the paths. */
export const CAY_SANDS:ParkDef={id:'cay-sands',density:.6,box:[540,705,-150,-100],
 rows:[
  ['cname',680,-135.6,0],['crules',695.6,-138.6,0],['fountain',700.4,-140.6,-P/2],['cones',665,-140,P/2,5,6],
  ['lamp',662.4,-137.4,0],['lamp',697.6,-137.4,0],
  ['bench',568.6,-123.4,P/2,0,0],['bed',546.2,-110.6,0,4,2.4],['bed',590,-102.8,0,0,2],['birdbox',552.6,-104.4,.6,2.4],['shrub',589.6,-116.2,0,0,1],
 ]};
/** The Coral Cay farm (coverage pass, Nov 28): its barn, stand, windmill, tank and scarecrow are the shipped ones; the kit adds the
 *  FARM RULES board at the west gate, a name board outside the south gate, benches on the track, sunflower beds between the crop
 *  blocks, bird boxes, a water break and lamps. Crops, jobs and pickables unchanged. NOT from the kits (none exists): hay bales,
 *  a coop with hens, a water butt, produce crates (see ROLLOUT-1.md). */
export const CAY_FARM:ParkDef={id:'cay-farm',density:.6,box:[592,690,-130,-84],
 rows:[
  ['fname',614.6,-86.6,0],['frules',600.2,-115.4,P/2],['bench',646.5,-114,0,3,0],['bench',614.6,-109.2,P,3,0],
  ['bed',646.4,-105.8,0,3,2.2],['bed',669,-105.8,0,3,1.8],['birdbox',687.6,-121,-P/2,2.4],['birdbox',599,-126.6,P/2,2.2],['fountain',618.6,-114.2,P/2],
  ['lamp',600.4,-108,0],['lamp',650.4,-114.2,0],['shrub',599.6,-91.4,0,1,1],['shrub',684.8,-126.4,0,2,1],
 ]};
export const COMIC_PARKS:readonly ParkDef[]=[LILY_POND,SUMMIT_TOP,SUMMIT_TRAIL,CAY_SANDS,CAY_FARM];

/** Draws the park signs atlas (our own wording; the boards teach). Canvas calls kept to the plain 2D set. */
export function drawParkSigns(ctx:CanvasRenderingContext2D){const A=K.PARK_ATLAS,W=PARK_WORDS,GREEN=C.iron,CREAM='#fdfaf0',GOLD='#f4cc4c',INK='#2c2433',RED='#cf4a3e',BLUE='#4d9fd0',LEAF='#6fae5e';
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,ital=(s:number)=>`italic 900 ${s}px system-ui, -apple-system, "Segoe UI", sans-serif`;
 const fit=(t:string,max:number,size:number,font:(s:number)=>string)=>{let s=size;ctx.font=font(s);while(s>8&&ctx.measureText(t).width>max){s-=1;ctx.font=font(s);}return s;};
 const text=(t:string,x:number,y:number,max:number,size:number,col:string,font=sans)=>{ctx.fillStyle=col;fit(t,max,size,font);ctx.fillText(t,x,y);};
 const ground=(r:readonly number[],col:string,rim?:string)=>{const [x,y,w,h]=r;ctx.fillStyle=col;ctx.fillRect(x,y,w,h);if(rim){ctx.strokeStyle=rim;ctx.lineWidth=4;ctx.strokeRect(x+6,y+6,w-12,h-12);}};
 const ball=(cx:number,cy:number,r:number)=>{ctx.fillStyle=CREAM;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=INK;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.25,0,7);ctx.fill();};
 const lily=(cx:number,cy:number,r:number)=>{ctx.fillStyle=LEAF;ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,.4,2*Math.PI-.4);ctx.closePath();ctx.fill();ctx.fillStyle='#f3a6c4';for(let i=0;i<6;i++){const q=i*1.047;ctx.beginPath();ctx.ellipse(cx+Math.cos(q)*r*.35,cy+Math.sin(q)*r*.35,r*.3,r*.14,q,0,7);ctx.fill();}};
 const listBoard=(r:readonly number[],o:{head:string;lines:readonly string[]},bg:string,ink:string,accent:string)=>{const [x,y,w,h]=r;ground(r,bg,accent);text(o.head,x+w/2,y+30,w-30,24,accent,ital);
  ctx.fillStyle=accent;ctx.fillRect(x+22,y+48,w-44,3);o.lines.forEach((l,i)=>{const yy=y+70+i*((h-84)/o.lines.length);ctx.fillStyle=accent;ctx.beginPath();ctx.arc(x+26,yy,4,0,7);ctx.fill();ctx.textAlign='left';text(l,x+36,yy,w-50,16,ink);ctx.textAlign='center';});};
 ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 {const [x,y,w,h]=A.name;ground(A.name,GREEN,GOLD);text(W.name,x+w/2,y+h/2+2,w-150,52,CREAM,ital);lily(x+44,y+h/2,24);lily(x+w-44,y+h/2,24);}
 {const [x,y,w,h]=A.map;ground(A.map,'#e9e2c8',GREEN);const X=(u:number)=>x+u*w,Y=(v:number)=>y+v*h;
  ctx.fillStyle='#bfe0a0';ctx.fillRect(x+10,y+40,w-20,h-70);ctx.fillStyle='#f0dfae';ctx.fillRect(x+10,Y(.86),w-20,h*.14-10);// lawn, beach
  ctx.strokeStyle='#d8c08a';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(X(.92),Y(.15));ctx.lineTo(X(.9),Y(.86));ctx.moveTo(X(.9),Y(.5));ctx.lineTo(X(.62),Y(.53));ctx.stroke();
  ctx.fillStyle='#c9c3d6';ctx.beginPath();ctx.ellipse(X(.22),Y(.22),w*.2,h*.14,0,0,7);ctx.fill();ctx.fillStyle='#7fbf6a';ctx.beginPath();ctx.ellipse(X(.22),Y(.22),w*.11,h*.07,0,0,7);ctx.fill();
  ctx.fillStyle=BLUE;ctx.beginPath();ctx.ellipse(X(.45),Y(.55),w*.17,h*.14,0,0,7);ctx.fill();
  const tag=(t:string,u:number,v:number,col=INK)=>text(t,X(u),Y(v),w*.42,12,col);
  tag(W.map.labels[0],.22,.22);tag(W.map.labels[1],.45,.55,CREAM);tag(W.map.labels[2],.55,.33);tag(W.map.labels[3],.76,.38);tag(W.map.labels[4],.18,.45);tag(W.map.labels[5],.5,.92);
  ctx.fillStyle=RED;ctx.beginPath();ctx.arc(X(.86),Y(.53),8,0,7);ctx.fill();text(W.map.head,x+w/2,y+22,w-30,20,GREEN,ital);}
 listBoard(A.rules,W.rules,CREAM,INK,'#27446a');
 listBoard(A.drill,W.drill,'#2e3b36',CREAM,GOLD);
 listBoard(A.ssg,W.ssg,CREAM,INK,C.teal);
 listBoard(A.keepy,W.keepy,'#2e3b36',CREAM,GOLD);
 {const [x,y,w,h]=A.rebound;ground(A.rebound,CREAM);text(W.rebound,x+w/2,y+h/2+1,w-24,26,'#27446a',ital);void h;}
 for(const [r,t,bg,ink] of [[A.bugs,W.bugs,'#7c6650',CREAM],[A.duck,W.duck,CREAM,'#27446a'],[A.band,W.band,'#a93a31',CREAM],[A.water,W.water,'#27446a',CREAM],[A.walk,W.walk,GREEN,CREAM]] as const){
  const [x,y,w,h]=r;ground(r,bg);text(t,x+w/2,y+h/2+1,w-22,h*.6,ink,sans);}
 {const [x,y,w,h]=A.summit;ground(A.summit,'#294f43',GOLD);text(W.summit,x+w/2,y+h/2+2,w-120,48,CREAM,ital);
  ctx.fillStyle=CREAM;ctx.beginPath();ctx.moveTo(x+22,y+h-22);ctx.lineTo(x+46,y+24);ctx.lineTo(x+70,y+h-22);ctx.fill();ctx.beginPath();ctx.moveTo(x+w-70,y+h-22);ctx.lineTo(x+w-46,y+24);ctx.lineTo(x+w-22,y+h-22);ctx.fill();}
 {const [x,y,w,h]=A.topo,cx=x+w/2,cy=y+h/2,R=h/2-6;ctx.fillStyle='#e9d9a6';ctx.fillRect(x,y,w,h);ctx.fillStyle='#d9ab4c';ctx.beginPath();ctx.arc(cx,cy,R,0,7);ctx.fill();
  ctx.fillStyle='#f6ecc8';ctx.beginPath();ctx.arc(cx,cy,R-8,0,7);ctx.fill();ctx.strokeStyle=INK;ctx.lineWidth=2;
  for(let i=0;i<16;i++){const q=i*Math.PI/8;ctx.beginPath();ctx.moveTo(cx+Math.cos(q)*(R-8),cy+Math.sin(q)*(R-8));ctx.lineTo(cx+Math.cos(q)*(R-(i%4?16:24)),cy+Math.sin(q)*(R-(i%4?16:24)));ctx.stroke();}
  text('N',cx,cy-R+30,20,16,RED);
  for(const [name,tx,tz] of W.topo.marks){const q=Math.atan2(tz-TERRACE.z,tx-TERRACE.x),ex=cx+Math.cos(q)*(R-34),ey=cy+Math.sin(q)*(R-34);
   ctx.strokeStyle='#27446a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(ex,ey);ctx.stroke();ctx.fillStyle='#27446a';ctx.beginPath();ctx.arc(ex,ey,4,0,7);ctx.fill();
   const lx=cx+Math.cos(q)*(R*.55),ly=cy+Math.sin(q)*(R*.55)+(Math.sin(q)>0?10:-10);text(name,lx,ly,72,11,INK);}
  ball(cx,cy,9);text(W.topo.head,x+w/2,y+12,w-20,12,'#27446a');text(W.topo.foot,x+w/2,y+h-10,w-20,11,RED);}
 {const [x,y,w,h]=A.trail;ground(A.trail,'#294f43',GOLD);text(W.trail.head,x+w/2,y+24,w-24,18,CREAM,ital);text(W.trail.foot,x+w/2,y+h-16,w-24,12,GOLD,sans);
  ctx.strokeStyle=CREAM;ctx.lineWidth=3;ctx.setLineDash([6,5]);ctx.beginPath();ctx.moveTo(x+30,y+h-32);ctx.lineTo(x+80,y+44);ctx.lineTo(x+130,y+h-38);ctx.lineTo(x+180,y+42);ctx.lineTo(x+226,y+50);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=RED;ctx.beginPath();ctx.arc(x+30,y+h-32,5,0,7);ctx.fill();ball(x+226,y+50,7);}
 for(const [r,t,bg,rim] of [[A.cay,W.cay,C.navy,GOLD],[A.farm,W.farm,'#6b4a2f',GOLD]] as const){const [x,y,w,h]=r;ground(r,bg,rim);text(t,x+w/2,y+h/2+2,w-60,40,CREAM,ital);void h;}
 listBoard(A.cayRules,W.cayRules,CREAM,'#27446a',C.navy);listBoard(A.farmRules,W.farmRules,'#f3e6c4',INK,'#6b4a2f');
 {const [x,y,w,h]=A.sundial;ground(A.sundial,'#c9a94a');text(W.sundial,x+w/2,y+h/2,w-20,22,INK,ital);ball(x+18,y+h/2,10);void h;}
}

/* stadium-ground (Dec 12 2026, lag_stadium2 only; the switch-off world never takes these paths): (1) owner: "let's remove the kite" and
 * "remove this blue and white carousel looking thing": the lily-pond park's kite (its string + cloth wind ride on the same body) and the
 * bandstand under the terrace wall (its 8-sided base collider and the board lamp glow go with it) are not built in the switch-on world.
 * (2) owner: "many of the trees are floating": the park's props stand on the pond garden's banks (westElevation.ts pondBand: up to
 * ~30 % grade); each body was lifted rigidly by the ground under its centre, so a 2-5 m footprint floated up to 0.46 m on the downhill
 * side. slopeSeat bends each body onto the ground under it: a low prop (<= 1.2 m: stumps, beds, tables, blankets) follows the slope
 * whole; a tall one (trees, boards, lamps, pergola) only its foot (full below 0.15 m, fading out by 0.5 m), so trunks and posts stay
 * upright. Level ground (< 1.5 cm across the footprint) is untouched. */
const S2_PARK=!!(globalThis as {__fiStadium2Land?:unknown}).__fiStadium2Land;
export const S2_PARK_DROP:ReadonlySet<ParkKitName>=new Set<ParkKitName>(['kite','band']);
export const SLOPE_SEAT={flat:.015,low:1.2,foot:.15,fade:.5} as const;
function slopeSeat(m:T.Mesh,x:number,z:number,yaw:number,lift:(x:number,z:number)=>number){const g0=m.geometry,pos0=g0.getAttribute('position') as T.BufferAttribute;if(!pos0)return;
 if(!g0.boundingBox)g0.computeBoundingBox();const b=g0.boundingBox!,c=Math.cos(yaw),s=Math.sin(yaw),l0=lift(x,z),low=b.max.y-b.min.y<=SLOPE_SEAT.low;
 const d=(lx:number,lz:number)=>lift(x+lx*c+lz*s,z-lx*s+lz*c)-l0;let lo=0,hi=0;for(const [lx,lz] of [[b.min.x,b.min.z],[b.max.x,b.min.z],[b.min.x,b.max.z],[b.max.x,b.max.z]]){const v=d(lx,lz);lo=Math.min(lo,v);hi=Math.max(hi,v);}
 if(hi-lo<SLOPE_SEAT.flat)return;const g=m.geometry=g0.clone(),pos=g.getAttribute('position') as T.BufferAttribute,y0=b.min.y;
 for(let i=0;i<pos.count;i++){const h=pos.getY(i)-y0,w=low?1:h<=SLOPE_SEAT.foot?1:h>=SLOPE_SEAT.fade?0:1-(h-SLOPE_SEAT.foot)/(SLOPE_SEAT.fade-SLOPE_SEAT.foot);if(w>0)pos.setY(i,pos.getY(i)+w*d(pos.getX(i),pos.getZ(i)));}
 pos.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();}
export const parkProp=(row:ParkRow):Prop=>{const [kit,x,z,,a,b]=row;return PARK_KITS[kit](seedAt(x,z),a,b);};

/** Dress one place from its definition. Returns the counts and its colliders (tests, the cost table). */
export function dressPark(t:BeachTools,d:ParkDef,sign:{material:T.Material}|null,density=d.density){const quads:T.BufferGeometry[]=[],qt=quadTagger(t);let triangles=0,pieces=0,spots=0,rows=0;
 const solids:{x:number;z:number;w:number;d:number}[]=[];
 const lift=(x:number,z:number)=>elevBuild.active?regionLift(x,z):0;
 const place=(k:Kit,x:number,y:number,z:number,ry:number,fade:boolean,flat:boolean)=>{const m=t.put(k.geometry,'#ffffff',x,y,z);m.rotation.set(0,ry,0,'YXZ');m.userData.vertexTint=k.tint;if(k.cloth)m.userData.cloth=k.cloth;m.userData.skipRoofObstacle=true;
  if(fade)m.userData.farFade=true;if(flat){m.castShadow=false;m.userData.paintNoShadow=true;}triangles+=k.triangles;pieces++;return m;};
 const drop=(p:Prop,x:number,y:number,z:number,yaw:number,fade=false,flat=false)=>{const c=Math.cos(yaw),s=Math.sin(yaw),up=lift(x,z),at=(lx:number,lz:number):[number,number]=>[x+lx*c+lz*s,z-lx*s+lz*c];
  const body=place(p.body,x,y,z,yaw,fade,flat);if(S2_PARK)slopeSeat(body,x,z,yaw,d.ground??lift);/* Summit too (Dec 23 2026: the alpine cushions showed their pointed undersides on the low side) */if(p.glow)t.lit(place(p.glow,x,y,z,yaw,false,false),1+DUSK_LIT,false);
  // a narrow strip (< 0.9 m: never a landing surface) turned off the axes has a wide bounding box (the pergola at 100 degrees: 1.8 m,
  // a 4.3 m "roof" over the east entrance's walk in the connectivity audit): cut it along its length so each piece's box stays narrow
  if(p.noLand)body.userData.noLanding=p.noLand.flatMap(([dx,dz,w,dd,f0,f1])=>{const long=w>=dd,L=long?w:dd,n=Math.min(w,dd)<.9?Math.max(1,Math.ceil(L*Math.min(Math.abs(c),Math.abs(s))/Math.max(.05,.85-Math.min(w,dd)))):1;
   return Array.from({length:n},(_,i)=>{const o=(i+.5)/n*L-L/2,pw=long?L/n:w,pd=long?dd:L/n,[ox,oz]=at(dx+(long?o:0),dz+(long?0:o));return [ox-x,oz-z,pw*Math.abs(c)+pd*Math.abs(s),pw*Math.abs(s)+pd*Math.abs(c),f0,f1];});});
  for(const [dx,dz,w,dd] of p.solid??[]){const [ox,oz]=at(dx,dz),o={x:ox,z:oz,w:w*Math.abs(c)+dd*Math.abs(s),d:w*Math.abs(s)+dd*Math.abs(c)};t.obstacles.push(o);solids.push(o);}
  for(const g of p.spots??[]){const [gx,gz]=at(g.x,g.z);glowSpot(gx,up+y+g.y,gz,up+y+.03,g.r,g.halo??0);spots++;}
  for(const q of p.signs??[]){const [qx,qz]=at(q.x,q.z),r=K.PARK_ATLAS[q.r],A=K.PARK_ATLAS,g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv') as T.BufferAttribute;
   for(let i=0;i<uv.count;i++)uv.setXY(i,(r[0]+uv.getX(i)*r[2])/A.w,1-(r[1]+(1-uv.getY(i))*r[3])/A.h);
   qt.note(quads.length);quads.push(g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(qx,up+y+q.y,qz),new T.Quaternion().setFromEuler(new T.Euler(q.tilt??0,yaw+(q.yaw??0),0,'YXZ')),new T.Vector3(1,1,1))));}};
 /* ?shore=1: a shrub whose leaves lay over the hostel's path, a step aside (tests/shore-clear-roads.cjs) */const clear=shore()&&d.id==='cay-sands'?d.rows.map(r=>r[0]==='shrub'&&r[1]===589.6?['shrub',588.5,...r.slice(2)] as unknown as typeof r:r):d.rows;
 for(const row of clear)if(PARK_TIER[row[0]]<=density&&!(S2_PARK&&d.id===LILY_POND.id&&S2_PARK_DROP.has(row[0]))){rows++;dressReact(t,PARK_REACT[row[0]],()=>drop(parkProp(row),row[1],d.ground?d.ground(row[1],row[2]):PARK_ON_WATER.has(row[0])?POND_Y:PARK_LAWN_Y,row[2],row[3]??0,PARK_FAR_FADE.has(row[0]),PARK_NO_SHADOW.has(row[0])));}
 let signs:T.Mesh|null=null;
 if(quads.length&&sign){const geo=mergeGeometries(quads)!;quads.forEach(q=>q.dispose());signs=new T.Mesh(geo,sign.material);signs.name=`comic-park-signs-${d.id}`;signs.userData.skipRoofObstacle=true;signs.castShadow=false;qt.apply(signs);t.town.add(signs);}
 return {id:d.id,density,rows,pieces,triangles,solids,spots,quads:quads.length,signs};}

/** Every park place (world.ts, comic look only). One atlas texture and one material for all the lettering. */
export function* dressParksComic__steps(t:BeachTools,places:readonly ParkDef[]=COMIC_PARKS){let sign:{material:T.Material}|null=null;if(paceDue())yield;
 let density:number|undefined;if(paceDue())yield;if(typeof location!=='undefined'){const q=new URLSearchParams(location.search).get('park');if(q!==null&&q!==''&&Number.isFinite(+q))density=Math.max(0,Math.min(1,+q));}if(paceDue())yield;
 if(density===0)return [];if(paceDue())yield;
 if(typeof document!=='undefined'){/* tex-load (`&pb_tex=1`, lib/town/islandTextures.ts): the baked atlas, no canvas; null = drawn as before */const texture=bakedTexture('tex:comic-park:atlas')??(function drawComicAtlas(){const canvas=document.createElement('canvas');canvas.width=K.PARK_ATLAS.w;canvas.height=K.PARK_ATLAS.h;const ctx=canvas.getContext('2d');if(!ctx)return null;drawParkSigns(ctx);return new T.CanvasTexture(canvas);})();
  if(texture){texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);releaseAfterUpload(texture);
   const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9,alphaTest:.5});material.name='comic-park-signs';t.materials.push(material);t.nightSigns.push(material);sign={material};}}if(paceDue())yield;
 return places.map(d=>dressPark(t,d,sign,density??d.density));}
/** title-smooth: the same build in one call (other callers, tests); the warm uses dressParksComic__steps. */
export function dressParksComic(...a:Parameters<typeof dressParksComic__steps>){return drainSteps(dressParksComic__steps(...a));}
