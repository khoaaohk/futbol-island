import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
/**
 * Plaza dressing for the comic look (Nov 28 2026 night): the town square by the Arcade and the Konbini, dressed BY DATA with the
 * plaza / street-furniture kit (comicPlaza.ts). Only built with `?look=comic` (world.ts calls dressPlazasComic); the shipped look's
 * square is untouched, and so are its own benches, tables, planters, lamps, vending machines and colliders (sitters, jobs and kicks
 * use them). Everything is kits `put` into the chunk paint batches (0 draw calls) except ONE small signs mesh (one 1024 x 512
 * atlas, one material): +1 draw call, +1 texture.
 *
 * "Town Square": the First Touch Fountain on our football emblem inlaid in the paving, a scarf border and slab tiles, The Back
 * Page kiosk with a cafe terrace under string bulbs, twin lamps with club banners and bunting, the Kick-Off Clock, a notice pillar
 * with our match posters, the Kick Wall corner with a keepy-uppy scoreboard, a busker's spot, trees in grates, flower beds, a bike
 * rack, chalk drawings, drain covers, pigeons.
 *
 * To dress another square or street: add a PlazaDef (rows of `[kit, x, z, yaw, a, b]`, lines of bunting / bulbs, glow spots) and
 * call dressPlaza. Rows are deterministic (seedAt(x,z)); pin `a` / `b` where two neighbours come out alike. Colliders come from
 * each prop's own `solid` list (things a player would bump into); flat ground pieces, bunting and pigeons are walk-through.
 */
import * as T from 'three';import {bakedTexture} from './islandTextures';
import {releaseAfterUpload} from '../graphics/releaseAfterUpload';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {seedAt,glowSpot,planter,streetBench,streetBin,type Kit,type PotKind,COMIC_PAINT as K} from './comicProps';
import * as Z from './comicPlaza';
import {DUSK_LIT} from '../graphics/machineNightGlow';
import type {BeachTools} from './comicBeachDress';
import {dressReact,quadTagger,type DressKind} from './dressReact';
import {withScatterFootprint} from './scatterFootprint';

