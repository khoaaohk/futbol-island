import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
/**
 * Beach dressing for the comic look (Nov 28 2026 night): two beaches dressed BY DATA with the beach and shore kit (comicBeach.ts),
 * each with its own name, prop mix and colours. Only built with `?look=comic` (world.ts calls dressBeachesComic); the shipped
 * look's beaches are untouched. Everything is kits `put` into the chunk's paint batches (0 draw calls) except ONE small signs mesh
 * per beach (both share one 1024 x 512 atlas texture and one material): +1 draw call a beach, +1 texture island-wide.
 *
 *  - "Nutmeg Cove", the beach in front of the Cafe by the Sea on Coral Cay: small and lantern-lit. A rope-and-post path to the cafe
 *    steps between two lantern posts, a shade tree with deck chairs on the lawn's edge, a sandcastle, a kite, towels in the cafe's
 *    colours, storm lanterns on the sand, a crab by the tide line.
 *  - "Kick-About Sands", North Beach beside the station: big and sporty. A scuffed kick-about pitch with flip-flop goals, the
 *    keeper's (lifeguard) chair, a surfboard rack, the Hat-Trick Ices cart, a row of parasols with loungers and deck chairs, a
 *    rules board, torches at the path from the platform, a dune-grass band along the rail side.
 *
 * To dress another beach: add a BeachDef (rows of `[kit, x, z, yaw, a, b]`, fences, lamps, a scatter box, an edge line) and call
 * dressBeach. Rows are deterministic (seedAt(x,z)); pin `a` / `b` where two neighbours come out alike. Colliders: BEACH_SOLID only
 * (things a player would bump into); marks, shells, plants and towels are walk-through.
 */
import * as T from 'three';import {bakedTexture} from './islandTextures';
import {releaseAfterUpload} from '../graphics/releaseAfterUpload';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {seedAt,rnd,glowSpot,football,type Kit} from './comicProps';
import * as B from './comicBeach';
import {shadeTree} from './comicPlants';
import {DUSK_LIT} from '../graphics/machineNightGlow';
import {comicDevFlag} from '../graphics/comicLook';
import {dressReact,quadTagger,type DressReactTools,type DressKind} from './dressReact';
import {distanceToShore,onIsland} from './shoreline';
import {distanceToCayShore,onCay,CAY_LAWN} from './coralCay';

type Mesh=T.Mesh;
export type BeachTools={put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number,p?:T.Group)=>Mesh;lit:(m:Mesh,w:number,warm?:boolean)=>Mesh;obstacles:{x:number;z:number;w:number;d:number}[];
 town:T.Group;textures:T.Texture[];materials:T.Material[];nightSigns:T.MeshStandardMaterial[]}&DressReactTools;

/** The kits a row can name. a, b = the kit's own two numbers (see each line); leave them out for the seeded default. */
export const BEACH_KITS={
 shell:(s:number,a?:number)=>B.shell(s,a??.16),starfish:(s:number,a?:number)=>B.starfish(s,a??.24),pebbles:(s:number,a?:number)=>B.pebbles(s,a??4),seaweed:(s:number,a?:number)=>B.seaweed(s,a??.9),
 driftwood:(s:number,a?:number)=>B.driftwood(s,a??1.5),crab:(s:number,a?:number)=>B.crab(s,a??1),tide:(s:number,a?:number)=>B.tideCluster(s,a??.9),
 prints:(s:number,a?:number,b?:number)=>B.footprintTrail(s,a??9,b??.5),gull:(s:number,a?:number)=>B.footprintTrail(s,a??8,.3,'gull'),drag:(s:number,a?:number,b?:number)=>B.dragMark(s,a??4,b??.5),
 castle:(s:number,a?:number)=>B.sandcastle(s,a??1),pitch:(s:number,a?:number,b?:number)=>B.miniPitch(s,a??6,b??9),towel:(s:number,a?:number)=>B.towelSet(s,a),ball:(s:number,a?:number)=>B.beachBall(s,a??.24),
 kite:(s:number,a?:number)=>B.kite(s,a??1),grass:(s:number,a?:number)=>B.beachGrass(s,a??1),plant:(s:number,a?:number,b?:number)=>B.dunePlant(s,a??1,b),patch:(s:number,a?:number,b?:number)=>B.dunePatch(s,a??1.5,b??7),
 parasol:(s:number,a?:number,b?:number)=>B.beachParasol(s,b??1.6,2.2,a),lounger:(s:number,a?:number)=>B.lounger(s,a),deckChair:(s:number)=>B.deckChair(s),lifeguard:(s:number)=>B.lifeguardChair(s),
 surfRack:(s:number,a?:number)=>B.surfRack(s,a??4),sign:(s:number)=>B.beachSign(s),iceStand:(s:number)=>B.iceStand(s),
 tree:(s:number,a?:number,b?:number)=>shadeTree(s,a??5,{ball:b===1||b===3,blossom:b===2||b===3}),football:(_s:number,a?:number)=>{const k=football(a??.11);k.geometry.translate(0,a??.11,0);return k;},
} as const;
export type BeachKitName=keyof typeof BEACH_KITS;
/** Colliders (w x d in the kit's own frame, turned with the row's yaw). Everything else is walk-through. */
/** Kick reactions (Dec 6 2026, lib/town/dressReact.ts): the kind each kit plays when a ball hits it; the rope fences play 'fence', the post
 *  and torch lanterns 'lamp'. Everything else (shells, towels, castles, marks, kites...) has no collider: a ball never touches it. */
