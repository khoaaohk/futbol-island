/**
 * The travel map's labels and marks, laid out once (map restyle, Nov 28 2026; owner shot OURS-309: "CORAL CAY" twice, "SUMMIT ISLE"
 * twice, "WEST BEACH" twice, "OPE" under a pin, NORTH over a V, STADIUM PARK struck through by the rail, V / J / gashapon piles).
 *
 * ONE source of truth: MAP LABELS are the `specs()` list below (one entry per place; a station whose name another place already
 * carries keeps its pin and its accessible name but draws no second chip), MAP MARKS are the V / gashapon / F / J sources and the quiet ones.
 * `layoutMap()` is pure (world units, no DOM), so tests/map-layout.cjs runs it in Node:
 *  0. the quiet marks of what waits under water (mapSheet.ts BELOW) stay at their places, everything else works round them, and their names come last;
 *  1. marks that would touch are fanned out into a tidy ring round their shared centre (two = side by side), clear of the
 *     tap targets and the field names;
 *  2. labels are placed in priority order (tap targets, major places, minor places), each trying its own candidate spots; a spot is
 *     free when it touches no other label, no mark, no tap target, not the rail line and not the map's edge. A minor label with no
 *     free spot is hidden; a tap target or major place that only meets marks moves those marks out of its way.
 * `k` is the label size step (labels are drawn in world units; on a short screen the whole island is fitted in, so the labels grow
 * and the minor ones drop out): see mapLabelScale. The "You" dot moves, so it is not part of this pass (the name layer is drawn
 * above it, as before).
 */
import {cove} from './shoreHills/gate';
import {STADIUM_NAME_CAPS} from '../stadium/dripfc';/* Dec 14 2026: the stadium's name (the switch) */
import {VENUES,ARCADE_DOOR,COACHES_DOOR} from './venues';
import {MUSEUM_DOOR} from '../museum/museumDoors';
import {SHOP_DOOR} from '../shop/shopDoors';
import {CORAL_CAY_ARRIVAL,HOSTEL,FARM,BEACH_COURT,CAY_SHORE} from './coralCay';
import {CAFE_MAP} from './seasideCafe';
import {SUMMIT_CENTER,SUMMIT_PITCH,SUMMIT_SHORE} from './summitIsle';
import {STADIUM,STADIUM_ARRIVAL,STADIUM_PLAZA,PLAZA_ROAD,PARK_POND,PLAZA_LABEL} from './westParkLayout';
const S2M=(globalThis as {__fiStadium2Land?:import('./stadium2Gate').S2Land|null}).__fiStadium2Land||null;
/** The Point, the surf platform (lib/surf/islandArea.tsx, handed over before the island's files are read; without the surf sea there is none). */
const SURF=(globalThis as {__fiSurf?:{POINT?:Pt}}).__fiSurf?.POINT;
import {EAST_PIER} from './eastPier';
import {TRACK,TRAIN_STATIONS,trackAt,inTunnelS} from './trainTrack';
import {ZIP_MAP} from './zipline';
import {FISH_SPOTS,MARKET_STAND} from './fishing/fishSpots';
import {DIVE_SPOTS} from './water/diveSpots';
import {JOBS} from './jobs/jobCatalog';
import {VENDING_MACHINES} from './vendingCatalog';
import {islandGashaponMachines} from '../gashapon/machines';
import {placeJobMarkers,placeGashaponMarkers} from './mapMarkers';
import {FLIGHT_BOUNDS,HOME_BOUNDS} from './simulation';
import {BELOW,mapLabelScale,markR,QUIET_LINE,QUIET_R,RING_NAME,sheetScale,twoLines} from './mapSheet';
export {mapLabelScale};

type Pt={x:number;z:number};
export type MapPinKind='v'|'g'|'f'|'u'|'j';
export type MapPin={id:string;kind:MapPinKind;x:number;z:number;/** where the thing really stands */ox:number;oz:number;r:number;/** extra clearance */pad:number;
 /** no room at this size (only on the smallest maps, where the whole island is fitted into a short screen): not drawn */hidden?:boolean};
export type MapLabelStyle='chip'|'station'|'market'|'field'|'ink'|'sand'|'dark'|'street'|'quiet';
export type MapLabel={id:string;text:string;style:MapLabelStyle;/** 0 tap target, 1 major place, 2 minor place */tier:0|1|2;
 /** centre of its box, the box, the font size (world units) */x:number;z:number;w:number;h:number;fs:number;
 /** drawn turned a quarter (reads bottom to top): w / h are already the turned box */rot?:boolean;
 /** the pin a leader line runs from */anchor?:Pt;hidden:boolean;/** the short form for a window where the whole name has no room, and its width */less?:{text:string;w:number}};
export type MapNames={northBeach:string;northBeachEast?:string;westBeach:string;park:string;plaza:string;jetty:string;cove?:string;streets?:readonly {name:string;x:number;z:number}[]};
export const CLASSIC_MAP_NAMES:MapNames={northBeach:'NORTH BEACH',westBeach:'WEST BEACH',park:'STADIUM PARK',plaza:PLAZA_LABEL,jetty:'EAST JETTY'};
export type MapLayoutOptions={k?:number;names?:MapNames;/** comic look: the tap targets wear round landmark badges and the drawn landmarks keep clear */comic?:boolean};
export type MapLayout={k:number;pins:MapPin[];labels:MapLabel[];byId:Record<string,MapLabel>;pinAt:Record<string,MapPin>;dotR:number;stationR:number;/** what no name may lie on: place and station signs, landmarks, the quiet marks */dots:readonly {x:number;z:number;r:number;of:string}[]};
/** The part of the sheet a window shows, metres, and what its buttons cover of it. */
export type MapWindow={x0:number;z0:number;x1:number;z1:number;holes:readonly {x0:number;z0:number;x1:number;z1:number}[]};

