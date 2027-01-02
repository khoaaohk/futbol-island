/**
 * Digging (owner, Jan 1 2027; plan: hands/PLAN.md section 3). Pure rules, no three.js and no DOM: where today's marks are, what lies under
 * them, the save. The pattern of ../beachcombing.ts, whose beaches, candidate spots and sand checks are used as they are: a mark lies on a
 * spot a shell could lie on, but never near one of today's shells, and clear of everything that stands on the sand (`things`).
 * In the grass the places are measured ones (./digGrass.ts).
 * The same for everybody on a day, new places the next day; a dug mark stays away until tomorrow. Runtime: ./index.ts.
 */
import {BEACH_ZONES,zoneSpots,spotOk,onBeachSand,hashString,seeded,localBeachDay,zoneCandidates,type BeachCandidate,type BeachIsland,type BeachWorld,type BeachZone} from '../beachcombing';
import {onIsland,distanceToShore,shoreSandWidth,ISLAND_SHORE,INTERIOR_GRASS} from '../shoreline';
import {CAY_LAWN,onCay} from '../coralCay';
import {SUMMIT_LAWN,SUMMIT_VISUAL_DROP,summitGround,onSummitIsle,insidePolygon} from '../summitIsle';
import {cove} from '../shoreHills/gate';import {lateAlways} from '../elevation';
import {GRASS_ZONES,digGrass,grassHeight,grassZone,type Lie} from './digGrass';
import {STONY} from './grass.data';
import {DIG_FINDS,DIG_WEIGHT,digFindById,type DigFind} from './digFinds';
export const DIG_SAVE_KEY='fi2-dig-v1';
/** Marks a day: 10 in sand, 8 in grass. The Summit Sandbar has none (3 m of sand between two seas). */
export const DIG_PER_DAY:Readonly<Record<string,number>>={'north-beach':2,'south-beach':2,'cay-beach':3,'summit-beach':2,'summit-coves':1,'cay-grass':3,'summit-grass':2,'west-grass':2,'north-grass':1};
export const DIG={
 /** the shovel is offered with a mark that waits within this many metres, and nowhere else; the player walks up to it */
 reach:4,
 /** two marks of a day; a mark and a shell; a mark and the edge of a thing on the sand (m) */
 spacing:12,shellClear:3.5,thingClear:1,
 /** a trophy lies somewhere on about one day in TROPHY_DAYS, one at most */
 trophyDays:8,
} as const;
/** Something that stands or lies on the sand: a circle. */
export type Thing={x:number;z:number;r:number};
/** `lie`: in the grass, the lean of the drawn lawn there; without it the mark is in sand. */
export type DigSpot=BeachCandidate&{find:string;lie?:Lie};
export const isleZones=(island:BeachIsland)=>BEACH_ZONES.filter(z=>z.island===island);
export const thingNear=(x:number,z:number,things:readonly Thing[],pad=DIG.thingClear as number)=>things.some(t=>Math.hypot(t.x-x,t.z-z)<t.r+pad);
/** One find from a 0..1 roll (never the trophy). */
export function rollFind(r:number,grass=false):string{const pool=DIG_FINDS.filter(f=>DIG_WEIGHT[f.rarity]>0&&f.only!==(grass?'sand':'grass')),total=pool.reduce((n,f)=>n+DIG_WEIGHT[f.rarity],0);let k=r*total;
 for(const f of pool){k-=DIG_WEIGHT[f.rarity];if(k<0)return f.id;}return pool[pool.length-1].id;}
/** The beach or lawn whose first mark hides today's trophy; '' on most days. */
export function trophyZone(day:string):string{const h=hashString(day+'|dig|trophy');if(h%DIG.trophyDays)return '';const z=Object.keys(DIG_PER_DAY);return z[Math.floor(h/DIG.trophyDays)%z.length];}
/** One island's marks today. `valid`: every zone's candidates that passed spotOk (the shells of the day come from the same list, so no mark
 *  lies beside one). Each island is worked out on its own, when the player comes near. */
