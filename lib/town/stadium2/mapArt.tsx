/**
 * stadium-fix13 (Dec 12 2026, first-load JS): the switch-on MAP art, moved out of the first-load map components (IslandMapComic.tsx
 * S2Bowl, TrainMapMarks.tsx's shuttle line). A lazy chunk: stadium2Land.s2Enter fetches it the moment the switch is handed over (before
 * the game chunk), onto S2RT.map; the map components call it through the handed-over global and draw nothing extra with the switch off.
 * No imports beyond React's JSX runtime: the map hands its colours / pins / destination helper in.
 */
import {STADIUM_NAME} from '../../stadium/dripfc';/* Dec 14 2026: the stadium's name (the switch; a tiny pure module) */
type MapColours={ink:string;/** the soft edge of what stands on the ground (IslandMapComic COMIC_MAP) */edge:string;yellow:string;paving:string};type Box={minX:number;maxX:number;minZ:number;maxZ:number};
/** The NEW bowl at its true size and place (stadium2/layout.ts numbers: outer wall E/W 82.5 / N/S 102.5 m from the centre, the stands'
 *  inner edge 40 / 57.5, the rim from 64 / 81.5): the stand ring in the four stands' colours, the rooftop rim, the Main Entrance on the
 *  plaza axis (east), the West Gate and the four corner gates. (stadium-fix7 / fix8, was IslandMapComic S2Bowl.) */
export const S2_MAP_BOWL={ew:{wall:82.5,rim:64,inner:40},ns:{wall:102.5,rim:81.5,inner:57.5},gate:5,west:-370} as const;
function rr(cx:number,cz:number,hw:number,hl:number,r:number){return `M${cx-hw+r} ${cz-hl}H${cx+hw-r}A${r} ${r} 0 0 1 ${cx+hw} ${cz-hl+r}V${cz+hl-r}A${r} ${r} 0 0 1 ${cx+hw-r} ${cz+hl}H${cx-hw+r}A${r} ${r} 0 0 1 ${cx-hw} ${cz+hl-r}V${cz-hl+r}A${r} ${r} 0 0 1 ${cx-hw+r} ${cz-hl}Z`;}
export function s2MapBowl(P:{x:number;z:number},C:MapColours,R:Box|null){const S2B=S2_MAP_BOWL,x=P.x,z=P.z,W=S2B.ew,N=S2B.ns,out=rr(x,z,W.wall,N.wall,34),rim=rr(x,z,W.rim,N.rim,24),inner=rr(x,z,W.inner,N.inner,8);
 return <><g data-west-stadium="s2-bowl">
  <path aria-label={`${STADIUM_NAME} rim`} d={out+rim} fillRule="evenodd" fill="#e3d6c0" stroke={C.edge} strokeWidth="2"/>
  <path aria-label="Stadium stands" d={rim+inner} fillRule="evenodd" fill="#c96b4b" stroke={C.edge} strokeWidth="1.2"/>
  {[[0,-1],[0,1],[-1,0],[1,0]].map(([sx,sz],i)=><path key={i} d={sx?`M${x+sx*W.inner} ${z-N.inner+10}V${z+N.inner-10}`:`M${x-W.inner+10} ${z+sz*N.inner}H${x+W.inner-10}`} stroke={['#e8b730','#2f9a5a','#2f7fd0','#d04a3a'][i]/* N, S, W, E: the old map's stand colours */} strokeWidth="5"/>)}
  <rect aria-label="Main Entrance" data-s2-map-gate="main" x={x+W.wall-3} y={z-S2B.gate} width="6" height={S2B.gate*2} rx="1.5" fill={C.yellow} stroke={C.edge} strokeWidth="1"/>
  <rect aria-label="West Gate" data-s2-map-gate="west" x={x-W.wall-3} y={z-S2B.gate} width="6" height={S2B.gate*2} rx="1.5" fill={C.yellow} stroke={C.edge} strokeWidth="1"/>
  {/* stadium-fix8: the four corner gates (stadium2/layout.ts gate-a..d: the middle facet of each corner, A north-east, B south-east,
      C south-west, D north-west) as small ticks across the wall where the rounded corner turns 45 degrees */}
  {([['A',1,-1],['B',1,1],['C',-1,1],['D',-1,-1]] as const).map(([id,sx,sz])=>{const R=34,k=Math.SQRT1_2,cx=x+sx*(W.wall-R+R*k),cz=z+sz*(N.wall-R+R*k);
   return <path key={id} aria-label={'Gate '+id} data-s2-map-gate={'corner-'+id.toLowerCase()} d={`M${cx-sx*k*3} ${cz-sz*k*3}L${cx+sx*k*4} ${cz+sz*k*4}`} stroke={C.yellow} strokeWidth="4" strokeLinecap="round"/>;})}
 </g>{s2MapGlobe(C)}{R&&<rect aria-label="Stadium Road" data-west-stadium="road" x={R.minX-.5} y={R.minZ} width={R.maxX-R.minX+.5} height={R.maxZ-R.minZ} fill={C.paving}/>/* the plaza's road band (was in the park group, drawn just before the bowl) */}</>;}