/** The map's drawn rectangle (IslandTravelMap: flight bounds plus the 8-unit rim), and HOME_FRAME: the part of it that a frame shows at least, the islands to their last land / dive pin in the east. */
export const MAP_FRAME={x0:FLIGHT_BOUNDS.minX-8,z0:FLIGHT_BOUNDS.minZ-8,x1:FLIGHT_BOUNDS.maxX+8,z1:FLIGHT_BOUNDS.maxZ+8};
export const HOME_FRAME=(()=>{const b=HOME_BOUNDS,x0=b.minX-8,z0=b.minZ-8,east=Math.min(b.maxX+8,Math.max(Math.max(...CAY_SHORE.map(p=>p.x),...SUMMIT_SHORE.map(p=>p.x))+24,Math.max(...DIVE_SPOTS.map(d=>d.surface.x))+22));
 return {x0,z0,x1:east,z1:b.maxZ+8};})();
/** px per world unit for a frame of w x h (the same rule IslandTravelMap uses: the sheet's own, mapSheet.ts, or contain under MAP_FIT_QUERY). */
export const mapFrameScale=(w:number,h:number,fit:boolean):number=>sheetScale(w,h,fit);

/** Each station pin sits on the platform side, 7 m off the line (TrainMapMarks TRAIN_PINS: the same rule). */
export const STATION_PINS=TRAIN_STATIONS.map(st=>{const c=trackAt(st.s),nx=c.tz*st.side,nz=-c.tx*st.side;return {id:st.id,name:st.name,x:c.x+nx*7,z:c.z+nz*7,nx,nz};});
const MUSEUM_POINT={x:MUSEUM_DOOR.x,z:MUSEUM_DOOR.front},SHOP_POINT={x:SHOP_DOOR.x,z:SHOP_DOOR.front};
/** The six tappable places (IslandOverview's destinations), their label and a short form for a crowded map. */
export const MAP_PLACES=[{id:'square',label:'ARCADE',point:ARCADE_DOOR,first:[0,30]},{id:'coaches',label:'COACHES',point:COACHES_DOOR,first:[29,3]},{id:'cay',label:'CORAL CAY',point:CORAL_CAY_ARRIVAL,first:[0,-32]},
 {id:'museum',label:'MUSEUM',point:MUSEUM_POINT,first:[0,-28]},{id:'shop',label:'KIT SHOP',point:SHOP_POINT,first:[0,-26]},{id:'stadium',label:STADIUM_NAME_CAPS,short:'STADIUM',point:STADIUM_ARRIVAL,first:[0,30]}] as const;

/** The mark sources, the same way IslandOverview builds them (machines side by side share one V; gashapon and J nudged clear). */
export function mapPinSources(){
 const vending=VENDING_MACHINES.reduce<{id:string;x:number;z:number}[]>((list,m)=>{if(!list.some(o=>Math.hypot(o.x-m.x,o.z-m.z)<6))list.push({id:m.id,x:m.x,z:m.z});return list;},[]);
 const gasha=placeGashaponMarkers(islandGashaponMachines(),[...vending,...FISH_SPOTS]);
 const jobs=placeJobMarkers(JOBS,[...vending,...FISH_SPOTS,...gasha],VENUES,MARKET_STAND,[{x:ARCADE_DOOR.x,z:ARCADE_DOOR.z+30,w:64,h:20},{x:MUSEUM_POINT.x,z:MUSEUM_POINT.z-28,w:74,h:20},{x:SHOP_POINT.x,z:SHOP_POINT.z+26,w:78,h:20}]);
 return {vending,gasha,jobs};
}

// ---- geometry
type Rect={x0:number;z0:number;x1:number;z1:number};
const rectOf=(x:number,z:number,w:number,h:number):Rect=>({x0:x-w/2,z0:z-h/2,x1:x+w/2,z1:z+h/2});
const rectsTouch=(a:Rect,b:Rect,gap:number)=>a.x0<b.x1+gap&&a.x1>b.x0-gap&&a.z0<b.z1+gap&&a.z1>b.z0-gap;
const circleTouchesRect=(c:{x:number;z:number},r:number,b:Rect)=>{const dx=Math.max(b.x0-c.x,0,c.x-b.x1),dz=Math.max(b.z0-c.z,0,c.z-b.z1);return dx*dx+dz*dz<r*r;};
/** Rough advance widths of the map's bold sans (Arial / Helvetica bold), in em: a little generous, so a chip never clips its text. */
export function mapTextWidth(text:string,fs:number):number{let em=0;for(const ch of text)em+=ch===' '?.3:"I'’.·".includes(ch)?.32:'MW'.includes(ch)?.9:/[0-9]/.test(ch)?.58:/[a-z]/.test(ch)?(ch==='l'||ch==='i'||ch==='t'||ch==='f'?.36:.6):.72;return em*fs;}
const round=(v:number)=>Math.round(v*100)/100;

