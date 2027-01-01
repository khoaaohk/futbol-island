// The island maps in the comic look (`?look=comic`; map restyle, Nov 28 2026, owner: "fix the visual for the map to match more with
// the new comic style"). Drawn from the same world data as the shipped map (IslandOverview.tsx), in the comic world's colours: an
// aqua-to-blue sea with a pale shallows band and a foam line hugging every coast, warm sand, two greens, peach paving and violet-grey
// roads, each building as a small roof in its facade's wall / roof / accent colours (comicFacadesDress.ts: streets are families),
// striped pitches, and one ink outline round the land and the landmarks. Small drawn icons mark the signature places.
// Heat / speed: static SVG built once inside IslandOverview's memoized terrain; shapes that share a colour share ONE path (all the
// coasts, the sand bands, the roads, the buildings per tone), so the comic map draws FEWER nodes than the shipped one. No filters,
// no gradients, no animation. Nothing here runs without the comic look.
import {memo} from 'react';
import {SHORE_SAND,NORTH_BEACH_UMBRELLAS,NORTH_BEACH_PATHS} from '@/lib/town/shoreline';
import {poly,COASTS,GRASS,JETTY,CAUSEWAY} from '@/lib/town/mapCoast';
import {FLIGHT_BOUNDS,HOME_BOUNDS} from '@/lib/town/simulation';
import {CAFE,CAFE_DECKS,CAFE_GARDEN} from '@/lib/town/seasideCafe';
import {CAY_SAND,SANDBARS,FARM,HOSTEL,ROUNDABOUT,CAY_HOMES,HOSTEL_PATHS,CAY_PLAZA,BEACH_COURT,CAY_HUTS,CAY_HUT_RADIUS} from '@/lib/town/coralCay';
import {EAST_PIER,PIER_TARGET_SPOTS} from '@/lib/town/eastPier';
import {VENUES} from '@/lib/town/venues';
import {STADIUM2,STADIUM,STADIUM_GATE,STADIUM_PLAZA,PLAZA_ROAD,PARK_LAWNS,PARK_GROVES,BOWL_APRON,TRAIL_WIDTH,parkPathLines,s2WalkOutlinePoints,pondEdge} from '@/lib/town/westParkLayout';
import {STANDS,standBack,standRect,standSpans} from '@/lib/town/stadiumSeats';
import {COMIC_FACADES,FACADE_STREETS} from '@/lib/town/comicFacadesDress';
import {WALL_TONES,ACCENTS,ROOF_TONES} from '@/lib/town/comicFacades';
import {BEACH_WORDS} from '@/lib/town/comicBeachDress';
import {PARK_WORDS} from '@/lib/town/comicParkDress';
import {HARBOUR_WORDS} from '@/lib/town/comicHarbourDress';
import {cove} from '@/lib/town/shoreHills/gate';
import {STILT_MAP} from '@/lib/town/stilt/door';
import {COMIC_LANDMARKS,CLASSIC_MAP_NAMES,type MapNames} from '@/lib/town/mapLayout';
import {PAPER,RING,RING_NAME,SHORE_RINGS,softRing,WAVES} from '@/lib/town/mapSheet';

/** The comic map's palette (toned down Nov 29 2026, owner: "too vibrant"; muted toward the island's Sunset tones; Dec 28 2026: stone, roads, grass and pitches follow the town's new paints, groundPaint.ts, still muted): the comic world's own colours (comicProps COMIC_PAINT, the sign ink, the sea and sand presets). */
export const COMIC_MAP={ink:'#2c2433',/** the edge of a house, a pitch, the pier: its own ground a shade darker, not a line */edge:'#2c24332e',/** the lines the small pictures are drawn with */pen:'#7a6468',/** the dots of the tunnel */halo:'#43686a',/** round the names that stand on their ground without paper: grass, the futsal court */pitchDeep:'#3f7a55',courtDeep:'#3c5f88',sea:'#5b8fa8',seaMid:'#7fb2bd',shallows:'#b5d6cc',foam:'#fdfaf0',sand:'#efd8b2',sandDeep:'#dfb98a',grass:'#8eb47c',grass2:'#78a26d',grove:'#5d8660',
 paving:'#d9dde6',road:'#7e899d',wood:'#bf9566',woodD:'#8f6845',pitch:'#62ad79',pitchStripe:'#76ba89',line:'#fdfaf0',court:'#6485ac',cream:'#fdfaf0',pond:'#7fb2bd',coral:'#d17e63',yellow:'#e6c264',teal:'#4f8983',red:'#cf6460',navy:'#46688a',
 chip:'#fdfaf0',station:'#f7e3b0',market:'#f5d2c0'} as const;
