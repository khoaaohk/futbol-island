import {useContext,useEffect,useRef,useMemo,memo,useState,useSyncExternalStore} from 'react';
import {ARCADE_DOOR,COACHES_DOOR,VENUES,type Format} from '@/lib/town/venues';
import {MUSEUM_DOOR} from '@/lib/museum/museumDoors';
import {SHOP_DOOR} from '@/lib/shop/shopDoors';
/** The History Museum's door on the map (Oct 5 2026, user: "add museum to the map"); the label hangs just below it. */
const MUSEUM_MAP_POINT={x:MUSEUM_DOOR.x,z:MUSEUM_DOOR.front} as const;
/** The Kit Shop's door (Oct 12 2026); its label hangs above it, over the shop's own roof (the 9v9 pitch is below). */
const SHOP_MAP_POINT={x:SHOP_DOOR.x,z:SHOP_DOOR.front} as const;
import {ISLAND_SHORE,SHORE_SAND,INTERIOR_GRASS,INTERIOR_GRASS_COLOR,NORTH_BEACH_UMBRELLAS,NORTH_BEACH_PATHS,onIsland} from '@/lib/town/shoreline';import {cove} from '@/lib/town/shoreHills/gate';
import {surfArea} from '@/lib/surf/islandSwitch';
import {FLIGHT_BOUNDS,HOME_BOUNDS,FLIGHT_WATER_MARGIN} from '@/lib/town/simulation';
import {onLand} from '@/lib/town/landmass';
import {CAFE,CAFE_DECKS,CAFE_GARDEN,CAFE_MAP,CAFE_NAME} from '@/lib/town/seasideCafe';
import {CAY_SHORE,CAY_SAND,CAY_LAWN,CAUSEWAY_PATH,CAUSEWAY_BEACHES,SANDBARS,FARM,HOSTEL,ROUNDABOUT,CAY_HOMES,HOSTEL_PATHS,CAY_PLAZA,BEACH_COURT,COURT_BEACH,CAY_HUTS,CAY_HUT_RADIUS,CORAL_CAY_ARRIVAL} from '@/lib/town/coralCay';
import {VENDING_MACHINES} from '@/lib/town/vendingCatalog';
import {FISH_SPOTS,MARKET_STAND} from '@/lib/town/fishing/fishSpots';
import {reefStore} from '@/lib/town/water/reefDiscovery';
import {BELOW,PAPER,QUIET,QUIET_LINE,quietMark,twoLines,YOU_MARK} from '@/lib/town/mapSheet';
import {JOBS} from '@/lib/town/jobs/jobCatalog';
import {EAST_PIER,JETTY_PATH,PIER_TARGET_SPOTS} from '@/lib/town/eastPier';
import {placeJobMarkers,placeGashaponMarkers,capsuleGlyph,SIGN_FILL} from '@/lib/town/mapMarkers';
import {islandGashaponMachines} from '@/lib/gashapon/machines';
import {STADIUM,STADIUM2,STADIUM_ARRIVAL,STADIUM_GATE,STADIUM_PLAZA,PLAZA_ROAD,PARK_POND,PARK_LAWNS,PARK_GROVES,BOWL_APRON,PLAZA_LABEL,TRAIL_WIDTH,parkPathLines,s2WalkOutlinePoints,pondEdge} from '@/lib/town/westParkLayout';
import {STANDS,standBack,standRect,standSpans} from '@/lib/town/stadiumSeats';
import SummitIsleMap from './SummitIsleMap';
import ZiplineMapMark from './ZiplineMapMark';
import CastleMapMarks from './CastleMapMarks';
import {TrainLineMarks,TrainMapDots} from './TrainMapMarks';
import type {TrainStation} from '@/lib/town/trainTrack';
import {MapLive} from './mapLive';
import type {PositionStore} from '@/lib/town/positionStore';
import FriendMapDots from './FriendMapDots';
import PlayerMapDots from './PlayerMapDots';
import type {FriendDot} from '@/lib/town/friendMarks';
import {castleMarks} from '@/lib/town/castleMarks';
import {labelsIn,layoutMap,CLASSIC_MAP_NAMES,type MapLabel,type MapLayout,type MapWindow} from '@/lib/town/mapLayout';
import {comicOn} from '@/lib/graphics/comicLook';
import {STADIUM_NAME,STADIUM_NAME_CAPS} from '@/lib/stadium/dripfc';
import {ComicMapSea,ComicMapTown,ComicBadge,Disc,PLACE_ICONS,MapIcon,comicMapNames,COMIC_MAP} from './IslandMapComic';
/** lag_stadium2 (stadium-land): the west coast moved ~90.5 m west. */
const WEST_BEACH_LABEL_X=((globalThis as {__fiStadium2Land?:unknown}).__fiStadium2Land?-90.5:0)-312;
// East Jetty (eastPier.ts): the straight stone walkway from the market seawall curling into its spiral, drawn from the same
// centre-line samples movement uses (every 3rd sample, fixed precision: static string built once).
const PIER=EAST_PIER,JETTY_POINTS=JETTY_PATH.filter((p,i)=>p.x>=EAST_PIER.wallX&&(i%3===0||i===JETTY_PATH.length-1)).map(p=>`${Math.round(p.x*100)/100},${Math.round(p.z*100)/100}`).join(' ');
/** SVG point text with fixed precision: the shoreline comes from trig, which differs in the last digits between Node (SSR)
 *  and WebKit/V8 in the browser, so unrounded values caused a hydration mismatch. 0.01 map units is far below a pixel. */
const svgPoint=(p:{x:number;z:number})=>`${Math.round(p.x*100)/100},${Math.round(p.z*100)/100}`;
/** West Stadium (Nov 12 2026): Stadium Park's paths as fixed-precision polylines (static, built once). */
const PARK_PATH_POINTS=parkPathLines().map(line=>line.map(([x,z])=>svgPoint({x,z})).join(' '));
/** The park pond's own outline (westParkLayout.ts pondEdge, Nov 13 2026: lobes and a cove, no longer an ellipse), 72 points. */
const POND_OUTLINE=Array.from({length:72},(_,k)=>{const p=pondEdge(k/72*Math.PI*2);return svgPoint({x:p.x,z:p.z});}).join(' ');
// Coral Cay (coralCay.ts): its flight corridor, cay and sandbars share the main island's margin styling. Static strings, built once.
const SANDBAR_POINTS:Record<string,string>=Object.fromEntries(SANDBARS.map(s=>[s.id,s.outline.map(svgPoint).join(' ')]));
const CAY_POINTS=CAY_SHORE.map(svgPoint).join(' '),CAUSEWAY_POINTS=CAUSEWAY_PATH.map(svgPoint).join(' '),BEACH_POINTS=CAUSEWAY_BEACHES.map(b=>b.map(svgPoint).join(' '));
// Static markers share the memoized terrain: no additional frame updates.
// Machines standing side by side (each Konbini's snack machine and its drinks machine, 1.8 m apart) share one marker, so the
// "V"s never stack; the first machine listed (the Konbini's own) keeps the marker's id and the Island Square trip.
const VENDING_MARKERS=VENDING_MACHINES.reduce<{id:string;x:number;z:number;names:string[];ids:string[]}[]>((list,m)=>{
 const near=list.find(o=>Math.hypot(o.x-m.x,o.z-m.z)<6);if(near){near.names.push(m.name);near.ids.push(m.id);}else list.push({id:m.id,x:m.x,z:m.z,names:[m.name],ids:[m.id]});return list;},[]);