const P=Math.PI;
type Prop=Z.PlazaProp;
const only=(body:Kit):Prop=>({body});
const POTS:readonly PotKind[]=['terracotta','bucket','barrel','crate','glazed','tall'];
const PLANTS=['flowers','rosette','bushy','grass'] as const;
const BENCHES=['slatted','backless','scroll','log'] as const;
const BINS=['drum','slatted','dome'] as const;
const REGIONS=['board1','board2','board3'] as const;
/** The kits a row can name. a, b = the kit's own two numbers (see each line); leave them out for the seeded default. */
export const PLAZA_KITS={
 // ground (flat, walk-through): a = width, b = depth unless noted
 border:(s:number,a?:number,b?:number)=>only(Z.plazaBorder(s,a??54,b??30,.02)),emblem:(s:number,a?:number,b?:number)=>only(Z.ballEmblem(s,a??6.4,b??3)),roundel:(s:number,a?:number)=>only(Z.ballRoundel(s,a??1.6)),
 drain:(s:number)=>only(Z.drainCover(s,.022)),hopscotch:(s:number)=>only(Z.chalkHopscotch(s,.022)),tactics:(s:number)=>only(Z.chalkTactics(s,.022)),kickCorner:(s:number,a?:number,b?:number)=>only(Z.kickCorner(s,a??4,b??2.2,.022)),
 // centrepiece and furniture
 fountain:(s:number)=>Z.firstTouchFountain(s),curvedBench:(s:number,a?:number,b?:number)=>Z.curvedBench(s,a??4.9,b??.8),kiosk:(s:number)=>Z.newsKiosk(s),cafe:(s:number,a?:number)=>Z.cafeSet(s,a!==0),
 bikes:(s:number,a?:number)=>Z.bikeRack(s,a??3),tree:(s:number,a?:number,b?:number)=>Z.treePit(s,a??5.4,b??0),pole:(s:number,a?:number)=>Z.bulbPole(s,a??3.1),clock:(s:number)=>Z.clockPost(s),pillar:(s:number)=>Z.noticePillar(s),
 board:(s:number,a?:number)=>Z.standBoard(s,REGIONS[(a??0)%3]),kickWall:(s:number)=>Z.kickWall(s),scorePost:(s:number)=>Z.keepyUppyPost(s),busker:(s:number)=>Z.buskerSpot(s),pigeons:(s:number,a?:number,b?:number)=>Z.pigeons(s,a??5,b??.9),
 bed:(s:number,a?:number,b?:number)=>Z.flowerBed(s,a??6,b??1.2),lamp:(s:number,a?:number,b?:number)=>Z.plazaLamp(s,((a??0)%3) as 0|1|2,b??0),
 // shared kits (comicProps.ts)
 pot:(s:number,a?:number,b?:number):Prop=>({body:planter(s,{pot:a===undefined?undefined:POTS[a%6],plant:b===undefined?undefined:PLANTS[b%4]}),solid:[[0,0,.6,.6]]}),
 bench:(_s:number,a?:number,b?:number):Prop=>({body:streetBench(BENCHES[(a??0)%4],{paint:[K.wood,K.teal,K.coral,K.woodL][(b??0)%4]}),solid:[[0,0,1.8,.6]]}),
 bin:(_s:number,a?:number,b?:number):Prop=>({body:streetBin({kind:BINS[(a??0)%3],body:[K.navy,K.teal,K.coral][(b??0)%3]}),solid:[[0,0,.5,.5]]}),
} as const;
export type PlazaKitName=keyof typeof PLAZA_KITS;
/** [kit, x, z, yaw, a, b]: yaw turns the kit's front (+z) toward (sin yaw, cos yaw). */
export type PlazaRow=readonly [kit:PlazaKitName,x:number,z:number,yaw?:number,a?:number,b?:number];
/** A hung line between two points y m above the floor: pennants ('bunting') or bulbs ('bulbs'); set = club colour set / 0 warm, 1 coloured bulbs. */
export type PlazaLine=readonly [kind:'bunting'|'bulbs',x0:number,z0:number,x1:number,z1:number,y:number,set?:number];
/** Density tiers: a row is built when its kit's tier <= the place's `density` (0 = bare, 1 = everything). The core of a place
 *  (ground, centrepiece, lamps, trees, kiosk, kick wall, clock) comes first; small scattered things last. Heat: tune one number. */
export const PLAZA_TIER:Record<PlazaKitName,number>={border:.15,emblem:.15,roundel:.15,kickCorner:.15,fountain:.15,lamp:.15,kiosk:.15,kickWall:.15,clock:.15,tree:.15,
 curvedBench:.4,cafe:.4,pillar:.4,scorePost:.4,bed:.4,pole:.4,bikes:.6,busker:.6,board:.6,bench:.6,bin:.6,pot:.6,hopscotch:.6,tactics:.6,pigeons:.8,drain:.8};
/** Kick reactions (Dec 6 2026, lib/town/dressReact.ts): the reaction kind each kit plays when a ball hits it (propReactions.ts). Kits left out
 *  stay still: buildings, walls, murals, stone / heavy pieces, ground marks and kits without a collider (a ball never touches them). */
export const PLAZA_REACT:Partial<Record<PlazaKitName,DressKind>>={curvedBench:'bench',bench:'bench',cafe:'table',lamp:'lamp',pole:'pole',clock:'pole',scorePost:'pole',board:'sign',bin:['crate','clank']/* metal: kick-react2 */,pot:'planter',bed:'planter',tree:'tree',bikes:['bike','clank']};
export const PLAZA_LINES_TIER=.4,PLAZA_TILES_TIER=.5;
export type PlazaDef={id:string;
 /** 0..1, see PLAZA_TIER (dev: `&plaza=<n>` overrides it for every plaza) */
 density:number;
 /** the paved rectangle (centre, size) and its top */
 x:number;z:number;w:number;d:number;floor:number;
 /** inset slab tiles: the paving's own grid (centre, size, cell); cells within `clear` m of a `bare` spot stay bare */
 tiles?:{x:number;z:number;w:number;d:number;cell:number;bare:readonly (readonly [number,number,number])[]};
 rows:readonly PlazaRow[];lines?:readonly PlazaLine[];
 /** extra glow spots (shop fronts): [x, y, z, r, halo] */
 glow?:readonly (readonly [number,number,number,number,number?])[]};