export const BEACH_REACT:Partial<Record<BeachKitName,DressKind>>={parasol:'post'/* a rigid rock on its pole, wooden tap (seat-view counts 'sign' rows as boards) */,lounger:'bench',deckChair:'bench'/* lifeguard: untagged (kick-react2: shots pass through its frame, it could never react) */,surfRack:'bike',sign:'sign',iceStand:'stall',tree:'tree'};
export const BEACH_SOLID:Partial<Record<BeachKitName,readonly [number,number]>>={parasol:[.3,.3],lounger:[.7,1.9],deckChair:[.6,.8],lifeguard:[1.6,1.9],surfRack:[3,.8],sign:[2.5,.3],iceStand:[1.7,1.1],tree:[.6,.6]};
/** [kit, x, z, yaw, a, b, tilt]: yaw turns the kit's front (+z) toward (sin yaw, cos yaw); tilt leans it (parasols). */
export type BeachRow=readonly [kit:BeachKitName,x:number,z:number,yaw?:number,a?:number,b?:number,tilt?:number];
export type BeachSigns={name:readonly number[];rules:readonly number[]};
export type BeachDef={id:string;rows:readonly BeachRow[];
 /** built after Stadium Park (world.ts): a beach whose colliders lie west of x -90, where the park's seeded tree scatter looks for them */
 late?:boolean;
 /** rope-and-post path edges: world [x,z] points */
 fences?:readonly (readonly (readonly [number,number])[])[];
 lamps?:readonly (readonly [kind:'post'|'torch'|'jar',x:number,z:number,yaw?:number])[];
 /** the atlas regions of this beach's name and rules boards */
 signs:BeachSigns;
 /** distance to the waterline, on land or not, and (optional) where scatter may go */
 dist:(x:number,z:number)=>number;land:(x:number,z:number)=>boolean;clear?:(x:number,z:number)=>boolean;
 /** shore scatter: n tries in the box; inside `wet` (m from the waterline) nearly every try lands, elsewhere 1 in ~9 */
 scatter?:{box:readonly [number,number,number,number];n:number;wet:readonly [number,number];seed:number};
 /** grass-to-sand edge: a dune patch every `step` m along the line, thinning toward `toward` */
 edge?:{line:readonly (readonly [number,number])[];toward:readonly [number,number];step:number;skip?:(x:number,z:number)=>boolean};
 /** per-place density of the generated kits (1 = as designed): shore scatter tries x scatter, grass-edge patches x edge (step / edge).
  *  The budget knob (Nov 28 2026): thin here, never by deleting hand rows. */
 density:{scatter:number;edge:number}};

/** Shore scatter rows: tide-line groups, shells, starfish, seaweed and pebbles clustered along the wet band, sparse on dry sand. */
export function shoreRows(d:BeachDef):BeachRow[]{const out:BeachRow[]=[],sc=d.scatter;if(!sc)return out;const [x0,z0,x1,z1]=sc.box,taken=d.rows.filter(r=>BEACH_SOLID[r[0]]||r[0]==='pitch'||r[0]==='castle'||r[0]==='towel').map(r=>[r[1],r[2],r[0]==='pitch'?5.5:1.6]);
 for(let i=0,n=Math.round(sc.n*d.density.scatter);i<n;i++){const x=x0+(x1-x0)*rnd(sc.seed,i*2+1),z=z0+(z1-z0)*rnd(sc.seed,i*2+2);if(!d.land(x,z)||(d.clear&&!d.clear(x,z)))continue;
  const w=d.dist(x,z),wet=w>=sc.wet[0]&&w<=sc.wet[1],k=rnd(sc.seed,i+900);if(w<sc.wet[0]||(!wet&&rnd(sc.seed,i+500)>.11))continue;
  if(taken.some(t=>Math.hypot(t[0]-x,t[1]-z)<t[2])||out.some(r=>Math.hypot(r[1]-x,r[2]-z)<(wet?1.5:3)))continue;
  const kit:BeachKitName=wet?(k<.42?'tide':k<.57?'shell':k<.7?'starfish':k<.84?'seaweed':k<.94?'pebbles':'gull'):(k<.4?'shell':k<.75?'pebbles':'gull');
  out.push([kit,+x.toFixed(2),+z.toFixed(2),+(rnd(sc.seed,i+300)*6.28).toFixed(2)]);}
 return out;}