const C=COMIC_MAP;
type Footprint={x:number;z:number;w:number;d:number;cornerRadius?:number;name?:string};
const f=(v:number)=>Math.round(v*100)/100;
const box=(x0:number,z0:number,w:number,d:number)=>`M${f(x0)} ${f(z0)}h${f(w)}v${f(d)}h${f(-w)}z`;

// ---- static shapes, built once
const SAND_BANDS=[...SHORE_SAND.map((p,i)=>poly([p.outer,SHORE_SAND[(i+1)%SHORE_SAND.length].outer,SHORE_SAND[(i+1)%SHORE_SAND.length].inner,p.inner])),...CAY_SAND.map((p,i)=>poly([p.outer,CAY_SAND[(i+1)%CAY_SAND.length].outer,CAY_SAND[(i+1)%CAY_SAND.length].inner,p.inner]))].join('');
const POND=poly(Array.from({length:72},(_,k)=>pondEdge(k/72*Math.PI*2)));
const PARK_PATHS=parkPathLines().map(l=>l.map(([x,z])=>`${f(x)},${f(z)}`).join(' '));
/** Mown stripes across a pitch (every other band), as one path. */
const stripes=(x0:number,z0:number,w:number,l:number)=>{const n=Math.max(4,Math.round(l/9)*2),h=l/n;let d='';for(let i=1;i<n;i+=2)d+=box(x0,z0+i*h,w,h);return d;};
const P=STADIUM,PITCHES=[...VENUES.map(v=>({id:v.id,x0:v.x-v.width/2,z0:v.z-v.length/2,w:v.width,l:v.length,court:v.id==='futsal'})),{id:'stadium',x0:P.x-P.pitchW/2,z0:P.z-P.pitchL/2,w:P.pitchW,l:P.pitchL,court:false}];
const HOMES=CAY_HOMES.map(h=>h.style==='hut'?`M${f(h.x-2.4)} ${f(h.z)}a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0z`:box(h.x-2.8,h.z-2.5,5.6,5)).join('')+CAY_HUTS.map(h=>`M${f(h.x-CAY_HUT_RADIUS)} ${f(h.z)}a${CAY_HUT_RADIUS} ${CAY_HUT_RADIUS} 0 1 0 ${CAY_HUT_RADIUS*2} 0a${CAY_HUT_RADIUS} ${CAY_HUT_RADIUS} 0 1 0 ${-CAY_HUT_RADIUS*2} 0z`).join('');

/** The comic look's place names, read from the place data (comicBeachDress, comicParkDress, comicHarbourDress); the streets are the
 *  facade families that are streets (comicFacadesDress FACADE_STREETS), each named at the middle of its own buildings. */
export function comicMapNames(buildings:readonly Footprint[]):MapNames{
 const streets=FACADE_STREETS.filter(s=>/(row|street|road|lane)$/.test(s.id)).flatMap(s=>{const mine=buildings.filter(b=>b.name&&s.defs.some(d=>d.label===b.name));
  return mine.length?[{name:s.name,x:f(mine.reduce((a,b)=>a+b.x,0)/mine.length),z:f(mine.reduce((a,b)=>a+b.z,0)/mine.length)}]:[];});
 return {...CLASSIC_MAP_NAMES,northBeach:BEACH_WORDS.north.name,northBeachEast:BEACH_WORDS.long.name,westBeach:BEACH_WORDS.west.name,cove:BEACH_WORDS.cove.name,park:PARK_WORDS.name,jetty:HARBOUR_WORDS.jetty,streets};
}