/** Our own wording (tests pin it): names, match posters, signs that teach. */
export const PLAZA_WORDS={
 fascia:{name:'THE BACK PAGE',sub:'NEWS · SNACKS · STICKERS'},
 mural:{line:'PLAY TO THE WHISTLE!',sub:'Keep playing until the referee stops the game.'},
 plaque:{title:'THE FIRST TOUCH FOUNTAIN',lines:['A soft first touch gives you time','to look up and pick your pass.'],foot:'TOWN SQUARE · FUTBOL ISLAND'},
 posters:[{head:'ISLAND DERBY',lines:['PALM COAST','v','CORAL CAY'],foot:'SATURDAY · KICK-OFF 3 PM'},{head:'FIVE-A-SIDE',lines:['UNDER THE','LIGHTS'],foot:'ROLLING SUBS · ALL WELCOME'},
  {head:'LOST!',lines:['ONE LEFT BOOT','gold laces'],foot:'ASK AT THE BACK PAGE'},{head:'KNOW THE LAW',lines:['OFFSIDE?','Level with the','second-last','defender is ON.'],foot:'LAW 11'}],
 boards:[{head:'THE BACK PAGE',lines:['ISLAND XI','WIN 3-2!'],foot:'Late header from a corner'},{head:'COACH SAYS',lines:['HEAD UP','BEFORE','YOU PASS'],foot:'Scan, then play'},{head:"BUSKER'S SPOT",lines:['TERRACE','SONGS'],foot:'Today at 4 PM'}],
 news:[{head:'ISLAND GAZETTE',line:'CUP DRAW TODAY'},{head:'THE BACK PAGE',line:'KEEPER SAVES TWO PENS'}],
 score:{head:'KEEPY-UPPY RECORD',value:'27',foot:'Beat it? Chalk it up!'},clock:'KICK-OFF 3 PM',
 rules:{title:'KICK WALL',rules:['PASS IT FIRM','CUSHION IT','USE BOTH FEET']},
} as const;