type Dest=(to:never,label:string)=>object;
/** stadium-shuttle (stage 1, was TrainMapMarks.tsx): the Stadium Shuttle in the stadium green, its three stops; the Stadium stop is a travel pin. */
export function s2ShuttleMarks(SH:{points:string;colour:string;pins:readonly {id:string;x:number;z:number}[];on?:boolean;links?:readonly string[]},localMap:boolean,destination:Dest,INK:string){
 /* ROUND4-Q10 (bus service off: shuttleLine S2_SHUTTLE_ON): the road and its two links to the town drawn as an island street (the map's
    paving edge + its road), no stops, no travel pin */
 if(SH.on===false)return <g data-s2-road-link="">{[SH.points,...(SH.links??[])].map((pts,i)=><polyline key={i} points={pts} fill="none" stroke={INK} strokeWidth={localMap?3.6:5.6} strokeLinecap="round" strokeLinejoin="round"/>)}
  {[SH.points,...(SH.links??[])].map((pts,i)=><polyline key={'c'+i} points={pts} fill="none" stroke="#9aa39c" strokeWidth={localMap?2.2:3.6} strokeLinecap="round" strokeLinejoin="round"/>)}</g>;
 return <g data-shuttle-line=""><polyline points={SH.points} fill="none" stroke={INK} strokeWidth={localMap?3.6:5.6} strokeLinecap="round"/><polyline points={SH.points} fill="none" stroke={SH.colour} strokeWidth={localMap?2.2:3.6} strokeLinecap="round"/><polyline points={SH.points} fill="none" stroke="#fff8e5" strokeWidth={localMap?.6:1} strokeDasharray={localMap?'2 3':'3 4'} strokeLinecap="round"/* stadium-shuttle2: a road, not a railway: the dashed centre line */ />
  {SH.pins.map(p=><g key={p.id} data-shuttle-stop={p.id} {...(p.id==='stadium'?destination('station-stadium' as never,'Stadium shuttle stop'):{})}><circle cx={p.x} cy={p.z} r={localMap?3:5} fill="#fff8e5" stroke={SH.colour} strokeWidth={localMap?1.4:2.4}/>{!localMap&&p.id==='stadium'&&<circle cx={p.x} cy={p.z} r="12" fill="transparent"/>}</g>)}</g>;}
/** plaza-globe (Dec 12 2026): the World Globe on the north plaza as a round landmark. Its place comes from the bowl chunk (globe/placement.ts
 *  through the handed-over runtime: S2RT.mod.globeMapMark), so this file keeps no numbers and no imports; nothing before the chunk is in. */
function s2MapGlobe(C:MapColours){const m=(globalThis as {__fiStadium2Land?:{S2RT?:{mod?:{globeMapMark?:()=>{x:number;z:number;r:number;R:number;label:string}}|null}}|null}).__fiStadium2Land?.S2RT?.mod?.globeMapMark?.();
 if(!m)return null;return <g data-s2-map-globe="" aria-label={m.label}><circle cx={m.x} cy={m.z} r={m.R} fill="#e3d6c0" stroke={C.edge} strokeWidth="1.2"/>
  <circle cx={m.x} cy={m.z} r={m.r} fill="#14304a" stroke={C.edge} strokeWidth="1.2"/><path d={`M${m.x-m.r*.55} ${m.z-m.r*.2}q${m.r*.3} ${-m.r*.45} ${m.r*.6} ${-m.r*.1}t${m.r*.5} ${m.r*.35}M${m.x-m.r*.3} ${m.z+m.r*.35}q${m.r*.4} ${-m.r*.2} ${m.r*.7} ${m.r*.05}`} stroke="#4fd08a" strokeWidth={m.r*.22} fill="none" strokeLinecap="round"/>
  <text x={m.x} y={m.z+m.R+9} textAnchor="middle" fontSize="9" fontWeight="800" fill={C.ink}>World Globe</text></g>;}
