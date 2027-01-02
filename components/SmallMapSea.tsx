'use client';
// The small round map out at sea and round the west cliffs (Dec 31 2026): the arrow to the nearest shore, dive places, names (lib/town/seaMarks.ts decides what and where).
// Heat: no loop, no timer, nothing while the map is folded away. It listens to the 150 ms position the island publishes anyway, looks again after 3 m of way and draws only when
// what it says changed. What lies IN the water is one small layer (never larger than the circle) that goes with the map on the island's own frames; arrow and rim stand still.
import {memo,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {PositionStore} from '@/lib/town/positionStore';
import {cove} from '@/lib/town/shoreHills/gate';
import {ISLAND_SHORE} from '@/lib/town/shoreline';
import {CAY_NAME,CAY_SHORE,SANDBARS} from '@/lib/town/coralCay';
import {SUMMIT_NAME,SUMMIT_SHORE} from '@/lib/town/summitIsle';
import {EAST_PIER,JETTY_PATH} from '@/lib/town/eastPier';
import {onLand} from '@/lib/town/landmass';
import {QUIET,quietMark} from '@/lib/town/mapSheet';
import {cave,caveSeen} from '@/lib/cave/gate';
import {DIVES,HOME_ANCHORS,ROUND,seaLayout,SIZE,CAVE_PLACE,WEST_PLACES,type Name,type SeaData,type SeaLayout} from '@/lib/town/seaMarks';
let data:SeaData|null=null;
/** Every coast once, from the world's own outlines. */
export const seaData=():SeaData=>data??=(()=>{const C=cove(),W=C?.WEST,places=W?cave()&&caveSeen()?[...WEST_PLACES,CAVE_PLACE]:WEST_PLACES:[];
 return {home:'Futbol Island',dives:DIVES,places,anchors:[...HOME_ANCHORS,...places.filter(p=>p.id!=='nando'/* a house in the water, no shore */)],coasts:[{pts:C?.wholeCoast()??ISLAND_SHORE},...(W?.islands()??[]).map(pts=>({pts})),{pts:CAY_SHORE,name:CAY_NAME},{pts:SUMMIT_SHORE,name:SUMMIT_NAME},
  ...SANDBARS.map(s=>({pts:s.outline,name:s.name})),{pts:JETTY_PATH.filter((p,i)=>p.x>=EAST_PIER.wallX&&(i%6===0||i===JETTY_PATH.length-1)),open:true,name:'East Jetty'}]};})();
const STEP=3;
const Words=({n}:{n:Name})=><text textAnchor="middle" fontSize={SIZE.fs}>{n.lines.map((l,i)=><tspan key={i} x={n.x} y={n.z+SIZE.line*(i-(n.lines.length-1)/2)+SIZE.fs*.35}>{l}</tspan>)}</text>;
function SmallMapSea({store,active,radius}:{store:PositionStore;active:boolean;radius:number}){
 const [shown,setShown]=useState<{l:SeaLayout;x:number;z:number}|null>(null),near=useRef<SVGSVGElement>(null);
 useEffect(()=>{if(!active)return;let key='',lx=NaN,lz=NaN,last:SeaLayout|null=null;
  const look=()=>{const {x,z}=store.getSnapshot();if(Math.hypot(x-lx,z-lz)<STEP)return;lx=x;lz=z;const l=seaLayout(seaData(),x,z,radius,onLand(x,z),last);last=l;
   /* what stands in the water keeps its place while one moves: its distance from here is no change */
   const s=l.shore,k=JSON.stringify([s&&[s.lines,s.turn,Math.round(s.x/3),Math.round(s.z/3)],l.rim,l.near.map(n=>[n.id,n.glyph,n.name&&[Math.round(n.name.x-n.x),Math.round(n.name.z-n.z)]])]);if(k===key)return;key=k;setShown({l,x,z});};
  look();return store.subscribe(look);},[store,active,radius]);
 useLayoutEffect(()=>{const el=near.current;if(!shown||!el||!active)return;let was='';
  const go=(x:number,z:number)=>{const t=`translate(${((shown.x-x)/(radius*2)*100).toFixed(2)}%, ${((shown.z-z)/(radius*2)*100).toFixed(2)}%)`;if(t!==was){was=t;el.style.transform=t;}};
  const p=store.getSnapshot();go(p.x,p.z);return store.subscribeFrame(go);},[shown,store,active,radius]);
 if(!shown)return null;const {l}=shown,view=`${-ROUND} ${-ROUND} ${ROUND*2} ${ROUND*2}`;
 return <>
  {l.near.length>0&&<svg ref={near} className="minimap-sea" data-sea-marks="near" viewBox={view} aria-hidden="true">{l.near.map(n=><g key={n.id} data-sea-mark={n.id}>
   {n.glyph&&<g transform={`translate(${n.x} ${n.z}) scale(${SIZE.disc/9})`} dangerouslySetInnerHTML={{__html:quietMark(n.glyph,QUIET.sea)}}/>}{n.name&&<Words n={n.name}/>}</g>)}</svg>}
  <svg className="minimap-sea" data-sea-marks="rim" viewBox={view} aria-hidden="true">
   {l.rim.map(n=><g key={n.id} data-sea-mark={n.id} transform={`translate(${n.x} ${n.z})`}><path d="M-4.6-7.6 0-13 4.6-7.6z" transform={`rotate(${n.turn})`} fill={QUIET.sea}/><g transform={`scale(${SIZE.rim/9})`} dangerouslySetInnerHTML={{__html:quietMark(n.glyph,QUIET.sea)}}/></g>)}
   {l.shore&&<g data-sea-shore={l.shore.id}>{l.shore.turn!==null&&<path className="minimap-sea-arrow" d="M0-7.5 7.5 6 0 2.6-7.5 6z" transform={`translate(${l.shore.ax} ${l.shore.az}) rotate(${l.shore.turn})`}/>}<Words n={l.shore}/></g>}
  </svg></>;
}
export default memo(SmallMapSea);