/** Town Square (the civic square between the four towns: paving x 58..112, z -50..-20; Konbini and Arcade on its north side). */
export const TOWN_SQUARE:PlazaDef={id:'town-square',density:1,x:85,z:-35,w:54,d:30,floor:.058,
 tiles:{x:84.5,z:-35,w:51,d:30,cell:3,bare:[[82.5,-36,7.6],[95,-35,2.6],[63.5,-23,4.6]]},
 rows:[
  // ground
  ['border',85,-35,0,54,30],['drain',67.5,-29.5],['drain',100.5,-38.5],['drain',106.5,-23.6],['drain',89.5,-47.4],['drain',74.5,-44.5],
  ['hopscotch',100.2,-30.4,P/2],['tactics',81.4,-25.6,.15],['kickCorner',63.5,-20.75,P,4,2.2],
  // the First Touch Fountain, three curved benches facing it
  ['fountain',82.5,-36,0],['curvedBench',82.5,-36,P,4.9,.8],['curvedBench',82.5,-36,.3*P,4.9,.8],['curvedBench',82.5,-36,-.3*P,4.9,.8],
  ['lamp',77.3,-41.2,P/2,0,0],['lamp',87.7,-41.2,P/2,0,1],['lamp',77.3,-30.8,P/2,0,1],['lamp',87.7,-30.8,P/2,0,0],
  ['pigeons',85.2,-29.4,0,6,1.1],['pigeons',79.6,-39.9,0,3,.6],
  // The Back Page kiosk and its terrace
  ['kiosk',63.2,-41,P/2],['cafe',67.7,-39.3,0,1],['cafe',68.5,-43,0,0],['cafe',71.3,-41.1,0,1],['pole',72.7,-38.5],['pole',72.7,-44.1],
  ['board',66.3,-37.8,P/2,0],['bin',65.4,-44.9,0,2,1],['pot',64.7,-39.1,0,4,0],['pot',64.7,-42.9,0,1,2],['pigeons',69.8,-37.4,0,4,.7],['tree',59.8,-38.7,0,5.6,2],
  // the Kick Wall corner
  /* owner, Nov 28 2026: the Kick Wall ("PLAY TO THE WHISTLE!" mural) stood at the foot of the ride ramp and blocked the landing: removed */['scorePost',67.4,-21.7,P],['board',59.9,-26.4,P/2,1],
  // south side: the Kick-Off Clock by the entrance, beds, a bench
  ['clock',98.7,-22.4,0],['bed',86,-21.15,0,9,1.2],['bed',108.6,-21.15,0,5,1.2],['bench',87.6,-22.7,P,2,1],['bin',90.6,-22.7,0,1,0],['tree',91.9,-25.3,0,5.2,1],['pigeons',100.4,-24.2,0,5,1],
  // north side: notice pillar, busker, bikes, arcade pots
  ['pillar',91,-44.6,.2],['busker',96.6,-41.2,0],['board',94.8,-40.5,.25,2],['tree',97.6,-44.3,0,5.8,0],['bench',99.4,-47.2,.35,0,2]/* benches3: turned 20° east: the grate tree's trunk was 3.2 m ahead at the cone's edge (now 50° aside) *//* Dec 6: 1.4 m east: the tree in its grate stood 2.9 m straight in front (now 3.4 m, 32° aside; the Arcade door keeps its 2.6 m) */,['bin',106.3,-46.4,0,0,2],
  ['bikes',80.3,-48.2,0,3],['pot',101.2,-51.6,0,5,2],['pot',104.8,-51.6,0,5,0],
  // east side
  ['tree',104.6,-30.9,0,5.4,2],['bench',107.5,-32.3,0,2,0]/* Dec 6: 2.8 m east: the tree's trunk stood 1.4 m in front of its knees (now 3.2 m, 64° aside; north is the east walk) */,['lamp',100.6,-27.6,0,1,2],['lamp',109.7,-42.2,P/2,2,3],['pot',111.2,-32.3,0,2,1],['pot',110.4,-31.9,0,0,3],['pigeons',106.5,-41.6,0,3,.6],['bed',111.3,-40.6,P/2,3.6,1.1],['bed',58.75,-30.9,P/2,3,1.1],
 ],
 lines:[['bunting',77.3,-41.2,87.7,-41.2,3.26,0],['bunting',77.3,-30.8,87.7,-30.8,3.26,1],['bulbs',77.3,-41.2,77.3,-30.8,3.26,0],['bulbs',87.7,-41.2,87.7,-30.8,3.26,0],
  ['bulbs',64.5,-39.9,72.7,-38.5,3.0,1],['bulbs',72.7,-38.5,72.7,-44.1,3.1,1],['bulbs',72.7,-44.1,64.5,-42.1,3.1,1],['bunting',60.6,-20.55,66.4,-20.55,2.95,2]/* AUDIT20-FIX 8: the Kick Wall's old run, now over the roof-finale landing ramp (one end in mid-air): hidden at load by prebuiltIsland.ts STRAY_CUT; DELETE this entry with the next island version (deleting it now changes the bake ids) */],
 glow:[[103,2.4,-51.8,4.6,0],[71,2.4,-51.6,3.6,0]],
};
export const COMIC_PLAZAS:readonly PlazaDef[]=[TOWN_SQUARE];

