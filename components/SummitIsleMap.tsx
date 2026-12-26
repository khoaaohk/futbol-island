import {INTERIOR_GRASS_COLOR} from '@/lib/town/shoreline';
import {COMIC_MAP,MapIcon} from './IslandMapComic';
import {COMIC_LANDMARKS} from '@/lib/town/mapLayout';
import {SUMMIT_SHORE,SUMMIT_LAWN,SUMMIT_TERRACE,SUMMIT_PITCH,SUMMIT_FENCE,SUMMIT_PATHS,SUMMIT_PATH_WIDTH,SANDBAR_PATH,SANDBAR_NAME,SUMMIT_NAME,SUMMIT_CENTER,sandbarHalfWidth,summitContours,type IslePoint} from '@/lib/town/summitIsle';
// Summit Isle on the island maps (IslandOverview: the travel map and the minimap), Oct 12 2026. Drawn like Coral Cay: sand and
// grass, then the green peak as stepped contour tints every 8 m (they follow its spurs and gullies, packed tight near the top), the
// summit's flat with the Summit 5s pitch on it (labelled "5v5" like the other pitches), the trails and the slim sandbar. Static
// strings with fixed precision (SSR and every browser agree), built once at import.
const pt=(p:IslePoint)=>`${Math.round(p.x*100)/100},${Math.round(p.z*100)/100}`;
const pts=(list:IslePoint[])=>list.map(pt).join(' ');
const SHORE=pts(SUMMIT_SHORE.filter((_,i)=>i%2===0)),LAWN=pts(SUMMIT_LAWN),TERRACE_PTS=pts(SUMMIT_TERRACE);
// title-smooth (Dec 2 2026): the contours trace the peak's height field (6 x 144 rays): ~30 ms Chrome / ~80 ms WebKit phone at import,
// inside the game module's one evaluation on the title. Built on the first map render instead (same strings; the map is never on the title).
let contours:{h:number;fill:string;points:string}[]|null=null;
const HEIGHTS=[8,16,24,32,40,48],CONTOURS_LAZY=()=>contours??=summitContours(HEIGHTS,144).map((line,i)=>({h:HEIGHTS[i],fill:['#73a07a','#6e9b74','#68956d','#638f67','#5f8a63','#7d8f74'][i],points:pts(line)}));
const PATHS=SUMMIT_PATHS.map(p=>pts(p.filter((_,i)=>i%2===0||i===p.length-1)));
const SANDBAR=(()=>{const side=(sign:number)=>SANDBAR_PATH.map((p,i)=>{const q=SANDBAR_PATH[Math.min(SANDBAR_PATH.length-1,i+1)],o=SANDBAR_PATH[Math.max(0,i-1)],tx=q.x-o.x,tz=q.z-o.z,l=Math.hypot(tx,tz)||1,w=sandbarHalfWidth(p.s)*sign;return {x:p.x+tz/l*w,z:p.z-tx/l*w};});
 return pts([...side(1),...side(-1).reverse()]);})();
const P=SUMMIT_PITCH,F=SUMMIT_FENCE;
/** Comic look (map restyle, Nov 28 2026): the same shapes in the comic map's colours, an ink line round the island, cleaner contours. */
const COMIC_CONTOURS=['#84c763','#79bd5d','#6db257','#62a652','#5b9b50','#93a58a'];
/** `pitchProps`: the travel-map button props for the Summit 5s (IslandOverview's destination helper, Oct 13 2026: "make the 5v5
 *  field clickable to be transported there"); a transparent pad round the fence keeps the tap target generous. */
