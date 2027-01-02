/**
 * FISH FROM ANYWHERE (Jan 1 2027, ?hands=1; plan: _recovery-nov20/hands/PLAN.md). Pure: no React, no storage, no three.js (tests/fish-anywhere.cjs).
 * From where the player stands and looks it works out one cast: a place shaped like a fishing spot (fishSpots.ts), the area to aim in (fishingAim.ts) and the
 * water the float and the fish may use. The cast, the bite, the fight and the catch are the same code as at the spots.
 *  which fish   within NEAR m of a fishing spot: that spot itself, its id, its table, its legend's clue. Elsewhere: OPEN_WATER, the everyday fish of the nearest coast;
 *               nothing that lives in one place only, nothing of the night or the sunset, no legend. Worth the same a minute as a spot on the shore
 *  saves        OPEN_WATER is no id of a spot, on purpose: every sanitizer drops it (fishingLog kinds and clues, pity, visitors), so a catch counts for its species, the basket,
 *               the day's count and the day's fish, and never for a place one did not go to
 * It lies in the rod's own chunk (handsTown.ts): nothing of it is fetched without the switch.
 */
import {fishById,isDeepSeaSpecial,isExclusive,RARITY_WEIGHT,SHORE_SPOTS,type FishId,type FishSpot} from './fishCatalog';
import {inOpenWater,inPondWater} from './fishingCore';
import {landable,type AimArea,type Vec} from './fishingAim';
import {distanceToShore,onIsland} from '../shoreline';
import {inPond} from '../westParkLayout';
import {onLand} from '../landmass';
import {distanceToLandableDeck,landableDecks} from '../landableDecks';
import {cafeSwimBlocked} from '../seasideCafe';
import {cove} from '../shoreHills/gate';
import {trainDeckAt,trainSwimBlocked,trainWalkHeight} from '../trainLayout';
import {trackNearest} from '../trainTrack';
import {SHARK_LOOPS} from '../coralCay';
import {SUMMIT_SHARK_LOOPS} from '../summitSeaLife';
import {POINT} from '../../surf/islandArea';
import {STAIRS} from '../../surf/islandEdge';
import {STILT_AT} from '../stilt/door';
import {BOUNDS,HOUSE,ROCKS,SOLIDS,floorFor,openWater as homeWater} from '../stilt/plan';

export const OPEN_WATER='open-water';
/** m: this close to a fishing spot its own fish bite. */
export const NEAR=40;
/** m from the feet to the water at most; from higher than TALL m (a cliff, a bridge) one stands at the edge. */
export const REACH=9,REACH_TALL=8,TALL=3,/** higher than this nobody fishes (roofs, towers, the mountain) */TOP=16;
/** m the float keeps from the line a shark swims along. */
export const SHARK_CLEAR=5;
/** Coins: what a fish from a shore spot is worth on average, and from a cliff; a cliff's bite takes as much longer (s), so a minute earns the same (scripts/economy-sessions.cjs: .6 min a cast). */
export const SHORE_MEAN=3.95,CLIFF_MEAN=4.5,CLIFF_DELAY=Math.round(36*(CLIFF_MEAN/SHORE_MEAN-1)*10)/10;
export const WHY={water:'Go closer to the water.',rails:'Not on the rails. Use the platform.',edge:'Go closer to the edge.',high:'Too high up to fish here.',room:'No room to cast here.'} as const;

export type Stand={x:number;z:number;/** height of the feet */y:number;/** the way the player looks (rotation.y) */yaw:number};
export type Ports={/** height of the ground the town draws */ground?:(x:number,z:number)=>number;/** walls: buildings with their height */walls?:readonly {x:number;z:number;w:number;d:number;height:number}[];
 /** anything that stands in or floats on the water there */solid?:(x:number,z:number)=>boolean;phone?:boolean;
 /** only the question whether there is a cast (asked while walking): looks 6 m into the water and no further. Yes here is yes in full (tests/fish-anywhere.cjs) */quick?:boolean};
export type Cast={place:FishSpot;area:AimArea;wet:(x:number,z:number)=>boolean;pond:boolean;/** m from the feet down to the water */drop:number;/** height of the land, for the camera */ground?:(x:number,z:number)=>number};
export type Offer={cast:Cast;why?:undefined}|{cast:null;why:string};

const near=(x:number,z:number,px:number,pz:number,r:number)=>(x-px)**2+(z-pz)**2<r*r;
/** The surf deck, its stairs and the water the ride starts in: the sea in front of the gate stays free for who surfs. */
export function surfWater(x:number,z:number){const u=x-POINT.x,v=z-POINT.z;if(Math.abs(u)>34||v<-70||v>16)return false;
 if(Math.abs(u)<POINT.w/2+1.2&&Math.abs(v)<POINT.d/2+1.2)return true;if(v<-4&&Math.abs(u)<26)return true;
 return STAIRS.some(s=>Math.abs(u-s.x)<s.w/2+1.2&&Math.abs(v-s.z)<s.d/2+1.2);}