/** Draws the plaza signs atlas (our own names and wording; the signs teach). Canvas calls kept to the plain 2D set. */
export function drawPlazaSigns(ctx:CanvasRenderingContext2D){const A=Z.PLAZA_ATLAS,W=PLAZA_WORDS;
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,chalk=(s:number)=>`700 ${s}px "Chalkboard SE", "Marker Felt", "Trebuchet MS", sans-serif`;
 const fit=(text:string,max:number,size:number,font:(s:number)=>string)=>{let s=size;ctx.font=font(s);while(s>8&&ctx.measureText(text).width>max){s-=1;ctx.font=font(s);}return s;};
 const text=(t:string,x:number,y:number,max:number,size:number,col:string,font=sans)=>{ctx.fillStyle=col;fit(t,max,size,font);ctx.fillText(t,x,y);};
 const ball=(cx:number,cy:number,r:number,a:string,b:string)=>{ctx.fillStyle=a;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=b;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 const ground=(r:readonly number[],col:string,rim?:string)=>{const [x,y,w,h]=r;ctx.fillStyle=col;ctx.fillRect(x,y,w,h);if(rim){ctx.strokeStyle=rim;ctx.lineWidth=3;ctx.strokeRect(x+5,y+5,w-10,h-10);}};
 ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 {const [x,y,w,h]=A.fascia;ground(A.fascia,'#2f5f8f');text(W.fascia.name,x+w/2,y+h*.4,w-130,42,'#fdfaf0');text(W.fascia.sub,x+w/2,y+h*.82,w-150,15,'#f4cc4c');ball(x+34,y+h/2,20,'#fdfaf0','#2f5f8f');ball(x+w-34,y+h/2,20,'#fdfaf0','#2f5f8f');}
 {const [x,y,w,h]=A.mural;ground(A.mural,'#2f5f8f','#f4cc4c');text(W.mural.line,x+w/2,y+h*.4,w-40,54,'#fdfaf0');text(W.mural.sub,x+w/2,y+h*.78,w-50,20,'#f4cc4c');}
 {const [x,y,w,h]=A.plaque;ground(A.plaque,'#2f5f8f','#e8b23c');text(W.plaque.title,x+w/2,y+38,w-50,36,'#f4cc4c');W.plaque.lines.forEach((l,i)=>text(l,x+w/2,y+84+i*34,w-50,26,'#fdfaf0'));text(W.plaque.foot,x+w/2,y+h-24,w-60,15,'#a9d8e8');}
 const posters=[A.poster1,A.poster2,A.poster3,A.poster4],pc=[['#e0775a','#fdfaf0','#2f3d5a'],['#2f5f8f','#f4cc4c','#fdfaf0'],['#f6efe0','#e4505a','#4a3a33'],['#3f8f8a','#fdfaf0','#fff1c4']] as const;
 W.posters.forEach((p,i)=>{const [x,y,w,h]=posters[i],[bg,hd,ink]=pc[i];ground(posters[i],bg,hd);text(p.head,x+w/2,y+32,w-24,26,hd);ctx.fillStyle=hd;ctx.fillRect(x+16,y+50,w-32,3);
  p.lines.forEach((l,k)=>text(l,x+w/2,y+76+k*(p.lines.length>3?24:30),w-22,l.length<3?16:p.lines.length>3?18:22,ink));if(i<2)ball(x+w/2,y+h-58,15,ink,bg);text(p.foot,x+w/2,y+h-20,w-22,12,hd);});
 const boards=[A.board1,A.board2,A.board3],bc=['#e4505a','#3f8f8a','#b98ae0'];
 W.boards.forEach((p,i)=>{const [x,y,w,h]=boards[i];ground(boards[i],'#f6efe0');ctx.fillStyle=bc[i];ctx.fillRect(x,y,w,34);text(p.head,x+w/2,y+18,w-12,15,'#fdfaf0');
  p.lines.forEach((l,k)=>text(l,x+w/2,y+66+k*30,w-12,26,'#2f3d5a',chalk));text(p.foot,x+w/2,y+h-20,w-12,11,bc[i]);ball(x+w/2,y+h-46,9,'#2f3d5a','#f6efe0');});
 [A.news1,A.news2].forEach((r,i)=>{const [x,y,w,h]=r,n=W.news[i];ground(r,'#fdfaf0','#4a3a33');text(n.head,x+w/2,y+26,w-24,17,'#e4505a');ctx.fillStyle='#4a3a33';ctx.fillRect(x+14,y+40,w-28,2);text(n.line,x+w/2,y+66,w-24,22,'#4a3a33');});
 {const [x,y,w,h]=A.score;ground(A.score,'#2c2433','#f4cc4c');text(W.score.head,x+w/2,y+18,w-20,13,'#f4cc4c');text(W.score.value,x+w/2,y+52,w-20,44,'#fdfaf0');text(W.score.foot,x+w/2,y+h-12,w-20,10,'#a9d8e8');}
 {const [x,y,w,h]=A.clock;ground(A.clock,'#2f5f8f','#f4cc4c');text(W.clock,x+w/2,y+h/2+1,w-24,24,'#fdfaf0');}
 {const [x,y,w,h]=A.rules;ground(A.rules,'#2e3b36','#f6f1df');text(W.rules.title,x+w/2,y+24,w-24,22,'#f4cc4c',chalk);W.rules.rules.forEach((l,i)=>text(`${i+1}  ${l}`,x+w/2,y+54+i*24,w-22,16,'#f6f1df',chalk));void h;}
}

/** The rows a def builds (its own rows; the tiles are a separate ground piece). */
export const plazaProp=(row:PlazaRow):Prop=>{const [kit,x,z,,a,b]=row;return PLAZA_KITS[kit](seedAt(x,z),a,b);};

/** Dress one plaza from its definition. Returns the counts (tests, the cost table). */
export function dressPlaza(t:BeachTools,d:PlazaDef,sign:{material:T.Material}|null,density=d.density){const quads:T.BufferGeometry[]=[],qt=quadTagger(t);let triangles=0,pieces=0,solids=0,spots=0;
 const place=(k:Kit,x:number,y:number,z:number,ry=0)=>{const m=t.put(k.geometry,'#ffffff',x,y,z);m.rotation.set(0,ry,0,'YXZ');m.userData.vertexTint=k.tint;if(k.cloth)m.userData.cloth=k.cloth;m.userData.skipRoofObstacle=true;if(k.noLand)m.userData.noLanding=k.noLand;triangles+=k.triangles;pieces++;return m;};
 const drop=(p:Prop,x:number,y:number,z:number,yaw:number)=>{const c=Math.cos(yaw),s=Math.sin(yaw),at=(lx:number,lz:number):[number,number]=>[x+lx*c+lz*s,z-lx*s+lz*c];
  place(p.body,x,y,z,yaw);if(p.glow)t.lit(place(p.glow,x,y,z,yaw),1+DUSK_LIT,p.warm??false);
  // A turned box collider is its axis-aligned bound; a round one keeps its size (play-snags). Props whose colliders changed carry
  // their old ones (scatterSolid): the seeded scatter passes clear those, so the island's scatter is unchanged (scatterFootprint.ts).
  const box=(dx:number,dz:number,w:number,dd:number)=>{const [ox,oz]=at(dx,dz);return {x:ox,z:oz,w:w*Math.abs(c)+dd*Math.abs(s),d:w*Math.abs(s)+dd*Math.abs(c)};},old=p.scatterSolid?.map(([dx,dz,w,dd])=>box(dx,dz,w,dd));
  (p.solid??[]).forEach(([dx,dz,w,dd,round],i)=>{let o:{x:number;z:number;w:number;d:number;cornerRadius?:number};if(round){const [ox,oz]=at(dx,dz);o={x:ox,z:oz,w,d:dd,cornerRadius:Math.min(w,dd)/2};}else o=box(dx,dz,w,dd);
   if(old){const f=old[i];withScatterFootprint(o,f?{dx:f.x-o.x,dz:f.z-o.z,w:f.w,d:f.d}:null);}t.obstacles.push(o);solids++;});
  for(const g of p.spots??[]){const [gx,gz]=at(g.x,g.z);glowSpot(gx,y+g.y,gz,y+.03,g.r,g.halo??0);spots++;}
  for(const q of p.signs??[]){const [qx,qz]=at(q.x,q.z),r=Z.PLAZA_ATLAS[q.r],A=Z.PLAZA_ATLAS,g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv') as T.BufferAttribute;
   for(let i=0;i<uv.count;i++)uv.setXY(i,(r[0]+uv.getX(i)*r[2])/A.w,1-(r[1]+(1-uv.getY(i))*r[3])/A.h);
   qt.note(quads.length);quads.push(g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(qx,y+q.y,qz),new T.Quaternion().setFromEuler(new T.Euler(q.tilt??0,yaw+(q.yaw??0),0,'YXZ')),new T.Vector3(1,1,1))));}};
 if(d.tiles&&density>=PLAZA_TILES_TIER){const g=d.tiles;place(Z.slabTiles(seedAt(g.x,g.z),g.w,g.d,g.cell,.008,(lx,lz)=>g.bare.some(([bx,bz,r])=>Math.hypot(g.x+lx-bx,g.z+lz-bz)<r)),g.x,d.floor,g.z);}
 let rows=0;for(const row of d.rows)if(PLAZA_TIER[row[0]]<=density){rows++;dressReact(t,PLAZA_REACT[row[0]],()=>drop(plazaProp(row),row[1],d.floor,row[2],row[3]??0));}
 if(density>=PLAZA_LINES_TIER)for(const [kind,x0,z0,x1,z1,y,set=0] of d.lines??[]){const to=[x1-x0,0,z1-z0] as const,s=seedAt(x0+x1,z0+z1);drop(kind==='bunting'?Z.buntingLine(s,to,.42,set):Z.bulbString(s,to,.38,y,set===0),x0,d.floor+y,z0,0);}
 if(density>0)for(const [x,y,z,r,halo=0] of d.glow??[]){glowSpot(x,y,z,d.floor+.03,r,halo);spots++;}
 let signs:T.Mesh|null=null;
 if(quads.length&&sign){const geo=mergeGeometries(quads)!;quads.forEach(q=>q.dispose());signs=new T.Mesh(geo,sign.material);signs.name=`comic-plaza-signs-${d.id}`;signs.userData.skipRoofObstacle=true;signs.castShadow=false;qt.apply(signs);t.town.add(signs);}
 return {id:d.id,density,rows,pieces,triangles,solids,spots,quads:quads.length,signs};}

