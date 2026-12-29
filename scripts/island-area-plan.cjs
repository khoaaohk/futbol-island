#!/usr/bin/env node
// Island packs BY AREA (Dec 1 2026, branch area-packs; DOWNLOAD-ONLY-PLAN-DEC1.md P5a, PREBUILT-AREAS-PLAN.md).
//
// Pure planning, used by scripts/bake-island-stable.cjs (restable, layout 'areas') and tests/area-packs.cjs. It decides WHICH chunks
// go into which pack, the pack ORDER, and the per-pack / per-arrival metadata. Pack bytes, file names (sha256 of the decoded bytes),
// the codec and the loader are unchanged (packs-stable), so today's client reads an area bake exactly like a ring bake.
//
// Grouping (stable under small edits: a pack's membership depends only on chunks of its own area):
//  - GLOBAL: chunks whose bounding sphere radius > GLOBAL_R (75 m: the ground / sea / beach sheets seen from everywhere) + the arcade
//    neon chunk (world.ts rewrites its colours during the build, chunks-meta `neon`). Area 'global'; split by content-defined cuts in
//    stable-key order (a pack ends after a key whose fnv % CUT == 0, or at SPLIT decoded bytes).
//  - TILES: every other chunk goes to the 100 m tile holding its 50 m CELL (the cell in its stable key `cx:cz:...` = where world.ts
//    batched it; tile = floor(cell / 2)). Cell, not sphere centre: a moved bench changes its chunk's bytes, never its cell, so it can
//    never hop to another tile. A tile whose decoded arrays exceed SPLIT (5 MB; 4 until Dec 29 2026: with the lawns and roofs that cut the
//    town into 53 arrival files instead of 44) is split into its four 50 m cells (`sub`), and a cell still over SPLIT by content-defined
//    cuts (`part`). Within a pack chunks are in stable-key order.
//  - ORDER (today's client loads packs in manifest order before frame 0): global packs, then the packs holding a chunk of the default
//    spawn's ARRIVAL set, then the rest; each group nearest the spawn first (nearest chunk sphere centre), ties by id.
//
// Arrival set of a point (what must be resident before the first frame there): every chunk whose sphere surface is within NEAR_R
// (150 m, horizontal) of the player + every chunk whose bounding sphere intersects the play camera's frustum at the arrival pose
// (walk follow camera from lib/town/areaPacks.ts followPose: offset (18,23,30), vertical FOV 40 + 6 pad, aspect up to 2.4, far plane
// 500 m = the haze's opaque distance, horizonHaze.ts) + every global chunk. Packs = the packs holding any of those chunks.
//
// Manifest additions (all additive; today's loader ignores them): layout:'areas'; areas:{v, tile, cell, globalR, split, nearR, far};
// per pack: area ('global' | 't<tx>_<tz>'), sub (null | 'c<cx>_<cz>'), part, tb (tile / cell box [x0,z0,x1,z1] or null), arr
// (decoded array bytes = GPU upload), arrival:true when in the default spawn's set; arrival:{<name>:{x,z,packs:[ids],bytes,raw,arr}}.
'use strict';
const path=require('node:path');
const AREAS_V=1,TILE=100,CELL=50,GLOBAL_R=75,SPLIT=5*1048576,CUT=8,NEAR_R=150,FAR=500;
/** Arrival points: the default spawn, the respawn / back-to-square point, the travel-map places, the train stations (tests/area-packs.cjs
 *  checks these against lib/town/mapLayout.ts MAP_PLACES / STATION_PINS and gameplay objects.squareArrival). */
const ARRIVALS=[
 {name:'spawn',x:103,z:-20},{name:'square',x:95,z:-35},
 {name:'map-square',x:103,z:-48},{name:'map-coaches',x:161,z:-33},{name:'map-cay',x:588,z:-153},{name:'map-museum',x:160.2,z:185.7},
 {name:'map-shop',x:170,z:-170.5},{name:'map-stadium',x:-135,z:-30},
 {name:'st-north',x:14.59,z:-199.29},{name:'st-west',x:-298.28,z:-30.51},{name:'st-south',x:160.51,z:216.23},{name:'st-summit',x:504.2,z:192.85},
 {name:'st-cay',x:588.58,z:-81.02},
];
/* stadium-fix2: the switch-on bake (FI_STADIUM2=1) moves the stadium arrival and the West station (lib/town/stadium2Land.ts S2_ARRIVAL,
   S2_STATION_PIN): its arrival sets are made there (the old points were 66 m / 100 m off: the travel hold and the quit-inside resume
   priced the wrong packs). */