const LOOPS=[...SHARK_LOOPS,...SUMMIT_SHARK_LOOPS].map(l=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of l.points){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z);}return {p:l.points,x0,x1,z0,z1};});
/** A shark passes here. */
export function sharkWater(x:number,z:number,r=SHARK_CLEAR){for(const l of LOOPS){if(x<l.x0-r||x>l.x1+r||z<l.z0-r||z>l.z1+r)continue;
  for(let i=0;i<l.p.length;i++){const a=l.p[i],b=l.p[(i+1)%l.p.length],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));if(near(x,z,a.x+dx*t,a.z+dz*t,r))return true;}}return false;}
const home=()=>landableDecks().some(d=>d.id==='stilt-house');
/** Open sea: what the spots call open water, and clear of every deck, cliff, column, post, boat and rock that came since. */
export function openSea(x:number,z:number){
 if(inPondWater(x,z)||!inOpenWater(x,z)||surfWater(x,z))return false;
 const u=x-STILT_AT.x,v=z-STILT_AT.z;if(home()){if(ROCKS.some(r=>near(u,v,r.u,r.v,r.r*1.1+.8)))return false;if(u>BOUNDS[0]-1&&u<BOUNDS[1]+1&&v>BOUNDS[2]-1&&v<BOUNDS[3]+1&&!homeWater(u,v))return false;}
 const C=cove();if(C&&C.newLandDistance(x,z)<1)return false;
 return distanceToLandableDeck(x,z)>.8&&!trackNearest(x,z,2.1)&&!trainSwimBlocked(x,z)&&!cafeSwimBlocked(x,z)&&!onLand(x,z)/* and whatever else is land to the walk */;
}

const everyday=(id:string)=>{const f=fishById(id);return !!f&&!f.when&&f.rarity!=='legendary'&&!isExclusive(f)&&!isDeepSeaSpecial(f);};
const SEA_SPOTS=SHORE_SPOTS.filter(s=>!s.pond);
/** The fishing spot whose own fish bite here: the nearest on the same water, if it is near enough. */
export function spotNear(x:number,z:number,pond=false){let best:FishSpot|null=null,d=pond?1e9:NEAR;for(const s of SHORE_SPOTS){if(!!s.pond!==pond)continue;const e=Math.hypot(s.x-x,s.z-z);if(e<=d){d=e;best=s;}}return best;}
/** Weights of `ids` by rarity, leaned toward the dearer or the cheaper ones until a fish is worth `mean` on average. */
export function leaned(ids:readonly FishId[],mean:number){const f=ids.map(id=>fishById(id)!),at=(k:number)=>f.map(s=>(s.weight??RARITY_WEIGHT[s.rarity])*Math.exp(k*(s.price-4)));
 const ev=(w:number[])=>w.reduce((n,v,i)=>n+v*f[i].price,0)/w.reduce((n,v)=>n+v,0);let a=-2,b=2;for(let i=0;i<40;i++){const m=(a+b)/2;if(ev(at(m))<mean)a=m;else b=m;}
 const w=at((a+b)/2),top=Math.max(...w);return Object.fromEntries(ids.map((id,i)=>[id,w[i]/top*40])) as Partial<Record<FishId,number>>;}
/** The everyday fish of the nearest coast: the nearest spots' own, one spot after the other until there are four kinds with one of a better price among them. */
export function coastFish(x:number,z:number):FishId[]{const ids:FishId[]=[];for(const s of SEA_SPOTS.slice().sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))){
  for(const id of Object.keys(s.weights) as FishId[])if(everyday(id)&&!ids.includes(id))ids.push(id);if(ids.length>=4&&ids.some(id=>fishById(id)!.price>CLIFF_MEAN))break;}return ids;}
function placeAt(p:Stand,base:Vec,pond:boolean):FishSpot{
 const spot=spotNear(p.x,p.z,pond),tall=p.y>TALL,buoy={x:base.x,z:base.z};
 if(spot)return {...spot,x:p.x,z:p.z,buoy,camera:undefined};
 const coast=SEA_SPOTS.reduce((a,b)=>Math.hypot(b.x-p.x,b.z-p.z)<Math.hypot(a.x-p.x,a.z-p.z)?b:a);
 return {id:OPEN_WATER,name:'Open water',x:p.x,z:p.z,buoy,weights:leaned(coastFish(p.x,p.z),tall?CLIFF_MEAN:SHORE_MEAN),story:'The everyday fish of this coast.',reef:coast.reef,...(tall?{biteDelay:CLIFF_DELAY}:{})} as FishSpot;
}

