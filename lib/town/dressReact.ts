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
 * pole while it reacts. The night atmosphere rebuilds that mesh (by day it holds only the dusk-lit spots), so each dress lamp / pole gets a
 * PropFollower that looks the mesh(es) up when ITS reaction starts (`find`, once per hit, never per frame), takes the halo instances
 * inside the prop's bounds, moves their translations with the head and writes the saved values back exactly at rest. Ground pools
 * (flat instances) stay. Nothing runs until such a prop is hit. Returns how many followers were registered.
 */
export function followLampHalos(r:Pick<PropReactions,'follow'|'specs'>,find:()=>readonly T.InstancedMesh[]):number{
 let n=0;const out={x:0,y:0,z:0},PAD=.35;
 for(const s of r.specs()){if(!s.dress||s.kind!=='lamp'&&s.kind!=='pole')continue;
  let live:{mesh:T.InstancedMesh;idx:number[];rest:Float32Array}[]|null=null;
  const start=()=>{live=[];for(const mesh of find()){const a=mesh.instanceMatrix.array as Float32Array,idx:number[]=[];
    for(let i=0;i<mesh.instanceMatrix.count;i++){const b=i*16;if(Math.abs(a[b+5])>.5)continue;// a flat pool keeps +y up; a halo quad stands upright
     const x=a[b+12],y=a[b+13],z=a[b+14];if(x>=s.min.x-PAD&&x<=s.max.x+PAD&&z>=s.min.z-PAD&&z<=s.max.z+PAD&&y>=s.min.y&&y<=s.max.y+PAD)idx.push(i);}
    if(idx.length){const rest=new Float32Array(idx.length*3);idx.forEach((i,k)=>{rest[k*3]=a[i*16+12];rest[k*3+1]=a[i*16+13];rest[k*3+2]=a[i*16+14];});live.push({mesh,idx,rest});}}};
  const fn:PropFollower=move=>{if(move&&!live)start();if(!live)return;
   for(const {mesh,idx,rest} of live){const a=mesh.instanceMatrix.array as Float32Array;
    idx.forEach((i,k)=>{if(move)move(rest[k*3],rest[k*3+1],rest[k*3+2],out);else{out.x=rest[k*3];out.y=rest[k*3+1];out.z=rest[k*3+2];}a[i*16+12]=out.x;a[i*16+13]=out.y;a[i*16+14]=out.z;});
    mesh.instanceMatrix.addUpdateRange(idx[0]*16,(idx[idx.length-1]-idx[0]+1)*16);mesh.instanceMatrix.needsUpdate=true;}
   if(!move)live=null;};
  if(r.follow(s.kind,(s.min.x+s.max.x)/2,(s.min.z+s.max.z)/2,fn))n++;}
 return n;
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