// ---- marks: fan out the ones that would touch
type Circle={x:number;z:number;r:number};
function declutter(src:readonly MapPin[],circles:readonly Circle[],rects:readonly Rect[],gap:number):MapPin[]{
 const n=src.length,pins=src.map(p=>({...p,x:p.ox,z:p.oz})),parent=pins.map((_,i)=>i);
 const find=(i:number):number=>parent[i]===i?i:(parent[i]=find(parent[i]));
 for(let pass=0;pass<12;pass++){
  let merged=false;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=pins[i],b=pins[j];if(Math.hypot(a.x-b.x,a.z-b.z)<a.r+b.r+gap-.01&&find(i)!==find(j)){parent[find(j)]=find(i);merged=true;}}
  if(!merged&&pass>0)break;
  const groups=new Map<number,number[]>();for(let i=0;i<n;i++){const g=find(i);groups.set(g,[...(groups.get(g)??[]),i]);}
  for(const members of groups.values()){
   const cx=members.reduce((s,i)=>s+pins[i].ox,0)/members.length,cz=members.reduce((s,i)=>s+pins[i].oz,0)/members.length;
   if(members.length===1){pins[members[0]].x=pins[members[0]].ox;pins[members[0]].z=pins[members[0]].oz;}
   else if(members.length===2){const [i,j]=members,a=pins[i],b=pins[j];let dx=b.ox-a.ox,dz=b.oz-a.oz;const d=Math.hypot(dx,dz);if(d<.5){dx=1;dz=0;}else{dx/=d;dz/=d;}
    const s=(a.r+b.r+gap)/2;a.x=cx-dx*s;a.z=cz-dz*s;b.x=cx+dx*s;b.z=cz+dz*s;}
   else{const m=members.length,order=[...members].sort((i,j)=>Math.atan2(pins[i].oz-cz,pins[i].ox-cx)-Math.atan2(pins[j].oz-cz,pins[j].ox-cx)||i-j);
    const R=(pins[order[0]].r*2+gap)/(2*Math.sin(Math.PI/m)),d0=Math.hypot(pins[order[0]].ox-cx,pins[order[0]].oz-cz),a0=d0<.5?-Math.PI/2:Math.atan2(pins[order[0]].oz-cz,pins[order[0]].ox-cx);
    order.forEach((i,q)=>{pins[i].x=cx+Math.cos(a0+q*Math.PI*2/m)*R;pins[i].z=cz+Math.sin(a0+q*Math.PI*2/m)*R;});}
   // the whole group steps clear of the tap targets and fixed names (it stays a tidy ring)
   for(let it=0;it<16;it++){let px=0,pz=0,best=0;
    for(const i of members){const p=pins[i];
     for(const c of circles){const dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz),need=p.r+c.r+gap-d;if(need>best+.01){best=need;const ux=d<.01?0:dx/d,uz=d<.01?1:dz/d;px=ux*need;pz=uz*need;}}
     for(const b of rects){const R=p.r+gap;if(!circleTouchesRect(p,R,b))continue;const outs:[number,number,number][]=[[b.x0-R-p.x,0,p.x-(b.x0-R)],[b.x1+R-p.x,0,b.x1+R-p.x],[0,b.z0-R-p.z,p.z-(b.z0-R)],[0,b.z1+R-p.z,b.z1+R-p.z]];
      const o=outs.reduce((a,c)=>Math.abs(c[2])<Math.abs(a[2])?c:a),need=Math.abs(o[2]);if(need>best+.01){best=need;px=o[0];pz=o[1];}}}
    if(best<.02)break;for(const i of members){pins[i].x+=px;pins[i].z+=pz;}}
  }
 }
 return pins.map(p=>({...p,x:round(p.x),z:round(p.z)}));
}

// ---- labels
/** What waits under water, as far as this map goes. */
const UNDER=BELOW.filter(m=>m.x>MAP_FRAME.x0+20&&m.x<MAP_FRAME.x1-20&&m.z>MAP_FRAME.z0+20&&m.z<MAP_FRAME.z1-20);
type Spec={id:string;text:string;short?:string;style:MapLabelStyle;tier:0|1|2;fs:number;/** nominal centre */at:Pt;/** other centres to try, as offsets from `at` (world units, before k) */alts?:readonly (readonly [number,number])[];
 /** a chip on a leader line from this pin: candidates ring the pin */anchor?:Pt;/** the shipped spot, tried first (offset from the pin, scaled with the marks) */first?:readonly [number,number];rot?:boolean;fixed?:boolean;glyph?:boolean};