/** Nando's house stands between the feet and x, z (an aimed line swings to the side). */
function behindHouse(p:Stand,x:number,z:number){for(let i=1;i<=24;i++){const u=p.x+(x-p.x)*i/24-STILT_AT.x,v=p.z+(z-p.z)*i/24-STILT_AT.z;if(u>HOUSE[0]-.2&&u<HOUSE[1]+.2&&v>HOUSE[2]-.2&&v<HOUSE[3]+.2)return true;}return false;}
/** The rails: nobody casts from the track; the wooden platforms beside it are decks of their own (railPlatforms.ts). */
export const onRails=(p:Stand)=>trainDeckAt(p.x,p.z)&&Math.abs(trainWalkHeight(p.x,p.z)-p.y)<1.2&&distanceToPlatform(p.x,p.z)>0;
const distanceToPlatform=(x:number,z:number)=>{let d=1e9;for(const k of landableDecks())if(k.id.startsWith('rod-platform'))d=Math.min(d,k.contains?.(x,z)?0:k.distance?.(x,z)??1e9);return d;};
/** The cheap first question: is there any water the line could reach? */
export function nearWater(x:number,z:number,r=REACH){
 if(inPond(x,z,r))return true;if(!onIsland(x,z)||distanceToShore(x,z)<=r)return true;return false;}

/** One direction: the first water, and how far it stays open. Null = a wall, higher ground or too far. */
function along(p:Stand,dx:number,dz:number,wet:Cast['wet'],o:Ports){
 const tall=p.y>TALL,reach=tall?REACH_TALL:REACH,u0=p.x-STILT_AT.x,v0=p.z-STILT_AT.z,inHome=home()&&Math.abs(u0)<30&&Math.abs(v0)<30,span=o.quick?6:tall?17:12;let first=0;
 for(let d=.5;d<=(first?first+span:reach);d+=.5){const x=p.x+dx*d,z=p.z+dz*d,w=wet(x,z);
  if(!first){
   if(o.walls)for(const b of o.walls)if(b.height>p.y+1.5&&Math.abs(x-b.x)<b.w/2+.2&&Math.abs(z-b.z)<b.d/2+.2)return null;
   if(o.ground&&o.ground(x,z)>p.y+1.1)return null;
   if(inHome){const u=x-STILT_AT.x,v=z-STILT_AT.z,y=floorFor(u,v,p.y+2);if(y>p.y+.9||SOLIDS.some(s=>!s.rail&&s.top>p.y+1.5&&s.floor<p.y+1.5&&Math.abs(u-s.u)<s.w/2+.25&&Math.abs(v-s.v)<s.d/2+.25))return null;}
   if(w&&!o.solid?.(x,z))first=d;
  }else if(!w||o.solid?.(x,z))return {first,last:d-.5};
 }
 return first?{first,last:first+span}:null;
}
/** What the line would do from here: the way the player looks, else the nearest way round. */
export function offerCast(p:Stand,o:Ports={}):Offer{
 if(onRails(p))return {cast:null,why:WHY.rails};
 if(p.y>TOP)return {cast:null,why:WHY.high};
 if(!nearWater(p.x,p.z))return {cast:null,why:WHY.water};
 const pond=inPond(p.x,p.z,REACH+1),wet=pond?inPondWater:(x:number,z:number)=>openSea(x,z)&&!sharkWater(x,z),tall=p.y>TALL;let seen=false;
 for(let k=0;k<24;k++){const a=p.yaw+(k%2?1:-1)*Math.ceil(k/2)*Math.PI/12,dx=Math.sin(a),dz=Math.cos(a),r=along(p,dx,dz,wet,o);if(!r)continue;seen=true;
  const min=r.first+(pond?1.2:2),max=Math.min(r.last-1,r.first+(tall?15:10));if(max<min+(pond?0:1))continue;
  for(let d=Math.min(max,r.first+(tall?10:8));d>=min;d-=.5){const x=p.x+dx*d,z=p.z+dz*d;if(!landable(x,z,wet)||o.solid&&landable(x,z,(a,b)=>!o.solid!(a,b))===false)continue;
   const dir={x:dx,z:dz},round=home()&&near(p.x,p.z,STILT_AT.x,STILT_AT.z,40);return {cast:{place:placeAt(p,{x,z},pond),pond,wet:(a,b)=>wet(a,b)&&!o.solid?.(a,b)&&!(round&&behindHouse(p,a,b)),drop:p.y+.43,ground:o.ground,area:{stand:{x:p.x,z:p.z},dir,min,max:Math.max(d,Math.min(max,d+2)),phone:!!o.phone,base:{x,z,dir,distance:d}}}};}
 }
 return {cast:null,why:seen?WHY.room:tall?WHY.edge:WHY.water};
}