/** Grass-to-sand edge rows: dune patches along a line, turned so they thin out toward the sand. */
export function edgeRows(d:BeachDef):BeachRow[]{const out:BeachRow[]=[],e=d.edge;if(!e)return out;const yaw=Math.atan2(e.toward[0],e.toward[1]),tl=Math.hypot(e.toward[0],e.toward[1])||1;let carry=0,k=0;
 for(let i=0;i<e.line.length-1;i++){const a=e.line[i],b=e.line[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);let s=carry;
  for(const step=e.step/d.density.edge;s<L;s+=step,k++){const j=(rnd(k,7)-.5)*step*.4,off=(rnd(k,8)-.3)*.9,x=a[0]+(b[0]-a[0])*(s+j)/L+e.toward[0]/tl*off,z=a[1]+(b[1]-a[1])*(s+j)/L+e.toward[1]/tl*off;
   if(e.skip&&e.skip(x,z))continue;out.push(['patch',+x.toFixed(2),+z.toFixed(2),+(yaw+(rnd(k,9)-.5)*.5).toFixed(2),1.2+rnd(k,10)*.7,4+Math.floor(rnd(k,11)*3)]);}
  carry=s-L;}
 return out;}

const inPoly=(P:readonly {x:number;z:number}[],x:number,z:number)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)c=!c;}return c;};
const P=Math.PI;
/** The atlas (1024 x 512): name and rules boards for each beach, the ice cart's panel, the keeper's chair plank. */
export const BEACH_ATLAS={w:1024,h:1024,northName:[0,0,512,148],northRules:[0,148,384,261],coveName:[512,0,512,148],coveRules:[512,148,384,261],ice:[0,409,412,103],plank:[412,409,430,103],westName:[0,512,512,148],westRules:[0,660,384,261],longName:[512,512,512,148],longRules:[512,660,384,261]} as const;
export const BEACH_WORDS={
 north:{name:'KICK-ABOUT SANDS',sub:'NORTH BEACH · EVERYONE PLAYS',title:'BEACH RULES',rules:['NO BALL HOGGING!','HEAD UP, THEN PASS','CALL FOR THE BALL','FLIP-FLOPS MAKE FINE GOALPOSTS','SHAKE HANDS, THEN SWIM']},
 cove:{name:'NUTMEG COVE',sub:'CORAL CAY · SOFT TOUCHES ONLY',title:'COVE RULES',rules:['A SOFT FIRST TOUCH','SHARE THE BALL AND THE SHADE','NUTMEG = THROUGH THE LEGS!','KEEPERS MIND THE CRABS','TIDY UP AT FULL TIME']},
 west:{name:'GOLDEN GOAL BEACH',sub:'WEST BEACH · MATCHDAY SAND',title:'BEACH SOCCER',rules:['5 A SIDE, KEEPER INCLUDED','3 PERIODS OF 12 MINUTES','KICK-INS, NOT THROW-INS','OVERHEAD KICKS WELCOME!','CHEER BOTH TEAMS OFF']},
 long:{name:'LONG BALL BEACH',sub:'NORTH BEACH · ROOM TO RUN',title:'THE LONG BALL',rules:['PICK OUT A TEAMMATE','STRIKE IT WITH YOUR LACES','RUN ONTO IT, DON\'T WAIT','CHIP IT OVER THE TOWELS','JOG BACK, GET YOUR BREATH']},
 ice:'HAT-TRICK ICES',plank:'KEEPER’S CHAIR'} as const;

/** Nutmeg Cove: the sand in front of the Cafe by the Sea (deck x 700 to 713.8, z -95.5 to -88; the butterfly garden fills
 *  x 689.6 to 697.6, z -98.2 to -85.4, so the cove is the sand south of both, x 690 to 713). */
