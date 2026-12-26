'use client';
/**
 * Where the divers are (Dec 26 2026): time per square of 80 m over a chart of the whole sea, with the island, the named places and the route of the Current for
 * orientation. Same ramp, bins, tooltip and keys as the island's own heat map (IslandHeatmap.tsx); the data is report.sea.dive (lib/analytics/seaReport.ts):
 * totals per square, added up on the players' devices. No way, no order and no time of day exist to draw.
 */
import {useMemo,useRef,useState,type CSSProperties,type KeyboardEvent,type PointerEvent,type ReactNode} from 'react';
import {GRID,PIECE,PIECE_X0,PIECE_Z0} from '@/lib/under/seaRegions';
import {POINTS} from '@/lib/under/currentLine';
import type {PlaceRow} from '@/lib/analytics/seaReport';
import {HEAT_BINS,IslandCoast,IslandLand,fmtEdge,heatBin,heatEdges} from './IslandHeatmap';
import {Tip,fmtDuration,fmtInt,fmtPct,useWidth,type TipState} from './charts';
import a from './admin.module.css';
import s from './SeaSection.module.css';

type Box=[number,number,number,number];
type Cell=[number,number,number];
const SEA:Box=[PIECE_X0+GRID.i0*PIECE,PIECE_Z0+GRID.j0*PIECE,(GRID.i1-GRID.i0+1)*PIECE,(GRID.j1-GRID.j0+1)*PIECE];
const ROUTE=(()=>{const p:string[]=[];for(let i=0;i+2<POINTS.length;i+=3)p.push(`${POINTS[i]},${POINTS[i+1]}`);return [...p,p[0]].join(' ');})();
/** The squares that hold nine tenths of the time, with room round them. */
function busyBox(cells:readonly Cell[]):Box{
 const all=cells.reduce((n,c)=>n+c[2],0);let n=0,x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;
 for(const [x,z,t] of cells){if(n>all*.9)break;n+=t;x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x+PIECE);z1=Math.max(z1,z+PIECE);}
 if(x1<x0)return SEA;
 const w=Math.max(640,x1-x0+PIECE),h=Math.max(560,z1-z0+PIECE,w*.6),W=Math.max(w,h);return [(x0+x1-W)/2,(z0+z1-h)/2,W,h];
}
/** The nearest named place, if there is one about here. */
export function seaNear(places:readonly PlaceRow[],x:number,z:number,within=130):PlaceRow|null{let best=within*within,p:PlaceRow|null=null;for(const q of places){const d=(q.x-x)**2+(q.z-z)**2;if(d<best){best=d;p=q;}}return p;}
const squareName=(places:readonly PlaceRow[],c:Cell)=>{const p=seaNear(places,c[0]+PIECE/2,c[1]+PIECE/2);return p?`near ${p.name}`:'open sea';};
export const squareRows=(cells:readonly Cell[],places:readonly PlaceRow[],total:number)=>cells.map(c=>[`x ${c[0]} to ${c[0]+PIECE}, z ${c[1]} to ${c[1]+PIECE}`,squareName(places,c),fmtDuration(c[2]*1000),total?fmtPct(c[2]/total):'0%']);

type Label={text:string;x:number;y:number};
/** Names that fit: the busiest places first, each above its mark or below it, never over another. `px` = metres of one screen pixel. */
function fit(places:readonly PlaceRow[],box:Box,px:number):Label[]{
 const out:Label[]=[],taken:Box[]=[],h=12*px,hits=(r:Box)=>taken.some(t=>r[0]<t[0]+t[2]&&t[0]<r[0]+r[2]&&r[1]<t[1]+t[3]&&t[1]<r[1]+r[3]);
 const marks=places.map((p):Box=>[p.x-5*px,p.z-5*px,10*px,10*px]);
 for(const p of [...places].sort((m,n)=>n.seconds-m.seconds)){const w=p.name.length*6.9*px;
  for(const y of [p.z-9*px,p.z+18*px]){const r:Box=[p.x-w/2-3*px,y-h,w+6*px,h*1.35];
   if(r[0]<box[0]||r[0]+r[2]>box[0]+box[2]||r[1]<box[1]||r[1]+r[3]>box[1]+box[3]||hits(r)||marks.some((m,i)=>places[i]!==p&&m[0]<r[0]+r[2]&&r[0]<m[0]+m[2]&&m[1]<r[1]+r[3]&&r[1]<m[1]+m[3]))continue;
   taken.push(r);out.push({text:p.name,x:p.x,y});break;}}
 return out;
}