const CHIP_PAD=7,INK_PAD=2.5;
function specs(names:MapNames,comic:boolean):Spec[]{
 const P=EAST_PIER,list:Spec[]=[];
 // tier 0: what a tap travels to
 for(const v of VENUES)list.push({id:'venue-'+v.id,text:v.id,style:'field',tier:0,fs:22,at:{x:v.x,z:v.z-3.5},fixed:true});
 list.push({id:'summit-pitch',text:'OPEN',style:'field',tier:0,fs:16,at:{x:SUMMIT_PITCH.x,z:SUMMIT_PITCH.z},fixed:true});
 for(const p of MAP_PLACES)list.push({id:p.id,text:p.label,short:'short' in p?p.short:undefined,style:'chip',tier:0,fs:12,at:p.point,anchor:p.point,first:p.first});
 if(SURF)list.push({id:'surf',text:'THE POINT',style:'chip',tier:0,fs:12,at:SURF,anchor:SURF,first:[0,30]});
 // tier 1: the big places
 list.push({id:'summit',text:'SUMMIT ISLE',style:'ink',tier:1,fs:13,at:{x:SUMMIT_CENTER.x-92,z:SUMMIT_CENTER.z+44},alts:[[92,54],[150,20],[92,-112],[20,-20],[60,100],[40,-150]]});
 list.push({id:'market',text:'ROSA’S MARKET',short:'ROSA’S'/* she is somebody in the game: her name stays */,style:'market',tier:1,fs:11,at:MARKET_STAND,anchor:MARKET_STAND,first:[-75,0]});
 list.push({id:'cafe',text:CAFE_MAP.label,short:'CAFÉ',style:'chip',tier:1,fs:10,at:{x:CAFE_MAP.labelX,z:CAFE_MAP.labelZ},alts:[[0,8],[14,0],[14,10],[-14,6],[0,-34],[20,-34],[30,14],[0,18],[-30,16],[-40,4],[-20,-36],[0,-46],[-36,-30],[-50,14],[-24,24],[10,26]]});
 list.push({id:'north-beach',text:names.northBeach,style:'sand',tier:1,fs:11,at:{x:names.northBeachEast?-20:80,z:-218},alts:[[0,-5],[30,0],[-30,0],[60,0],[-60,0],[30,-5],[-30,-5],[90,0],[-90,-5],[-90,0],[-120,0],[-120,-5],[-150,0],[-150,-4],[-180,0],[-180,-3],[-60,-5],[0,-8],[-45,-7],[-75,-6],[-105,-4]]});
 list.push({id:'west-beach',text:names.westBeach,style:'sand',tier:1,fs:comic?10:11,rot:true,at:{x:comic?-322.5:-317,z:STADIUM.z},alts:[[0,60],[0,-70],[-3,0],[-3,60],[-3,-70],[0,100],[0,-110],[-3,100]]});
 list.push({id:'park',text:names.park,style:comic?'ink':'dark',tier:1,fs:11,at:{x:PARK_POND.x,z:PARK_POND.z+PARK_POND.rz+10},alts:[[0,-PARK_POND.rz-10],[0,-2*PARK_POND.rz-20],[-40,-2*PARK_POND.rz-20],[46,-PARK_POND.rz-40],[0,-10],[60,-PARK_POND.rz-10]]});
 list.push({id:'jetty',text:names.jetty,style:'ink',tier:1,fs:11,at:{x:(P.wallX+P.cx)/2,z:P.z-P.flankHalf-7},alts:[[0,22],[20,22],[-10,0],[30,0],[40,22]]});
 list.push({id:'beach-soccer',text:'BEACH SOCCER',style:'ink',tier:1,fs:11,at:{x:BEACH_COURT.x,z:BEACH_COURT.z-BEACH_COURT.width/2-10},alts:[[0,BEACH_COURT.width+20],[0,-8],[20,0],[-20,0],[0,BEACH_COURT.width/2+10]]});
 // stations: tap targets, but a chip only when no other place already says the same name (the pin stays either way)
 const taken=new Set(list.map(l=>l.text.toUpperCase()));
 for(const s of STATION_PINS){const text=s.name.toUpperCase();if(taken.has(text))continue;list.push({id:'station-'+s.id,text,style:'station',tier:0,fs:10,at:s,anchor:s,first:[s.nx*15,s.nz*15],glyph:comic});}
 // tier 2: small places, shown where there is room
 list.push({id:'plaza',text:names.plaza,style:'sand',tier:2,fs:10,at:{x:(STADIUM_PLAZA.minX+STADIUM_PLAZA.maxX)/2,z:STADIUM.z},alts:[[0,-12],[0,12],[18,0],[-18,0],[18,12],[18,-12]]});
 list.push({id:'hostel',text:'HOSTEL',style:'ink',tier:2,fs:11,at:{x:HOSTEL.x,z:HOSTEL.z-HOSTEL.d/2-10},alts:[[0,HOSTEL.d+20],[-30,10],[-34,0],[0,-8],[-30,22]]});
 list.push({id:'farm',text:'FARM',style:'ink',tier:2,fs:11,at:{x:(FARM.crops.x0+FARM.crops.x1)/2+12,z:-112},alts:[[0,-10],[12,0],[12,-10],[-14,0],[0,10],[-24,-10],[26,0],[26,-10],[26,8],[-30,8],[0,-16],[20,-16],[-20,14],[10,14]]});
 list.push({id:'zipline',text:'ZIPLINE',style:'ink',tier:2,fs:10,at:{x:ZIP_MAP.from.x-36,z:ZIP_MAP.from.z-15},alts:[[70,0],[0,30],[70,30],[-10,-14],[80,-14],[-20,40]]});
 if(names.northBeachEast)list.push({id:'north-beach-east',text:names.northBeachEast,style:'sand',tier:2,fs:10,at:{x:125,z:-218},alts:[[0,-5],[20,0],[-20,0],[30,-5],[45,0],...[-35,-50,-65,-80,-95].flatMap(x=>[0,-4,-8,3].map(z=>[x,z] as const))]});
 if(names.cove)list.push({id:'cove',text:names.cove,style:'sand',tier:2,fs:10,at:{x:CAFE_MAP.x+4,z:CAFE_MAP.z+30},alts:[[0,8],[-20,4],[14,0],[-30,10],[20,10],[0,-52]]});
 for(const s of names.streets??[])list.push({id:'street-'+s.name.toLowerCase().replace(/[^a-z]+/g,'-'),text:s.name.toUpperCase(),style:'street',tier:2,fs:9,at:{x:s.x,z:s.z},alts:[[0,-9],[0,9],[0,-18],[0,18],[16,0],[-16,0],[16,-9],[-16,9]]});
 if(S2M)S2M.s2MapSpecs(S2M,list,STATION_PINS,STADIUM_PLAZA,PLAZA_ROAD!);/* stadium-fix13 (lag_stadium2): the switch-on label changes (stadium2Land.ts) */
 // ?shore=1 (Dec 31 2026): the west cliffs; the names of the small map (seaMarks.ts WEST_PLACES; written here: that file is fetched only at sea)
 if(cove()?.WEST)for(const [id,text,x,z] of [['north-head','NORTH HEAD',-428,-229],['south-head','SOUTH HEAD',-424,100],['crossbar','CROSSBAR ARCH',-462,-66],['hidden-beach','HIDDEN BEACH',-437,-195],['nutmeg','NUTMEG CHANNEL',-460,122],/* the house on stilts, off North Beach */['nando','NANDO’S HOME',-211,-306]] as const)list.push({id:'west-'+id,text,style:'ink',tier:2,fs:10,at:{x,z},alts:[[0,-9],[0,9],[-24,0],[-40,0],[-40,9],[-40,-9],[-54,0],[16,0],[0,-18],[0,18],[-54,14],[-54,-14],[-66,0],[-66,-18],[-80,0],[-80,-18],[-80,18],[-96,0]]});
 // the other side of the sheet: quiet names, the last to get a place
 for(const m of UNDER)list.push({id:'u:'+m.id,text:m.name,style:'quiet',tier:2,fs:11,at:m});
 return list;
}
/** Label size at step k: chips and names grow with k (a little less on the smallest maps, to fit); a field name is already big. */
const sizeOf=(s:Spec,k:number)=>s.style==='field'?Math.max(s.fs,s.fs===22?16*k:13*k):s.fs*(k<=1.5?k:k*.85);
const boxOf=(s:Spec,text:string,k:number)=>{const fs=sizeOf(s,k),chip=s.style==='chip'||s.style==='station'||s.style==='market',rows=s.style==='quiet'?twoLines(text,QUIET_LINE):[text],tw=Math.max(...rows.map(t=>mapTextWidth(t,fs)))+(s.glyph?fs*1.25:0);
 const w=round(chip?tw+CHIP_PAD*2*k:tw+INK_PAD*2),h=round(chip?fs*1.83:fs*1.08*rows.length);return s.rot?{w:h,h:w,fs}:{w,h,fs};};

