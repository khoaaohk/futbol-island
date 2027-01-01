// Where the cliffs' foot dips under the island's own lawn it was sand (the net only knew its height): a strip of sand between two lawns, cut off in ruled lines where the
// flat lawn begins (Khoa's picture of the way beside the cliffs, Dec 31 2026). There it is lawn as well now, out to the lawn's own edge. Numbers only, once, before the mesh is laid.
import type {Part} from './mesh';
/** Metres the lawn's torn rim reaches past its outline (surfaceEdges.ts). */const PAST=.5,/** higher up the hill's own numbers count */FOOT=1.2;
export function meetLawn(parts:readonly Part[],inLawn:(x:number,z:number)=>number):number{let n=0;for(const p of parts)for(let i=0;i<p.shore.length;i++){if(p.mix[i*4+3]<0||p.pos[i*3+1]>FOOT||p.mix[i*4]>=6)continue;const d=inLawn(p.pos[i*3],p.pos[i*3+2])+PAST;if(d>-3&&d>p.mix[i*4]){p.mix[i*4]=Math.min(6,d);n++;}}return n;}
