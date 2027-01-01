// How the lawn thins out into the beach (?shore=1; Khoa, Dec 31 2026: "the lines here are harsh"). The sandy side of the lawn's rim (surfaceEdges.ts) had sand maths of
// its own, a little lighter and bluer than the beach beside it: one ruled line all round the island where the rim stops. Now its sand IS the beach's, word for word (the
// tone of the hour, dry and damp fields, wind lines), and the grass goes over into it in fine tufts with sand between them, blended, without the dark lip.
// No new texture and no new sampler: the wind lines wait in the lawn tile's one channel nobody reads (G), read a second time with the beach's own place, on the rim alone.
// The words come from lib/graphics (groundTint.ts): this lazy chunk imports no island module.
import type * as THREE from 'three';
type Tile={value:THREE.Texture|null}|null;
export type RimWords={/** comicSandGlsl */sand:()=>string;/** the beach's colour, linear */base:string;/** groundTint.ts COMIC_GROUND.land */grade:readonly number[];/** the lawn's tile */tile:Tile};
/** Shares of the rim's width: grass whole up to `from`, gone at `to`; how far the tile's soft patches (`patch`), its strokes seen `small` times finer (`blade`: single tufts,
 *  a hand long) and a second look at the patches (`fine`) move that. `grain`: the beach's grain by day out of the same two looks. `dry`: thin grass is a little yellower. */
export const RIM={from:.2,to:.78,patch:.45,blade:.62,fine:.3,small:4.7,grain:[.3,.35],dry:[1.12,1.04,.9]} as const;
const f=(v:number)=>v.toFixed(3);
/** The lawn tile's free channel: `wind` = the beach picture's G (same size); without it level sand. */
export function lendWind(tile:Tile,wind?:ArrayLike<number>|null){const t=tile?.value,d=(t?.image as {data?:Uint8Array}|undefined)?.data;if(!t||!d||wind&&wind.length!==d.length)return false;for(let i=1;i<d.length;i+=4)d[i]=wind?wind[i]:128;t.needsUpdate=true;return true;}
/** 0 grass .. 1 sand at `e` (share of the rim), from the three looks at the tile: the lawn's own, the beach's place, the fine one (pathSkin.ts uses it too). */
export const bare=(e:string,own:string,wide:string,small:string)=>`smoothstep(${f(RIM.from)},${f(RIM.to)},${e}+min(1.,min(${e},1.-${e})*3.)*((${own}.a-.5)*${f(RIM.patch)}-(${small}.r-.5)*${f(RIM.blade)}+(${wide}.a-.5)*${f(RIM.fine)}))`;
/** Goes in front of groundTint.ts lawnEdgeGlsl: takes the rim's sandy side (vEdge.y 0) and leaves the paved one to it. */
export function lawnRim(W:RimWords):string{lendWind(W.tile);return `
#ifdef COMIC_LOOK
if(vEdge.x>.004&&vEdge.y<.5){vec4 gg=vec4(.5),gb=gg;if(uGroundDetail>0.){gg=texture2D(uGroundTile,mat2(.83,.56,-.56,.83)*vGT.xz*.1+n*.11);gb=texture2D(uGroundTile,vGT.xz*${(RIM.small/12.8).toFixed(4)});}
 vec3 lawn=diffuseColor.rgb*mix(vec3(1.),vec3(${RIM.dry.map(f).join(',')}),min(vEdge.x*2.,1.));float bare=${bare('vEdge.x','gt','gg','gb')};
 {vec4 gt=vec4(.5+(gg.a-.5)*${f(RIM.grain[0])}+(gb.a-.5)*${f(RIM.grain[1])},gg.g,.5,.5);diffuseColor.rgb=${W.base};${W.sand()}
#ifdef COMIC_GRADE2
 diffuseColor.rgb*=vec3(${W.grade.map(f).join(',')});
#endif
 }
 diffuseColor.rgb=mix(lawn,diffuseColor.rgb,bare);}
else
#endif
`;}