/** Job board markers ("J", full map only): one per board in JOBS (new jobs appear by themselves), nudged clear of the V/F
 *  markers, field names and Rosa's label (lib/town/mapMarkers.ts). Static, computed once. */
/** Gashapon marks (Nov 9 2026, owner: "add the gashapon to the map"): the 12 island machines (the Arcade's 2 are indoors), a
 *  Konbini pair sharing one mark, nudged clear of the V / F marks (lib/town/mapMarkers.ts placeGashaponMarkers). Static. */
const GASHA_MARKERS=placeGashaponMarkers(islandGashaponMachines(),[...VENDING_MARKERS,...FISH_SPOTS]);
function GashaponMark({x,z,localMap,r:size}:{x:number;z:number;localMap:boolean;r?:number}){const r=localMap?5.4:size??9.5,c=capsuleGlyph(x,z,r*.58);
 return <><Disc x={x} z={z} r={r} fill={SIGN_FILL.g}/><path d={c.top} fill="#e94b3c"/><path d={c.bottom} fill="#ffffff"/><path d={c.seam} stroke="#8a4a52" strokeWidth={localMap?.9:1.3}/></>;}
const JOB_MARKERS=placeJobMarkers(JOBS,[...VENDING_MARKERS,...FISH_SPOTS,...GASHA_MARKERS],VENUES,MARKET_STAND,[{x:ARCADE_DOOR.x,z:ARCADE_DOOR.z+30,w:64,h:20},{x:MUSEUM_MAP_POINT.x,z:MUSEUM_MAP_POINT.z-28,w:74,h:20},{x:SHOP_MAP_POINT.x,z:SHOP_MAP_POINT.z+26,w:78,h:20}]);// the full map's ARCADE, MUSEUM and KIT SHOP labels
/** The lines from the names' chips to their signs: under every mark. */
function NameLines(){const {names,L}=useContext(MapLive);if(!L)return null;
 return <g className="map-name-lines" pointerEvents="none">{names.filter(l=>l.anchor).map(l=>{const a=l.anchor!;return <path key={l.id} d={`M${a.x} ${a.z}L${l.x} ${l.z}`} stroke={COMIC_MAP.cream} strokeWidth="1.8"/>;})}</g>;}
/** What waits under water: the quiet marks of the map's other side (Dec 27 2026, lib/town/mapSheet.ts; before, an E on each reef with a jetpack badge
 *  on the far ones). A disc one tone darker than the sea; its name lies in the label layer of the large map. A tick = you have been there, by the island's
 *  own dives (reefDiscovery.ts) or in the sea (lib/under/saves.ts; read when the map opens). Its own small component, so the memoized terrain stays put. */