// ---- landmark icons: our own drawings in a 20-unit box round (0,0), one soft line weight
const nandoBox=([x0,x1,z0,z1]:readonly number[])=>`M${x0} ${z0}H${x1}V${z1}H${x0}z`;
export type MapIconName='lighthouse'|'museum'|'arcade'|'konbini'|'cafe'|'ferry'|'train'|'farm'|'peak'|'stadium'|'shirt'|'whistle'|'palm';
const S={stroke:C.pen,strokeWidth:1.1,strokeLinejoin:'round' as const,strokeLinecap:'round' as const};
function iconParts(name:MapIconName){switch(name){
 case 'lighthouse':return <><path d="M-3.4 8L-2.2 -4.5H2.2L3.4 8Z" fill={C.cream} {...S}/><path d="M-2.9 3.6H2.9L2.55 -.4H-2.55Z" fill={C.red}/><path d="M-3.4 8L-2.2 -4.5H2.2L3.4 8Z" fill="none" {...S}/><rect x="-2.8" y="-8" width="5.6" height="3.5" fill={C.yellow} {...S}/><path d="M-3.8 -8L0 -11L3.8 -8Z" fill={C.red} {...S}/></>;
 case 'museum':return <><path d="M-8 6.5H8V8.6H-8Z" fill={C.cream} {...S}/><path d="M-6.6 -2.6h2v9.1h-2zM-2.9 -2.6h2v9.1h-2zM.9 -2.6h2v9.1h-2zM4.6 -2.6h2v9.1h-2z" fill={C.cream} {...S}/><path d="M-8.6 -2.6L0 -8.6L8.6 -2.6Z" fill={C.yellow} {...S}/></>;
 case 'arcade':return <><path d="M-5.4 8.4V-5.6L-3.4 -8.8H3.4L5.4 -5.6V8.4Z" fill="#b98ae0" {...S}/><rect x="-3.6" y="-6.2" width="7.2" height="4.8" rx=".8" fill={C.seaMid} {...S}/><path d="M-2 4.2V1.6" {...S}/><circle cx="-2" cy="1.2" r="1.1" fill={C.red} stroke={C.pen} strokeWidth=".8"/><circle cx="2.2" cy="3" r="1" fill={C.yellow} stroke={C.pen} strokeWidth=".8"/></>;
 case 'konbini':return <><rect x="-7" y="-2.4" width="14" height="10" fill={C.cream} {...S}/><path d="M-8.4 -6.4H8.4L7 -2H-7Z" fill={C.red} {...S}/><path d="M-3.2 -6.4L-2.6 -2M2.6 -2L3.2 -6.4" stroke={C.cream} strokeWidth="1.6"/><rect x="-2" y="2" width="4" height="5.6" fill={C.seaMid} {...S}/></>;
 case 'cafe':return <><path d="M-5.6 -1.6H3.8V2.6A4.3 4.3 0 0 1 -.5 7H-1.3A4.3 4.3 0 0 1 -5.6 2.6Z" fill={C.cream} {...S}/><path d="M3.8 -.2H5.6A2 2 0 0 1 5.6 3.8H3.6" fill="none" {...S}/><path d="M-3 -4.4C-4 -5.8 -2 -6.8 -3 -8.4M.6 -4.4C-.4 -5.8 1.6 -6.8 .6 -8.4" fill="none" {...S}/></>;
 case 'ferry':return <><rect x="-4.6" y="-3.4" width="8.4" height="4.6" fill={C.cream} {...S}/><rect x=".4" y="-7.4" width="2.8" height="4" fill={C.red} {...S}/><path d="M-9 1.2H9L6.4 6.6H-6.4Z" fill={C.navy} {...S}/><path d="M-3 -1.2h1.4M0 -1.2h1.4" stroke={C.pen} strokeWidth="1.2" strokeLinecap="round"/></>;
 case 'train':return <><rect x="-5.6" y="-7.4" width="11.2" height="12.4" rx="3" fill={C.red} {...S}/><rect x="-3.6" y="-5" width="7.2" height="4" rx="1" fill={C.shallows} {...S}/><circle cx="-2.8" cy="2.2" r=".9" fill={C.yellow}/><circle cx="2.8" cy="2.2" r=".9" fill={C.yellow}/><path d="M-4.4 5.4L-6.6 8.4M4.4 5.4L6.6 8.4" {...S}/></>;
 case 'farm':return <><path d="M-7 8V-1.6L0 -7.6L7 -1.6V8Z" fill={C.red} {...S}/><path d="M-2.6 8V2.2H2.6V8M-2.6 2.2L2.6 8M2.6 2.2L-2.6 8" fill={C.cream} {...S} strokeWidth="1"/></>;
 case 'peak':return <><path d="M-9.4 7L-2.4 -7.6L1.6 -.4L4.2 -3.6L9.4 7Z" fill="#9aa894" {...S}/><path d="M-2.4 -7.6L-4.6 -3L-2.6 -4.2L-.9 -2.4L.5 -2.4Z" fill={C.cream} {...S} strokeWidth="1"/></>;
 case 'stadium':return <><ellipse rx="9" ry="6.6" fill={C.cream} {...S}/><rect x="-4.6" y="-3" width="9.2" height="6" fill={C.pitch} {...S} strokeWidth="1"/><path d="M0 -3V3" stroke={C.line} strokeWidth=".9"/></>;
 case 'shirt':return <path d="M-3 -7.4L-8.4 -4.2L-6.4 .2L-4.2 -1V7.4H4.2V-1L6.4 .2L8.4 -4.2L3 -7.4C2 -5.2 -2 -5.2 -3 -7.4Z" fill={C.coral} {...S}/>;
 case 'whistle':return <><path d="M-1 -4.6H8.6V-.6H3.4" fill={C.yellow} {...S}/><circle cx="-2.4" cy="1.4" r="5.4" fill={C.yellow} {...S}/><circle cx="-2.4" cy="1.4" r="1.7" fill={C.cream} stroke={C.pen} strokeWidth="1"/></>;
 case 'palm':return <><path d="M-.6 8.4C-.4 3.6 .4 .6 1.6 -2.4" fill="none" stroke={C.woodD} strokeWidth="2.2" strokeLinecap="round"/><path d="M1.6 -2.6C-1 -6.8 -5.6 -6.6 -8 -3.6C-4.6 -4.6 -1.6 -3.8 1.6 -2.6C1 -7 3.6 -9 7.6 -8.4C4.6 -7 3 -5 1.6 -2.6C5 -4.6 8 -3 8.8 .4C6.4 -1.6 4 -2.4 1.6 -2.6Z" fill={C.grass2} {...S} strokeWidth="1.1"/></>;
}}
/** A landmark icon at (x, z); `s` scales its 20-unit box. */
export function MapIcon({name,x,z,s=1,label}:{name:MapIconName;x:number;z:number;s?:number;label?:string}){return <g aria-label={label} data-map-icon={name} transform={`translate(${f(x)} ${f(z)}) scale(${s})`}>{iconParts(name)}</g>;}
/** A round sign: its soft shadow, its colour, a cream rim, no dark line (lib/town/mapSheet.ts PAPER; the sea's side draws the same one). */
export function Disc({x,z,r,fill}:{x:number;z:number;r:number;fill:string}){const u=r/9.5;return <><circle cx={x} cy={f(z+PAPER.down*u)} r={f(r+PAPER.wide*u)} fill={PAPER.shade} opacity={PAPER.see}/><circle cx={x} cy={z} r={r} fill={fill} stroke={C.cream} strokeWidth={f(PAPER.rim*u)}/></>;}
/** The tap targets' pins in the comic look: the place's own icon on a round cream badge. */
export const PLACE_ICONS:Record<string,MapIconName>={square:'arcade',coaches:'whistle',cay:'palm',museum:'museum',shop:'shirt',stadium:'stadium'};
export function ComicBadge({icon,x,z,r}:{icon:MapIconName;x:number;z:number;r:number}){return <><Disc x={x} z={z} r={r} fill={icon==='train'?C.station:C.cream}/><g transform={`translate(${f(x)} ${f(z)}) scale(${f(r/13.5)})`}>{iconParts(icon)}</g></>;}

