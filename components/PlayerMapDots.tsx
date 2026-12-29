'use client';
// Other players on the travel map (Nov 13 2026; owner: "2 on now" but nobody near and no way to find them). One soft, unnamed dot per
// 25 m cell where other players of my public world are (the relay's S.Map: counts only, no ids, names or exact spots), with a count
// badge above one. Drawn under the friend dots (a world has none: party friends never share a public world) and under "You".
// The sea's side of the map shows the same dots by the same rules (lib/under/crowd.ts, Dec 29 2026).
// Kid safety: not tappable, no tooltip, no travel target; the cell I stand in is left out (lib/town/playerMarks.ts).
// Heat: nothing runs while the map is closed; while it is open the dots re-render only when the cells change (at most every 5 s).
import {memo,useContext,useEffect,useState} from 'react';
import {MapLive} from './mapLive';
import {multiplayerEnabled} from '@/lib/multiplayer/config';
import {mapDots} from '@/lib/multiplayer/mapDots';
import {publicDraw} from '@/lib/graphics/remotePublic';
import {FLIGHT_BOUNDS} from '@/lib/town/simulation';
import {playerDots,playerMark,type PlayerDot} from '@/lib/town/playerMarks';
import type {MapCell} from '@/multiplayer/protocol';

const NONE:readonly MapCell[]=[];
const read=()=>publicDraw.isPublic()?mapDots.get():NONE;

/** The latest cells while `live` (the map is open) in a public world; [] (and no listener) otherwise. */
export function useMapCells(live:boolean):readonly MapCell[]{
 const [cells,setCells]=useState<readonly MapCell[]>(NONE);
 useEffect(()=>{
  if(!live||!multiplayerEnabled()){setCells(NONE);return;}
  const sync=()=>setCells(read());sync();
  return mapDots.subscribe(sync);
 },[live]);
 return cells;
}

const drawn=(cells:readonly MapCell[],me?:{x:number;z:number}|null):PlayerDot[]=>playerDots(cells,me??null,FLIGHT_BOUNDS);
/** True while the open map has a dot of another player on it: the key then lists "Players" (not while the only others stand in my own cell: they have no dot). */
export function usePlayersOnMap(live:boolean,me?:{x:number;z:number}|null):boolean{return drawn(useMapCells(live),me).length>0;}

function PlayerMapDots({live,me}:{live:boolean;me?:{x:number;z:number}}){
 const cells=useMapCells(live),{size}=useContext(MapLive);
 if(!cells.length)return null;
 const dots=drawn(cells,me);
 if(!dots.length)return null;
 return <g className="map-player-dots" data-player-dots="" pointerEvents="none" aria-hidden="true">{dots.map(d=>
  <g key={d.key} data-player-dot={d.n} transform={`translate(${d.x} ${d.z}) scale(${size})`} dangerouslySetInnerHTML={{__html:playerMark(d.n)}}/>)}</g>;
}
export default memo(PlayerMapDots);