export default function SummitIsleMap({localMap,pitchProps,labels=true,comic=false}:{localMap:boolean;pitchProps?:Record<string,unknown>;/** false on the travel map: its names are drawn by the label layer (lib/town/mapLayout.ts) */labels?:boolean;comic?:boolean}){
 if(comic)return <g aria-label={SUMMIT_NAME} data-summit-isle="island">
  <polygon aria-label={SANDBAR_NAME} data-summit-isle="sandbar" points={SANDBAR} fill={COMIC_MAP.sand}/>
  <polygon data-summit-isle="shore" points={SHORE} fill={COMIC_MAP.sand}/>
  <polygon aria-label="Summit Isle grass" points={LAWN} fill={COMIC_MAP.grass} stroke={COMIC_MAP.grove} strokeWidth="1.4"/>
  <g aria-label="Summit Isle mountain (50 m)" data-summit-isle="mountain">
   {CONTOURS_LAZY().map((c,i)=><polygon key={c.h} points={c.points} fill={COMIC_CONTOURS[i]} stroke={COMIC_MAP.grove} strokeWidth={localMap?.5:.9} strokeLinejoin="round"/>)}
   <polygon aria-label="Summit" points={TERRACE_PTS} fill="#b5df92" stroke={COMIC_MAP.ink} strokeWidth={localMap?.8:1.2} strokeLinejoin="round"/></g>
  {PATHS.map((p,i)=><polyline key={'summit-path'+i} points={p} fill="none" stroke={COMIC_MAP.paving} strokeWidth={SUMMIT_PATH_WIDTH} strokeLinejoin="round" strokeLinecap="round"/>)}
  <g aria-label="Summit 5s open practice pitch" data-summit-isle="pitch" {...pitchProps}>
   <rect data-summit-isle="pitch-tap" x={P.x-F.halfX-14} y={P.z-F.halfZ-14} width={F.halfX*2+28} height={F.halfZ*2+28} fill="transparent"/>
   <rect x={P.x-P.length/2-2} y={P.z-P.width/2-2} width={P.length+4} height={P.width+4} rx="1.5" fill={COMIC_MAP.pitch} stroke={COMIC_MAP.ink} strokeWidth="1.5"/>
   <path d={[1,3,5].map(i=>`M${P.x-P.length/2-2+i*(P.length+4)/6} ${P.z-P.width/2-2}h${(P.length+4)/6}v${P.width+4}h${-(P.length+4)/6}z`).join('')} fill={COMIC_MAP.pitchStripe}/>
   <rect x={P.x-P.length/2} y={P.z-P.width/2} width={P.length} height={P.width} fill="none" stroke={COMIC_MAP.line} strokeWidth="1.2"/>
  </g>
  <MapIcon name="peak" label="Summit peak" x={COMIC_LANDMARKS[1].x} z={COMIC_LANDMARKS[1].z} s={localMap?.9:1.15}/>
 </g>;
 return <g aria-label={SUMMIT_NAME} data-summit-isle="island">
  <polygon aria-label={SANDBAR_NAME} data-summit-isle="sandbar" points={SANDBAR} fill="#f1d6a1" stroke="#e1d3ae" strokeWidth="1.5"/>
  <polygon data-summit-isle="shore" points={SHORE} fill="#f1d6a1" stroke="#e1d3ae" strokeWidth="4"/>
  <polygon aria-label="Summit Isle grass" points={LAWN} fill={INTERIOR_GRASS_COLOR}/>
  <g aria-label="Summit Isle mountain (50 m)" data-summit-isle="mountain">
   {CONTOURS_LAZY().map(c=><polygon key={c.h} points={c.points} fill={c.fill} stroke="#4c7550" strokeWidth={localMap?.45:.8} strokeOpacity=".6"/>)}
   <polygon aria-label="Summit" points={TERRACE_PTS} fill="#94b98f" stroke="#4c7550" strokeWidth={localMap?.8:1.2}/></g>
  {PATHS.map((p,i)=><polyline key={'summit-path'+i} points={p} fill="none" stroke="#dcdbb8" strokeWidth={SUMMIT_PATH_WIDTH} strokeLinejoin="round" strokeLinecap="round"/>)}
  <g aria-label="Summit 5s open practice pitch" data-summit-isle="pitch" {...pitchProps}>
   <rect data-summit-isle="pitch-tap" x={P.x-F.halfX-14} y={P.z-F.halfZ-14} width={F.halfX*2+28} height={F.halfZ*2+28} fill="transparent"/>
   <rect x={P.x-F.halfX} y={P.z-F.halfZ} width={F.halfX*2} height={F.halfZ*2} fill="none" stroke="#9d805b" strokeWidth=".8"/>
   <rect x={P.x-P.length/2} y={P.z-P.width/2} width={P.length} height={P.width} fill="#6e9678" stroke="#fff0cc" strokeWidth="1.5"/>
   {labels&&<text x={P.x} y={P.z+(localMap?3.5:5.5)} textAnchor="middle" fill="#fff5d5" stroke="#294f43" strokeWidth="3" paintOrder="stroke" fontSize={localMap?10:16} fontWeight="700">OPEN</text>}{/* owner Nov 25 2026: the practice pitch reads OPEN on the map, not 5v5 */}
  </g>
  {!localMap&&labels&&<text x={SUMMIT_CENTER.x-92} y={SUMMIT_CENTER.z+48} textAnchor="middle" fill="#fff5d5" stroke="#294f43" strokeWidth="3" paintOrder="stroke" fontSize="11" fontWeight="700">SUMMIT ISLE</text>}
  {localMap&&<text x={SUMMIT_CENTER.x} y={SUMMIT_CENTER.z+54} textAnchor="middle" fontSize="9" fill="#76583a" fontWeight="700">SUMMIT ISLE</text>}
 </g>;
}