const inGarden=(x:number,z:number)=>x>689&&x<698.2&&z>-98.8&&z<-85.1;
export const NUTMEG_COVE:BeachDef={id:'nutmeg-cove',density:{scatter:1,edge:1},signs:{name:BEACH_ATLAS.coveName,rules:BEACH_ATLAS.coveRules},dist:distanceToCayShore,land:onCay,
 clear:(x,z)=>!inPoly(CAY_LAWN,x,z)&&!inGarden(x,z)&&!(x>698.2&&z<-87.7)&&!(x<689.5&&z>-86.5),
 rows:[
  ['sign',693.3,-83.1,1.8],
  ['tree',687.1,-93.4,0,5.2,3],['deckChair',688.5,-91.8,1.75],['deckChair',688.8,-94.5,1.35],['football',687.9,-95.4,0,.11],
  ['parasol',690.6,-81.9,.4,3,1.5,.1],['lounger',691.8,-81.3,P/2-.35,0]/* benches3: faces the sea (east), was the cove sign + lamp */,
  ['towel',696.9,-83.5,.5,0],['kite',695.2,-81.4,2.6],['ball',698.6,-82.3,0,.22],['prints',692.6,-84.3,1.9,11,.4],['prints',698,-85.9,2.9,8,-.5],
  ['castle',705.2,-82.6,.7,.9],['crab',704.2,-81.9,2.4],['crab',699.2,-80.4,.6,.8],['driftwood',701,-81.1,1.1,1.7],['starfish',702.3,-80.7,0,.26],['towel',702.4,-86.1,-.35,4],
  ['driftwood',696.4,-100.6,.3,1.3],['drag',696.6,-104.5,.1,5,.6],['gull',707.6,-84.4,1.9,9],
 ],
 fences:[[[690.6,-84.7],[692.6,-84.55],[694.6,-84.6],[696.6,-84.75]]],
 lamps:[['post',690.1,-84.5,-1.2],['post',697.2,-84.9,-1.9],['jar',707.5,-84.8],['jar',710.5,-86.4],['jar',695.9,-83],['torch',704.3,-84.9]],
 scatter:{box:[690,-90,714,-78],n:240,wet:[.7,2.6],seed:41},
 edge:{line:[[693.6,-105.5],[694.2,-99.2],[690.4,-98.6],[689.2,-93],[688.2,-88],[682.4,-88.6]],toward:[.75,.66],step:2.3,skip:(x,z)=>inGarden(x,z)||(x<689.5&&z>-87.2)||Math.hypot(x-687.1,z+93.4)<1.5},
};
/** Kick-About Sands: North Beach beside North station (track at z ~ -207; everything here is at z <= -212.8). */
export const KICK_ABOUT_SANDS:BeachDef={id:'kick-about-sands',density:{scatter:1,edge:1},signs:{name:BEACH_ATLAS.northName,rules:BEACH_ATLAS.northRules},dist:distanceToShore,land:onIsland,
 clear:(x,z)=>z< -213&&Math.hypot(x-60,z+238)>3.5,
 rows:[
  ['sign',5.6,-215.2,.5],['iceStand',19.6,-215.9,P-.25],['surfRack',-7.5,-216.4,P+.2,4],
  ['pitch',2.5,-224.2,P/2+.06,6,9.5],['prints',11.6,-218.6,P+.5,13,.7],['prints',13.4,-219,P-.3,12,-.6],['prints',-6,-229.5,P,10,.5],
  ['lifeguard',33.5,-231.5,P],['prints',33.2,-228.3,P/2,9,.4],
  ['parasol',37.5,-223.6,.3,0,1.7,.09],['lounger',36.3,-222.6,P,0],['lounger',38.8,-222.5,P+.08,2],
  ['parasol',44.3,-225.2,1.2,2,1.55,-.07],['deckChair',43.4,-224,P+.4],['deckChair',45.5,-224.2,P-.3],['towel',44.6,-227.3,.2,2],
  ['parasol',51,-223.9,2.2,4,1.7,.12],['lounger',49.9,-222.9,P-.06,3],['towel',52.7,-224.6,-.3,5],['ball',47.6,-228.4,0,.26],
  ['castle',27.6,-233.6,2.1,1.1],['crab',29.6,-235.3,1.2],['crab',-12.4,-232.6,4],['driftwood',-21,-231.2,.8,1.9],['driftwood',45.6,-238.6,2.3,1.5],
  ['kite',-10.5,-228.6,.9,1.1],['towel',-7.4,-221.3,1.3,1],['towel',10.9,-229.6,-.2,3],
  ['drag',57.2,-236.6,P+.75,6,.9],['drag',16.2,-217.6,P/2+.1,3.2,.55],
  ['parasol',-24.5,-227.2,1.1,5,1.6,-.08],['lounger',-23.3,-226.3,P+.1,4],['deckChair',-26,-226.4,P-.5],['ball',-21.4,-229.4,0,.24],
  ['towel',17.2,-232.6,.9,0],['prints',16.6,-226,P+.15,12,.5],['starfish',8.5,-234.8,0,.27],['kite',55.5,-229.6,-.6,.95],['football',17.9,-231.9,0,.11],
  ['driftwood',29.6,-218.4,1.4,2.2],['towel',27.4,-220.7,2.4,2],['prints',24.2,-216.4,P+1,10,.4],['gull',40,-236.4,1,9],['pebbles',31.2,-217.6,0,5],
  ['tree',-22.5,-215.2,0,5.6,1],['deckChair',-20.6,-217.6,P+.5],['towel',-24.3,-218.3,.6,4],
 ],
 fences:[[[8.6,-213.2],[8.3,-215.2],[8.6,-217.2],[9.5,-219]],[[14.8,-213.2],[15.1,-215.2],[14.8,-217.2],[13.9,-219]]],
 lamps:[['torch',9.9,-219.8],['torch',13.5,-219.8],['post',22,-217,P],['post',41,-221.4,2.2],['post',-12.5,-215.2,.4],['jar',-8.6,-222.3],['jar',53.6,-225.9],['post',30.8,-229.6,-1]],
 scatter:{box:[-30,-243,62,-222],n:330,wet:[1,3.6],seed:17},
 edge:{line:[[-30,-213.1],[62,-213.1]],toward:[0,-1],step:2.9,skip:x=>(x>7.6&&x<15.8)||Math.abs(x+21)<1.2||Math.abs(x-20)<1.3||Math.abs(x-60)<1.2},
};
/** Golden Goal Beach (Nov 28 2026): the West Beach below West Beach station (track x ~ -305; dry sand x -315 to -330, the sea from
 *  x ~ -332). The matchday beach by the stadium: a beach-soccer court with fans' towels in club colours lined up like a terrace
 *  along it, the keeper's chair over the water, the ice cart by the station path. Water-heavy (it measured break-even bare), so it
 *  is dressed lightly: half the scatter and edge of Kick-About Sands, and fewer hand rows. */