/** Sea, coasts, sand and grass, the piers and the jetty, Coral Cay's ground (before Summit Isle, the zipline and the rail line). */
export const ComicMapSea=memo(function ComicMapSea({localMap,k=1}:{localMap:boolean;/** the names' size step (mapSheet.ts) */k?:number}){
 const b=localMap?HOME_BOUNDS:FLIGHT_BOUNDS,x=b.minX-8,z=b.minZ-8,w=b.maxX-b.minX+16,h=b.maxZ-b.minZ+16,PR=EAST_PIER;
 return <g data-comic-map="sea">
  {!localMap&&<defs><pattern id="comic-map-waves" width={WAVES.w} height={WAVES.h} patternUnits="userSpaceOnUse"><path d={WAVES.d} fill="none" stroke={C.foam} strokeWidth={WAVES.line} strokeLinecap="round" opacity={WAVES.see}/></pattern></defs>}
  <rect x={x} y={z} width={w} height={h} fill={C.sea}/>
  {!localMap&&<rect x={x} y={z} width={w} height={h} fill="url(#comic-map-waves)"/>}
  {/* where the Current runs, all round the islands: one of the quiet marks of what is under water (lib/town/mapSheet.ts) */}
  {!localMap&&<path data-under-mark="stream" d={softRing(RING)} fill="none" stroke={C.foam} strokeWidth="5" strokeDasharray="30 16" strokeLinecap="round" opacity=".3"/>}
  {!localMap&&<text data-under-mark="current" transform={`translate(${RING_NAME.x} ${RING_NAME.z}) rotate(${RING_NAME.turn})`} y={k*4} textAnchor="middle" fill={C.foam} stroke={C.sea} strokeWidth={k*9} strokeLinejoin="round" paintOrder="stroke" fontSize={k*11} fontWeight="700">{RING_NAME.text}</text>}
  {/* aqua, then the pale shallows, then the foam line: three strokes of the one coast path, widest first */}
  {SHORE_RINGS.map(([tone,wide],i)=><path key={tone} d={COASTS} fill={C[tone]} stroke={C[tone]} strokeWidth={localMap?[44,20,7][i]:wide} strokeLinejoin="round"/>)}
  <path data-comic-map="coast" d={COASTS} fill={C.sand}/>
  <path aria-label="Interior grass" d={GRASS} fill={C.grass}/>
  <path d={SAND_BANDS} fill={C.sand}/>
  <g aria-label="Ferry dock"><path d={'M210 190H238L235 204L226.5 215H210Z'+box(43,207,167,8)+box(210,30,28,160)+SANDBARS.map(s=>box(s.spur.x-2,Math.min(s.spur.z0,s.spur.z1),4,Math.abs(s.spur.z1-s.spur.z0))).join('')} fill={C.wood} stroke={C.edge} strokeWidth="1.3" strokeLinejoin="round"/>
   <path d="M52 211h150M224 40v140" stroke={C.woodD} strokeWidth="1" strokeDasharray="5 5" opacity=".8"/></g>
  <path d={NORTH_BEACH_PATHS.map(r=>box(r.x-r.w/2,r.z-r.d/2,r.w,r.d)).join('')} fill={C.paving}/>
  {NORTH_BEACH_UMBRELLAS.map((p,i)=><circle key={'u'+i} cx={p.x} cy={p.z} r={localMap?2.6:2.4} fill={[C.coral,C.teal,C.yellow][i%3]} stroke={C.edge} strokeWidth=".7"/>)}
  {SANDBARS.map(s=><circle key={s.id} cx={s.x+2} cy={s.z-s.side*4} r={localMap?2.6:2.4} fill={C.coral} stroke={C.edge} strokeWidth=".7"/>)}
  <g aria-label="East Jetty" data-east-pier="spiral"><polyline points={JETTY} fill="none" stroke={C.edge} strokeWidth={PR.flankHalf*2+2.6} strokeLinejoin="round" strokeLinecap="round"/><polyline points={JETTY} fill="none" stroke="#e7dcc6" strokeWidth={PR.flankHalf*2} strokeLinejoin="round" strokeLinecap="round"/><polyline points={JETTY} fill="none" stroke={C.cream} strokeWidth={PR.walkHalf*2} strokeLinejoin="round"/>
   <circle cx={PR.cx} cy={PR.cz} r={PR.plazaEdge} fill="#e7dcc6" stroke={C.edge} strokeWidth="1.3"/>
   <circle aria-label="Jetty shooting challenge ring" cx={PIER_TARGET_SPOTS[0].x} cy={PIER_TARGET_SPOTS[0].z} r={localMap?2.6:3.5} fill="none" stroke="#ef7d3c" strokeWidth={localMap?1.2:1.8}/>
   <g data-lighthouse="true"><MapIcon name="lighthouse" label="East Jetty lighthouse" x={COMIC_LANDMARKS[0].x} z={COMIC_LANDMARKS[0].z} s={localMap?1:1.25}/></g></g>
  {cove()?.WEST?<g aria-label="Nando’s home" data-nando="home"><path d={STILT_MAP.walks.map(nandoBox).join('')} fill={C.wood} stroke={C.edge} strokeWidth="1" strokeLinejoin="round"/><path d={STILT_MAP.decks.map(nandoBox).join('')} fill={C.woodD} stroke={C.edge} strokeWidth="1"/><path d={nandoBox(STILT_MAP.roof)} fill={C.coral} stroke={C.edge} strokeWidth="1.3" strokeLinejoin="round"/><path d={`M${(STILT_MAP.roof[0]+STILT_MAP.roof[1])/2} ${STILT_MAP.roof[2]}V${STILT_MAP.roof[3]}`} stroke={C.edge} strokeWidth=".8"/></g>:null}
  <g aria-label="Beach volleyball court"><rect x="60" y="190" width="24" height="16" fill={C.sandDeep}/><rect x="64" y="194" width="16" height="8" fill="none" stroke={C.line} strokeWidth=".8"/><path d="M72 193.4v9.2" stroke={C.edge} strokeWidth=".9"/></g>
  <g aria-label="Coral Cay causeway" data-coral-cay="causeway"><polyline points={CAUSEWAY} fill="none" stroke={C.edge} strokeWidth="14.6" strokeLinejoin="round"/><polyline points={CAUSEWAY} fill="none" stroke={C.paving} strokeWidth="12" strokeLinejoin="round"/><polyline points={CAUSEWAY} fill="none" stroke={C.road} strokeWidth="7.6" strokeLinejoin="round"/></g>
  <g aria-label="Coral Cay roundabout" data-coral-cay="roundabout"><circle cx={ROUNDABOUT.x} cy={ROUNDABOUT.z} r={ROUNDABOUT.roadOuter} fill={C.paving}/><circle cx={ROUNDABOUT.x} cy={ROUNDABOUT.z} r={(ROUNDABOUT.roadOuter+ROUNDABOUT.roadInner)/2} fill="none" stroke={C.road} strokeWidth={ROUNDABOUT.roadOuter-ROUNDABOUT.roadInner-3}/><circle cx={ROUNDABOUT.x} cy={ROUNDABOUT.z} r={ROUNDABOUT.island} fill={C.grass2} stroke={C.edge} strokeWidth="1"/></g>
  <path aria-label="Coral Cay plaza" d={box(CAY_PLAZA.x-CAY_PLAZA.w/2,CAY_PLAZA.z-CAY_PLAZA.d/2,CAY_PLAZA.w,CAY_PLAZA.d)+HOSTEL_PATHS.map(([px,pz,pw,pd])=>box(px-pw/2,pz-pd/2,pw,pd)).join('')} fill={C.paving}/>
  <g aria-label="Beach soccer court" data-coral-cay="court"><rect x={BEACH_COURT.x-BEACH_COURT.length/2} y={BEACH_COURT.z-BEACH_COURT.width/2} width={BEACH_COURT.length} height={BEACH_COURT.width} fill={C.sandDeep} stroke={C.court} strokeWidth="1.6"/><path d={`M${BEACH_COURT.x} ${BEACH_COURT.z-BEACH_COURT.width/2}v${BEACH_COURT.width}`} stroke={C.court} strokeWidth="1"/></g>
  <g aria-label="Coral Cay Farm" data-coral-cay="farm"><path d={poly(FARM.fence)} fill="#d9b574" stroke={C.edge} strokeWidth="1.3" strokeLinejoin="round"/><path d={Array.from({length:7},(_,i)=>box(FARM.crops.x0,-126+i*4.8,FARM.crops.x1-FARM.crops.x0,1.9)).join('')} fill={C.grass2}/>
   <MapIcon name="farm" label="Farm barn" x={FARM.barn.x} z={FARM.barn.z} s={localMap?.8:.9}/></g>
  <g aria-label="Café by the Sea and its butterfly garden" data-coral-cay="cafe"><path d={CAFE_DECKS.map(d=>box(d.x-d.w/2,d.z-d.d/2,d.w,d.d)).join('')} fill={C.wood} stroke={C.edge} strokeWidth="1"/><path d={CAFE_GARDEN.map(g=>box(g.x-g.w/2,g.z-g.d/2,g.w,g.d)).join('')} fill="#f08fb4"/>
   <rect x={CAFE.x-CAFE.w/2} y={CAFE.z-CAFE.d/2} width={CAFE.w} height={CAFE.d} rx="1.5" fill={C.coral} stroke={C.edge} strokeWidth="1.3"/><circle cx={COMIC_LANDMARKS[2].x} cy={COMIC_LANDMARKS[2].z} r={localMap?5.6:7} fill={C.cream} stroke={C.edge} strokeWidth="1.3"/><MapIcon name="cafe" x={COMIC_LANDMARKS[2].x} z={COMIC_LANDMARKS[2].z} s={localMap?.5:.62}/></g>
  <g aria-label="Coral Cay Hostel and homes" data-coral-cay="hostel"><rect x={HOSTEL.x-HOSTEL.w/2} y={HOSTEL.z-HOSTEL.d/2} width={HOSTEL.w} height={HOSTEL.d} rx="1" fill={ROOF_TONES.tile[0]} stroke={C.edge} strokeWidth="1.3"/><path d={HOMES} fill={ROOF_TONES.tile[0]} stroke={C.edge} strokeWidth="1"/></g>
  {!localMap&&<MapIcon name="ferry" label="Ferry" x={COMIC_LANDMARKS[3].x} z={COMIC_LANDMARKS[3].z} s={1.05}/>}
 </g>;
});