if(process.env.FI_STADIUM2==='1')for(const a of ARRIVALS){if(a.name==='map-stadium'){a.x=-196.5;a.z=-36;}else if(a.name==='st-west'){a.x=-396.5;a.z=-53.5;}else if(a.name==='st-north'){a.x=167.92;a.z=-198.84;}}
/* rail-stops (Dec 12 2026): with the switch on North stands at the Kit Shop (above) and the Island Line gains two halts by the Stadium
   Shuttle's ends (lib/town/stadium2/railStops.ts): their travel arrivals (platform spot, STATION_ARRIVAL_DU) get their own sets. */
if(process.env.FI_STADIUM2==='1')ARRIVALS.push({name:'st-sands',x:-97.38,z:-197.34},{name:'st-lily',x:-123.87,z:113.79});
const fnv=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return h>>>0;};
const BYTES={f32:4,u32:4,i32:4,f16:2,u16:2,i16:2,u8:1,i8:1};
/** Decoded array bytes of a chunk (what the GPU gets): every attribute count x itemSize x type + the index. */
function arrBytes(head){let n=0;for(const k in head.a){const a=head.a[k];n+=head.count*a.s*(BYTES[a.t]||4);}if(head.x)n+=head.x.l*(BYTES[head.x.t]||2);return n;}
function cellOf(key){const p=String(key).split(':');const cx=+p[0],cz=+p[1];return Number.isInteger(cx)&&Number.isInteger(cz)?[cx,cz]:null;}
const byKey=(a,b)=>a.key<b.key?-1:a.key>b.key?1:0;
const r2=x=>Math.round(x*100)/100;
/** Content-defined split of a key-sorted list (only when it holds more than `split` decoded bytes): a part ends after a key with
 *  fnv % CUT == 0 once it holds >= split / 4, or before a chunk that would take it over split. An edit moves only boundaries after it in the same list (one cell). */
function cdSplit(list,split=SPLIT,cut=CUT){if(list.reduce((s,c)=>s+c.arr,0)<=split)return [list];
 const parts=[];let cur=null,n=0;for(const c of list){if(cur&&n+c.arr>split)cur=null;if(!cur){cur=[];parts.push(cur);n=0;}cur.push(c);n+=c.arr;if(n>=split/4&&fnv(c.key)%cut===0)cur=null;}return parts;}
/** The 50 m cell a chunk is filed under: its stable key's cell (where world.ts batched it), unless its sphere centre lies more than
 *  OUTLIER m outside that cell (a batch-cell override, e.g. one chunk keyed 0:0 sits at x 702): then the cell of its sphere centre. */
const OUTLIER=30;
function fileCell(c){const k=cellOf(c.key);if(!k)return null;const [cx,cz]=k,s=c.sphere,dx=Math.max(cx*CELL-s[0],0,s[0]-cx*CELL-CELL),dz=Math.max(cz*CELL-s[2],0,s[2]-cz*CELL-CELL);
 return Math.hypot(dx,dz)>OUTLIER?[Math.floor(s[0]/CELL),Math.floor(s[2]/CELL)]:k;}
function isGlobal(c,neon,globalR=GLOBAL_R){return c.sphere[3]>globalR||neon.has(c.key)||!cellOf(c.key);}
/**
 * The area plan. `chunks`: [{key (stable), head, bin, sphere, box}] (bake-island-stable readChunks + stableChunk); `meta`: chunks-meta
 * chunks (for `neon`). Returns {plan:[{chunks, area, sub, part, tb, dist, arrival}], arrivalKeys:Set} in manifest order.
 */
