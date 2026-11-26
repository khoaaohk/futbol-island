import type {DrillMap as Map} from '@/lib/site/skillMovePages';
/**
 * Any move's drill set-up, drawn from its data (lib/site/skillMovePages.ts `drill.map`): a 300 x 220 pitch from above, orange cones,
 * red cone defenders, the player and ball, the dribble (dashed), the fake (dotted) and the move's own path (gold, with its arrow
 * head), and short labels. `labels` swaps the words (the Spanish page), one for one with the map's.
 */
export default function DrillMap({map,id,labels,alt}:{map:Map;id:string;labels?:readonly string[];alt?:string}){
 const t=`${id}-t`;
 return <svg viewBox="0 0 300 220" role="img" aria-labelledby={t}><title id={t}>{alt??map.alt}</title>
  <rect x="8" y="8" width="284" height="204" rx="14" fill="#7fae62"/>
  <g fill="#f08a3c">{map.cones.map(([x,y])=><path key={`c${x}-${y}`} d={`M${x-7} ${y+6}L${x} ${y-9}L${x+7} ${y+6}Z`}/>)}
   {map.defenders.map(([x,y])=><path key={`d${x}-${y}`} d={`M${x-7} ${y+10}L${x} ${y-10}L${x+7} ${y+10}Z`} fill="#c4475a"/>)}</g>
  <g fill="#fff3d2" fontFamily="system-ui,sans-serif" fontSize="13" fontWeight="800">{map.labels.map((l,i)=>l.big?<text key={i} x={l.x} y={l.y}>{labels?.[i]??l.t}</text>:null)}</g>
  {map.paths.map(p=>p.kind==='move'
   ?<g key={p.d}><path d={p.d} stroke="#ffd451" strokeWidth="4" fill="none"/>{p.head&&<path d={p.head} stroke="#ffd451" strokeWidth="4" fill="none" strokeLinejoin="round"/>}</g>
   :<path key={p.d} d={p.d} stroke="#fff3d2" strokeWidth={p.kind==='dribble'?3:2} strokeDasharray={p.kind==='dribble'?'6 6':'2 6'} fill="none" opacity={p.kind==='fake'?.75:undefined}/>)}
  <circle cx={map.player[0]} cy={map.player[1]} r="9" fill="#244d40"/><circle cx={map.ball[0]} cy={map.ball[1]} r="5" fill="#fff"/>
  <g fill="#fff3d2" fontFamily="system-ui,sans-serif" fontSize="12">{map.labels.map((l,i)=>l.big?null:<text key={i} x={l.x} y={l.y}>{labels?.[i]??l.t}</text>)}</g>
 </svg>;
}
