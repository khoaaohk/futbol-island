import type * as T from 'three';
import type {PropReactionKind,PropTagger} from '../graphics/propReactions';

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

/** `build` inside the kit's reaction tag (when the place has a tagger and the kit a kind), else as is. */
export function dressReact<R>(t:DressReactTools,kind:PropReactionKind|undefined,build:()=>R):R{return kind&&t.prop?t.prop(kind,build):build();}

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
