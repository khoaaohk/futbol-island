/**
 * The travel map's labels and marks, laid out once (map restyle, Nov 28 2026; owner shot OURS-309: "CORAL CAY" twice, "SUMMIT ISLE"
 * twice, "WEST BEACH" twice, "OPE" under a pin, NORTH over a V, STADIUM PARK struck through by the rail, V / J / gashapon piles).
 *
 * ONE source of truth: MAP LABELS are the `specs()` list below (one entry per place; a station whose name another place already
 * carries keeps its pin and its accessible name but draws no second chip), MAP MARKS are the V / gashapon / F / E / J sources.
 * `layoutMap()` is pure (world units, no DOM), so tests/map-layout.cjs runs it in Node:
 *  1. marks that would touch are fanned out into a tidy ring round their shared centre (two = side by side), clear of the
 *     tap targets and the field names;
 *  2. labels are placed in priority order (tap targets, major places, minor places), each trying its own candidate spots; a spot is
 *     free when it touches no other label, no mark, no tap target, not the rail line and not the map's edge. A minor label with no
 *     free spot is hidden; a tap target or major place that only meets marks moves those marks out of its way.
 * `k` is the label size step (labels are drawn in world units; on a short screen the whole island is fitted in, so the labels grow
 * and the minor ones drop out): see mapLabelScale. The "You" dot moves, so it is not part of this pass (the name layer is drawn
 * above it, as before).
 */
import {VENUES,ARCADE_DOOR,COACHES_DOOR} from './venues';
import {MUSEUM_DOOR} from '../museum/museumDoors';
import {SHOP_DOOR} from '../shop/shopDoors';
import {CORAL_CAY_ARRIVAL,HOSTEL,FARM,BEACH_COURT,CAY_SHORE} from './coralCay';
import {CAFE_MAP} from './seasideCafe';
import {SUMMIT_CENTER,SUMMIT_PITCH,SUMMIT_SHORE} from './summitIsle';
import {STADIUM2,STADIUM,STADIUM_OLD,STADIUM_ARRIVAL,STADIUM_PLAZA,PLAZA_ROAD,PLAZA_AXIS_Z,PARK_POND,PLAZA_LABEL} from './westParkLayout';
const S2M=(globalThis as {__fiStadium2Land?:import('./stadium2Gate').S2Land|null}).__fiStadium2Land||null;
import {EAST_PIER} from './eastPier';
import {TRACK,TRAIN_STATIONS,trackAt,inTunnelS} from './trainTrack';
import {ZIP_MAP} from './zipline';
import {FISH_SPOTS,MARKET_STAND} from './fishing/fishSpots';
import {DIVE_SPOTS} from './water/diveSpots';
import {JOBS} from './jobs/jobCatalog';
import {VENDING_MACHINES} from './vendingCatalog';
import {islandGashaponMachines} from '../gashapon/machines';
import {placeJobMarkers,placeGashaponMarkers} from './mapMarkers';
import {FLIGHT_BOUNDS} from './simulation';

type Pt={x:number;z:number};
export type MapPinKind='v'|'g'|'f'|'e'|'j';
export type MapPin={id:string;kind:MapPinKind;x:number;z:number;/** where the thing really stands */ox:number;oz:number;r:number;/** extra clearance (an E mark's jetpack badge) */pad:number;
 /** no room at this size (only on the smallest maps, where the whole island is fitted into a short screen): not drawn */hidden?:boolean};
export type MapLabelStyle='chip'|'station'|'market'|'field'|'ink'|'sand'|'dark'|'street';
export type MapLabel={id:string;text:string;style:MapLabelStyle;/** 0 tap target, 1 major place, 2 minor place */tier:0|1|2;
 /** centre of its box, the box, the font size (world units) */x:number;z:number;w:number;h:number;fs:number;
 /** drawn turned a quarter (reads bottom to top): w / h are already the turned box */rot?:boolean;
 /** the pin a leader line runs from */anchor?:Pt;hidden:boolean};