/** Rail samples the labels keep off (every other 2 m row) and the track's drawn half width. */
/** The tunnel under Summit Isle is not a line on the ground: a label may sit over it (the comic map draws it dotted). */
export const railRowInTunnel=(i:number)=>inTunnelS(i*TRACK.length/TRACK.n);
const RAIL:Pt[]=(()=>{const out:Pt[]=[];for(let i=0;i<TRACK.n;i+=2)if(!railRowInTunnel(i))out.push({x:TRACK.x[i],z:TRACK.z[i]});return out;})(),RAIL_HALF=3.4;
const ZIP:Pt[]=Array.from({length:40},(_,i)=>({x:ZIP_MAP.from.x+(ZIP_MAP.to.x-ZIP_MAP.from.x)*i/39,z:ZIP_MAP.from.z+(ZIP_MAP.to.z-ZIP_MAP.from.z)*i/39}));
const lineHits=(b:Rect,pts:readonly Pt[],half:number)=>{let n=0;for(const p of pts)if(p.x>b.x0-half&&p.x<b.x1+half&&p.z>b.z0-half&&p.z<b.z1+half)n++;return n;};
/** Landmarks the comic map draws as small icons (not tappable): labels and marks keep off them. */
export const COMIC_LANDMARKS:readonly (Pt&{id:string;r:number})[]=[
 {id:'lighthouse',x:EAST_PIER.cx,z:EAST_PIER.cz-2,r:9},{id:'peak',x:SUMMIT_PITCH.x+2,z:SUMMIT_PITCH.z-34,r:9},{id:'cafe',x:CAFE_MAP.x,z:CAFE_MAP.z-1,r:8},{id:'ferry',x:248,z:198,r:10},{id:'farm',x:FARM.barn.x,z:FARM.barn.z,r:8}];