export const GOLDEN_GOAL_BEACH:BeachDef={id:'golden-goal-beach',late:true,density:{scatter:.5,edge:.5},signs:{name:BEACH_ATLAS.westName,rules:BEACH_ATLAS.westRules},dist:distanceToShore,land:onIsland,
 clear:(x,z)=>x< -314&&z> -80&&z<12,
 rows:[
  ['sign',-316.4,-22.5,P/2],['iceStand',-316.8,-17,P/2+.2],
  ['pitch',-323.6,-44,0,6,10],['prints',-321.2,-35.6,.4,10,.5],['ball',-322.4,-40.2,0,.24],['football',-324.8,-47.6,0,.11],
  ...([-52,-49,-46,-43,-40,-37] as const).map((z,i):BeachRow=>['towel',-318.6,z,P/2+(i%2?.12:-.1),i%6]),
  ['lifeguard',-327.2,-12,-P/2],['prints',-325,-15,P,8,.4],
  ['parasol',-319.2,-4,.3,1,1.6,.08],['lounger',-320.6,-3.2,-P/2,1],['deckChair',-318.2,-1.6,-P/2-.3],/* Dec 6 (benches job): both turned to look out to sea (west, like the lifeguard) */
  ['parasol',-319.6,-63,1.4,3,1.6,-.07],['lounger',-321,-62.2,-P/2,2],['towel',-322.4,-58.8,1.2,3],['kite',-325.4,-66,.5,1],
  ['surfRack',-317.2,-70,P/2,3],['castle',-326.4,-28,2.4,1],['crab',-328.2,-31,1],['driftwood',-328.4,-57,.6,1.6],
 ],
 lamps:[['torch',-319.8,-38.8],['torch',-319.8,-49.2],['post',-316.2,-27,P/2],['post',-316.4,-8,P/2],['jar',-318,-60],['post',-316.6,-66,P/2]],
 scatter:{box:[-334,-78,-320,10],n:260,wet:[.8,3.2],seed:29},
 edge:{line:[[-315.2,-78],[-315.2,10]],toward:[-1,0],step:2.9,skip:(x,z)=>Math.abs(z+22.5)<2||Math.abs(z+17)<1.6||Math.abs(z+70)<2},
};
/** Long Ball Beach (coverage pass, Nov 28): the rest of North Beach either side of Kick-About Sands (east x 62 to 180, where the sand
 *  is 25 m deep; west x -110 to -30, a narrow strip). A light continuation: the board by the east end's path, three shade groups, a
 *  few towels and a kite, driftwood at the tide line; half the scatter of Kick-About Sands, no dune edge. */
export const LONG_BALL_BEACH:BeachDef={id:'long-ball-beach',density:{scatter:.5,edge:0},signs:{name:BEACH_ATLAS.longName,rules:BEACH_ATLAS.longRules},dist:distanceToShore,land:onIsland,
 clear:(x,z)=>z< -213&&(x< -30||x>62),
 rows:[
  ['sign',72,-217.2,0],
  ['parasol',86,-228.6,.4,1,1.6,.08],['lounger',87.3,-227.7,P,1],['towel',84.2,-231.2,.3,2],['ball',88.6,-232.4,0,.24],
  ['parasol',116,-226.2,1.3,3,1.6,-.07],['deckChair',114.8,-225.2,P+.3],['deckChair',117.4,-225.3,P-.4],['towel',118.2,-228.6,-.2,4],['kite',121,-229.6,.6,1],
  ['parasol',149.5,-222.6,2.1,5,1.6,.1],['lounger',150.9,-221.8,P-.1,2]/* benches3: 3.5 m east: the mirrored North Beach set at (145, -220) stood 0.5 m off, the parasols overlapped */,['towel',144,-225.2,1.1,0],['castle',134,-232.2,1.8,1],['prints',100,-230,P+.3,10,.5],
  ['driftwood',103,-236.4,.7,1.7],['driftwood',160,-228.6,2.1,1.4],['crab',125.6,-233.4,.6],
  ['parasol',-76,-218.6,.9,2,1.5,-.06],['towel',-78.4,-220.8,.4,1],['deckChair',-73.6,-217.8,P+.2],['kite',-92,-219.8,1.1,1],['driftwood',-58,-223.4,1.2,1.5],['towel',-46,-220.2,-.3,3],
 ],
 lamps:[['post',70,-215.6,0],['jar',112,-223.4],['post',150,-218.4,0],['post',-82,-214.6,0]],
 scatter:{box:[-110,-244,180,-213],n:700,wet:[1,3.6],seed:41},
};
/** lag_stadium2 (Dec 10 2026, stadium-land): the west extension moves the West Beach coast ~90.5 m west (x at z -50: -331.8 -> -421.4,
 *  at z 0: -330.8 -> -421.7; stadium2Land.ts S2_SEA.beachScatter): Golden Goal Beach moves with it, whole (rows, lamps, scatter, edge,
 *  clear band). Switch off: the definition above, untouched. */