export type MapNames={northBeach:string;northBeachEast?:string;westBeach:string;park:string;plaza:string;jetty:string;cove?:string;streets?:readonly {name:string;x:number;z:number}[]};
export const CLASSIC_MAP_NAMES:MapNames={northBeach:'NORTH BEACH',westBeach:'WEST BEACH',park:'STADIUM PARK',plaza:PLAZA_LABEL,jetty:'EAST JETTY'};
export type MapLayoutOptions={k?:number;names?:MapNames;/** comic look: the tap targets wear round landmark badges and the drawn landmarks keep clear */comic?:boolean};
export type MapLayout={k:number;pins:MapPin[];labels:MapLabel[];byId:Record<string,MapLabel>;pinAt:Record<string,MapPin>;dotR:number;stationR:number};

/** The map's drawn rectangle (IslandTravelMap: flight bounds plus the 8-unit rim, east edge at the last land / dive pin). */
export const MAP_FRAME=(()=>{const b=FLIGHT_BOUNDS,x0=b.minX-8,z0=b.minZ-8,east=Math.min(b.maxX+8,Math.max(Math.max(...CAY_SHORE.map(p=>p.x),...SUMMIT_SHORE.map(p=>p.x))+24,Math.max(...DIVE_SPOTS.map(d=>d.surface.x))+22));
 return {x0,z0,x1:east,z1:b.maxZ+8};})();
/** Label size step for a frame: labels are world-sized, so a map drawn small gets bigger labels (and fewer of them). `scale` = px per
 *  world unit (IslandTravelMap). Steps, not a continuous value, so the layout is computed a handful of times at most. */
export function mapLabelScale(scale:number):number{if(!(scale>0))return 1;const want=1/scale;return want<=1.04?1:want<=1.25?1.2:want<=1.6?1.5:want<=2.1?2:2.5;}
/** px per world unit for a frame of w x h (the same rule IslandTravelMap uses: cover, or contain under MAP_FIT_QUERY). */
export function mapFrameScale(w:number,h:number,fit:boolean):number{const F=MAP_FRAME,mw=FLIGHT_BOUNDS.maxX-FLIGHT_BOUNDS.minX+16,mh=F.z1-F.z0;return fit?Math.min(w/Math.min(mw,F.x1-F.x0),h/mh):Math.max(w/mw,h/mh);}

/** Each station pin sits on the platform side, 7 m off the line (TrainMapMarks TRAIN_PINS: the same rule). */
export const STATION_PINS=TRAIN_STATIONS.map(st=>{const c=trackAt(st.s),nx=c.tz*st.side,nz=-c.tx*st.side;return {id:st.id,name:st.name,x:c.x+nx*7,z:c.z+nz*7,nx,nz};});
const MUSEUM_POINT={x:MUSEUM_DOOR.x,z:MUSEUM_DOOR.front},SHOP_POINT={x:SHOP_DOOR.x,z:SHOP_DOOR.front};
/** The six tappable places (IslandOverview's destinations), their label and a short form for a crowded map. */
export const MAP_PLACES=[{id:'square',label:'ARCADE',point:ARCADE_DOOR,first:[0,30]},{id:'coaches',label:'COACHES',point:COACHES_DOOR,first:[29,3]},{id:'cay',label:'CORAL CAY',point:CORAL_CAY_ARRIVAL,first:[0,-32]},
 {id:'museum',label:'MUSEUM',point:MUSEUM_POINT,first:[0,-28]},{id:'shop',label:'KIT SHOP',point:SHOP_POINT,first:[0,-26]},{id:'stadium',label:'MLS GO STADIUM',short:'STADIUM',point:STADIUM_ARRIVAL,first:[0,30]}] as const;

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
type Spec={id:string;text:string;short?:string;style:MapLabelStyle;tier:0|1|2;fs:number;/** nominal centre */at:Pt;/** other centres to try, as offsets from `at` (world units, before k) */alts?:readonly (readonly [number,number])[];
 /** a chip on a leader line from this pin: candidates ring the pin */anchor?:Pt;/** the shipped spot, tried first (offset from the pin, scaled with the marks) */first?:readonly [number,number];rot?:boolean;fixed?:boolean;glyph?:boolean};