export default function SeaHeatmap({cells,places}:{cells:Cell[];places:PlaceRow[]}){
 const [wrap,width]=useWidth<HTMLDivElement>(),svg=useRef<SVGSVGElement>(null);
 const [chosen,setChosen]=useState<'all'|'busy'|null>(null),[active,setActive]=useState<number|null>(null),[spot,setSpot]=useState<string|null>(null);
 // The whole sea is two kilometres wide: a phone opens on the part people go to.
 const view=chosen??(width>0&&width<520?'busy':'all'),busy=useMemo(()=>busyBox(cells),[cells]),box=view==='all'?SEA:busy,px=width>0?box[2]/width:2;
 const total=useMemo(()=>cells.reduce((n,c)=>n+c[2],0),[cells]),max=cells[0]?.[2]??0,edges=heatEdges(max),names=useMemo(()=>fit(places,box,px),[places,box,px]);
 const at=(x:number,z:number,content:ReactNode):TipState=>{
  const el=svg.current,host=wrap.current,m=el?.getScreenCTM();if(!el||!host||!m)return null;
  const r=host.getBoundingClientRect(),p=el.createSVGPoint();p.x=x;p.y=z;const q=p.matrixTransform(m);return {x:q.x-r.left,y:q.y-r.top,content};
 };
 const place=spot===null?null:places.find(p=>p.id===spot)??null,cell=active===null?null:cells[active]??null;
 const tip=place?at(place.x,place.z-7*px,<><strong>{place.name}</strong><br/><span>{place.visits?`${fmtInt(place.divers)} ${place.divers===1?'diver':'divers'} · ${fmtDuration(place.seconds*1000)}`:'nobody yet in this range'}</span></>)
  :cell?at(cell[0]+PIECE/2,cell[1],<><strong>{fmtDuration(cell[2]*1000)}</strong> · {total?fmtPct(cell[2]/total):'0%'} of the time under water<br/><span>{squareName(places,cell)}</span></>):null;
 const pick=(e:PointerEvent<SVGSVGElement>)=>{
  const el=e.currentTarget,m=el.getScreenCTM();if(!m)return;const p=el.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const w=p.matrixTransform(m.inverse());
  setSpot(seaNear(places,w.x,w.y,12*px)?.id??null);const i=cells.findIndex(c=>w.x>=c[0]&&w.x<c[0]+PIECE&&w.y>=c[1]&&w.y<c[1]+PIECE);setActive(i<0?null:i);
 };
 const key=(e:KeyboardEvent<SVGSVGElement>)=>{
  if(!cells.length)return;const i=active??-1;
  if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();setSpot(null);setActive(Math.min(cells.length-1,i+1));}
  else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();setSpot(null);setActive(Math.max(0,i-1));}
  else if(e.key==='Escape'){setActive(null);setSpot(null);}
 };
 const gone=()=>{setActive(null);setSpot(null);};
 return <div className={a.heat}>
  <div className={a.viewRow} role="group" aria-label="Map view">
   {([['all','Whole sea'],['busy','Where most time is']] as const).map(([id,label])=><button key={id} type="button" className={a.tableToggle} aria-pressed={view===id} onClick={()=>{setChosen(id);gone();}}>{label}</button>)}
  </div>
  <div className={a.plot} ref={wrap}>
   <svg ref={svg} className={a.heatSvg} viewBox={box.join(' ')} style={{aspectRatio:`${box[2]} / ${box[3]}`}} role="img" tabIndex={0}
    aria-label={`Map of the sea with the time spent in each square of 80 metres. ${cells.length} squares with time${cells[0]?`; the busiest is ${squareName(places,cells[0])}`:''}. Use the arrow keys to step through the busiest squares.`}
    onPointerMove={pick} onPointerDown={pick} onPointerLeave={gone} onFocus={()=>{if(cells.length)setActive(0);}} onBlur={gone} onKeyDown={key}>
    <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} className={a.heatSea}/>
    <IslandLand/>
    <g>{cells.map(c=><rect key={c[0]+' '+c[1]} x={c[0]+px} y={c[1]+px} width={PIECE-2*px} height={PIECE-2*px} rx={2*px} style={{fill:`var(--h${heatBin(c[2],max)})`}}/>)}</g>
    <IslandCoast/>
    <polyline points={ROUTE} className={s.route} fill="none"/>
    {cell&&!place&&<rect x={cell[0]} y={cell[1]} width={PIECE} height={PIECE} className={a.heatFocus}/>}
    <g>{places.map(p=><circle key={p.id} cx={p.x} cy={p.z} r={(p.id===spot?6:4)*px} className={s.place} data-none={p.visits?undefined:''}/>)}</g>
    <g className={a.heatLabels} style={{fontSize:12*px,strokeWidth:3*px}}>{names.map(l=><text key={l.text} x={l.x} y={l.y} textAnchor="middle">{l.text}</text>)}</g>
   </svg>
   <Tip tip={tip} width={width}/>
  </div>
  <ul className={a.heatLegend} aria-label="What the colours and marks mean">
   {Array.from({length:HEAT_BINS},(_,b)=><li key={b}><i style={{'--key':`var(--h${b})`} as CSSProperties}/>{b===0?`up to ${fmtEdge(edges[1])}`:b===HEAT_BINS-1?`over ${fmtEdge(edges[b])}`:`${fmtEdge(edges[b])}–${fmtEdge(edges[b+1])}`}</li>)}
   <li><i className={s.keyPlace}/>place with visitors</li><li><i className={s.keyPlace} data-none=""/>place without</li><li><i className={s.keyRoute}/>the Current</li>
  </ul>
 </div>;
}