const cache=new Map<string,MapLayout>();
export function layoutMap(options:MapLayoutOptions={}):MapLayout{
 const k=options.k??1,names=options.names??CLASSIC_MAP_NAMES,comic=!!options.comic,key=JSON.stringify([k,names,comic]);const hit=cache.get(key);if(hit)return hit;
 const pk=Math.min(1.3,1+(k-1)*.3),R=markR(k),gap=2,dotR=round((comic?9.5:6)*pk),stationR=round((comic?9.5:8)*pk);
 const src=mapPinSources();
 const pinsIn:MapPin[]=[...src.vending.map(m=>({id:m.id,kind:'v' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0})),...src.gasha.map(m=>({id:m.id,kind:'g' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0})),
  ...FISH_SPOTS.map(m=>({id:m.id,kind:'f' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0})),...src.jobs.map(m=>({id:m.id,kind:'j' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0}))];
 // the quiet marks stay at their places out at sea: the other marks and the labels work round them
 const under:MapPin[]=UNDER.map(m=>({id:m.id,kind:'u' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:round(R*QUIET_R),pad:0}));
 const list=specs(names,comic),F=MAP_FRAME;
 // tap targets and drawn landmarks: nothing sits on them
 const dots:(Circle&{of:string})[]=[...MAP_PLACES.map(p=>({x:p.point.x,z:p.point.z,r:dotR,of:p.id})),...(SURF?[{x:SURF.x,z:SURF.z,r:dotR,of:'surf'}]:[]),...STATION_PINS.map(s=>({x:s.x,z:s.z,r:stationR,of:'station-'+s.id})),{x:MARKET_STAND.x,z:MARKET_STAND.z,r:6*pk,of:'market'},
  {x:ZIP_MAP.from.x,z:ZIP_MAP.from.z,r:7.5*pk,of:'zipline-start'},...under.map(e=>({x:e.x,z:e.z,r:e.r,of:'u:'+e.id})),/* the Current's name, along its line */...[-28,0,28].map(d=>({x:RING_NAME.x+Math.cos(RING_NAME.turn*Math.PI/180)*d*k,z:RING_NAME.z+Math.sin(RING_NAME.turn*Math.PI/180)*d*k,r:9*k,of:'current'})),...(comic?COMIC_LANDMARKS.map(l=>({x:l.x,z:l.z,r:l.r,of:'landmark-'+l.id})):[])];
 const fixed=list.filter(s=>s.fixed).map(s=>{const b=boxOf(s,s.text,k);return rectOf(s.at.x,s.at.z,b.w,b.h);});
 let pins:MapPin[]=[],labels:MapLabel[]=[];const evict:Rect[]=[];
 for(let round_=0;round_<5;round_++){
  pins=declutter(pinsIn,dots,[...fixed,...evict],gap);labels=[];let moved=false;
  const placed:{rect:Rect;tier:number}[]=[],/** the lines from chips to their signs */ties:Pt[]=[];
  const score=(s:Spec,b:Rect)=>{let hard=0,soft=0,line=0;
   if(b.x0<F.x0+4||b.x1>F.x1-4||b.z0<F.z0+4||b.z1>F.z1-4)hard+=5;
   for(const p of placed)if(rectsTouch(b,p.rect,2*k))hard+=10;
   for(const d of dots)if(d.of!==s.id&&circleTouchesRect(d,d.r+1.5,b))hard+=6;else if(d.of===s.id&&s.anchor&&circleTouchesRect(d,d.r,b))soft++;/* nor over its own sign */
   hard+=lineHits(b,RAIL,RAIL_HALF+(k-1)*2.5);if(s.id!=='zipline')hard+=lineHits(b,ZIP,1.5);
   for(const p of pins)if(circleTouchesRect(p,p.r+p.pad+1.5,b))soft++;
   if(!s.anchor&&lineHits(b,ties,1.5))soft++;
   /* the line from a name to its sign runs over no other sign, if there is a way */if(s.anchor){const A=s.anchor,bx=(b.x0+b.x1)/2-A.x,bz=(b.z0+b.z1)/2-A.z,over=(q:Circle)=>{const t=Math.max(0,Math.min(1,((q.x-A.x)*bx+(q.z-A.z)*bz)/(bx*bx+bz*bz||1)));return Math.hypot(A.x+bx*t-q.x,A.z+bz*t-q.z)<q.r;};
    for(const d of dots)if(d.of!==s.id&&over(d))line+=2;for(const p of pins)if(over(p))line++;}
   return {hard,soft,line};};
  for(const tier of [0,1,2] as const)for(const pass of ['fixed','free'] as const)for(const s of list){if(s.tier!==tier||(pass==='fixed')!==!!s.fixed)continue;
   let best:{x:number;z:number;w:number;h:number;fs:number;text:string;hard:number;soft:number;line:number}|null=null;
   const texts=s.short&&k>=1.5&&s.id!=='market'?[s.short,s.text]:s.short?[s.text,s.short]:[s.text];
   for(const text of texts){const b=boxOf(s,text,k);let cands:Pt[];
    if(s.anchor){const D=19*pk+b.h/2,sx=b.w/2+12*pk,A=s.anchor,ring:Pt[]=[{x:0,z:D},{x:0,z:-D},{x:sx,z:0},{x:-sx,z:0},{x:b.w/2+4,z:D*.85},{x:-b.w/2-4,z:D*.85},{x:b.w/2+4,z:-D*.85},{x:-b.w/2-4,z:-D*.85},{x:0,z:D*1.5},{x:0,z:-D*1.5},{x:sx*1.3,z:D*.5},{x:-sx*1.3,z:D*.5},{x:sx*1.3,z:-D*.5},{x:-sx*1.3,z:-D*.5},{x:0,z:D*2.1},{x:0,z:-D*2.1},{x:sx*1.2,z:D*1.4},{x:-sx*1.2,z:D*1.4},{x:sx*1.2,z:-D*1.4},{x:-sx*1.2,z:-D*1.4},{x:sx*1.8,z:0},{x:-sx*1.8,z:0}];
     cands=[...(s.first?[{x:s.first[0]*pk,z:s.first[1]*pk}]:[]),...ring].map(o=>({x:A.x+o.x,z:A.z+o.z}));}
    else if(s.style==='quiet'){const u=s.at,o=R*QUIET_R+3,v=o+b.h/2,q=o+b.w/2;cands=[[0,v],[0,-v],[q,0],[-q,0],[-b.w*.3,v],[b.w*.3,v],[-b.w*.3,-v],[b.w*.3,-v]].map(([x,z])=>({x:u.x+x,z:u.z+z}));}
    else cands=[s.at,...(s.fixed?[]:(s.alts??[]).map(([dx,dz])=>({x:s.at.x+dx,z:s.at.z+dz})))];
    for(const c of cands){const sc=s.fixed?{hard:0,soft:0,line:0}:score(s,rectOf(c.x,c.z,b.w,b.h));if(!best||(sc.hard-best.hard||sc.soft-best.soft||sc.line-best.line)<0)best={x:c.x,z:c.z,...b,text,...sc};if(best.hard+best.soft+best.line===0)break;}
    if(best&&best.hard+best.soft===0)break;}
   if(!best)continue;const clean=best.hard===0&&best.soft===0,rect=rectOf(best.x,best.z,best.w,best.h);
   // a minor place needs a free spot; a tap target or major place with only marks in its way moves the marks
   const hidden=s.tier===2?!clean||(s.style==='street'&&k>=2)/* street names are the smallest: left out on the smallest maps */:best.hard>0&&!s.fixed&&s.tier===1;
   if(!hidden&&!s.fixed&&best.soft>0&&!evict.some(e=>e.x0===rect.x0&&e.z0===rect.z0&&e.x1===rect.x1&&e.z1===rect.z1)){evict.push(rect);moved=true;}
   if(!hidden){placed.push({rect,tier:s.tier});if(s.anchor)for(let i=0;i<=24;i++)ties.push({x:s.anchor.x+(best.x-s.anchor.x)*i/24,z:s.anchor.z+(best.z-s.anchor.z)*i/24});}
   labels.push({id:s.id,text:best.text,style:s.style,tier:s.tier,x:round(best.x),z:round(best.z),w:best.w,h:best.h,fs:round(best.fs),rot:s.rot,anchor:s.anchor,hidden,...s.short&&best.text!==s.short?{less:{text:s.short,w:boxOf(s,s.short,k).w}}:{}});}
  if(!moved)break;
 }
 // the smallest maps: a mark still on a label or a tap target after all that is left out rather than drawn on top
 {const rects=labels.filter(l=>!l.hidden).map(l=>rectOf(l.x,l.z,l.w,l.h));
  const solid=dots.filter(d=>!d.of.startsWith('u:'));
  const bad=(p:MapPin,m:Circle)=>Math.hypot(m.x-p.ox,m.z-p.oz)>64||rects.some(b=>circleTouchesRect(m,p.r,b))||[...solid,...under].some(d=>Math.hypot(m.x-d.x,m.z-d.z)<p.r+d.r-.05);
  // Dec 28 2026: a mark wedged between two signs takes the nearest free spot (two jobs were missing on small phones) before it is left out
  pins.forEach((p,i)=>{if(!bad(p,p))return;
   for(let R=3;R<=40;R+=3)for(let a=0;a<24;a++){const t=a*Math.PI/12,m={x:round(p.ox+Math.sin(t)*R),z:round(p.oz+Math.cos(t)*R),r:p.r};
    if(!bad(p,m)&&!pins.some((o,q)=>q!==i&&!o.hidden&&Math.hypot(m.x-o.x,m.z-o.z)<p.r+o.r+gap)){pins[i]={...p,x:m.x,z:m.z};return;}}
   pins[i]={...p,hidden:true};});
  pins=[...pins,...under];}
 const out:MapLayout={k,pins,labels,byId:Object.fromEntries(labels.map(l=>[l.id,l])),pinAt:Object.fromEntries(pins.map(p=>[p.kind+':'+p.id,p])),dotR,stationR,dots};
 cache.set(key,out);return out;
}