const CHIP_PAD=7,INK_PAD=2.5;
function specs(names:MapNames,comic:boolean):Spec[]{
 const P=EAST_PIER,list:Spec[]=[];
 // tier 0: what a tap travels to
 for(const v of VENUES)list.push({id:'venue-'+v.id,text:v.id,style:'field',tier:0,fs:22,at:{x:v.x,z:v.z-3.5},fixed:true});
 list.push({id:'summit-pitch',text:'OPEN',style:'field',tier:0,fs:16,at:{x:SUMMIT_PITCH.x,z:SUMMIT_PITCH.z},fixed:true});
 for(const p of MAP_PLACES)list.push({id:p.id,text:p.label,short:'short' in p?p.short:undefined,style:'chip',tier:0,fs:12,at:p.point,anchor:p.point,first:p.first});
 // tier 1: the big places
 list.push({id:'summit',text:'SUMMIT ISLE',style:'ink',tier:1,fs:13,at:{x:SUMMIT_CENTER.x-92,z:SUMMIT_CENTER.z+44},alts:[[92,54],[150,20],[92,-112],[20,-20],[60,100],[40,-150]]});
 list.push({id:'market',text:'ROSA’S MARKET',short:'MARKET',style:'market',tier:1,fs:11,at:MARKET_STAND,anchor:MARKET_STAND,first:[-75,0]});
 list.push({id:'cafe',text:CAFE_MAP.label,short:'CAFÉ',style:'chip',tier:1,fs:10,at:{x:CAFE_MAP.labelX,z:CAFE_MAP.labelZ},alts:[[0,8],[14,0],[14,10],[-14,6],[0,-34],[20,-34],[30,14],[0,18],[-30,16],[-40,4],[-20,-36],[0,-46],[-36,-30],[-50,14],[-24,24],[10,26]]});
 list.push({id:'north-beach',text:names.northBeach,style:'sand',tier:1,fs:11,at:{x:names.northBeachEast?-20:80,z:-218},alts:[[0,-5],[30,0],[-30,0],[60,0],[-60,0],[30,-5],[-30,-5],[90,0],[-90,-5],[-90,0],[-120,0],[-120,-5],[-150,0],[-150,-4],[-180,0],[-180,-3],[-60,-5],[0,-8],[-45,-7],[-75,-6],[-105,-4]]});
 list.push({id:'west-beach',text:names.westBeach,style:'sand',tier:1,fs:comic?10:11,rot:true,at:{x:(S2M?-90.5/* lag_stadium2: the coast moved ~90.5 m west (stadium2Land.ts) */:0)+(comic?-322.5:-317),z:STADIUM_OLD.z},alts:[[0,60],[0,-70],[-3,0],[-3,60],[-3,-70],[0,100],[0,-110],[-3,100]]});
 list.push({id:'park',text:names.park,style:comic?'ink':'dark',tier:1,fs:11,at:{x:PARK_POND.x,z:PARK_POND.z+PARK_POND.rz+10},alts:[[0,-PARK_POND.rz-10],[0,-2*PARK_POND.rz-20],[-40,-2*PARK_POND.rz-20],[46,-PARK_POND.rz-40],[0,-10],[60,-PARK_POND.rz-10]]});
 list.push({id:'jetty',text:names.jetty,style:'ink',tier:1,fs:11,at:{x:(P.wallX+P.cx)/2,z:P.z-P.flankHalf-7},alts:[[0,22],[20,22],[-10,0],[30,0],[40,22]]});
 list.push({id:'beach-soccer',text:'BEACH SOCCER',style:'ink',tier:1,fs:11,at:{x:BEACH_COURT.x,z:BEACH_COURT.z-BEACH_COURT.width/2-10},alts:[[0,BEACH_COURT.width+20],[0,-8],[20,0],[-20,0],[0,BEACH_COURT.width/2+10]]});
 // stations: tap targets, but a chip only when no other place already says the same name (the pin stays either way)
 const taken=new Set(list.map(l=>l.text.toUpperCase()));
 for(const s of STATION_PINS){/* stadium-fix8 (lag_stadium2): the West station moved to the stadium's West Gate and the beach beside it is labelled on its own (comic: Golden Goal Beach): its chip says WEST, as the NORTH and SOUTH stations' chips do, not a second beach name */const text=S2M&&s.id==='west'?'WEST':s.name.toUpperCase();if(taken.has(text))continue;list.push({id:'station-'+s.id,text,style:'station',tier:0,fs:10,at:s,anchor:s,first:S2M&&s.id==='west'?[-s.nx*20,-s.nz*20]/* stadium-fix8: its platform side is the new bowl (the chip sat on the stands): the beach side */:[s.nx*15,s.nz*15],glyph:comic});}
 // stadium-shuttle (lag_stadium2): the Stadium Shuttle's three stops (tier 2) and the line's own name as its key, beside the green line
 if(S2M)for(const p of [...S2M.SHUTTLE_MAP.pins,{id:'line',name:S2M.SHUTTLE_NAME,x:-82,z:-128}])if(!taken.has(p.name.toUpperCase())&&!list.some(l=>l.text===p.name.toUpperCase())/* rail-stops: an Island Line halt of the same name already has the place's ONE chip (train + shuttle) *//* stadium-fix8: the Kick-about Sands stop sits on the beach labelled KICK-ABOUT SANDS: one label (the pin stays) */)list.push({id:'shuttle-'+p.id,text:p.id==='stadium'?'STADIUM STATION'/* stadium-fix8: the travel menu's name; plain STADIUM repeated the bowl's short label on small maps */:p.name.toUpperCase(),style:p.id==='line'?'ink':'station',tier:2,fs:p.id==='line'?9:10/* stadium-fix8: readable on every map size (map-layout's 8.9 px floor) */,at:p.id==='line'?p:{x:p.x-16,z:p.z},anchor:p.id==='line'?undefined:p,alts:[[0,-10],[0,10],[-10,0],[-20,-8],[-20,8]]});
 // tier 2: small places, shown where there is room
 list.push({id:'plaza',text:names.plaza,style:'sand',tier:2,fs:10,at:{x:STADIUM2?STADIUM_PLAZA.maxX-12/* stadium-fix7: east of the shuttle corridor (its Stadium stop pin and label sat on the centre) */:(STADIUM_PLAZA.minX+STADIUM_PLAZA.maxX)/2,z:PLAZA_AXIS_Z/* stadium-plaza: the plaza's own centre line */},alts:[[0,-12],[0,12],[18,0],[-18,0],[18,12],[18,-12]]});
 list.push({id:'hostel',text:'HOSTEL',style:'ink',tier:2,fs:11,at:{x:HOSTEL.x,z:HOSTEL.z-HOSTEL.d/2-10},alts:[[0,HOSTEL.d+20],[-30,10],[-34,0],[0,-8],[-30,22]]});
 list.push({id:'farm',text:'FARM',style:'ink',tier:2,fs:11,at:{x:(FARM.crops.x0+FARM.crops.x1)/2+12,z:-112},alts:[[0,-10],[12,0],[12,-10],[-14,0],[0,10],[-24,-10],[26,0],[26,-10],[26,8],[-30,8],[0,-16],[20,-16],[-20,14],[10,14]]});
 list.push({id:'zipline',text:'ZIPLINE',style:'ink',tier:2,fs:10,at:{x:ZIP_MAP.from.x-36,z:ZIP_MAP.from.z-15},alts:[[70,0],[0,30],[70,30],[-10,-14],[80,-14],[-20,40]]});
 if(names.northBeachEast)list.push({id:'north-beach-east',text:names.northBeachEast,style:'sand',tier:2,fs:10,at:{x:125,z:-218},alts:[[0,-5],[20,0],[-20,0],[30,-5],[45,0]]});
 if(names.cove)list.push({id:'cove',text:names.cove,style:'sand',tier:2,fs:10,at:{x:CAFE_MAP.x+4,z:CAFE_MAP.z+30},alts:[[0,8],[-20,4],[14,0],[-30,10],[20,10],[0,-52]]});
 for(const s of names.streets??[])list.push({id:'street-'+s.name.toLowerCase().replace(/[^a-z]+/g,'-'),text:s.name.toUpperCase(),style:'street',tier:2,fs:9,at:PLAZA_ROAD&&s.name==='Stadium Road'?{x:(PLAZA_ROAD.minX+PLAZA_ROAD.maxX)/2,z:PLAZA_AXIS_Z}/* stadium-plaza: named on its band, on the entrance axis */:{x:s.x,z:s.z},alts:[[0,-9],[0,9],[0,-18],[0,18],[16,0],[-16,0],[16,-9],[-16,9]]});
 return list;
}
/** Label size at step k: chips and names grow with k (a little less on the smallest maps, to fit); a field name is already big. */
const sizeOf=(s:Spec,k:number)=>s.style==='field'?Math.max(s.fs,13*k):s.fs*(k<=1.5?k:k*.85);
const boxOf=(s:Spec,text:string,k:number)=>{const fs=sizeOf(s,k),chip=s.style==='chip'||s.style==='station'||s.style==='market',tw=mapTextWidth(text,fs)+(s.glyph?fs*1.25:0);
 const w=round(chip?tw+CHIP_PAD*2*k:tw+INK_PAD*2),h=round(chip?fs*1.83:fs*1.08);return s.rot?{w:h,h:w,fs}:{w,h,fs};};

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
 const pk=Math.min(1.3,1+(k-1)*.3),R=round(9.5*pk),gap=2,dotR=round((comic?9.5:6)*pk),stationR=round((comic?9.5:8)*pk);
 const src=mapPinSources();
 const pinsIn:MapPin[]=[...src.vending.map(m=>({id:m.id,kind:'v' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0})),...src.gasha.map(m=>({id:m.id,kind:'g' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0})),
  ...FISH_SPOTS.map(m=>({id:m.id,kind:'f' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0})),...src.jobs.map(m=>({id:m.id,kind:'j' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:0}))];
 // the E marks stay on their reefs (out at sea, where the buoy is): the other marks and the labels work round them
 const reefs:MapPin[]=DIVE_SPOTS.map(m=>({id:m.id,kind:'e' as const,x:m.x,z:m.z,ox:m.x,oz:m.z,r:R,pad:4*pk}));
 const list=specs(names,comic),F=MAP_FRAME;
 // tap targets and drawn landmarks: nothing sits on them
 const dots:(Circle&{of:string})[]=[...MAP_PLACES.map(p=>({x:p.point.x,z:p.point.z,r:dotR,of:p.id})),...STATION_PINS.map(s=>({x:s.x,z:s.z,r:stationR,of:'station-'+s.id})),{x:MARKET_STAND.x,z:MARKET_STAND.z,r:6*pk,of:'market'},
  {x:ZIP_MAP.from.x,z:ZIP_MAP.from.z,r:7.5*pk,of:'zipline-start'},...reefs.map(e=>({x:e.x,z:e.z,r:e.r+e.pad,of:'e:'+e.id})),...(comic?COMIC_LANDMARKS.map(l=>({x:l.x,z:l.z,r:l.r,of:'landmark-'+l.id})):[])];
 const fixed=list.filter(s=>s.fixed).map(s=>{const b=boxOf(s,s.text,k);return rectOf(s.at.x,s.at.z,b.w,b.h);});
 let pins:MapPin[]=[],labels:MapLabel[]=[];const evict:Rect[]=[];
 for(let round_=0;round_<5;round_++){
  pins=declutter(pinsIn,dots,[...fixed,...evict],gap);labels=[];let moved=false;
  const placed:{rect:Rect;tier:number}[]=[];
  const score=(s:Spec,b:Rect)=>{let hard=0,soft=0;
   if(b.x0<F.x0+4||b.x1>F.x1-4||b.z0<F.z0+4||b.z1>F.z1-4)hard+=5;
   for(const p of placed)if(rectsTouch(b,p.rect,2*k))hard+=10;
   for(const d of dots)if(d.of!==s.id&&circleTouchesRect(d,d.r+1.5,b))hard+=6;
   hard+=lineHits(b,RAIL,RAIL_HALF+(k-1)*2.5);if(s.id!=='zipline')hard+=lineHits(b,ZIP,1.5);
   for(const p of pins)if(circleTouchesRect(p,p.r+p.pad+1.5,b))soft++;
   return {hard,soft};};
  for(const tier of [0,1,2] as const)for(const pass of ['fixed','free'] as const)for(const s of list){if(s.tier!==tier||(pass==='fixed')!==!!s.fixed)continue;
   let best:{x:number;z:number;w:number;h:number;fs:number;text:string;hard:number;soft:number}|null=null;
   const texts=s.short&&k>=1.5?[s.short,s.text]:s.short?[s.text,s.short]:[s.text];
   for(const text of texts){const b=boxOf(s,text,k);let cands:Pt[];
    if(s.anchor){const D=19*pk+b.h/2,sx=b.w/2+12*pk,A=s.anchor,ring:Pt[]=[{x:0,z:D},{x:0,z:-D},{x:sx,z:0},{x:-sx,z:0},{x:b.w/2+4,z:D*.85},{x:-b.w/2-4,z:D*.85},{x:b.w/2+4,z:-D*.85},{x:-b.w/2-4,z:-D*.85},{x:0,z:D*1.5},{x:0,z:-D*1.5},{x:sx*1.3,z:D*.5},{x:-sx*1.3,z:D*.5},{x:sx*1.3,z:-D*.5},{x:-sx*1.3,z:-D*.5},{x:0,z:D*2.1},{x:0,z:-D*2.1},{x:sx*1.2,z:D*1.4},{x:-sx*1.2,z:D*1.4},{x:sx*1.2,z:-D*1.4},{x:-sx*1.2,z:-D*1.4},{x:sx*1.8,z:0},{x:-sx*1.8,z:0}];
     cands=[...(s.first?[{x:s.first[0]*pk,z:s.first[1]*pk}]:[]),...ring].map(o=>({x:A.x+o.x,z:A.z+o.z}));}
    else cands=[s.at,...(s.fixed?[]:(s.alts??[]).map(([dx,dz])=>({x:s.at.x+dx,z:s.at.z+dz})))];
    for(const c of cands){const sc=s.fixed?{hard:0,soft:0}:score(s,rectOf(c.x,c.z,b.w,b.h));if(!best||sc.hard<best.hard||(sc.hard===best.hard&&sc.soft<best.soft))best={x:c.x,z:c.z,...b,text,...sc};if(best.hard===0&&best.soft===0)break;}
    if(best&&best.hard===0&&best.soft===0)break;}
   if(!best)continue;const clean=best.hard===0&&best.soft===0,rect=rectOf(best.x,best.z,best.w,best.h);
   // a minor place needs a free spot; a tap target or major place with only marks in its way moves the marks
   const hidden=s.tier===2?!clean||(s.style==='street'&&k>=2)/* street names are the smallest: left out on the smallest maps */:best.hard>0&&!s.fixed&&s.tier===1;
   if(!hidden&&!s.fixed&&best.soft>0&&!evict.some(e=>e.x0===rect.x0&&e.z0===rect.z0&&e.x1===rect.x1&&e.z1===rect.z1)){evict.push(rect);moved=true;}
   if(!hidden)placed.push({rect,tier:s.tier});
   labels.push({id:s.id,text:best.text,style:s.style,tier:s.tier,x:round(best.x),z:round(best.z),w:best.w,h:best.h,fs:round(best.fs),rot:s.rot,anchor:s.anchor,hidden});}
  if(!moved)break;
 }
 // the smallest maps: a mark still on a label or a tap target after all that is left out rather than drawn on top
 {const rects=labels.filter(l=>!l.hidden).map(l=>rectOf(l.x,l.z,l.w,l.h));
  const reefDots=new Set(reefs.map(e=>'e:'+e.id)),solid=dots.filter(d=>!reefDots.has(d.of));
  pins=pins.map(p=>Math.hypot(p.x-p.ox,p.z-p.oz)>64||rects.some(b=>circleTouchesRect(p,p.r,b))||solid.some(d=>Math.hypot(p.x-d.x,p.z-d.z)<p.r+d.r-.05)||reefs.some(e=>Math.hypot(p.x-e.x,p.z-e.z)<p.r+e.r-.05)?{...p,hidden:true}:p);pins=[...pins,...reefs];}
 const out:MapLayout={k,pins,labels,byId:Object.fromEntries(labels.map(l=>[l.id,l])),pinAt:Object.fromEntries(pins.map(p=>[p.kind+':'+p.id,p])),dotR,stationR};
 cache.set(key,out);return out;
}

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