function planAreas(chunks,{meta=[],spawn={x:103,z:-20},tile=TILE,split=SPLIT,globalR=GLOBAL_R,arrivalKeys=null}={}){
 const neon=new Set(meta.filter(m=>m.neon).map(m=>m.key));
 for(const c of chunks)if(c.arr===undefined)c.arr=arrBytes(c.head);
 const glob=[],tiles=new Map(),per=tile/CELL;
 for(const c of chunks){if(isGlobal(c,neon,globalR)){glob.push(c);continue;}const [cx,cz]=fileCell(c),tx=Math.floor(cx/per),tz=Math.floor(cz/per),k=`t${tx}_${tz}`;
  let t=tiles.get(k);if(!t)tiles.set(k,t={tx,tz,chunks:[]});t.chunks.push(c);}
 const plan=[];
 cdSplit(glob.sort(byKey),split).forEach((l,i)=>plan.push({chunks:l,area:'global',sub:null,part:i,tb:null}));
 for(const [k,t] of tiles){const list=t.chunks.sort(byKey),total=list.reduce((s,c)=>s+c.arr,0),tb=[t.tx*tile,t.tz*tile,(t.tx+1)*tile,(t.tz+1)*tile];
  if(total<=split){plan.push({chunks:list,area:k,sub:null,part:0,tb});continue;}
  const cells=new Map();for(const c of list){const [cx,cz]=fileCell(c),ck=`c${cx}_${cz}`;let l=cells.get(ck);if(!l)cells.set(ck,l={cx,cz,chunks:[]});l.chunks.push(c);}
  for(const [ck,l] of cells)cdSplit(l.chunks,split).forEach((p,i)=>plan.push({chunks:p,area:k,sub:ck,part:i,tb:[l.cx*CELL,l.cz*CELL,(l.cx+1)*CELL,(l.cz+1)*CELL]}));}
 for(const p of plan)p.dist=r2(Math.min(...p.chunks.map(c=>Math.hypot(c.sphere[0]-spawn.x,c.sphere[2]-spawn.z))));
 const ak=arrivalKeys||new Set();
 for(const p of plan)p.arrival=p.area==='global'||p.chunks.some(c=>ak.has(c.key));
 const rank=p=>p.area==='global'?0:p.arrival?1:2,name=p=>`${p.area}/${p.sub||''}/${p.part}`;
 plan.sort((a,b)=>rank(a)-rank(b)||a.dist-b.dist||(name(a)<name(b)?-1:1));
 return {plan,arrivalKeys:ak};
}
let AN=null;const areaNode=()=>AN||(AN=require(path.join(__dirname,'area-node.cjs')));
/** The arrival chunk set at (x, z) (see the header). Ground height from the game's fieldSurfaceHeight. */
function arrivalChunks(chunks,x,z,{nearR=NEAR_R,far=FAR,ground=null,fly=false}={}){
 const A=areaNode(),g=ground||A.groundFromChunks(),pose=A.followPose(x,z,g(x,z),{fly,far});
 return A.arrivalChunks(chunks,pose,{near:nearR});
}
/** Arrival sets for every point, as manifest data: {name:{x,z,packs,bytes,raw,arr}} (+ globals always). `packs` = manifest pack entries. */
function arrivalSets(chunks,packs,{points=ARRIVALS,ground=null}={}){
 const A=areaNode(),g=ground||A.groundFromChunks(),out={};
 for(const pt of points){const keys=arrivalChunks(chunks,pt.x,pt.z,{ground:g}),sel=packs.filter(p=>p.area==='global'||p.chunks.some(k=>keys.has(k)));
  out[pt.name]={x:pt.x,z:pt.z,packs:sel.map(p=>p.id),bytes:sel.reduce((s,p)=>s+p.bytes,0),raw:sel.reduce((s,p)=>s+p.raw,0),arr:sel.reduce((s,p)=>s+(p.arr||0),0)};}
 return out;
}
/** stadium-fix3 (switch-on bake only, MEMORY-RULES R8 / L1): the switch must not ADD far view tiles to an arrival set. A tile pack enters
 *  an s2 arrival set only if the default bake's set for the same point holds that tile, or its tile box is within FILL_R (220 m,
 *  lib/town/areaPacks.ts) of the point: a phone (low-memory residency) never keeps a west tile past FILL_R (stadium2Area R8 away
 *  release: it was fetched for frame 0 and released 30 s later), so it streams after frame 0 like any view pack past FILL_R (pickArrival's
 *  rule). Without the default manifest: unchanged. bytes / raw / arr re-summed. */
const S2_FILL_R=220;
function trimS2Arrival(arrival,packs,def){if(!def||!def.arrival||!Array.isArray(def.packs))return arrival;
 const byId=new Map(packs.map(p=>[p.id,p])),dArea=new Map(def.packs.map(p=>[p.id,p.area])),out={};
 const boxD=(b,x,z)=>Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]));
 for(const [name,a] of Object.entries(arrival)){const d=def.arrival[name],keepTiles=new Set(d?d.packs.map(id=>dArea.get(id)):[]);
  const sel=a.packs.map(id=>byId.get(id)).filter(p=>p&&(p.area==='global'||!p.tb||keepTiles.has(p.area)||boxD(p.tb,a.x,a.z)<=S2_FILL_R));
  out[name]={x:a.x,z:a.z,packs:sel.map(p=>p.id),bytes:sel.reduce((s,p)=>s+p.bytes,0),raw:sel.reduce((s,p)=>s+p.raw,0),arr:sel.reduce((s,p)=>s+(p.arr||0),0)};}
 return out;}
/** The extra manifest entry fields of a plan item. */
const packExtra=p=>({area:p.area,sub:p.sub,part:p.part,tb:p.tb,arr:p.chunks.reduce((s,c)=>s+c.arr,0),arrival:p.arrival});
const manifestExtra=()=>({layout:'areas',areas:{v:AREAS_V,tile:TILE,cell:CELL,globalR:GLOBAL_R,split:SPLIT,nearR:NEAR_R,far:FAR}});
module.exports={AREAS_V,TILE,CELL,GLOBAL_R,SPLIT,CUT,NEAR_R,FAR,ARRIVALS,arrBytes,cellOf,fileCell,cdSplit,planAreas,arrivalChunks,arrivalSets,trimS2Arrival,S2_FILL_R,packExtra,manifestExtra};