/** The names as a window shows them. One that its edge would cut or a button would cover steps in beside its sign; where there is no room, or its sign is out of sight, it is left out until the map
 *  is moved (the sea's side does the same, lib/under/seaChart.ts). Worked out when the map has come to rest, never while it moves. */
export function labelsIn(L:MapLayout,v:MapWindow,/** further marks the names keep off: the sand castles */more:readonly Circle[]=[]):MapLabel[]{
 const out:MapLabel[]=[],late:MapLabel[]=[],taken:Rect[]=[],at=(l:MapLabel,x=l.x,z=l.z)=>rectOf(x,z,l.w,l.h);
 const free=(r:Rect)=>r.x0>=v.x0-.01&&r.x1<=v.x1+.01&&r.z0>=v.z0-.01&&r.z1<=v.z1+.01&&!v.holes.some(h=>rectsTouch(r,h,0));
 for(const l of L.labels)if(!l.hidden){const r=at(l);if(!rectsTouch(r,v,0))continue;if(free(r)){out.push(l);taken.push(r);}else late.push(l);}
 const into=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
 const step=(l:MapLabel):Pt|undefined=>{const own=l.style==='quiet'?L.pinAt[l.id]:l.anchor,X=(x:number)=>into(x,v.x0+l.w/2,v.x1-l.w/2),Z=(z:number)=>into(z,v.z0+l.h/2,v.z1-l.h/2);
  if(own&&(own.x<v.x0||own.x>v.x1||own.z<v.z0||own.z>v.z1))return;
  const spots:Pt[]=[{x:X(l.x),z:Z(l.z)}],r=(l.style==='quiet'?L.pinAt[l.id].r:L.dotR)+4;
  if(own){const dx=l.w/2+r,dz=l.h/2+r;/* beside its sign, then a little further off at the end of its line */for(const f of l.style==='quiet'?[1]:[1,1.7,2.5])for(const [x,z] of [[0,1],[0,-1],[1,0],[-1,0],[.6,1],[-.6,1],[.6,-1],[-.6,-1]])spots.push({x:X(own.x+x*dx*(z?1:f)),z:Z(own.z+z*dz*f)});}
  else for(const h of v.holes){const [a]=spots;if(rectsTouch(at(l,a.x,a.z),h,0))spots.push({x:X(h.x0-l.w/2-1),z:a.z},{x:X(h.x1+l.w/2+1),z:a.z},{x:a.x,z:Z(h.z0-l.h/2-1)},{x:a.x,z:Z(h.z1+l.h/2+1)});}
  return spots.find(c=>{const b=at(l,c.x,c.z);return free(b)&&(own||Math.abs(c.x-l.x)<=l.w/2&&Math.abs(c.z-l.z)<=l.h/2+r)&&!taken.some(t=>rectsTouch(b,t,2))&&!L.pins.some(p=>!p.hidden&&circleTouchesRect(p,p.r+1,b))&&!L.dots.some(d=>circleTouchesRect(d,d.of===l.id?d.r-1:d.r+1,b))&&!more.some(c=>circleTouchesRect(c,c.r,b))&&!lineHits(b,RAIL,2.1);});};
 for(const l of late)for(const q of l.less?[l,{...l,...l.less}]:[l]){const c=step(q);if(c){out.push({...q,x:round(c.x),z:round(c.z)});taken.push(at(q,c.x,c.z));break;}}
 return out;
}