/** stadium-fix13 (first-load JS): the switch-on map art (the new bowl, the shuttle line) is the lazy lib/town/stadium2/mapArt.tsx,
 *  handed over on S2RT.map by stadium2Land.s2Enter; null with the switch off (nothing drawn, today's map). */
export const s2Map=()=>{const L=(globalThis as {__fiStadium2Land?:import('@/lib/town/stadium2Gate').S2Land|null}).__fiStadium2Land;return L&&L.S2RT.map&&L;};
/** Roads, Lily Pond Park, the stadium, the buildings as roofs and the striped pitches (after the rail line). */
export const ComicMapTown=memo(function ComicMapTown({localMap,roads,buildings}:{localMap:boolean;roads:readonly Footprint[];buildings:readonly Footprint[]}){
 // one path per tone: wall rims (with the ink line), roofs inside them, an accent band along each front
 const walls=new Map<string,string>(),roofs=new Map<string,string>(),accents=new Map<string,string>(),add=(m:Map<string,string>,k:string,d:string)=>m.set(k,(m.get(k)??'')+d);
 const shops:{x:number;z:number}[]=[];
 for(const r of buildings){const def=r.name?COMIC_FACADES.get(r.name)?.def:undefined,x0=r.x-r.w/2,z0=r.z-r.d/2,rim=Math.min(1.5,r.w*.14,r.d*.14);
  add(walls,def?WALL_TONES[def.wall]:WALL_TONES.cream,box(x0,z0,r.w,r.d));add(roofs,ROOF_TONES[def?.roofTone??'tile'][0],box(x0+rim,z0+rim,r.w-rim*2,r.d-rim*2));
  if(def&&r.d>6)add(accents,ACCENTS[def.accent],box(x0+rim,z0+r.d-rim-Math.min(2.6,r.d*.22),r.w-rim*2,Math.min(2.6,r.d*.22)));
  if(r.name==='KONBINI')shops.push({x:r.x,z:r.z});}
 return <g data-comic-map="town">
  <path d={roads.map(r=>box(r.x-r.w/2,r.z-r.d/2,r.w,r.d)).join('')} fill={C.paving} stroke={C.paving} strokeWidth="3" strokeLinejoin="round"/>
  <path d={roads.map(r=>box(r.x-r.w/2,r.z-r.d/2,r.w,r.d)).join('')} fill={C.road}/>
  <g aria-label="Stadium Park" data-west-stadium="park">
   {PARK_LAWNS.map((l,i)=><ellipse key={'lawn'+i} cx={l.x} cy={l.z} rx={l.rx} ry={l.rz} fill={C.grass2}/>)}
   {PARK_GROVES.map(([gx,gz,gr],i)=><circle key={'grove'+i} cx={gx} cy={gz} r={gr*.62} fill={C.grove} stroke={C.edge} strokeWidth=".9"/>)}
   <rect aria-label="Stadium apron" data-west-stadium="apron" x={BOWL_APRON.x-BOWL_APRON.w/2} y={BOWL_APRON.z-BOWL_APRON.d/2} width={BOWL_APRON.w} height={BOWL_APRON.d} rx={BOWL_APRON.r} fill={C.paving}/>
   {STADIUM2&&(()=>{const w=s2WalkOutlinePoints();return w?<polygon aria-label="Stadium walk" data-west-stadium="walk" points={w.map(([x,z])=>`${f(x)},${f(z)}`).join(' ')} fill={C.paving}/>:null;})()}
   {PARK_PATHS.map((pts,i)=><polyline key={'park-path'+i} data-park-path={i} points={pts} fill="none" stroke={C.paving} strokeWidth={TRAIL_WIDTH} strokeLinecap="round" strokeLinejoin="round"/>)}
   <path aria-label="Lily pond" data-park-pond="" d={POND} fill={C.pond} stroke={C.edge} strokeWidth="3.4" strokeLinejoin="round"/><path d={POND} fill={C.pond} stroke={C.foam} strokeWidth="1.6" strokeLinejoin="round"/>
   <rect aria-label="Plaza" x={STADIUM_PLAZA.minX} y={STADIUM_PLAZA.minZ} width={STADIUM_PLAZA.maxX-STADIUM_PLAZA.minX} height={STADIUM_PLAZA.maxZ-STADIUM_PLAZA.minZ} rx="4" fill={C.paving}/>
  </g>
  <g aria-label="Stadium" data-west-stadium="bowl">
   {STADIUM2?s2Map()&&s2Map()!.S2RT.map!.s2MapBowl(P,C,PLAZA_ROAD):<>
   <rect x={P.x-P.bowlW/2+2} y={P.z-P.bowlL/2+2} width={P.bowlW-4} height={P.bowlL-4} rx="20" fill="#e3d6c0" stroke={C.edge} strokeWidth="2"/>
   {STANDS.flatMap(s=>standSpans(s).pieces.map(([a0,a1],i)=>{const r=standRect(s,s.inner,standBack(s),a0,a1);return <rect key={s.id+i} data-stadium-stand={s.id} x={r.x-r.w/2} y={r.z-r.d/2} width={r.w} height={r.d} rx="1.5" fill={s.team[0]} stroke={C.edge} strokeWidth="1.2"/>;}))}
   <rect aria-label="Stadium gate" x={STADIUM_GATE.x-3} y={STADIUM_GATE.z-STADIUM_GATE.halfWidth} width="6" height={STADIUM_GATE.halfWidth*2} rx="1.5" fill={C.yellow} stroke={C.edge} strokeWidth="1"/></>}
  </g>
  {[...walls].map(([tone,d])=><path key={'w'+tone} d={d} fill={tone} stroke={C.edge} strokeWidth="1.4" strokeLinejoin="round"/>)}
  {[...roofs].map(([tone,d])=><path key={'r'+tone} d={d} fill={tone}/>)}
  {[...accents].map(([tone,d])=><path key={'a'+tone} d={d} fill={tone}/>)}
  {PITCHES.map(p=><g key={p.id} data-comic-pitch={p.id}><rect x={p.x0-2.5} y={p.z0-2.5} width={p.w+5} height={p.l+5} rx="1.5" fill={p.court?'#3f8fba':C.pitch} stroke={C.edge} strokeWidth="1.5"/><path d={stripes(p.x0-2.5,p.z0-2.5,p.w+5,p.l+5)} fill={p.court?C.court:C.pitchStripe}/>
   <path d={box(p.x0,p.z0,p.w,p.l)+`M${f(p.x0)} ${f(p.z0+p.l/2)}h${f(p.w)}`} fill="none" stroke={C.line} strokeWidth={p.court?.9:1.2}/><circle cx={p.x0+p.w/2} cy={p.z0+p.l/2} r={Math.min(8.7,p.w*.16)} fill="none" stroke={C.line} strokeWidth={p.court?.9:1.2}/></g>)}
  {shops.map((s,i)=><MapIcon key={'shop'+i} name="konbini" label="Konbini" x={s.x} z={s.z} s={localMap?.8:.9}/>)}
 </g>;
});
