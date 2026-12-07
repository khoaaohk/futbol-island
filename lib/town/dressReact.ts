import type * as T from 'three';
import type {PropFollower,PropReactionCue,PropReactionKind,PropReactions,PropTagger} from '../graphics/propReactions';

/**
 * Kick reactions for the comic dressing (Dec 6 2026, owner: "kick / bump reactions on the island items that do not have them, similar
 * to kicking a tree and light pole"; _recovery-nov20/PROPS-AUDIT-DEC6.md). The dress builders (comicParkDress, comicPlazaDress,
 * comicHarbourDress, comicMatchdayDress, comicBeachDress, comicRoads) wrap a chosen kit's placement in `t.prop(kind, ...)`: world.ts
 * records that piece's vertex run in the merged chunk like any other tagged prop and lib/graphics/propReactions.ts animates it on a
 * ball hit. No new system, no geometry change: the tag only adds a prop-spec row (and, in the bake, that row). The dress tagger
 * (world.ts `dressProp`) does not round boxes, does not group for elevation and keeps the chunk meta's piece kinds unchanged.
 * Lettering: a place's sign quads are merged into ONE mesh; `quadTagger` notes which quads belong to a tagged kit so world.ts adds
 * those quads' vertex run to the kit's prop (the board's words move with the board).
 */
export type DressReactTools={prop?:PropTagger;propNow?:()=>object|null};

/** A kit's reaction: its kind, or [kind, its own sound] (kick-react2, audit: a metal bin / bike rack clanks instead of thud / tap). */
export type DressKind=PropReactionKind|readonly [PropReactionKind,PropReactionCue];
/** `build` inside the kit's reaction tag (when the place has a tagger and the kit a kind), else as is. */
export function dressReact<R>(t:DressReactTools,kind:DressKind|undefined,build:()=>R):R{
 if(!kind||!t.prop)return build();return typeof kind==='string'?t.prop(kind,build):t.prop(kind[0],build,kind[1]);}
/** Kick-react2 (audit: a buoy rack's / cage's rigid frame bent with the hanging buoys / mesh): the first `count` vertices of the kit are
 *  its frame, which moves at `gain` (0.1 like the goals' frames; 0 = still) while the rest (buoys, mesh, plants) moves fully. world.ts
 *  reads geometry.userData.propRigid while batching (two runs of the piece). Geometry unchanged. */
export function rigidFrame<K extends {geometry:T.BufferGeometry}>(k:K,count:number,gain:number):K{k.geometry.userData.propRigid=[count,gain];return k;}

/**
 * Kick-react2 (independent audit, strip 31: at night a comic lamp's halo stayed where its head had been while the lamp swayed). The comic
 * glow spots' halos (comicProps.ts glowSpot `halo`: 4 upright quads at the light, world.ts 'comic-glow-spot-instances') follow their lamp /
 * pole while it reacts (a PropFollower: nothing per frame until that lamp is hit; its 4 matrices' translations are written back exactly at
 * rest). The ground pools (flat instances) stay where they are. Returns how many halos were attached.
 */
export function followLampHalos(r:Pick<PropReactions,'follow'>,mesh:T.InstancedMesh):number{
 const a=mesh.instanceMatrix.array as Float32Array,groups=new Map<string,number[]>(),out={x:0,y:0,z:0};
 // every instance the buffer holds: by day the mesh draws only its first ones (mesh.count), the lamp halos come later
 for(let i=0;i<mesh.instanceMatrix.count;i++){const b=i*16;if(Math.abs(a[b+5])>.5)continue;// a flat pool keeps +y up; a halo quad stands upright
  const k=a[b+12]+','+a[b+13]+','+a[b+14];let l=groups.get(k);if(!l)groups.set(k,l=[]);l.push(i);}
 let n=0;
 for(const idx of groups.values()){const b0=idx[0]*16,x=a[b0+12],y=a[b0+13],z=a[b0+14],lo=Math.min(...idx),hi=Math.max(...idx)+1;
  const fn:PropFollower=move=>{if(move)move(x,y,z,out);else{out.x=x;out.y=y;out.z=z;}
   for(const i of idx){const b=i*16;a[b+12]=out.x;a[b+13]=out.y;a[b+14]=out.z;}
   mesh.instanceMatrix.addUpdateRange(lo*16,(hi-lo)*16);mesh.instanceMatrix.needsUpdate=true;};
  if(r.follow('lamp',x,z,fn)||r.follow('pole',x,z,fn))n++;}
 mesh.userData.haloFollowers=n;return n;
}

/** Each lettering quad is a PlaneGeometry (4 vertices), merged in push order. */
export const QUAD_VERTS=4;
/** [tag, first vertex, vertex count] runs of the merged sign mesh that belong to a tagged kit. */
export type PropQuadRun=[tag:object,first:number,count:number];
export function quadTagger(t:DressReactTools){const runs:PropQuadRun[]=[];return {
 /** Call with the index the next quad will take in the place's quad list (before the push). */
 note(index:number){const tag=t.propNow?.();if(!tag)return;const v=index*QUAD_VERTS,last=runs[runs.length-1];if(last&&last[0]===tag&&last[1]+last[2]===v)last[2]+=QUAD_VERTS;else runs.push([tag,v,QUAD_VERTS]);},
 /** On the merged sign mesh (world.ts reads userData.propQuads while batching). */
 apply(mesh:T.Mesh){if(runs.length)mesh.userData.propQuads=runs;},
};}