function UnderMarks({layout}:{layout?:MapLayout|null}){
 const been=useSyncExternalStore(reefStore.subscribe,()=>reefStore.get().discovered,()=>NONE);useEffect(()=>reefStore.ensure(),[]);
 const {open,names}=useContext(MapLive),sea=useMemo(()=>{try{return open&&localStorage.getItem('fi2-under-sea')||'';}catch{return '';}},[open]);
 return <g className="map-under-marks" pointerEvents="none">{/* a mark whose name has no room in the window is left out until the map is moved, as on the sea's side */BELOW.filter(m=>!layout||layout.pinAt['u:'+m.id]&&(!names.length||names.some(l=>l.id==='u:'+m.id))).map(m=>{const done=!!layout&&(been.has(m.id)||sea.includes(`"${m.id}"`));
  return <g key={m.id} aria-label={`Under water: ${m.name}${done?' (you have been there)':''}`} data-under-mark={m.id} transform={`translate(${m.x} ${m.z}) scale(${(layout?layout.pinAt['u:'+m.id].r:5.4)/9})`} dangerouslySetInnerHTML={{__html:quietMark(m.glyph,QUIET.sea)+(done?UNDER_TICK:'')}}/>;})}</g>;
}
const UNDER_TICK=`<circle cx="7" cy="7" r="4.2" fill="${QUIET.cream}"/><path d="M5 7.1l1.5 1.5 2.6-2.9" fill="none" stroke="${QUIET.sea}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const NONE:ReadonlySet<string>=new Set();
export type MapFootprint={x:number;z:number;w:number;d:number;cornerRadius?:number;/** the world's building label (comic map: its facade's colours) */name?:string};
export type MapDestination=Format|'surf'|'square'|'store'|'coaches'|'cay'|'museum'|'shop'|'summit'|'stadium'|`station-${TrainStation['id']}`;
/** Owner, Dec 22 2026: no view triangle on the small map for now (it did not seem to turn with the view). true = back as it was. */
export const VIEW_CONE=false;
/** RADAR-1: a wedge from the apex (0 0) pointing up (-z, north) `len` long, `deg` wide, closed by a soft arc. */
export function conePathD(len:number,deg:number){const a=deg*Math.PI/360,x=+(len*Math.sin(a)).toFixed(2),y=+(-len*Math.cos(a)).toFixed(2);return `M0 0L${-x} ${y}A${len} ${len} 0 0 1 ${x} ${y}Z`;}
/** The small map's marks at sea (Dec 31 2026): their own small file, fetched the first time one is out there or on the west cliffs. With ?shore=1 only: without it the map is as it was;
 *  to give them to everybody, this line and the test's of the same name are all there is to change. */
export const seaMarksOn=()=>!!cove()?.WEST;
type SeaMarks=typeof import('./SmallMapSea').default;let seaFile:SeaMarks|null=null;
function SmallSea(props:{store:PositionStore;active:boolean;radius:number}){const [Marks,set]=useState<SeaMarks|null>(()=>seaFile);
 useEffect(()=>{if(Marks)return;let on=true;import('./SmallMapSea').then(m=>{seaFile=m.default;if(on)set(()=>m.default);},()=>{/* no net: the map as before; asked again next time */});return()=>{on=false;};},[Marks]);
 return Marks&&<Marks {...props}/>;}
function IslandOverview({roads,buildings,position,markerPosition,active=true,frames,friends,onFriendTip,labelScale=1,win,sea}:{/** the small map out at sea or on the west cliffs: where one is */sea?:PositionStore;/** what the window shows of the full map, once it has come to rest */win?:MapWindow|null;roads:MapFootprint[];buildings:MapFootprint[];position?:{x:number;z:number};markerPosition?:{x:number;z:number};active?:boolean;frames?:(listener:(x:number,z:number,yaw?:number,hfov?:number)=>void)=>()=>void;
 /** Full map: draw the party's friend dots (true only while the travel map is open). The minimap draws them while `active`. */
 friends?:boolean;onFriendTip?:(dot:FriendDot,text:string,el:Element|null)=>void;
 /** Travel map: the label size step for this frame (lib/town/mapLayout.ts mapLabelScale). */
 labelScale?:number}){
 // The map is drawn in the browser only (after hydration): its world-space coordinates come from trig, and WebKit and the
 // server's V8 disagree in the last digit, which made React report a hydration mismatch on every Safari load (Sep 30 2026).
 const [mounted,setMounted]=useState(false);useEffect(()=>setMounted(true),[]);
 /* a named place; no button: the map does not travel (owner, Dec 26 2026) */const destination=(_id:MapDestination,label:string)=>({role:'img','aria-label':label} as const);
 /* the small map draws the islands and their own water: past that it is all sea, its background (a layer as large as the whole ocean would cost a phone twice the memory) */const b=position?HOME_BOUNDS:FLIGHT_BOUNDS,w=b.maxX-b.minX,h=b.maxZ-b.minZ;
 const previous=useRef(position);
 const jumped=!!(position&&previous.current&&Math.hypot(position.x-previous.current.x,position.z-previous.current.z)>25);
 useEffect(()=>{previous.current=position;},[position]);
 // Heat pass 3: with a frame source (Town's rendered frames) the layer moves on the island's own frames and has no CSS transition,
 // so a moving minimap adds no compositor frames of its own. React then leaves the transform to this writer.
 const layer=useRef<HTMLDivElement>(null),latest=useRef(position);latest.current=position;
 // RADAR-1 (owner Dec 19 2026): the view cone. Its apex is the "You" dot (same viewBox, centred on 0 0), it turns with the heading of
 // the camera that drew the frame (any view, ride or flight) and opens to that camera's horizontal FOV. Same frame writer as the
 // layer, written only when it moves a whole degree: no extra frames, no React.
 const cone=useRef<SVGSVGElement>(null),conePath=useRef<SVGPathElement>(null);
 const radius=position&&!onLand(position.x,position.z)?95:65,coneLen=radius*.5;
 useEffect(()=>{const el=layer.current,cn=cone.current,cp=conePath.current;if(!frames||!el)return;let last='',lastRot=NaN,lastSpread=NaN;const write=(x:number,z:number,yaw?:number,hfov?:number)=>{const t=`translate(${(b.minX-8-x)/(w+16)*100}%, ${(b.minZ-8-z)/(h+16)*100}%)`;if(t!==last){last=t;el.style.transform=t;}
   if(!cn||!cp||yaw===undefined||hfov===undefined)return;const rot=Math.round(180-yaw*180/Math.PI),spread=Math.round(Math.min(140,Math.max(20,hfov*180/Math.PI)));
   if(spread!==lastSpread){lastSpread=spread;cp.setAttribute('d',conePathD(coneLen,spread));if(lastRot!==lastRot)cn.style.visibility='visible';}
   if(rot!==lastRot){lastRot=rot;cn.style.transform=`rotate(${rot}deg)`;}};
  if(latest.current)write(latest.current.x,latest.current.z);return frames(write);},[frames,b.minX,b.minZ,w,h,coneLen]);
 const shorePoints=(cove()?.wholeCoast()??ISLAND_SHORE).map(p=>svgPoint(p)).join(' ');
 const view=position?`${-radius} ${-radius} ${radius*2} ${radius*2}`:`${b.minX-8} ${b.minZ-8} ${w+16} ${h+16}`;
 const localMap=!!position;
 // Map restyle (Nov 28 2026): the travel map's labels and marks come from ONE layout pass (lib/town/mapLayout.ts: one label per place,
 // nothing overlapping); the comic look (`?look=comic`) draws the ground in the comic world's colours (IslandMapComic.tsx) and takes
 // its place names from the comic place data. The minimap keeps the shipped drawing in the shipped look.
 const comic=comicOn(),INK=comic?COMIC_MAP.ink:'#294f43';
 const names=useMemo(()=>comic?comicMapNames(buildings):CLASSIC_MAP_NAMES,[comic,buildings]);
 const L=useMemo(()=>localMap?null:layoutMap({k:labelScale,names,comic}),[localMap,labelScale,names,comic]);
 const pinR=localMap?5.4:L?.pins[0]?.r??9.5,at=(kind:string,m:{id:string;x:number;z:number})=>L?.pinAt[kind+':'+m.id]??m,plain=comic&&localMap;
 const placeLabels=([{id:'square',label:'ARCADE',point:ARCADE_DOOR,dx:0,dy:localMap?19:30,width:localMap?42:64},{id:'coaches',label:'COACHES',point:COACHES_DOOR,dx:localMap?27:29,dy:localMap?1:3,width:localMap?46:74},{id:'cay',label:'CORAL CAY',point:CORAL_CAY_ARRIVAL,dx:0,dy:localMap?-19:-32,width:localMap?56:88},{id:'museum',label:'MUSEUM',point:MUSEUM_MAP_POINT,dx:0,dy:localMap?-18:-28,width:localMap?48:74}/* owner Nov 24: above the door so it clears the South station label */,{id:'shop',label:'KIT SHOP',point:SHOP_MAP_POINT,dx:0,dy:localMap?-17:-26,width:localMap?52:78}/* Nov 24 2026: back above its door (it sat below only to clear the North station label; North moved to mid North Beach) */,{id:'stadium',label:STADIUM_NAME_CAPS,point:STADIUM_ARRIVAL,dx:0,dy:localMap?19:30,width:Math.round(STADIUM_NAME_CAPS.length*(localMap?78:122)/14)}] as const);
 const terrain=useMemo(()=> <>
  {/* The whole map is playable sea (Oct 12 2026, user: "the border is the edge of the map"): no inner border line; the frame is
      the edge (flightBlocked is the map's rectangle with soft corners). */}
  {comic?<ComicMapSea localMap={localMap} k={labelScale}/>:<>
  <rect x={b.minX-8} y={b.minZ-8} width={w+16} height={h+16} fill="#99c8bd" data-flight-margin={FLIGHT_WATER_MARGIN}/>
  <polygon points={shorePoints} fill="#e1d3ae" stroke="#f1d6a1" strokeWidth="5"/>
  <polygon aria-label="Interior grass" points={INTERIOR_GRASS.map(p=>svgPoint(p)).join(' ')} fill={INTERIOR_GRASS_COLOR}/>
  <g aria-label="Ferry dock"><path d="M210 190H238L235 204L226.5 215H210Z" fill="#b98f62" stroke="#91704d" strokeWidth=".7"/><rect x="202" y="190.5" width="8" height="5" fill="#b98f62"/><rect aria-label="Ferry boarding ramp" x="234" y="204" width="10" height="3.2" fill="#b98f62" stroke="#fff0cf" strokeWidth=".3"/><rect x="242" y="190.5" width="8" height="17" rx="2" fill="#477c6a"/><rect x="243" y="194" width="6" height="10" fill="#fff0cf"/></g>
  {SHORE_SAND.map((p,i)=>{const next=SHORE_SAND[(i+1)%SHORE_SAND.length];return <polygon key={'sand'+i} points={[p.outer,next.outer,next.inner,p.inner].map(p=>svgPoint(p)).join(' ')} fill="#f1d6a1"/>;})}
  {cove()?.WEST?.islands().map((l,i)=><polygon key={'west-isle'+i} points={l.map(p=>svgPoint(p)).join(' ')} fill="#e1d3ae"/>)}
  {cove()?.WEST?.green().map((l,i)=><polygon key={'west-green'+i} points={l.map(p=>svgPoint(p)).join(' ')} fill={INTERIOR_GRASS_COLOR}/>)/* ?shore=1 */}
  {cove()&&<polygon points={cove()!.mapGrass().map(p=>svgPoint(p)).join(' ')} fill={INTERIOR_GRASS_COLOR}/>/* ?cove=1 */}
  {NORTH_BEACH_PATHS.map((r,i)=><rect key={'beach-path'+i} x={r.x-r.w/2} y={r.z-r.d/2} width={r.w} height={r.d} fill="#eddfbb"/>)}
  {NORTH_BEACH_UMBRELLAS.map((p,i)=><circle key={'umbrella'+i} cx={p.x} cy={p.z} r={localMap?2.5:2} fill={i%2?'#477c6a':'#bd7657'}/>)}
  <g aria-label="North Beach">{localMap&&<text x="80" y="-214" textAnchor="middle" fontSize={localMap?9:11} fill="#76583a" fontWeight="700">NORTH BEACH</text>}</g>
  <rect x="43" y="207" width="167" height="8" fill="#b98f62"/>
  <rect aria-label="East market boardwalk" x="210" y="30" width="28" height="160" fill="#b98f62"/>
  <g aria-label="East Jetty" data-east-pier="spiral"><polyline points={JETTY_POINTS} fill="none" stroke="#bca987" strokeWidth={PIER.flankHalf*2} strokeLinejoin="round" strokeLinecap="round"/><polyline points={JETTY_POINTS} fill="none" stroke="#e2d5b5" strokeWidth={PIER.railHalf*2} strokeLinejoin="round"/><circle cx={PIER.cx} cy={PIER.cz} r={PIER.plazaEdge} fill="#e2d5b5" stroke="#bca987" strokeWidth="1"/><g aria-label="East Jetty lighthouse" data-lighthouse="true" transform={`translate(${PIER.cx} ${PIER.cz})`}><circle r={localMap?4:5.5} fill="#fff8e5" stroke="#294f43" strokeWidth={localMap?1:1.4}/><path d={localMap?"M-1.3 2.6L-.8 -1.6H.8L1.3 2.6Z":"M-1.8 3.6L-1.1 -2.2H1.1L1.8 3.6Z"} fill="#bf6658"/><rect x={localMap?-1:-1.4} y={localMap?-2.8:-3.8} width={localMap?2:2.8} height={localMap?1.2:1.6} fill="#f4cc7c"/></g>
   <circle aria-label="Jetty shooting challenge ring" cx={PIER_TARGET_SPOTS[0].x} cy={PIER_TARGET_SPOTS[0].z} r={localMap?2.6:3.5} fill="none" stroke="#ef7d3c" strokeWidth={localMap?1.2:1.8}/></g>
  <g aria-label="Beach volleyball court"><rect x="60" y="190" width="24" height="16" fill="#e8d5a3"/><rect x="64" y="194" width="16" height="8" fill="none" stroke="#fff4d5" strokeWidth=".6"/><path d="M72 193.4v9.2" stroke="#477c6a" strokeWidth=".8"/></g>
  {/* Coral Cay: direct children like the main island's land, roads and umbrellas, so the minimap's local styling applies alike. */}
  {BEACH_POINTS.map((points,i)=><polygon key={'causeway-beach'+i} points={points} fill="#f1d6a1"/>)}
  <polyline aria-label="Coral Cay causeway" data-coral-cay="causeway" points={CAUSEWAY_POINTS} fill="none" stroke="#8c927a" strokeWidth="12" strokeLinejoin="round" opacity={localMap?.5:1}/>
  {SANDBARS.map(s=><rect key={s.id+'-spur'} x={s.spur.x-2} y={Math.min(s.spur.z0,s.spur.z1)} width={4} height={Math.abs(s.spur.z1-s.spur.z0)} fill="#b98f62"/>)}
  {SANDBARS.map(s=><polygon key={s.id} aria-label={s.name} points={SANDBAR_POINTS[s.id]} fill="#f1d6a1" stroke="#e1d3ae" strokeWidth="1.5"/>)}
  {SANDBARS.map(s=><circle key={s.id+'-umbrella'} cx={s.x+2} cy={s.z-s.side*4} r={localMap?2.5:2} fill="#bd7657"/>)}
  <polygon aria-label="Coral Cay" data-coral-cay="shore" points={CAY_POINTS} fill="#e1d3ae" stroke="#f1d6a1" strokeWidth="5"/>
  {CAY_SAND.map((p,i)=>{const next=CAY_SAND[(i+1)%CAY_SAND.length];return <polygon key={'cay-sand'+i} points={[p.outer,next.outer,next.inner,p.inner].map(svgPoint).join(' ')} fill="#f1d6a1"/>;})}
  <polygon aria-label="Coral Cay lawn" points={CAY_LAWN.map(svgPoint).join(' ')} fill={INTERIOR_GRASS_COLOR}/>
  <polyline points={CAUSEWAY_POINTS} fill="none" stroke="#8c927a" strokeWidth="12" strokeLinejoin="round" opacity={localMap?.5:1}/>
  <g aria-label="Coral Cay roundabout" data-coral-cay="roundabout"><circle cx={ROUNDABOUT.x} cy={ROUNDABOUT.z} r={(ROUNDABOUT.roadOuter+ROUNDABOUT.roadInner)/2} fill="none" stroke="#8c927a" strokeWidth={ROUNDABOUT.roadOuter-ROUNDABOUT.roadInner}/><circle cx={ROUNDABOUT.x} cy={ROUNDABOUT.z} r={ROUNDABOUT.island} fill={INTERIOR_GRASS_COLOR}/></g>
  <rect aria-label="Coral Cay plaza" x={CAY_PLAZA.x-CAY_PLAZA.w/2} y={CAY_PLAZA.z-CAY_PLAZA.d/2} width={CAY_PLAZA.w} height={CAY_PLAZA.d} fill="#eddfbb"/>
  <g aria-label="Beach soccer court" data-coral-cay="court"><polygon points={COURT_BEACH.map(svgPoint).join(' ')} fill="#f1d6a1"/><rect x={BEACH_COURT.x-BEACH_COURT.length/2} y={BEACH_COURT.z-BEACH_COURT.width/2} width={BEACH_COURT.length} height={BEACH_COURT.width} fill="none" stroke="#4a8bb0" strokeWidth="1"/>{localMap&&<text x={BEACH_COURT.x} y={BEACH_COURT.z-BEACH_COURT.width/2-(localMap?3:6)} textAnchor="middle" fill="#fff5d5" stroke="#294f43" strokeWidth="3" paintOrder="stroke" fontSize={localMap?9:11} fontWeight="700">BEACH SOCCER</text>}</g>
  <g aria-label="Coral Cay Farm" data-coral-cay="farm"><polygon points={FARM.fence.map(svgPoint).join(' ')} fill="#a99466" stroke="#8b6a4a" strokeWidth="1"/>{Array.from({length:7},(_,i)=><rect key={'farm-row'+i} x={FARM.crops.x0} y={-126+i*4.8} width={FARM.crops.x1-FARM.crops.x0} height={1.6} fill="#739568"/>)}{/* Label sits east of centre so the farm's two job J marks (west gate boards) never cover it. */}{localMap&&<text x={(FARM.fence[0].x+FARM.fence[1].x)/2+12} y={-104} textAnchor="middle" fill="#fff5d5" stroke="#294f43" strokeWidth="3" paintOrder="stroke" fontSize={localMap?9:11} fontWeight="700">FARM</text>}</g>
  <g aria-label="Café by the Sea and its butterfly garden" data-coral-cay="cafe">{CAFE_DECKS.map((d,i)=><rect key={'cd'+i} x={d.x-d.w/2} y={d.z-d.d/2} width={d.w} height={d.d} fill="#c99b67"/>)}{CAFE_GARDEN.map((b,i)=><rect key={'cg'+i} x={b.x-b.w/2} y={b.z-b.d/2} width={b.w} height={b.d} rx="1" fill="#e48fb2"/>)}<rect x={CAFE.x-CAFE.w/2} y={CAFE.z-CAFE.d/2} width={CAFE.w} height={CAFE.d} rx="1.5" fill="#e8853d" stroke="#8b5a36" strokeWidth="1"/><circle cx={CAFE_MAP.x} cy={CAFE_MAP.z} r="4.5" fill="#e8853d" stroke="#294f43" strokeWidth="1.5"/><title>{CAFE_NAME} · match-day food, today’s fixtures and a butterfly garden</title></g>
  <g aria-label="Coral Cay Hostel and homes" data-coral-cay="hostel">{HOSTEL_PATHS.map(([x,z,w,d],i)=><rect key={'hp'+i} x={x-w/2} y={z-d/2} width={w} height={d} fill="#eddfbb"/>)}<rect x={HOSTEL.x-HOSTEL.w/2} y={HOSTEL.z-HOSTEL.d/2} width={HOSTEL.w} height={HOSTEL.d} rx="1" fill="#be8d65"/>{CAY_HOMES.map((h,i)=>h.style==='hut'?<circle key={'home'+i} cx={h.x} cy={h.z} r={2.2} fill="#be8d65"/>:<rect key={'home'+i} x={h.x-2.6} y={h.z-2.3} width={5.2} height={4.6} rx=".8" fill="#be8d65"/>)}{localMap&&<text x={HOSTEL.x} y={HOSTEL.z-HOSTEL.d/2-(localMap?3:6)} textAnchor="middle" fill="#fff5d5" stroke="#294f43" strokeWidth="3" paintOrder="stroke" fontSize={localMap?9:11} fontWeight="700">HOSTEL</text>}</g>
  {CAY_HUTS.map((h,i)=><circle key={'hut'+i} cx={h.x} cy={h.z} r={CAY_HUT_RADIUS} fill="#be8d65"/>)}
  {/* Summit Isle, its mountain, the Summit 5s and its sandbar (Oct 12 2026; SummitIsleMap.tsx). */}
  </>}
  <SummitIsleMap localMap={localMap} pitchProps={destination('summit','Summit 5s')} labels={localMap} comic={comic}/>
  {/* The zipline from the summit's lookout to the Coral Cay Hostel roof (Oct 14 2026; ZiplineMapMark.tsx). */}
  <ZiplineMapMark localMap={localMap} label={false}/>
  <TrainLineMarks localMap={localMap} destination={destination} layout={L} comic={comic}/>
  {comic?<ComicMapTown localMap={localMap} roads={roads} buildings={buildings}/>:<>
  {roads.map((r,i)=><rect key={'road'+i} x={r.x-r.w/2} y={r.z-r.d/2} width={r.w} height={r.d} fill="#8c927a"/>)}
  <g aria-label="Stadium Park" data-west-stadium="park">
   {PARK_GROVES.map(([x,z,r],i)=><circle key={'grove'+i} cx={x} cy={z} r={r*.8} fill="#4f7a57" opacity=".35"/>)}
   {PARK_LAWNS.map((l,i)=><ellipse key={'lawn'+i} cx={l.x} cy={l.z} rx={l.rx} ry={l.rz} fill="#86ad79"/>)}
   {/* The bowl's apron (paving from the stands to the ring path) and the world's own trail points (westParkLayout parkPathLines):
       each trail ends on the beach, the plaza, the ring or another trail, so the round caps sit inside the paving they meet. */}
   <rect aria-label="Stadium apron" data-west-stadium="apron" x={BOWL_APRON.x-BOWL_APRON.w/2} y={BOWL_APRON.z-BOWL_APRON.d/2} width={BOWL_APRON.w} height={BOWL_APRON.d} rx={BOWL_APRON.r} fill="#eddfbb"/>
   {STADIUM2&&(()=>{const w=s2WalkOutlinePoints();return w?<polygon aria-label="Stadium walk" data-west-stadium="walk" points={w.map(([x,z])=>svgPoint({x,z})).join(' ')} fill="#eddfbb"/>:null;})()}
   {PARK_PATH_POINTS.map((pts,i)=><polyline key={'park-path'+i} data-park-path={i} points={pts} fill="none" stroke="#eddfbb" strokeWidth={TRAIL_WIDTH} strokeLinecap="round" strokeLinejoin="round"/>)}
   <polygon aria-label="Lily pond" data-park-pond="" points={POND_OUTLINE} fill="#7fbcd2" stroke="#cdbb93" strokeWidth="2.2" strokeLinejoin="round"/>
   <rect aria-label="Plaza" x={STADIUM_PLAZA.minX} y={STADIUM_PLAZA.minZ} width={STADIUM_PLAZA.maxX-STADIUM_PLAZA.minX} height={STADIUM_PLAZA.maxZ-STADIUM_PLAZA.minZ} rx="4" fill="#eddfbb"/>
   {PLAZA_ROAD&&<rect aria-label="Stadium Road" data-west-stadium="road" x={PLAZA_ROAD.minX-.5} y={PLAZA_ROAD.minZ} width={PLAZA_ROAD.maxX-PLAZA_ROAD.minX+.5} height={PLAZA_ROAD.maxZ-PLAZA_ROAD.minZ} fill="#eddfbb"/>}
  </g>
  <g aria-label="Stadium" data-west-stadium="bowl">
   {/* Phase 2 (stadiumSeats.ts): four stands with open corners (the gate splits the east one), roofs over the long sides. */}
   <rect x={STADIUM.x-STADIUM.bowlW/2+2} y={STADIUM.z-STADIUM.bowlL/2+2} width={STADIUM.bowlW-4} height={STADIUM.bowlL-4} rx="20" fill="#c9b892"/>
   {STANDS.flatMap(s=>standSpans(s).pieces.map(([a0,a1],i)=>{const r=standRect(s,s.inner,standBack(s),a0,a1);return <rect key={s.id+i} data-stadium-stand={s.id} x={r.x-r.w/2} y={r.z-r.d/2} width={r.w} height={r.d} rx="1.5" fill={s.roof?'#e9e4d6':'#d8cfbd'} stroke={s.team[0]} strokeWidth="1.5"/>;}))}
   <rect x={STADIUM.x-STADIUM.pitchW/2-4} y={STADIUM.z-STADIUM.pitchL/2-4} width={STADIUM.pitchW+8} height={STADIUM.pitchL+8} fill="#6e9678" stroke="#fff0cc" strokeWidth="1.5"/>
   <line x1={STADIUM.x-STADIUM.pitchW/2} y1={STADIUM.z} x2={STADIUM.x+STADIUM.pitchW/2} y2={STADIUM.z} stroke="#fff0cc" strokeWidth="1"/>
   <circle cx={STADIUM.x} cy={STADIUM.z} r="8.7" fill="none" stroke="#fff0cc" strokeWidth="1"/>
   <rect aria-label="Stadium gate" x={STADIUM_GATE.x-3} y={STADIUM_GATE.z-STADIUM_GATE.halfWidth} width="6" height={STADIUM_GATE.halfWidth*2} rx="1.5" fill="#e2c766"/>
  </g>
  {buildings.map((r,i)=><rect key={'building'+i} x={r.x-r.w/2} y={r.z-r.d/2} width={r.w} height={r.d} rx={r.cornerRadius??1} fill="#be8d65"/>)}
  </>}
  {VENUES.map(v=><g key={v.id} {...destination(v.id,v.id+' field')}><rect x={v.x-v.width/2} y={v.z-v.length/2} width={v.width} height={v.length} fill={comic?'transparent':v.surface} stroke={comic?'none':'#fff0cc'} strokeWidth="1.5"/>{localMap&&!comic&&<text x={v.x} y={v.z+4} textAnchor="middle" fill="#fff5d5" stroke="#294f43" strokeWidth="3" paintOrder="stroke" fontSize={localMap?10:22} fontWeight="700">{v.id}</text>}</g>)}
  {localMap&&!comic&&<g aria-label="Stadium labels" data-west-stadium="labels">
   {/* The stadium's name is its tappable place label below (Nov 13 2026, owner: same size and style as the other places). */}
   <text x={(STADIUM_PLAZA.minX+STADIUM_PLAZA.maxX)/2} y={STADIUM.z+4} textAnchor="middle" fontSize={localMap?7:10} fill="#76583a" fontWeight="700">{PLAZA_LABEL}</text>
   <text x={WEST_BEACH_LABEL_X} y={STADIUM.z} textAnchor="middle" fontSize={localMap?9:11} fill="#76583a" fontWeight="700" transform={`rotate(-90 ${WEST_BEACH_LABEL_X} ${STADIUM.z})`}>WEST BEACH</text>
  </g>}
  {!localMap&&<NameLines/>}
  {surfArea()?.pointPin(destination('surf','The Point, the surf platform'),localMap,L?.dotR)}
  {placeLabels.map(({id,label,point,dx,dy,width})=>{const lx=point.x+dx,lz=point.z+dy,lw=width,lh=14;/* the full map's names, their chips and the lines to their signs lie in the top layer below */
   return <g key={id} {...destination(id,id==='coaches'?'Coaches Centre':id==='cay'?'Coral Cay':id==='museum'?'History Museum':id==='shop'?'Kit Shop':id==='stadium'?STADIUM_NAME:'Arcade')}>
    {localMap&&!plain&&<path d={`M${point.x} ${point.z} L${lx} ${lz}`} fill="none" stroke={INK} strokeWidth="1.2"/>}
    {comic?<ComicBadge icon={PLACE_ICONS[id]} x={point.x} z={point.z} r={localMap?8:L?.dotR??9.5}/>:<circle cx={point.x} cy={point.z} r={localMap?4.5:L?.dotR??6} fill="#f9ca70" stroke="#294f43" strokeWidth="1.5"/>}
    {!localMap&&<circle cx={point.x} cy={point.z} r="12" fill="transparent"/>}
    {localMap&&!plain&&<rect className="map-place-label" x={lx-lw/2} y={lz-lh/2} width={lw} height={lh} rx="5" fill={comic?COMIC_MAP.chip:'#fff8e5'} stroke={comic?COMIC_MAP.ink:'#73886b'} strokeWidth={comic?1.5:1}/>}
    {localMap&&!comic&&<text x={point.x+dx} y={point.z+dy+3} textAnchor="middle" fill="#294f43" fontSize={8} fontWeight="700">{label}</text>}
   </g>;})}
  {/* V / F / J are plain marks, never buttons (Sep 30 2026, user: "the legend above is enough"): the map key explains them with
      a tap tooltip (IslandTravelMap). The Island Square V used to be a "vending machines" trip; the ARCADE label goes there. */}
  <g className="map-vending-markers" pointerEvents="none">{VENDING_MARKERS.filter(m=>!L?.pinAt['v:'+m.id]?.hidden).map(m=><g key={m.id} aria-label={`${m.names.join(' and ')} vending machine${m.names.length>1?'s':''}`} data-vending-marker={m.id} data-vending-machines={m.ids.join(' ')}>
   <Disc x={at('v',m).x} z={at('v',m).z} r={pinR} fill={SIGN_FILL.v}/>
   <text x={at('v',m).x} y={at('v',m).z+pinR*.485} textAnchor="middle" fill={INK} fontSize={pinR*1.37} fontWeight="900" style={{stroke:'none'}}>V</text>
  </g>)}</g>
  <g className="map-gashapon-markers" pointerEvents="none">{GASHA_MARKERS.filter(m=>!L?.pinAt['g:'+m.id]?.hidden).map(m=><g key={m.id} aria-label={`${m.names.join(' and ')} gashapon machine${m.names.length>1?'s':''}`} data-gashapon-marker={m.id} data-gashapon-machines={m.ids.join(' ')}>
   <GashaponMark x={at('g',m).x} z={at('g',m).z} localMap={localMap} r={pinR}/>
  </g>)}</g>
  <g className="map-fishing-markers" pointerEvents="none">{FISH_SPOTS.map(spot=>L?.pinAt['f:'+spot.id]?.hidden?null:<g key={spot.id} aria-label={`${spot.name} fishing spot`} data-fishing-marker={spot.id}>
   <Disc x={at('f',spot).x} z={at('f',spot).z} r={pinR} fill={SIGN_FILL.f}/>
   <text x={at('f',spot).x} y={at('f',spot).z+pinR*.485} textAnchor="middle" fill={INK} fontSize={pinR*1.37} fontWeight="900" style={{stroke:'none'}}>F</text>
  </g>)}</g>
  <UnderMarks layout={L}/>
  <CastleMapMarks layout={L}/>
  {/* Island job boards (G-13, Sep 30 2026): one "J" per JOBS board on the full travel map only (the minimap stays uncluttered). Static, in the memoized terrain. */}
  {!localMap&&<g className="map-job-markers" pointerEvents="none">{JOB_MARKERS.filter(m=>!L?.pinAt['j:'+m.id]?.hidden).map(job=><g key={job.id} aria-label={`${job.title} job`} data-job-marker={job.id}>
   <Disc x={at('j',job).x} z={at('j',job).z} r={pinR} fill={SIGN_FILL.j}/>
   <text x={at('j',job).x} y={at('j',job).z+pinR*.485} textAnchor="middle" fill={INK} fontSize={pinR*1.37} fontWeight="900" style={{stroke:'none'}}>J</text>
  </g>)}</g>}
  <g aria-label="Rosa’s Market · Sell fish, produce and cards" data-market-marker="rosa" pointerEvents="none">
   <title>Rosa’s Market · Sell fish, produce and cards</title>
   {localMap&&!plain&&<path d={`M${MARKET_STAND.x} ${MARKET_STAND.z}h-13`} stroke={INK} strokeWidth="1.2"/>}
   <Disc x={MARKET_STAND.x} z={MARKET_STAND.z} r={localMap?4:6} fill="#de9075"/>
   {localMap&&!comic&&<><rect x={MARKET_STAND.x-87} y={MARKET_STAND.z-7} width={74} height={14} rx="5" fill="#f4c2a4" stroke="#294f43" strokeWidth="1"/>
   <text x={MARKET_STAND.x-50} y={MARKET_STAND.z+3} textAnchor="middle" fill="#294f43" fontSize={8} fontWeight="800">ROSA’S MARKET</text></>}
  </g>
 </>,[roads,buildings,localMap,L,comic]);
 /** Each name as the window shows it, by its place; one without room is missing. */
 const fit=useMemo(()=>new Map((!L?[]:win?labelsIn(L,win,castleMarks(L)):L.labels.filter(l=>!l.hidden)).map(l=>[l.id,l])),[L,win]);
 const live=useMemo(()=>({open:!!friends,names:[...fit.values()],L,size:pinR/9.5,hit:22*(L?.k??1)}),[friends,fit,L,pinR]);
 const labelsTop=useMemo(()=> <>
  {/* QA Nov 14 2026: the V / F / J / gashapon marks are drawn after the place and field names, so at phone size they sat on top of
      them (5v5 under a V, BEACH SOCCER under V / F, HOSTEL under a dot). The names are drawn once more here, above every mark
      (pointer-transparent and hidden from screen readers: the tappable, named originals stay where they were). Full map only.
      Dec 29 2026 (owner: if there are more players they show on both maps): the players' and friends' dots are drawn above this layer; since the names stand on paper it hid whoever was there. Owner Dec 19 2026: the "You" marker is drawn LAST, above every name
      (it was hidden behind the stadium's title on phones); it ignores taps so the place under it stays tappable. */}
  {!localMap&&<g className="map-labels-top" aria-hidden="true" pointerEvents="none">
    {/* Map restyle (Nov 28 2026): every name is drawn ONCE, here, from the layout (lib/town/mapLayout.ts): a place has one label, and none
        overlaps another, a mark, the rail line or a tap target. Dec 27 2026: its chip too, and as the window shows them (labelsIn); the line to its sign lies under the marks (NameLines). */}
    {L?.labels.filter(l=>!l.hidden).map(q=>{const l=fit.get(q.id);if(!l)return null;const chip=l.style==='chip'||l.style==='station'||l.style==='market',glyph=comic&&l.style==='station'?l.fs*1.25:0,y=l.z+l.fs*.36,u=pinR/9.5;
     return <g key={l.id} data-map-label={l.id} data-label-tier={l.tier} transform={l.rot?`rotate(-90 ${l.x} ${l.z})`:undefined}>
      {/* paper: a soft shadow, no line round it */chip&&[PAPER.wide*u,0].map((o,i)=><rect key={i} x={l.x-l.w/2-o} y={l.z-l.h/2-o+(i?0:PAPER.down*u)} width={l.w+o*2} height={l.h+o*2} rx={l.h*.3+o} fill={i?l.style==='market'?COMIC_MAP.market:l.style==='station'?COMIC_MAP.station:COMIC_MAP.chip:PAPER.shade} opacity={i?undefined:PAPER.see}/>)}
      {glyph>0&&<MapIcon name="train" x={l.x-l.w/2+l.fs*.95} z={l.z} s={l.fs/15}/>}
      {chip?<text x={l.x+glyph/2} y={y} textAnchor="middle" fill={INK} fontSize={l.fs} fontWeight={l.style==='market'?800:700}>{l.text}</text>
       :l.style==='field'||l.style==='ink'?<text x={l.x} y={y} textAnchor="middle" fill={COMIC_MAP.cream} stroke={l.id==='venue-futsal'?COMIC_MAP.courtDeep:l.id==='jetty'?QUIET.sea:COMIC_MAP.pitchDeep/* the tone of the ground it stands on, darker: no line */} strokeWidth="3.4" strokeLinejoin="round" paintOrder="stroke" fontSize={l.fs} fontWeight="700">{l.text}</text>
       :l.style==='street'?<text x={l.x} y={y} textAnchor="middle" fill={COMIC_MAP.ink} stroke={COMIC_MAP.cream} strokeWidth="2.6" strokeLinejoin="round" paintOrder="stroke" fontSize={l.fs} fontWeight="800">{l.text}</text>
       :l.style==='quiet'?<text fill={QUIET.cream} stroke={comic?COMIC_MAP.sea:'#99c8bd'} strokeWidth="3" strokeLinejoin="round" paintOrder="stroke" textAnchor="middle" fontSize={l.fs} fontWeight="700">{twoLines(l.text,QUIET_LINE).map((t,i,all)=><tspan key={t} x={l.x} y={l.z+l.fs*(.36+1.08*(i-(all.length-1)/2))}>{t}</tspan>)}</text>
       :<text x={l.x} y={y} textAnchor="middle" fill={l.style==='sand'?(comic?'#7a4a1e':'#76583a'):'#294f43'} fontSize={l.fs} fontWeight="700">{l.text}</text>}
     </g>;})}
   </g>}
 </>,[localMap,L,comic,INK,fit,pinR]);
 // Friends on the map (Oct 23 2026): the party's dots sit above every mark and name (Dec 29 2026) and below "You", as on the sea's side.
 // Other players (Nov 13 2026, PlayerMapDots): soft unnamed dots from the relay's S.Map, under the friend dots; public world only.
 const you=!localMap&&markerPosition?<g aria-label="Your position" data-map-you="" pointerEvents="none" transform={`translate(${markerPosition.x} ${markerPosition.z}) scale(${pinR/9.5})`} dangerouslySetInnerHTML={{__html:YOU_MARK}}/>:null;
 if(position)return <div className="island-overview local-overview" role="img" aria-label="Nearby streets and fields around your current position" data-look={comic?'comic':undefined} style={{position:'relative',overflow:'hidden',background:comic?COMIC_MAP.sea:'transparent'}}>
  <div ref={layer} className="minimap-layer" data-frame-driven={frames?'true':undefined} style={frames?{width:`${(w+16)/(radius*2)*100}%`,height:`${(h+16)/(radius*2)*100}%`,transitionDuration:'0ms'}:{width:`${(w+16)/(radius*2)*100}%`,height:`${(h+16)/(radius*2)*100}%`,transform:`translate(${(b.minX-8-position.x)/(w+16)*100}%, ${(b.minZ-8-position.z)/(h+16)*100}%)`,transitionDuration:jumped?'0ms':undefined}}>
   <svg viewBox={`${b.minX-8} ${b.minZ-8} ${w+16} ${h+16}`} width="100%" height="100%" aria-hidden="true" style={{overflow:'visible'}}><g className="minimap-terrain">{terrain}</g><FriendMapDots mode="mini" live={active}/></svg>
   {/* Dec 26 2026: swimmers go further out than the drawing. Four plain blue fields carry its sea on (app/globals.css); as layers they are a colour without a picture, so the drawing's own layer stays as small as it is. */}
   {comic&&['w','e','n','s'].map(k=><i key={k} data-sea={k}/>)}
  </div>
  {VIEW_CONE&&frames&&<svg ref={cone} className="minimap-cone" data-view-cone="" viewBox={view} aria-hidden="true" style={{visibility:'hidden'}}><defs><linearGradient id="minimap-cone-fade" x1="0" y1="0" x2="0" y2={-coneLen} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={INK} stopOpacity=".34"/><stop offset="1" stopColor={INK} stopOpacity=".12"/></linearGradient></defs>
   <path ref={conePath} d={conePathD(coneLen,60)} fill="url(#minimap-cone-fade)" stroke={comic?COMIC_MAP.cream:'#fff0cf'} strokeOpacity=".85" strokeWidth="1.1" strokeLinejoin="round"/></svg>}
  {sea&&<SmallSea store={sea} active={active} radius={radius}/>}
  <svg className="minimap-player" viewBox={view} aria-hidden="true"><g aria-label="Your position"><circle cx={0} cy={0} r="4.5" fill="#314f43"/><circle cx={0} cy={0} r="3" fill="#fff0cf" stroke="#fff0cf" strokeWidth="1"/></g></svg>
 </div>;
 if(!mounted)return null;
 const map=<svg className="island-overview" data-look={comic?'comic':undefined} viewBox={view} style={{background:comic?COMIC_MAP.sea:'#83b5ac'}} role={position?'img':'group'} aria-label="Island map with vending machines, fishing spots, Rosa’s Market, Arcade, Coaches Centre, football fields and Coral Cay, and what waits under water round them">{terrain}{friends!==undefined&&<TrainMapDots live={friends}/>}{labelsTop}{friends!==undefined&&<PlayerMapDots live={friends} me={markerPosition}/>}{friends!==undefined&&<FriendMapDots mode="full" live={friends} onTip={onFriendTip}/>}{you}</svg>;
 return <MapLive.Provider value={live}>{map}</MapLive.Provider>;
}

export default memo(IslandOverview,(a,b)=>a.roads===b.roads&&a.buildings===b.buildings&&a.markerPosition===b.markerPosition&&a.active===b.active&&a.frames===b.frames&&a.friends===b.friends&&a.onFriendTip===b.onFriendTip&&a.labelScale===b.labelScale&&a.win===b.win&&a.sea===b.sea&&(b.active===false||a.position===b.position));
