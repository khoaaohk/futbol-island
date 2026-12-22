import {lagOn} from '@/lib/lagSwitches';
import {castleMarks} from '@/lib/town/castleMarks';
import type {MapLayout} from '@/lib/town/mapLayout';
/** A small sand castle at every castle beach, on the minimap and the travel map (owner, Dec 22 2026; no key entry). Static, part of the
 *  memoized terrain. Only with the sand castle game (`lag_sand`). */
export default function CastleMapMarks({layout,ink}:{layout:MapLayout|null;ink:string}){
 if(!lagOn('sand'))return null;
 return <g data-castle-marks="" pointerEvents="none">{castleMarks(layout).map(m=><g key={m.id} aria-label="Sand castle beach" data-castle-mark={m.id} transform={`translate(${m.x} ${m.z}) scale(${m.r/12})`} strokeLinejoin="round">
  {/* a pale rim keeps it readable on sand, grass and sea */}
  <path d="M-12 11V-4h3v3h3v-3h2v-6h2.5v2.5h3V-10H4v6h2v3h3v-3h3v15z" fill="#fff8e5" stroke="#fff8e5" strokeWidth="6"/>
  <path d="M-12 11V-4h3v3h3v-3h2v-6h2.5v2.5h3V-10H4v6h2v3h3v-3h3v15z" fill="#eab765" stroke={ink} strokeWidth="2.4"/>
  <path d="M-2.8 11V6a2.8 2.8 0 0 1 5.6 0v5z" fill={ink}/>
 </g>)}</g>;
}
