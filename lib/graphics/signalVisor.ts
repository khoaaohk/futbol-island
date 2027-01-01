// One lens of a traffic signal (Dec 30 2026; owner: "the lights are not looking correct"): the numbers the baked housing (lib/town/world.ts) and the drawn
// lamps (trafficSignalLamps.ts) share, so that a lens always fills its ring and lies flat in it, under a visor that is closed onto the ring.
import * as T from 'three';
/** metres: gap = from lens to lens, ring = the ring's face in front of the head's middle, z = the lens just over it, r = the lens, in / out = the visor's inside and
 *  outside, glow = how far a lit lens shines, long / short = the visor's reach at its top and at its ends, ends = how far below the middle its ends hang (rad) */
export const SIGNAL_LENS={gap:.64,ring:.325,z:.333,r:.238,in:.25,out:.288,glow:.52,long:.23,short:.1,ends:.32} as const;
/** The ring behind a lens: a disc with an edge; its back stands in the head and is left out. */
export function signalRing(){const g=new T.CylinderGeometry(.285,.285,.09,14),ix=g.getIndex()!;g.setIndex([...ix.array].slice(0,g.groups[2].start));g.clearGroups();return g;}
/** The visor, its back edge at z = 0: longest at the top, cut away toward its ends. Fewer triangles than the half round one it replaces. */
export function signalVisor(){const {in:a,out:b,ends:e,long,short}=SIGNAL_LENS,s=new T.Shape();s.absarc(0,0,b,-e,Math.PI+e,false);s.absarc(0,0,a,Math.PI+e,-e,true);
 const g=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:4}),p=g.getAttribute('position');for(let i=0;i<p.count;i++)if(p.getZ(i)>.5){const u=Math.max(0,p.getY(i)/b);p.setZ(i,short+(long-short)*Math.sqrt(u));}
 g.computeVertexNormals();return g;}