/** Every plaza (world.ts, comic look only). One atlas texture and one material for all the lettering. */
export function* dressPlazasComic__steps(t:BeachTools){let sign:{material:T.Material}|null=null;if(paceDue())yield;
 let density:number|undefined;if(paceDue())yield;if(typeof location!=='undefined'){const q=new URLSearchParams(location.search).get('plaza');if(q!==null&&q!==''&&Number.isFinite(+q))density=Math.max(0,Math.min(1,+q));}if(paceDue())yield;
 if(density===0)return [];if(paceDue())yield;
 if(typeof document!=='undefined'){/* tex-load (`&pb_tex=1`, lib/town/islandTextures.ts): the baked atlas, no canvas; null = drawn as before */const texture=bakedTexture('tex:comic-plaza:atlas')??(function drawComicAtlas(){const canvas=document.createElement('canvas');canvas.width=Z.PLAZA_ATLAS.w;canvas.height=Z.PLAZA_ATLAS.h;const ctx=canvas.getContext('2d');if(!ctx)return null;drawPlazaSigns(ctx);return new T.CanvasTexture(canvas);})();
  if(texture){texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);releaseAfterUpload(texture);
   const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9,alphaTest:.5});material.name='comic-plaza-signs';t.materials.push(material);t.nightSigns.push(material);sign={material};}}if(paceDue())yield;
 return COMIC_PLAZAS.map(d=>dressPlaza(t,d,sign,density??d.density));}
/** title-smooth: the same build in one call (other callers, tests); the warm uses dressPlazasComic__steps. */
export function dressPlazasComic(...a:Parameters<typeof dressPlazasComic__steps>){return drainSteps(dressPlazasComic__steps(...a));}