/** What the buttons should not cover when the map opens (mapSheet.ts clearOf): left, top, right, bottom in metres, and how much it matters: every sign, and half as much every name. */
export const signBoxes=(L:MapLayout):number[][]=>[...[...L.pins.filter(p=>!p.hidden),...L.dots].map(c=>[c.x-c.r,c.z-c.r,c.x+c.r,c.z+c.r,'kind' in c&&c.kind==='u'?80/* few, and the first look has to say that there is something down there */:50]),...L.labels.filter(l=>!l.hidden).map(l=>[l.x-l.w/2,l.z-l.h/2,l.x+l.w/2,l.z+l.h/2,l.style==='field'?60:25])];

/** The quiet marks with their names, metres: of these the first picture is to show one. A name may stand on any side of its mark that is free (labelsIn puts it there), so each mark comes with up to five boxes. */
export const quietBoxes=(L:MapLayout):number[][]=>L.labels.filter(l=>l.style==='quiet'&&!l.hidden).flatMap(l=>{const p=L.pinAt[l.id],r=p.r+4;
 return[[l.x,l.z],...[[0,1],[0,-1],[1,0],[-1,0]].map(([x,z])=>[p.x+x*(l.w/2+r),p.z+z*(l.h/2+r)])].filter(([x,z],i)=>{const b=rectOf(x,z,l.w,l.h);return!i||!L.labels.some(o=>o!==l&&!o.hidden&&rectsTouch(b,rectOf(o.x,o.z,o.w,o.h),2))&&![...L.pins.filter(o=>!o.hidden),...L.dots].some(c=>circleTouchesRect(c,c.r+1,b))&&!lineHits(b,RAIL,2.1);})
  .map(([x,z])=>[Math.min(p.x-p.r,x-l.w/2),Math.min(p.z-p.r,z-l.h/2),Math.max(p.x+p.r,x+l.w/2),Math.max(p.z+p.r,z+l.h/2)]);});

/** What is still wrong with a layout (tests/map-layout.cjs expects none): labels on labels, marks on labels, labels on the rail,
 *  the frame or a tap target, marks on marks, two labels for one place, two places with one name. */
export function mapLayoutIssues(L:MapLayout):string[]{
 const out:string[]=[],shown=L.labels.filter(l=>!l.hidden),rects=shown.map(l=>rectOf(l.x,l.z,l.w,l.h)),F=MAP_FRAME;
 for(let i=0;i<shown.length;i++){const a=rects[i];
  for(let j=i+1;j<shown.length;j++)if(rectsTouch(a,rects[j],0))out.push(`labels overlap: ${shown[i].id} / ${shown[j].id}`);
  for(const p of L.pins)if(!p.hidden&&circleTouchesRect(p,p.r,a))out.push(`mark on a label: ${p.kind}:${p.id} on ${shown[i].id}`);
  if(lineHits(a,RAIL,2.1))out.push(`label on the rail line: ${shown[i].id}`);
  if(a.x0<F.x0||a.x1>F.x1||a.z0<F.z0||a.z1>F.z1)out.push(`label outside the map: ${shown[i].id}`);
  for(const s of STATION_PINS)if(shown[i].id!=='station-'+s.id&&circleTouchesRect(s,L.stationR,a))out.push(`label on a station pin: ${shown[i].id} on ${s.id}`);
  for(const p of MAP_PLACES)if(shown[i].id!==p.id&&circleTouchesRect(p.point,L.dotR,a))out.push(`label on a place pin: ${shown[i].id} on ${p.id}`);}
 for(let i=0;i<L.pins.length;i++)for(let j=i+1;j<L.pins.length;j++){const a=L.pins[i],b=L.pins[j];if(!a.hidden&&!b.hidden&&Math.hypot(a.x-b.x,a.z-b.z)<a.r+b.r-.05)out.push(`marks overlap: ${a.kind}:${a.id} / ${b.kind}:${b.id}`);}
 const ids=new Set<string>(),texts=new Set<string>();
 for(const l of L.labels){if(ids.has(l.id))out.push(`two labels for one place: ${l.id}`);ids.add(l.id);}
 for(const l of shown){const t=l.text.toUpperCase();if(texts.has(t))out.push(`one name drawn twice: ${t}`);texts.add(t);}
 for(const l of L.labels)if(l.tier===0&&l.hidden)out.push(`a tap target lost its label: ${l.id}`);
 return out;
}
