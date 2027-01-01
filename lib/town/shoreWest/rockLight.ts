// The low sun on the west cliffs and on what grows there (?shore=1; Dec 31 2026, owner over West Beach at sunset: "does the lighting and shading look correct in this scene"): words for the end of the light's sum in look.ts' program.
// Every number here is about light; the stone's own colours stay in look.ts. The words themselves are shared with the island's paint (graphics/backLight.ts).
import {leafBack,stoneBack} from '../../graphics/backLight';
/** Metres nearer to the sun a corner of the stone asks for its shadow (graphics/islandWind.ts STONE_UV): over its own ledges and folds, which combed it with stripes where the light only grazes it, not over the next head. */
export const STONE_OWN=1.8;
/** The arch's opening (the Crossbar): its middle over the water. The evening sky stands in it, so the stone round it that looks into the opening takes some of that light. */
export const ARCH={x:-461.5,y:6.5,z:-66,r:15} as const;
export function rockLight(cut:(a:string,b:string)=>void){const at='#include <aomap_fragment>',f=(n:number)=>n.toFixed(1);
 const lights='#include <lights_fragment_begin>';cut(lights,`#define COMIC_SOFT (vMix.w<-.3?.1:0.)\n${lights}`);/* light turns softly into shade, whole faces do not switch it off (comicLook.ts) */
 cut(at,`${at}
#if defined( COMIC_LIT ) && !defined( COMIC_SKIP )
if(vMix.w<-.3){${stoneBack('vGT.y',`vec3 aD=vec3(${f(ARCH.x)},${f(ARCH.y)},${f(ARCH.z)})-vGT;float aR=length(aD);if(aR<${f(ARCH.r)}){float aI=saturate(.25+dot(geometryNormal,(viewMatrix*vec4(aD/max(aR,.1),0.)).xyz));reflectedLight.indirectDiffuse+=diffuseColor.rgb*RECIPROCAL_PI*comicSun*vec3(.62,.36,.17)*(bShade*bLow*aI*(1.-aR/${f(ARCH.r)}));}`)}}
else if(vMix.w<.3&&vIn.x>8.5&&diffuseColor.g>diffuseColor.r*1.05){${leafBack()}}
#endif`);}