const S2B=(globalThis as {__fiStadium2Land?:import('./stadium2Gate').S2Land|null}).__fiStadium2Land??null;
const shiftBeach=(b:BeachDef,dx:number):BeachDef=>({...b,clear:b.clear&&((x:number,z:number)=>b.clear!(x-dx,z)),
 rows:b.rows.map(r=>{const c=[...r] as unknown as unknown[];c[1]=(c[1] as number)+dx;return c as unknown as BeachRow;}),
 lamps:b.lamps?.map(l=>{const c=[...l] as unknown as unknown[];c[1]=(c[1] as number)+dx;return c as unknown as NonNullable<BeachDef['lamps']>[number];}),
 scatter:b.scatter&&{...b.scatter,box:[b.scatter.box[0]+dx,b.scatter.box[1],b.scatter.box[2]+dx,b.scatter.box[3]]},
 edge:b.edge&&{...b.edge,line:b.edge.line.map(([x,z])=>[x+dx,z] as [number,number]),skip:b.edge.skip&&((x:number,z:number)=>b.edge!.skip!(x-dx,z))}});
export const COMIC_BEACHES:readonly BeachDef[]=[NUTMEG_COVE,KICK_ABOUT_SANDS,S2B?shiftBeach(GOLDEN_GOAL_BEACH,S2B.S2_SEA.beachScatter[0]-GOLDEN_GOAL_BEACH.scatter!.box[0]):GOLDEN_GOAL_BEACH,LONG_BALL_BEACH];