export function isleMarks(day:string,island:BeachIsland,valid:Readonly<Record<string,readonly BeachCandidate[]>>,things:readonly Thing[]):DigSpot[]{
 const zones=isleZones(island),shells=zones.flatMap(z=>zoneSpots(day,z,valid[z.id]??[])),out:DigSpot[]=[];
 for(const z of [...zones,...GRASS_ZONES.filter(g=>g.island===island)]){const want=DIG_PER_DAY[z.id]??0,grass=!zones.some(q=>q.id===z.id);if(!want)continue;const list=[...(valid[z.id]??[])],rnd=seeded(hashString(day+'|dig|'+z.id));let got=0;
  for(let i=list.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  for(const c of list){if(got>=want)break;
   if(out.some(p=>Math.hypot(p.x-c.x,p.z-c.z)<DIG.spacing)||shells.some(s=>Math.hypot(s.x-c.x,s.z-c.z)<DIG.shellClear)||thingNear(c.x,c.z,things)||!grass&&STONY.includes(c.key)||!grass&&slope(c.x,c.z)>=STEEP)continue;
   out.push({...c,find:!got&&trophyZone(day)===z.id?'gold-trophy':rollFind(seeded(hashString(day+'|dug|'+c.key))(),grass)});got++;}}
 return out;
}
export const validSpots=(z:BeachZone,w:BeachWorld)=>zoneCandidates(z).filter(c=>spotOk(c,w));

// ---- The ground ----
const SAND_Y=-.105;
/** The height of the DRAWN sand (the walked ground is flat there on the old beaches, 10 cm higher): marks, holes and heaps lie on this. */
export const sandHeight=(x:number,z:number)=>onSummitIsle(x,z)?summitGround(x,z)-SUMMIT_VISUAL_DROP:SAND_Y+(cove()?.coveGround(x,z)??0)+lateAlways(x,z);
const STEEP=.35;/* the foot of the raised banks: no hole stays open there */
const slope=(x:number,z:number)=>Math.hypot(sandHeight(x+.6,z)-sandHeight(x-.6,z),sandHeight(x,z+.6)-sandHeight(x,z-.6))/1.2;
/** Plain sand you may put a shovel in: beach sand of the three islands, not the water line, a path, a cliff or the grass. */
export function digSand(x:number,z:number,w:BeachWorld|null):boolean{
 let zone='';
 if(onSummitIsle(x,z)){if(insidePolygon(SUMMIT_LAWN,x,z))return false;zone='summit-beach';}
 else if(onCay(x,z)){if(insidePolygon(CAY_LAWN,x,z))return false;zone='cay-beach';}
 else if(onIsland(x,z)){if(insidePolygon(INTERIOR_GRASS,x,z))return false;let p=ISLAND_SHORE[0],d=1e9;for(const q of ISLAND_SHORE){const k=Math.hypot(q.x-x,q.z-z);if(k<d){d=k;p=q;}}
  if(distanceToShore(x,z)>shoreSandWidth(p))return false;zone='north-beach';}
 else return false;
 return onBeachSand({zone,x,z})&&slope(x,z)<STEEP&&sandHeight(x,z)<2.6&&!(w&&(w.blocked(x,z,.35)||w.paved(x,z,.6)));
}
/** Where the shovel goes in: 'sand', 'grass', or '' (the town, a path, a pitch, the water). */
export const digPlace=(x:number,z:number,w:BeachWorld|null):'sand'|'grass'|''=>digSand(x,z,w)?'sand':digGrass(x,z,w)?'grass':'';
/** The drawn ground at (x, z), sand or lawn. */
export const digHeight=(x:number,z:number)=>grassZone(x,z)?grassHeight(x,z):sandHeight(x,z);

// ---- The save: today's dug marks, the book "Dug up", the first time ----
export type DigEntry={found:number;first:string};
export type DigSave={version:1;day:string;taken:string[];book:Record<string,DigEntry>;/** the first dig ever was made (its line was read, and a tap may skip) */tip:boolean};
export const emptyDig=(now:number):DigSave=>({version:1,day:localBeachDay(now),taken:[],book:{},tip:false});
const KEY=/^[a-z-]{4,20}:\d{1,5}$/,DAY=/^\d{4}-\d{2}-\d{2}$/;
export function sanitizeDig(v:unknown,now:number):DigSave{
 const o=v&&typeof v==='object'?v as Partial<DigSave>:{},out=emptyDig(now);
 if(o.day===out.day&&Array.isArray(o.taken))out.taken=[...new Set(o.taken.filter((k):k is string=>typeof k==='string'&&KEY.test(k)))].slice(0,40);
 if(o.book&&typeof o.book==='object')for(const f of DIG_FINDS){if(!Object.prototype.hasOwnProperty.call(o.book,f.id))continue;const e=(o.book as Record<string,unknown>)[f.id] as Partial<DigEntry>|null;if(!e||typeof e!=='object')continue;
  const n=typeof e.found==='number'&&Number.isFinite(e.found)?Math.max(0,Math.min(1e6,Math.floor(e.found))):0;if(n)out.book[f.id]={found:n,first:typeof e.first==='string'&&DAY.test(e.first)?e.first:out.day};}
 out.tip=o.tip===true;return out;
}
export function readDig(now:number,read:()=>string|null=()=>localStorage.getItem(DIG_SAVE_KEY)):DigSave{try{return sanitizeDig(JSON.parse(read()??'null'),now);}catch{return emptyDig(now);}}
export function writeDig(s:DigSave,write:(v:string)=>void=v=>localStorage.setItem(DIG_SAVE_KEY,v)){try{write(JSON.stringify(s));}catch{/* private mode: it still counts this visit */}}
export const dugToday=(s:DigSave,now:number):readonly string[]=>s.day===localBeachDay(now)?s.taken:[];
/** A find out of the sand: the mark is gone till tomorrow and the book knows it. The same mark twice changes nothing. */
export function recordDig(s:DigSave,key:string,id:string,now:number):DigSave{const day=localBeachDay(now),taken=dugToday(s,now);if(!digFindById(id)||taken.includes(key))return s;const e=s.book[id];
 return {...s,day,taken:[...taken,key],book:{...s.book,[id]:{found:(e?.found??0)+1,first:e?.first??day}}};}
/** The wallet run of a gold coin: metered like every repeatable coin (../dailyMeter.ts knows `dig:`), one for a mark and a day. */
export const digRunId=(day:string,key:string)=>`dig:${day}:${key}`;

// ---- Words ----
export const DIG_RULE='Always fill your hole, and never dig deeper than your knees. Then the beach is safe for everybody.';
/** In the grass the hole is a small one; the beach's line about knees is for sand. */
export const DIG_RULE_GRASS='Always put the earth back and pat it flat. Then nobody trips, and the grass grows again.';
export type DigNote={title:string;detail:string};
export const foundNote=(f:DigFind,first:boolean,grass=false):DigNote=>({title:`You found ${f.a} ${f.name.toLowerCase()}!${f.purse?` +${f.value} coins`:''}`,detail:first?grass?DIG_RULE_GRASS:DIG_RULE:`${f.fact} ${f.football}`});
export const FULL_NOTE:DigNote={title:'Your basket is full!',detail:'Sell some things at Rosa’s market stand, then come back. This mark waits for you until tonight.'};