/** Draws the beach signs atlas (our own names and wording; the rules teach how to play together). */
export function drawBeachSigns(ctx:CanvasRenderingContext2D){const A=BEACH_ATLAS,W=BEACH_WORDS;
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,chalk=(s:number)=>`700 ${s}px "Chalkboard SE", "Marker Felt", "Trebuchet MS", sans-serif`;
 const fit=(text:string,max:number,size:number,font:(s:number)=>string)=>{let s=size;ctx.font=font(s);while(s>10&&ctx.measureText(text).width>max){s-=2;ctx.font=font(s);}return s;};
 const ball=(cx:number,cy:number,r:number,a:string,b:string)=>{ctx.fillStyle=a;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=b;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 const name=(r:readonly number[],w:{name:string;sub:string},ink:string,accent:string)=>{const [x,y,rw,rh]=r;ctx.fillStyle=ink;fit(w.name,rw-150,62,sans);ctx.fillText(w.name,x+rw/2,y+rh*.4);ctx.fillStyle=accent;fit(w.sub,rw-170,24,sans);ctx.fillText(w.sub,x+rw/2,y+rh*.78);ball(x+42,y+rh*.42,26,ink,'#fdfaf0');ball(x+rw-42,y+rh*.42,26,ink,'#fdfaf0');};
 const rules=(r:readonly number[],w:{title:string;rules:readonly string[]},accent:string)=>{const [x,y,rw,rh]=r;ctx.fillStyle='#2e3b36';ctx.fillRect(x,y,rw,rh);ctx.strokeStyle='#f6f1df';ctx.lineWidth=3;ctx.strokeRect(x+8,y+8,rw-16,rh-16);
  ctx.fillStyle=accent;fit(w.title,rw-60,36,chalk);ctx.fillText(w.title,x+rw/2,y+36);ctx.strokeStyle=accent;ctx.beginPath();ctx.moveTo(x+50,y+60);ctx.lineTo(x+rw-50,y+60);ctx.stroke();
  w.rules.forEach((line,i)=>{const yy=y+88+i*36;ctx.fillStyle=accent;ctx.font=chalk(24);ctx.textAlign='left';ctx.fillText(String(i+1),x+24,yy);ctx.fillStyle=i===0?'#ffd98a':'#f6f1df';fit(line,rw-74,23,chalk);ctx.fillText(line,x+50,yy);ctx.textAlign='center';});};
 name(A.northName,W.north,'#2f5f8f','#e0775a');rules(A.northRules,W.north,'#f4cc4c');name(A.westName,W.west,'#2f7a4f','#d98a2b');rules(A.westRules,W.west,'#9fe0a8');name(A.longName,W.long,'#7a4f2f','#3f8fbf');rules(A.longRules,W.long,'#f0b86c');name(A.coveName,W.cove,'#2f6f70','#ea8a3e');rules(A.coveRules,W.cove,'#ff9b7a');
 {const [x,y,w,h]=A.ice;ctx.fillStyle='#fdfaf0';ctx.fillRect(x,y,w,h);ctx.fillStyle='#e0775a';fit(W.ice,w-120,54,sans);ctx.fillText(W.ice,x+w/2,y+h/2+2);ball(x+38,y+h/2,22,'#2f6f70','#fdfaf0');ball(x+w-38,y+h/2,22,'#2f6f70','#fdfaf0');}
 {const [x,y,w,h]=A.plank;ctx.fillStyle='#2f6f70';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#f4cc4c';ctx.lineWidth=4;ctx.strokeRect(x+7,y+7,w-14,h-14);ctx.fillStyle='#fdfaf0';fit(W.plank,w-60,56,sans);ctx.fillText(W.plank,x+w/2,y+h/2+2);}
}

/** Far fade (lib/graphics/farFade.ts, Nov 28 2026 budget pass): the small kits shrink to nothing 62 to 86 m from the camera, in
 *  their own batch per chunk. Everything a player reads from afar stays: furniture, trees, lamps, fences, signs, the pitch, the castle. */
export const FAR_FADE_KITS:ReadonlySet<BeachKitName>=new Set<BeachKitName>(['shell','starfish','pebbles','seaweed','tide','crab','driftwood','gull','prints','drag','patch','grass','plant','towel','ball','kite','football']);
/** Out of the shadow pass (same budget pass): marks pressed into the sand and things lying flat on it (1 to 3 cm high: their shadow
 *  is under one shadow-map texel). Still painted and still RECEIVE shadows: a footprint in the parasol's shade stays shaded. */
export const NO_SHADOW_KITS:ReadonlySet<BeachKitName>=new Set<BeachKitName>(['prints','gull','drag','seaweed','starfish']);
/** Dev-only measuring classes (`&dev_split=1`: each class its own batch so budget.cjs can hide it in place). */
const DEV_CLASS:Partial<Record<BeachKitName,string>>={shell:'small',starfish:'small',pebbles:'small',seaweed:'small',tide:'small',crab:'small',driftwood:'small',gull:'flat',prints:'flat',drag:'flat',pitch:'flat',patch:'edge',grass:'edge',plant:'edge',tree:'tree',towel:'mid',ball:'mid',kite:'mid',castle:'mid',football:'mid'};
/** Dress one beach from its definition. Returns the counts (tests, the cost table). */
export function dressBeach(t:BeachTools,d:BeachDef,sign:{material:T.Material}|null){const rows=[...(comicDevFlag('rows')==='0'?[]:d.rows),...(comicDevFlag('scatter')==='0'?[]:shoreRows(d)),...(comicDevFlag('edge')==='0'?[]:edgeRows(d))],quads:T.BufferGeometry[]=[],qt=quadTagger(t);let triangles=0,pieces=0;
 const split=comicDevFlag('split')==='1',noFade=comicDevFlag('fade')==='0'||comicDevFlag('budget')==='0',noFlat=comicDevFlag('budget')==='0';let cls='',fade=false,flat=false;
 const place=(k:Kit,x:number,y:number,z:number,ry=0,rx=0)=>{const m=t.put(k.geometry,'#ffffff',x,y,z);if(split)m.userData.batchCell=`${Math.floor(x/50)}:${Math.floor(z/50)}:dress-${cls}`;if(fade&&!noFade)m.userData.farFade=true;if(flat&&!noFlat){m.castShadow=false;m.userData.paintNoShadow=true;}m.rotation.set(rx,ry,0,'YXZ');m.userData.vertexTint=k.tint;if(k.cloth)m.userData.cloth=k.cloth;m.userData.skipRoofObstacle=true;if(k.noLand)m.userData.noLanding=k.noLand;triangles+=k.triangles;pieces++;return m;};
 const solid=(x:number,z:number,w:number,dd:number,yaw:number)=>{const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));t.obstacles.push({x,z,w:w*c+dd*s,d:w*s+dd*c});};
 const quad=(r:readonly number[],w:number,h:number,x:number,y:number,z:number,yaw:number,out:number)=>{const g=new T.PlaneGeometry(w,h),uv=g.getAttribute('uv') as T.BufferAttribute,A=BEACH_ATLAS;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(r[0]+uv.getX(i)*r[2])/A.w,1-(r[1]+(1-uv.getY(i))*r[3])/A.h);
  qt.note(quads.length);quads.push(g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x+Math.sin(yaw)*out,y,z+Math.cos(yaw)*out),new T.Quaternion().setFromEuler(new T.Euler(0,yaw,0)),new T.Vector3(1,1,1))));};
 for(const [kit,x,z,yaw=0,a,b,tilt=0] of rows){const s=seedAt(x,z);cls=DEV_CLASS[kit]??'big';fade=FAR_FADE_KITS.has(kit);flat=NO_SHADOW_KITS.has(kit);dressReact(t,BEACH_REACT[kit],()=>{place(BEACH_KITS[kit](s,a,b),x,0,z,yaw,tilt);
  const box=BEACH_SOLID[kit];if(box)solid(x,z,box[0],box[1],yaw);
  if(kit==='sign'){const S=B.BEACH_SIGN;for(const side of [0,P]){quad(d.signs.name,S.name.w,S.name.h,x,S.name.y,z,yaw+side,S.z);quad(d.signs.rules,S.rules.w-.06,S.rules.h-.06,x,S.rules.y,z,yaw+side,S.z);}}
  else if(kit==='iceStand'){const I=B.ICE_STAND.panel;quad(BEACH_ATLAS.ice,I.w,I.h,x,I.y,z,yaw,I.z+.006);}
  else if(kit==='lifeguard'){const L=B.LIFEGUARD.plank;quad(BEACH_ATLAS.plank,L.w,L.h,x,L.y,z,yaw,L.z-.004);}});}
 cls='fence';fade=false;flat=false;for(const line of d.fences??[]){const [ox,oz]=line[0];dressReact(t,'fence',()=>place(B.ropeFence(seedAt(ox,oz),line.map(([x,z])=>[x-ox,z-oz] as const)),ox,0,oz));for(const [x,z] of line)t.obstacles.push({x,z,w:.26,d:.26});}
 cls='lamp';fade=false;flat=false;for(const [kind,x,z,yaw=0] of d.lamps??[]){const L=B.beachLantern(seedAt(x,z),kind);dressReact(t,kind==='jar'?undefined:'lamp',()=>{place(L.body,x,0,z,yaw);t.lit(place(L.glow,x,0,z,yaw),1+DUSK_LIT,true);});
  const off=kind==='post'?.58:0;glowSpot(x+Math.cos(yaw)*off,L.y,z-Math.sin(yaw)*off,.03,L.r,L.halo);if(kind!=='jar')t.obstacles.push({x,z,w:.24,d:.24});}
 let signs:Mesh|null=null;
 if(quads.length&&sign){const geo=mergeGeometries(quads)!;quads.forEach(q=>q.dispose());signs=new T.Mesh(geo,sign.material);signs.name=`comic-beach-signs-${d.id}`;signs.userData.skipRoofObstacle=true;signs.castShadow=false;qt.apply(signs);t.town.add(signs);}
 return {id:d.id,rows:rows.length,pieces,triangles,signs};}

/** The beaches (world.ts, comic look only), in two calls: `late` false before Stadium Park, true after it (the `late` beaches, so
 *  their colliders cannot shift the park's seeded tree scatter: tests/comic-trees.cjs). One atlas texture and one material for every
 *  beach's lettering, made by the first call and kept (per town) for the second. */
const BEACH_SIGN_OF=new WeakMap<T.Group,{material:T.Material}|null>();
export function* dressBeachesComic__steps(t:BeachTools,late=false){let sign:{material:T.Material}|null=BEACH_SIGN_OF.get(t.town)??null;if(paceDue())yield;
 if(!sign&&typeof document!=='undefined'){/* tex-load (`&pb_tex=1`, lib/town/islandTextures.ts): the baked atlas, no canvas; null = drawn as before */const texture=bakedTexture('tex:comic-beach:atlas')??(function drawComicAtlas(){const canvas=document.createElement('canvas');canvas.width=BEACH_ATLAS.w;canvas.height=BEACH_ATLAS.h;const ctx=canvas.getContext('2d');if(!ctx)return null;drawBeachSigns(ctx);return new T.CanvasTexture(canvas);})();
  if(texture){texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);releaseAfterUpload(texture);
   const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9,alphaTest:.5});material.name='comic-beach-signs';t.materials.push(material);t.nightSigns.push(material);sign={material};}}if(paceDue())yield;
 BEACH_SIGN_OF.set(t.town,sign);if(paceDue())yield;return COMIC_BEACHES.filter(d=>!!d.late===late).map(d=>dressBeach(t,d,sign));}
/** title-smooth: the same build in one call (other callers, tests); the warm uses dressBeachesComic__steps. */
export function dressBeachesComic(...a:Parameters<typeof dressBeachesComic__steps>){return drainSteps(dressBeachesComic__steps(...a));}
