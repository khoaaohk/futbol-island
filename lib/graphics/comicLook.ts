import * as T from 'three';
import {effectiveTier,subscribeHeatTier} from './heatTier';
import {installShadowKernel} from './shadowKernel';import {beacon} from '../loadBeacon';
import {isProductionHost} from '../dev/debugHooks';
import {graphicsCrashLevel as crashLevel} from '../playSession';
import {lagOn} from '../lagSwitches';
import {comicOn,urlSearch} from './lookFlag';
import {TargetSets,rtKey,rtSize,rtStable} from './rtSets';
import {nightLightOn,niteOf,NIGHT_UNIFORMS,NIGHT_PARS,NIGHT_FRAG} from './nightLight';
/** coldfreeze item 0: comic target size changes this page (all renderers); beacons capped (then every 25th). */
let rtResizes=0;const RT_RESIZE_BEACONS=40;
export function comicRtResizes():number{return rtResizes;}
/**
 * Comic / cel look STYLE PROTOTYPE (Nov 27 2026, owner: "the style I want my app and game to look more like", shown a skate world
 * built in three.js). Our own illustrated look, the cheap way. Switch: `?look=comic` (default OFF; read once per page). Without the
 * switch nothing in this file runs: installComicLook() returns at once and every other module only reads comicOn() === false.
 *
 * Scope: the ISLAND renderer only (applied by applyGfxDevSwitches, which Town and the warm-up both call). Like the shadow filter
 * (shadowKernel.ts), the shader edits are made to three's global chunk table only while THIS renderer is inside render / compile /
 * compileAsync, so the shop, arcade and preview renderers never see them.
 *
 * 1. Banded light (lights_fragment_begin, every lit island program: ground, ocean, buildings, props, beans, trees): the sun's
 *    lambert term times the shadow map is cut into three flat bands (shade / half / lit) with an fwidth-wide step (1-2 px); the
 *    shadow map's soft edge goes crisp the same way. Specular follows the band (no extra term).
 * 2. Coloured shade: the hemisphere fill is flattened toward its mean and pushed lavender / periwinkle (COMIC_SHADE), and lifted a
 *    little so a shaded wall reads as a mid tone, not a dark one. The fill colour is still the time of day's (islandLighting.ts
 *    comic presets), so dusk shade goes mauve and night stays a readable blue-violet.
 * 3. Hatching: thin 45 degree lines in screen space, only in the shade band, very faint (a printed look; stable on screen).
 * 4. Ink lines (one extra full-screen pass): the scene is drawn into one render target with a depth texture; the composite pass
 *    reads 5 depths and inks where the Laplacian of 1/z (exactly 0 on any plane) jumps: silhouettes (strong) and creases (lighter),
 *    a constant width on screen, thinned with distance. The same pass adds a faint paper grain. Ink #231a2e = the arcade house ink.
 *    Dropped first: heat tier >= 2 and Battery saver draw straight to the canvas (no target, no pass); bands stay.
 * 5. Palette: colour saturation +12 % (color_fragment), AgX tone curve; the sky / sea / light presets read comicOn().
 */
export {urlSearch,comicOn};
/**
 * COLOUR RESPONSE (owner, Nov 27 2026 21:40): the look on the preview is the PROTOTYPE's (070790d3: AgX, the banded light / tinted fill /
 * hatching below, its presets in islandLighting.ts), which he approved. The rollout's re-grade (Neutral tone map, soft-terminator bands,
 * the flat shade wash, lit fill, the ground palette, its own presets) is a PROPOSAL only: `?look=comic&grade=2` (comicGrade2()), to be
 * shown to him as before / after pairs. Nothing in the grade-2 block below runs without the flag.
 */
let grade2Flag:boolean|null=null;
export function comicGrade2():boolean{if(typeof window==='undefined')return false;if(grade2Flag===null){try{grade2Flag=comicOn()&&new URLSearchParams(urlSearch()).get('grade')==='2';}catch{grade2Flag=false;}}return grade2Flag;}
/** Shade tint (multiplies the hemisphere fill): lavender / periwinkle. Luminance kept near 1. */
/** Sand-and-ground clean-up (owner Nov 27 22:45, shot OURS-271): the cast-shadow edge is cut once at half coverage (the two band cuts
 *  on N.L x coverage drew a stepped double rim that followed the shadow-map texels), the 45 degree shade hatching is gone and the
 *  paper grain is an even 1.2 % (both read as speckle on sand, platforms and train panels), and the ink pass no longer creases the
 *  shallow folds between big ground triangles. No colour, band level or light level changes. `&paper=old` keeps the earlier
 *  behaviour for a before / after. */
let paperOld:boolean|null=null;
/** Dev-only switch-off flags for the budget measurements (Nov 28 budget agent, comic-look/scripts/budget.cjs): `&dev_<name>=0`. Always
 *  null in production builds, so nothing a player can reach changes. */
export function comicDevFlag(name:string):string|null{try{if(process.env.NODE_ENV==='production')return null;}catch{}if(typeof window==='undefined')return null;try{return new URLSearchParams(urlSearch()).get('dev_'+name);}catch{return null;}}
export function comicPaperOld():boolean{if(typeof window==='undefined')return false;if(paperOld===null){try{paperOld=new URLSearchParams(urlSearch()).get('paper')==='old';}catch{paperOld=false;}}return paperOld;}
/** The ink pass's ground marker: ground programs (groundTint.ts) write this as alpha while the look draws into its own target (0
 *  there, 1 everywhere else), so the ink pass can tell ground from everything else and leave small steps between ground layers
 *  (the beach ribbon on the land base, path patches) uninked: the long straight seam lines across sand. */
export const COMIC_GROUND_MARK={value:1};
/** A see-through sheet over the ground (the shore water) keeps the target's alpha: the ground marker under it survives, so the ink
 *  pass treats the sand / seabed below as ground (owner Nov 29, fishing: straight dark lines across the screen at the water's edge). */
export function comicKeepTargetAlpha<M extends T.Material>(m:M):M{m.blending=T.CustomBlending;m.blendEquation=T.AddEquation;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;return m;}
export const COMIC_GRAIN={old:.035,clean:.012,grade2:.012} as const;
export const COMIC_SHADE=[.74,.77,1.32] as const;
/** TOWN AIR (Dec 28 2026; the owner's first two town changes: a light warm haze with distance, golden light and cool violet shade, over the whole island).
 *  Twelve numbers an hour (islandLighting.ts AIR eases them with the lamps), read by every lit program:
 *  uAir = how much of the horizon's colour the far land takes, how much warmer the haze is towards the sun, colour given back after the film curve, a softer shadow edge;
 *  uAirLit = the fill where the sun shines (rgb in COMIC_SHADE's unit) and how far it replaces the violet one; uAirShade = a thin violet veil in the shade, so that no shadow falls to black.
 *  uAirShade.w (Dec 29 2026) = how much lighter the shade is, in all three colours: shade kept 44 / 56 / 87 % of a sunny road's red / green / blue, so it read as navy; now about 70 / 77 / 96 %.
 *  Plain objects: three copies a vector into each material's own uniforms, a plain object it hands on as it is, so one write reaches every material (tests/town-atmosphere.cjs).
 *  All 0 = the light as it was. Only a scene that carries `userData.air` has any: the dive room, the surf, the shops and the rooms are drawn by the same renderer and keep theirs. */
const vec4=()=>({x:0,y:0,z:0,w:0});
export type Air=Record<'uAir'|'uAirLit'|'uAirShade',{x:number;y:number;z:number;w:number}>;
const NO_AIR:Air={uAir:vec4(),uAirLit:vec4(),uAirShade:vec4()};
export const newAir=():Air=>({uAir:vec4(),uAirLit:vec4(),uAirShade:vec4()});
export const AIR_UNIFORMS={uAir:{value:vec4()},uAirLit:{value:vec4()},uAirShade:{value:vec4()}};
for(const k of ['lambert','phong','toon','standard','physical'] as const)Object.assign(T.ShaderLib[k].uniforms,AIR_UNIFORMS,nightLightOn()?NIGHT_UNIFORMS:{});
/** Before a scene is drawn: its own air, or none. */
export function airOf(scene:T.Object3D){const a=(scene.userData.air as Air|undefined)??NO_AIR;for(const k of ['uAir','uAirLit','uAirShade'] as const)Object.assign(AIR_UNIFORMS[k].value,a[k]);if(farAirOn())farAir(scene);if(nightLightOn())niteOf(scene);}
/** The haze by distance (m): clear up to `from`, then a soft bell that reaches nearly all of its strength 2 x `reach` further out; `thin` of it is gone at `high` m above the sea, so roofs, the stadium's rim, the Summit and the lighthouse stand out of it. */
export const HAZE={from:70,reach:260,thin:.45,high:60} as const;
/** THREE LAYERS (Dec 31 2026, `?haze=1` medium, `?haze=2` strong, off by default; owner: the island looks "very flat, sharp angles, no depth"). The haze above gives the town's own blocks (80-250 m from the eye) next to nothing: 2 % at 130 m, 9 at 200.
 *  This one begins at 40 m, softly, and keeps rising: the houses across the square a little paler, the stadium behind them paler still, the far shore softest. `reach` = how soon; the farthest land takes `night` of the air's colour at night, up to `day` by day and at sunset; `thin` = how much less at 60 m up.
 *  The air's colour is the horizon's, paler and warmer (AIR_WARM), at night the horizon's own dark blue. Lit windows and lamps keep most of their light. Below the sea's level (the seabed is seen through the water, whose colours are locked), inside the stadium's bowl (bowlHaze.ts brings the far fade's
 *  two ends within 14 m) and in short views the haze above stays as it is. */
export const FAR_AIR={1:{from:40,reach:85,day:.6,night:.48,thin:.25},2:{from:40,reach:60,day:.76,night:.62,thin:.2}} as const,SEA_Y=-.43;
const AIR_WARM=[1,.9,.74],AIR_TMP=new T.Color();
let farAirFlag:0|1|2|null=null;
export function farAirOn():0|1|2{if(typeof window==='undefined')return 0;if(farAirFlag===null){try{const v=new URLSearchParams(urlSearch()).get('haze');farAirFlag=comicOn()&&!comicGrade2()?v==='1'?1:v==='2'?2:0:0;}catch{farAirFlag=0;}}return farAirFlag;}
/** What is ADDED on land to the live haze: uAirFar: from, 1 / reach, gain, 1 = the new curve; uAirTone: the air's colour (rgb), and `thin` itself (w). For all lit programs at once, like the air above. */
const OLD_RISE=+(1/HAZE.reach).toFixed(6);// as the shader's text has it
export const FAR_AIR_UNIFORMS={uAirFar:{value:{x:0,y:0,z:0,w:0}},uAirTone:{value:{x:0,y:0,z:0,w:HAZE.thin as number}}};
if(farAirOn())for(const k of ['lambert','phong','toon','standard','physical'] as const)Object.assign(T.ShaderLib[k].uniforms,FAR_AIR_UNIFORMS);
/** `x` = the hour's own strength (uAir.x), `c` = the horizon on screen (sRGB 0-1). */
export function farAirSet(level:1|2,x:number,c:{r:number;g:number;b:number},near:number,far:number){const F=FAR_AIR[level],k=x>0?Math.min(1,Math.max(0,(far-near-20)/30)):0,v=FAR_AIR_UNIFORMS.uAirFar.value,t=FAR_AIR_UNIFORMS.uAirTone.value,
 w=k*.35*Math.min(1,Math.max(0,(c.r*.3+c.g*.59+c.b*.11-.25)*2.5));
 v.x=(F.from-HAZE.from)*k;v.y=(1/F.reach-OLD_RISE)*k;v.z=k?(Math.min(F.day,F.night+Math.max(0,x-.34)*1.75)/x-1)*k:0;v.w=k;
 t.x=(AIR_WARM[0]-c.r)*w;t.y=(AIR_WARM[1]-c.g)*w;t.z=(AIR_WARM[2]-c.b)*w;t.w=HAZE.thin+(F.thin-HAZE.thin)*k;}
function farAir(scene:T.Object3D){const n=farAirOn(),g=(scene as T.Scene).fog as T.Fog|null,fog=!!g&&g.near!==undefined;if(!n)return;
 if(fog)g.color.getRGB(AIR_TMP as unknown as T.RGB,T.SRGBColorSpace);farAirSet(n,fog?((scene.userData.air as Air|undefined)??NO_AIR).uAir.x:0,AIR_TMP,fog?g.near:0,fog?g.far:0);}
const f=(v:number)=>{const s=String(+v.toFixed(4));return s.includes('.')?s:s+'.';};

/** Facing term (CAM-W1): a face turned this far from the sun (cosine of the true face normal and the sun direction below -x) takes no sun. */
// At the lower key angle this leaves a 30-degree smoothed trunk facet below the .06 shade cut.
export const COMIC_FACING_AWAY=.38;
const DIR_MARK='getDirectionalLightInfo( directionalLight, directLight );';
const HEMI_LINE='irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
/** three's lights_fragment_begin with the comic band and shade; null when the chunk no longer has the expected markers. */
export function comicLightsChunk(chunk:string):string|null{
 if(chunk.includes('#define COMIC_LIT'))return null;// already patched (a nested render / compile)
 const a=chunk.indexOf(DIR_MARK);if(a<0||!chunk.includes(HEMI_LINE))return null;
 const r=chunk.indexOf('RE_Direct(',a);if(r<0)return null;
 const head=/* glsl */`
#define COMIC_LIT
float comicLit=1.;vec3 comicSun=vec3(0.),comicBounce=vec3(0.);
`;
 // (GLSL comments live out here, not in the shipped string: CAM-W1 paid its facing line's first-load bytes with them.)
 // - Keep the half-coverage boundary but soften both sides within the existing filtered shadow footprint.
 // - Ground (groundTint.ts, COMIC_GROUND_BAND; Nov 28 night, the "hard band on a grass hill"): the ground mesh's interpolated normals
 //   cross the band thresholds along its triangle rows, so an fwidth-wide cut drew a straight step across a slope. A fixed soft width
 //   in N.L spreads the terminator over the slope instead (and drops the fwidth: cheaper).
 // - Facing (CAM-W1, Dec 16, owner on the low camera: "there is shadows showing through the futsal court"): a face whose TRUE
 //   orientation (screen derivatives of the view position: three's own flat-shading normal) points away from the sun by more than
 //   COMIC_FACING_AWAY gets no sun, so no cast shadow can show on it. Normals that lie (the garage ceiling's are set UP for a pale
 //   sky fill, parkingGarage.ts) no longer let the shadow lookup see what stands on the slab above. Shadow receivers only (a uniform
 //   branch on three's receiveShadow: the sea and every non-receiver skip it); not on the ground (its #ifdef branch). Honest normals
 //   change nothing: a face that far from the sun is already in the shade band (cNL < .06 even with 22-30 degree smooth-normal bends).
 // - Warm bounce: a shaded upright face (a wall foot, a ramp side) catches a little of the sunlit ground's colour.
 // the bounce: by day the sunny ground warms every wall: they stood grey purple beside the turquoise sea (owner's pictures, Dec 25 2026)
    const band=/* glsl */`
		#ifndef COMIC_SKIP
		{float cNL=saturate(dot(geometryNormal,directLight.direction));
		 float cSh=dot(directLight.color,vec3(1.))/max(dot(comicSun,vec3(1.)),1e-5);
		 #ifndef COMIC_PAPER_OLD
		 cSh=smoothstep(.35-uAir.w,.65+uAir.w,cSh);
		 #endif
		 #ifdef COMIC_GROUND_BAND
		 float cL=cNL*cSh,cW=.05;
		 #else
		 #ifdef COMIC_SOFT
		 if(receiveShadow&&COMIC_SOFT<=0.)
		 #else
		 if(receiveShadow)
		 #endif
		 {vec3 cG=cross(dFdx(vViewPosition),dFdy(vViewPosition));cSh*=step(${f(-COMIC_FACING_AWAY)}*length(cG),dot(cG,directLight.direction));}
		 float cL=cNL*cSh,cW=fwidth(cL)*.9+.004;
		 #endif
		 #ifdef COMIC_SOFT
		 cW+=COMIC_SOFT;
		 #endif
		 float cB=.45*smoothstep(.06-cW,.06+cW,cL)+.55*smoothstep(.26-cW,.26+cW,cL);
		 comicLit=min(comicLit,cB);
		 float cUp=dot(geometryNormal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
		 comicBounce+=comicSun*vec3(1.,.72,.45)*(mix(.075*(1.-cB),.36-.16*cB,smoothstep(.8,1.15,comicSun.b))*saturate(1.-abs(cUp)*1.4));
		 directLight.color=comicSun*cB/max(cNL,.25);}
		#endif
		`;
 let out=chunk.slice(0,a+DIR_MARK.length)+'\n\t\tcomicSun=directLight.color;'+chunk.slice(a+DIR_MARK.length,r)+band+chunk.slice(r);
 const [sr,sg,sb]=COMIC_SHADE;
 out=out.replace(HEMI_LINE,/* glsl */`#ifdef COMIC_SKIP
			${HEMI_LINE}
			#else
			{vec3 cH=getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ),cM=(hemisphereLights[ i ].skyColor+hemisphereLights[ i ].groundColor)*.5;
			 irradiance+=mix(cH,cM,.45)*mix(vec3(${f(sr)},${f(sg)},${f(sb)})+uAirShade.w*vec3(.9,1.,1.2),uAirLit.rgb,comicLit*uAirLit.w)*1.18+comicBounce;comicBounce=vec3(0.);}
			#endif`);
 return head+out;
}
/** Shade-band hatching just before the fragment is written (lit programs only). */
// Midday only: what the lamps light (land, things, people; the sea has no lamp) keeps a richer colour. The hour is read from the sun's own blue
// (day 1.2, sunset .75, night .65), so it eases with the lamps and needs no uniform.
const OPAQUE_PRE=/* glsl */`
#if defined( COMIC_LIT ) && !defined( COMIC_SKIP )
outgoingLight=max(mix(vec3(dot(outgoingLight,vec3(.2126,.7152,.0722))),outgoingLight,1.+.35*smoothstep(.8,1.15,comicSun.b)),0.)+uAirShade.rgb*(1.-comicLit);
#endif
#if defined( COMIC_LIT ) && !defined( COMIC_SKIP ) && defined( COMIC_PAPER_OLD )
{float cS=abs(fract((gl_FragCoord.x+gl_FragCoord.y)*.125)-.5)*2.;
 outgoingLight*=1.-.07*(1.-smoothstep(.12,.3,cS))*(1.-comicLit);}
#endif
`;
const COLOR_POST=/* glsl */`
diffuseColor.rgb=max(mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,1.12),0.);
`;
/** Physical (MeshStandard) programs: Lambert direct light and no indirect specular (no environment map on the island): the GGX
 *  lobe and its set-up are the most expensive part of three's light loop, and the banded look has no use for it. */
const PHYSICAL_POST=/* glsl */`
#ifndef COMIC_SKIP
#undef RE_Direct
#define RE_Direct RE_Direct_Comic
void RE_Direct_Comic( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.directDiffuse += saturate( dot( geometryNormal, directLight.direction ) ) * directLight.color * BRDF_Lambert( material.diffuseColor );
}
#ifndef USE_ENVMAP
#undef RE_IndirectSpecular
#endif
#endif
`;
// ---- grade 2 (proposal, `&grade=2`) ----
/** Band thresholds on N.L (the sun's lambert term): below SHADE the face is in shade, up to HALF it takes the half tone (HALF_TONE of
 *  the sun), above it the full sun. Each step is SOFT wide (a soft terminator on smooth hills; flat faces are one tone either way).
 *  The shadow map's edge is cut at half coverage over SHADOW_EDGE (a clean line that sits on the filtered edge, not on the texels). */
export const COMIC_BANDS={shade:.05,half:.3,soft:.07,halfTone:.6,shadowEdge:.14,wash:.78,bounce:.06} as const;

/** three's lights_fragment_begin with the comic band and shade; null when the chunk no longer has the expected markers. */
export function comicLightsChunk2(chunk:string):string|null{
 if(chunk.includes('#define COMIC_LIT'))return null;// already patched (a nested render / compile)
 const a=chunk.indexOf(DIR_MARK);if(a<0||!chunk.includes(HEMI_LINE))return null;
 const r=chunk.indexOf('RE_Direct(',a);if(r<0)return null;
 const B=COMIC_BANDS;
 const head=/* glsl */`
#define COMIC_LIT
float comicLit=1.;vec3 comicSun=vec3(0.),comicBounce=vec3(0.),comicFill=vec3(0.);
`;
 const band=/* glsl */`
		#ifndef COMIC_SKIP
		{float cNL=dot(geometryNormal,directLight.direction);
		 float cSh=dot(directLight.color,vec3(1.))/max(dot(comicSun,vec3(1.)),1e-5);
		 cSh=smoothstep(${f(.5-B.shadowEdge)},${f(.5+B.shadowEdge)},cSh);
		 float cB=(${f(B.halfTone)}*smoothstep(${f(B.shade-.03)},${f(B.shade+.03)},cNL)+${f(1-B.halfTone)}*smoothstep(${f(B.half-B.soft)},${f(B.half+B.soft)},cNL))*cSh;
		 comicLit=min(comicLit,cB);
${''/* warm bounce: a shaded upright face (a wall foot, a ramp side) catches a little of the sunlit ground's colour */}		 float cUp=dot(geometryNormal,vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]));
		 comicBounce+=comicSun*vec3(1.,.7,.42)*(${f(B.bounce)}*(1.-cB)*saturate(1.-abs(cUp)*1.4));
		 directLight.color=comicSun*cB/max(cNL,.05);}
		#endif
		`;
 let out=chunk.slice(0,a+DIR_MARK.length)+'\n\t\tcomicSun=directLight.color;'+chunk.slice(a+DIR_MARK.length,r)+band+chunk.slice(r);
 // Fill: in shade the hemisphere's sky colour, flat (no top / bottom gradient: big even shade fields); in the sun a neutral warm-white
 // fill of the same strength, so lit colours stay clean (no lavender cast on sunlit cream).
 out=out.replace(HEMI_LINE,/* glsl */`#ifdef COMIC_SKIP
			${HEMI_LINE}
			#else
			{vec3 cS=hemisphereLights[ i ].skyColor,cH=mix(getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ),cS,.7);
			 comicFill=cH;irradiance+=mix(cH,max(cH,vec3(dot(cS,vec3(.3333)))*vec3(1.05,1.,.9)),comicLit)+comicBounce;comicBounce=vec3(0.);}
			#endif`);
 return head+out;
}
/** Just before the fragment is written (lit programs only): the shade WASH (in shade a surface's own colour gives way, by `wash`, to
 *  its brightness times the shade colour: cream, brick and grass all fall into one lavender family instead of going muddy; no
 *  floor, so shade is never brighter than the lit surface: the Nov 27 night regression, guarded by tests/comic-look.cjs), then
 *  faint 45 degree hatching in the shade band (screen space: stable). Emissive pixels (lit windows, lamps) are left alone. */
const OPAQUE_PRE2=/* glsl */`
#if defined( COMIC_LIT ) && !defined( COMIC_SKIP )
{float cK=(1.-comicLit)*(1.-saturate(dot(totalEmissiveRadiance,vec3(2.))));
 float cl=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 outgoingLight=mix(outgoingLight,comicFill*(cl*.3183),cK*${f(COMIC_BANDS.wash)});// brightness x shade colour, no floor: a dark surface stays dark, and shade is never brighter than the same surface in the light
}// (per-material shade hatching removed Nov 27: the owner read it as dither noise; the paper texture is the composite's even grain)
#endif
`;
const COLOR_POST2=/* glsl */`
diffuseColor.rgb=max(mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,1.14),0.);
`;
const AIR_Y='(cameraPosition.y-dot(vViewPosition,viewMatrix[1].xyz))';
/** The haze line with its numbers from the uniforms above sea level and the live ones below it (aL: 0 under the sea, 1 on land; aR.w: the curve that keeps rising, and the lamps' share). */
const farAirFog=(fog:string)=>fog.replace(`,aH=fogColor;float aD=max(vFogDepth-${f(HAZE.from)},0.)*${(1/HAZE.reach).toFixed(6)},`,`;float aY=${AIR_Y.slice(1,-1)},aL=saturate((aY+${f(-SEA_Y)})*2.5);vec3 aH=fogColor+uAirTone.rgb*aL;vec4 aR=vec4(${f(HAZE.from)},${(1/HAZE.reach).toFixed(6)},1.,0.)+uAirFar*aL;float aD=max(vFogDepth-aR.x,0.)*aR.y,`)
 .replace('aK=uAir.x*(1.-exp(-aD*aD))',`aK=uAir.x*aR.z*(1.-exp(-aD*aD/(1.+aR.w*aD)))*(1.-.85*aR.w*saturate(2.*dot(totalEmissiveRadiance,vec3(1.))))`).replace(`${f(HAZE.thin)}*saturate(${AIR_Y}`,'uAirTone.w*saturate(aY');
type Chunks=Record<string,string>;
/** The look's chunk overrides for a chunk table (tests/comic-look.cjs; the island renderer swaps them in around render / compile). */
export function comicChunks(table:Chunks):Partial<Chunks>|null{return patched(table);}
function patched(table:Chunks):Partial<Chunks>|null{
 const g2=comicGrade2(),lights=(g2?comicLightsChunk2:comicLightsChunk)(table.lights_fragment_begin);if(!lights)return null;
 if(g2)return {common:'#define COMIC_LOOK\n#define COMIC_GRADE2\n'+table.common,lights_fragment_begin:lights,opaque_fragment:OPAQUE_PRE2+table.opaque_fragment,color_fragment:table.color_fragment+COLOR_POST2,lights_physical_pars_fragment:table.lights_physical_pars_fragment+PHYSICAL_POST};
 // Town air: the horizon's own colour over the far land (Dec 28 2026; it was 18 % at most and nobody saw it), after the curve, where the sky is drawn too, so far roofs sink into the sky
 // they stand against. In front of the far clip fade (three's fog, untouched). Short views (rooms, tunnels), the sky, open water and the scenes without air have none.
 const nite=nightLightOn(),lit=nite?lights.replace('cSh=smoothstep(.35-uAir.w,.65+uAir.w,cSh);','$&cSh=mix(1.,cSh,uNite.y);'):lights,fog=table.fog_fragment?.replace('#ifdef USE_FOG',`$&
 #if defined( COMIC_LIT ) && !defined( COMIC_SKIP ) && !defined( FI_OPEN_WATER )
 {vec3 aC=gl_FragColor.rgb,aH=fogColor;float aD=max(vFogDepth-${f(HAZE.from)},0.)*${(1/HAZE.reach).toFixed(6)},
 aK=uAir.x*(1.-exp(-aD*aD))*(1.-${f(HAZE.thin)}*saturate((cameraPosition.y-dot(vViewPosition,viewMatrix[1].xyz))*${(1/HAZE.high).toFixed(6)}))*smoothstep(180.,400.,fogFar);
 #if NUM_DIR_LIGHTS > 0
 float aS=saturate(-dot(geometryViewDir,directionalLights[0].direction));aH+=vec3(1.,.72,.35)*(uAir.y*aS*aS*aS);
 #endif
 gl_FragColor.rgb=mix(max(mix(vec3(dot(aC,vec3(.2126,.7152,.0722))),aC,1.+uAir.z),0.),aH,aK);}
 #endif`),far=farAirOn();
 return {...(fog?{fog_fragment:far?farAirFog(fog):fog}:{}),common:'#define COMIC_LOOK\n'+(comicPaperOld()?'#define COMIC_PAPER_OLD\n':'')+table.common+'\nuniform vec4 uAir,uAirLit,uAirShade;\n'+(far?'uniform vec4 uAirFar,uAirTone;\n':'')+(nite?NIGHT_PARS:''),lights_fragment_begin:lit,opaque_fragment:OPAQUE_PRE+(nite?NIGHT_FRAG:'')+table.opaque_fragment,color_fragment:table.color_fragment+COLOR_POST,lights_physical_pars_fragment:table.lights_physical_pars_fragment+PHYSICAL_POST};
}

/** Depth softness (owner Nov 27 2026). Tier 1 (every device with the ink pass): from `from` to `to` metres the picture eases toward
 *  the horizon colour (`mix` at most, `haze` of it the horizon, the rest its own grey) and the ink thins and fades. Tier 2
 *  (`&dof=1` / `&dof=0`; default ON off phones): a far-only blur up to `blur` ink-widths, in the same pass. Nothing changes nearer
 *  than `from`: the player, the ball and anything a few seconds away stay crisp. */
export const COMIC_DEPTH={from:70,to:330,mix:.3,haze:.7,blur:1.6} as const;
/** Under water (owner Nov 28 2026, on the reef: "have it kind of blurred since it's in the water", "also blur farther things away").
 *  From above: pixels below the sea surface (`skin` m under it) lose the ink line (they are seen through the water; their own
 *  shaders already tint, desaturate and wobble them). In the dive room (its own scene, fogged): thin (`line` of the island's width),
 *  tinted lines (`tint` toward the water colour) near the camera only, fading out between `inkFrom` and `inkTo` metres; colour
 *  eases toward the water colour from the room's `from` to `to` metres (`mix`); `blur` is the far-only blur radius in ink widths
 *  (the same eight reads as the island's tier 2, no extra pass): `&uwblur=1` / `&uwblur=0`, default ON off phones. */
export const COMIC_UNDERWATER={skin:.07,inkFrom:4,inkTo:13,line:.6,tint:.5,mix:.55,blur:3.2,from:7.5,toShare:.62} as const;
const INK=[0x23/255,0x1a/255,0x2e/255] as const;
let uwBlurFlag:boolean|null=null;
export function comicUwBlurOn():boolean{if(uwBlurFlag===null){try{const v=new URLSearchParams(urlSearch()).get('uwblur');uwBlurFlag=v==='1'?true:v==='0'?false:!comicPhone();}catch{uwBlurFlag=false;}}return uwBlurFlag;}
/** Town sets this each frame: 0 in lessons (players must read the far end of a pitch), 1 otherwise. */
export const comicDepthSoft={value:1};
let dofFlag:boolean|null=null;
export function comicDofOn():boolean{if(dofFlag===null){try{const v=new URLSearchParams(urlSearch()).get('dof');dofFlag=v==='1'?true:v==='0'?false:!comicPhone();}catch{dofFlag=false;}}return dofFlag;}
/** Heat PROPOSALS (Nov 28, MORNING SUMMARY 6; off by default, the default picture is unchanged): the scene target's antialiasing.
 *  `&aa=move`  MSAA off while the view moves, back on after the view has been still SHARP_SETTLE_MS (quality.ts, 500 ms): two targets
 *              kept allocated (no re-allocation on a switch), the still frame is the default frame.
 *  `&aa=ink`   MSAA off always + a small edge smoother folded into the composite (COMIC_SMOOTH below; no extra pass).
 *  `&aa=moveink` = move, with the smoother on the moving frames only.
 *  `&aa=post`  MSAA off always + the same smoother as its own small pass AFTER the ink (COMIC_POST_FRAG below): the ink lines are
 *              smoothed too (the smoother inside the composite runs before the ink, so the ink stayed stair-stepped; Nov 29 2026).
 *  `&aa=auto`  (phones' default since Nov 30 2026, PIXELS-NOV30.md) = post below the screen's own ratio; at it (COMIC_NATIVE_SLACK)
 *              the pass COMIC_NATIVE_POST picks: the lite smoother (COMIC_POST_LITE_FRAG, 3 reads on flat pixels) or none.
 *  `&aa=lite`  the lite smoother at every ratio.  `&aa=none`  MSAA off, no smoother at all (the composite draws straight to the
 *              canvas, no smoother target: the A / B for 'is a smoother still needed at the screen's ratio').
 *  Desktop is a proposal as well (the flags act on any device, so the owner can compare on a laptop). */
export type ComicAa='msaa'|'move'|'ink'|'moveink'|'post'|'auto'|'none'|'lite';
/** aa=auto: a frame counts as native (one render pixel = one screen pixel) at a render ratio >= the screen's ratio minus this. */
export const COMIC_NATIVE_SLACK=.25;
export const COMIC_POST_RELEASE_MS=4000;
/** What aa=auto draws at the screen's own ratio: 2 = the lite smoother (default: with no smoother the thin ink and wires break into
 *  dots at 3.0, device-pixel crops in PIXELS-NOV30.md), 0 = no smoother pass and no target (-11.5 MB at 3.0 on an iPhone). */
export const COMIC_NATIVE_POST:0|2=2;
export const comicNativeRatio=(ratio:number,dpr:number)=>ratio>=(dpr||1)-COMIC_NATIVE_SLACK;
/** Dev hooks on any non-production host (localhost `next start` too: the measuring scripts run on production builds). */
const devHooks=()=>{if(process.env.NODE_ENV!=='production')return true;try{return !isProductionHost(window.location.hostname);}catch{return false;}};
let aaFlag:ComicAa|null=null;
export function comicAaMode():ComicAa{if(aaFlag===null){/* owner, Nov 28 2026 ("go with the ink one"): phones and tablets default to 'ink' (no MSAA target + the edge smoother: about 0.70 of the current look's GPU frame moving and at rest, against 1.29 with MSAA); desktop keeps MSAA. `&aa=msaa` forces the MSAA target back for comparison. Nov 29 2026 (owner's first real-iPhone test: the ink was stair-stepped): phones default to 'post', the same smoother moved AFTER the ink (its own small pass; `&aa=ink` = the Nov 28 default). */let m:ComicAa=comicPhone()?(crashLevel()>=2?'ink'/* Nov 30 2026: two game loads in a row died here (lib/playSession.ts): no extra post target */:(lagOn('inkfold')?(inkFold=true,'ink')/* detail-budget A3 (lag_inkfold): the smoother folded into the ink pass */:'auto')):'msaa';/* Nov 30 2026: 'auto' (post below the screen's ratio, no smoother at it) */try{const v=new URLSearchParams(urlSearch()).get('aa');if(v==='move'||v==='ink'||v==='moveink'||v==='msaa'||v==='post'||v==='auto'||v==='none'||v==='lite'){m=v;inkFold=false;}}catch{}aaFlag=m;}return aaFlag;}
/** detail-budget A3 (Dec 2 2026, `lag_inkfold`, default ON on phones whose aa is not set by the URL): aa 'ink' with the post smoother's
 *  edge code (COMIC_FOLD_FRAG: the wider pair too) inside the composite: no smoother target (-1 full-size RGBA8) and no extra pass. */
let inkFold=false;export const comicInkFold=()=>{comicAaMode();return inkFold;};
/** Town calls this once per frame with the SAME moving / sharp-now signals it gives MotionResolution. `still` turns true only after
 *  the settle (as MotionResolution's sharp step), false at once on movement. No-op cost when the flag is off. */
const AA_SETTLE_MS=500;// = quality.ts SHARP_SETTLE_MS (not imported: quality.ts imports this file)
export const comicMotion:{still:boolean;stillSince:number;switches:number;force?:'moving'|'still';forceSmooth?:0|1;forcePost?:0|1|2}={still:true,stillSince:-1,switches:0};// force: dev scripts only
export function comicMotionUpdate(now:number,moving:boolean,sharpNow:boolean){
 const m=comicMotion;let still=m.still;
 if(sharpNow){still=true;m.stillSince=-1;}else if(moving){still=false;m.stillSince=-1;}
 else{if(m.stillSince<0)m.stillSince=now;if(now-m.stillSince>=AA_SETTLE_MS)still=true;}
 if(still!==m.still){m.still=still;m.switches++;}
}
/** The edge smoother (aa=ink / moveink): FXAA-style, on the finished picture before the ink. Four bilinear reads at the pixel corners
 *  (each = a 2x2 average: the 3x3 neighbourhood in four reads) give the local contrast and the edge direction; only where the
 *  contrast is high, two more reads ALONG the edge replace the pixel. Sampling along the edge keeps thin bright lines (pitch
 *  markings, wires, sign text) bright instead of blurring them into the background; a result outside the neighbourhood's range is
 *  refused (keeps the original pixel). uSmooth 0 skips it (aa=moveink at rest). */
const SMOOTH_GLSL=/* glsl */`
 if(uSmooth>0.){vec3 L=vec3(.299,.587,.114);vec2 t=uTexel;
  float nw=dot(texture2D(tColor,vUv+t*vec2(-.5,.5)).rgb,L),ne=dot(texture2D(tColor,vUv+t*vec2(.5,.5)).rgb,L),
   sw=dot(texture2D(tColor,vUv+t*vec2(-.5,-.5)).rgb,L),se=dot(texture2D(tColor,vUv+t*vec2(.5,-.5)).rgb,L),m=dot(px.rgb,L);
  float lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se)));
  if(hi-lo>max(.04,hi*.125)){
   vec2 dir=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
   float rcp=1./(min(abs(dir.x),abs(dir.y))+max((nw+ne+sw+se)*.03125,.0078125));
   dir=clamp(dir*rcp,-6.,6.)*t;
   vec3 a=.5*(texture2D(tColor,vUv-dir*(1./6.)).rgb+texture2D(tColor,vUv+dir*(1./6.)).rgb);
   float la=dot(a,L);if(la>=lo-.004&&la<=hi+.004)gl_FragColor.rgb=a;}}
`;
const PX_LINE='vec4 px=texture2D(tColor,vUv);gl_FragColor=vec4(px.rgb,1.);';
/** Ink + tone + paper composite (the only pass the look adds). */
const COMPOSITE_FRAG=/* glsl */`
uniform sampler2D tColor,tDepth;uniform vec2 uTexel,uLin;uniform float uW,uGrain,uSoft,uDof,uOld;uniform vec3 uInk,uHaze;uniform vec4 uRange,uUw;
varying vec2 vUv;varying float vUwRow;
float lin(float d){return uLin.x-d*uLin.y;}
float iz(vec2 uv){return lin(texture2D(tDepth,uv).r);}
void main(){
${''/* Depth softness (owner Nov 27: "further away things should be a little blur for depth"), tier 1, in this same pass (no extra read): far rises from COMIC_DEPTH.from to .to metres; far ink is thinner and fades sooner, far colour eases toward the horizon colour and loses a little saturation. uSoft 0 (lessons) = the look as before. */} float d0=texture2D(tDepth,vUv).r,c=lin(d0),far=smoothstep(uRange.x,uRange.y,1./c)*uSoft;
 vec2 o=uTexel*uW*(1.-.4*far);
 float l=iz(vUv-vec2(o.x,0.)),r=iz(vUv+vec2(o.x,0.)),u=iz(vUv+vec2(0.,o.y)),d=iz(vUv-vec2(0.,o.y));
 float lap=(abs(l+r-2.*c)+abs(u+d-2.*c))/c,z=1./c;
${''/* Ground pixels (alpha 0: groundTint.ts COMIC_GROUND_MARK) are inked only where the jump is many pixels' worth of the ground's own depth slope: an object or a ridge in front, not the fold between two big triangles or the 3 cm step between two ground layers. */} float grad=(min(abs(l-c),abs(r-c))+min(abs(u-c),abs(d-c)))/c;
${''/* creases (a change of slope on one surface) light, silhouettes (a jump) full; thinner with distance, none on the sky */} float e=max(smoothstep(.0025,.006,lap)*.55,smoothstep(.03,.09,lap));
 e*=(1.-smoothstep(uRange.z,uRange.w,z)*uUw.z)*(1.-.6*far);
${''/* under water (COMIC_UNDERWATER): from above, a pixel whose world height lies below the sea surface carries almost no ink (it is seen THROUGH the water): depth along the view ray x the ray's rise per metre (vUwRow, linear across the screen: worked out per vertex) against the sea level under the camera (uUw.x). In the dive room the ranges above come from the room (near, soft, tinted lines only). */} e*=1.-.93*step(z*vUwRow,uUw.x);
${''/* the target already holds the finished picture (tone mapped, sRGB): see the target set-up below */} vec4 px=texture2D(tColor,vUv);gl_FragColor=vec4(px.rgb,1.);
${''/* hill ground (alpha 0.25: Summit Isle's slopes, summitIsleWorld.ts hillMat) adds 0.02 to its own slope here, so a fold in front of a fold (a jump of a few tenths) carries no ink: thin dark lines crossed the hill from the train. Objects (alpha 1) are not ground: unchanged. */} e*=mix(1.,smoothstep(30.,60.,lap/(grad+1e-6+px.a*.08)),step(px.a,.5)*(1.-uOld));
${''/* ground whose far neighbour lies under the sea (the beach ribbon's / land base's rim over the seabed seen through the water; owner Nov 29, fishing: straight dark lines across the screen at the water's edge): no ink. Objects (alpha 1) and the sky keep theirs. */} {float zf=1./max(min(min(l,r),min(u,d)),1e-6);e*=1.-step(px.a,.5)*(1.-uOld)*step(zf*vUwRow,uUw.x)*step(zf*(uLin.x-uLin.y),.95);}
 float sky=step(.99999,d0),fw=far*(1.-sky);
${''/* tier 2 (dof=1, default on desktops): a small far-only blur, eight more reads of the same picture, only where far > 0 */} if(uDof>0.&&fw>.02){vec2 r=uTexel*uW*uDof*fw;vec3 b=gl_FragColor.rgb*2.;
  b+=(texture2D(tColor,vUv+r*vec2(1.,1.)).rgb+texture2D(tColor,vUv+r*vec2(-1.,1.)).rgb+texture2D(tColor,vUv+r*vec2(1.,-1.)).rgb+texture2D(tColor,vUv+r*vec2(-1.,-1.)).rgb)*1.5;
  b+=texture2D(tColor,vUv+r*vec2(2.,0.)).rgb+texture2D(tColor,vUv+r*vec2(-2.,0.)).rgb+texture2D(tColor,vUv+r*vec2(0.,2.)).rgb+texture2D(tColor,vUv+r*vec2(0.,-2.)).rgb;
  gl_FragColor.rgb=b/12.;}
 {float lum=dot(gl_FragColor.rgb,vec3(.3,.59,.11));gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(lum),uHaze,${COMIC_DEPTH.haze.toFixed(2)}),fw*uUw.w);}
 gl_FragColor.rgb=mix(gl_FragColor.rgb,uInk,e*.88);
 vec2 g=floor(gl_FragCoord.xy/uW);float h=fract(sin(dot(g,vec2(12.9898,78.233)))*43758.5453);
 gl_FragColor.rgb*=1.+(h-.5)*uGrain*(1.-sky);
}`;
export const COMIC_COMPOSITE_FRAG=COMPOSITE_FRAG;
/** aa=ink / moveink only: the same composite with the smoother after the centre colour read (the default program is untouched). */
/** lag_inkfold: the composite with the post smoother's edge code (4 corner reads, the wider pair on edge pixels) on the centre colour. */
export const COMIC_FOLD_SMOOTH=/* glsl */`
 if(uSmooth>0.){vec3 L=vec3(.299,.587,.114);vec2 t=uTexel;vec3 px=gl_FragColor.rgb;
  float nw=dot(texture2D(tColor,vUv+t*vec2(-.5,.5)).rgb,L),ne=dot(texture2D(tColor,vUv+t*vec2(.5,.5)).rgb,L),
   sw=dot(texture2D(tColor,vUv+t*vec2(-.5,-.5)).rgb,L),se=dot(texture2D(tColor,vUv+t*vec2(.5,-.5)).rgb,L),m=dot(px,L);
  float lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se)));
  if(hi-lo>max(.04,hi*.125)){__EDGE__}
  gl_FragColor.rgb=px;}
`;
export const COMIC_SMOOTH_FRAG=COMPOSITE_FRAG.replace('uniform vec3 uInk,uHaze;','uniform vec3 uInk,uHaze;uniform float uSmooth;').replace(PX_LINE,PX_LINE+SMOOTH_GLSL);
/** aa=post (phones' default since Nov 29 2026, owner's first real-iPhone test: 'grainy', the ink stair-stepped even with MSAA): the
 *  composite writes to one more RGBA8 target and this pass smooths the FINISHED picture, ink included, on its way to the canvas. Same
 *  smoother as SMOOTH_GLSL (4 corner reads = the 3x3 neighbourhood, direction across the contrast), plus FXAA's wider pair (two more
 *  reads, only on edge pixels) so a long shallow stair (rails, wires, frond edges) blends over 2-3 pixels, kept only when it stays
 *  inside the neighbourhood's range. 5 reads on flat pixels, 9 on edges; the composite itself drops back to its lean 6-read program. */
const POST_EDGE=/* glsl */`
  vec2 dir=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));
  float rcp=1./(min(abs(dir.x),abs(dir.y))+max((nw+ne+sw+se)*.03125,.0078125));
  dir=clamp(dir*rcp,-6.,6.)*t;
  vec3 a=.5*(texture2D(tColor,vUv-dir*(1./6.)).rgb+texture2D(tColor,vUv+dir*(1./6.)).rgb);
  vec3 b=a*.5+.25*(texture2D(tColor,vUv-dir*.5).rgb+texture2D(tColor,vUv+dir*.5).rgb);
  float la=dot(a,L),lb=dot(b,L);
  if(lb>=lo-.004&&lb<=hi+.004)px=b;else if(la>=lo-.004&&la<=hi+.004)px=a;`;
export const COMIC_FOLD_FRAG=COMPOSITE_FRAG.replace('uniform vec3 uInk,uHaze;','uniform vec3 uInk,uHaze;uniform float uSmooth;').replace(PX_LINE,PX_LINE+COMIC_FOLD_SMOOTH.replace('__EDGE__',POST_EDGE));
export const COMIC_POST_FRAG=/* glsl */`
uniform sampler2D tColor;uniform vec2 uTexel;varying vec2 vUv;
void main(){vec3 L=vec3(.299,.587,.114);vec2 t=uTexel;vec3 px=texture2D(tColor,vUv).rgb;
 float nw=dot(texture2D(tColor,vUv+t*vec2(-.5,.5)).rgb,L),ne=dot(texture2D(tColor,vUv+t*vec2(.5,.5)).rgb,L),
  sw=dot(texture2D(tColor,vUv+t*vec2(-.5,-.5)).rgb,L),se=dot(texture2D(tColor,vUv+t*vec2(.5,-.5)).rgb,L),m=dot(px,L);
 float lo=min(m,min(min(nw,ne),min(sw,se))),hi=max(m,max(max(nw,ne),max(sw,se)));
 if(hi-lo>max(.04,hi*.125)){${POST_EDGE}}
 gl_FragColor=vec4(px,1.);}`;
/** The native-ratio smoother (aa=lite; aa=auto at a ratio within COMIC_NATIVE_SLACK of the screen's, Nov 30 2026, PIXELS-NOV30.md):
 *  the same pass, but a flat pixel is told apart with TWO corner reads (nw + se: their 2x2 averages cover the pixel's four direct
 *  neighbours) instead of four, so 3 reads on flat pixels (was 5); an edge pixel reads the other two corners and runs the very same
 *  edge code (9 reads). Only an edge seen solely through the ne / sw corner pixels is left as drawn. */
export const COMIC_POST_LITE_FRAG=/* glsl */`
uniform sampler2D tColor;uniform vec2 uTexel;varying vec2 vUv;
void main(){vec3 L=vec3(.299,.587,.114);vec2 t=uTexel;vec3 px=texture2D(tColor,vUv).rgb;
 float nw=dot(texture2D(tColor,vUv+t*vec2(-.5,.5)).rgb,L),se=dot(texture2D(tColor,vUv+t*vec2(.5,-.5)).rgb,L),m=dot(px,L);
 float lo=min(m,min(nw,se)),hi=max(m,max(nw,se));
 if(hi-lo>max(.04,hi*.125)){float ne=dot(texture2D(tColor,vUv+t*vec2(.5,.5)).rgb,L),sw=dot(texture2D(tColor,vUv+t*vec2(-.5,-.5)).rgb,L);
  lo=min(lo,min(ne,sw));hi=max(hi,max(ne,sw));${POST_EDGE}}
 gl_FragColor=vec4(px,1.);}`;
const POST_VERT=/* glsl */`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const COMPOSITE_VERT=/* glsl */`uniform vec3 uUwRow;varying vec2 vUv;varying float vUwRow;void main(){vUv=position.xy*.5+.5;vUwRow=dot(uUwRow,vec3(vUv,1.));gl_Position=vec4(position.xy,0.,1.);}`;

/** Outlines OFF (owner, Dec 6 2026: "let's apply outlines off"; _recovery-nov20/RC-22-DEC6.md, INK-COST-DEC6.md). The ink pass below
 *  (outline, paper grain, far haze / softness, the under-water line tint) and the phones' edge smoother that only cleans its output are
 *  OFF by default on every device and at every heat tier: the island draws straight to the canvas, exactly as heat tier >= 2 / Battery
 *  saver already did (no full-size targets are allocated, the 3 pass programs are never compiled). Bands, shade tint, AgX, the sea and
 *  the scene fog are untouched; the heat-tier water steps stay tied to the tier. The comic rooms follow (comicRoomLook.ts).
 *  `&lag_ink=1` = push 21's look (the tier >= 2 auto-drop still applies). Per-device-class restores: lagSwitches LAG_DEFAULT_ON_CLASS_XS. */
export function comicInkOn():boolean{return lagOn('ink');}
/** Outlines off only: `&aa=msaa` turns the island canvas's own MSAA on (the browser's sample count, 4 on Apple / Chrome); for the A / B of
 *  'is antialiasing worth its cost without the smoother' (RC-22-DEC6.md). Default false = the tier-2 look (no AA). With the ink on, `&aa=`
 *  works as before (the pass's targets) and the canvas has no MSAA. */
export function comicCanvasMsaa():boolean{if(comicInkOn())return false;try{return new URLSearchParams(urlSearch()).get('aa')==='msaa';}catch{return false;}}
export type ComicStats={pass:boolean;width:number;height:number;post?:boolean};
const installed=new WeakSet<T.WebGLRenderer>();
export const comicStats:ComicStats={pass:false,width:0,height:0};
/** Install the look on the island renderer (no-op without `?look=comic`). Idempotent. */
/** prog-bg (Dec 1 2026): the ink pass's full-screen programs (composite; with aa=post also the smoother + lite smoother), so the warm
 *  can compile them ahead (lib/graphics/progWarm.ts) instead of in the first frame. `post`: the composite is also drawn into postTarget. */
const warmScenes=new WeakMap<T.WebGLRenderer,{scenes:T.Scene[];camera:T.Camera;post:boolean}>();
export function comicWarmScenes(renderer:T.WebGLRenderer){return warmScenes.get(renderer)??null;}
/** Rooms R4 (lib/shop/studioRenderer.ts): the renderer's render() as it was before the look wrapped it (no banded chunks, no ink
 *  pass). The Kit Shop studios draw a design's exact colours on the island renderer through it. Unwrapped renderers: their render(). */
const plainRenders=new WeakMap<T.WebGLRenderer,(scene:T.Object3D,camera:T.Camera)=>void>();
const lastTargets=new WeakMap<T.WebGLRenderer,()=>T.WebGLRenderTarget|null>();
/** What the island's last picture was drawn into (null: straight onto the screen): a question about the picture is asked in its own size and format (behindHouses.ts). */
export function comicTarget(renderer:T.WebGLRenderer):T.WebGLRenderTarget|null{return lastTargets.get(renderer)?.()??null;}
export function plainRender(renderer:T.WebGLRenderer):(scene:T.Object3D,camera:T.Camera)=>void{return plainRenders.get(renderer)??renderer.render.bind(renderer);}
/** The renderer's compile WITHOUT the comic chunks (arcade games in-page: lib/arcade/islandGameRenderer.ts compiles a game's programs as
 * its plain render draws them; the comic-patched compile would cache comic programs under the same keys). */
const plainCompiles=new WeakMap<T.WebGLRenderer,T.WebGLRenderer['compile']>();
export function plainCompile(renderer:T.WebGLRenderer):T.WebGLRenderer['compile']{return plainCompiles.get(renderer)??renderer.compile.bind(renderer);}
/** lag_rt (lib/graphics/rtSets.ts): Town announces the ratios it will draw at (`want`: standing + moving at the current tier) and asks
 *  `ready` before a switch; the look allocates those target sets in idle time. Absent (switch off, no look): ready = true. */
type RtApi={want(ratios:readonly number[]):void;ready(ratio:number):boolean;stats():Record<string,unknown>};
const rtApis=new WeakMap<T.WebGLRenderer,RtApi>();
export const rtStats={idleAllocs:0,lateAllocs:0};
export function comicRtWant(renderer:T.WebGLRenderer,ratios:readonly number[]){rtApis.get(renderer)?.want(ratios);}
export function comicRtReady(renderer:T.WebGLRenderer,ratio:number):boolean{const a=rtApis.get(renderer);return a?a.ready(ratio):true;}
export function comicRtStats(renderer:T.WebGLRenderer){return rtApis.get(renderer)?.stats()??null;}
/** load2 c (lib/graphics/load2.ts; Town's frame-0 prime): while on, the comic pass logs no frame0:* beacons (the prime is not frame 0). */
let primeQuiet=false;
export function comicPrimeQuiet(on:boolean){primeQuiet=on;}
export function installComicLook(renderer:T.WebGLRenderer):boolean{
 if(!comicOn())return false;
 const table=T.ShaderChunk as unknown as Chunks;
 if(!table.lights_fragment_begin.includes(DIR_MARK))return false;
 renderer.toneMapping=comicGrade2()?T.NeutralToneMapping:T.AgXToneMapping;// every time (Town re-applies its own settings to the warm renderer, then calls this); Neutral only in the grade-2 proposal
 if(installed.has(renderer))return true;
 installed.add(renderer);
 // shadows: the 9-tap B-spline filter (shadowKernel.ts; Nov 29 2026: the 4-tap bilinear one drew the cut edge in texel blocks on phones)
 // instead of three's 16 taps; `&shsoft=0` = the 4-tap filter as shipped before (A/B on a phone)
 installShadowKernel(renderer,comicShadowTaps());
 const withChunks=<A extends unknown[],R>(fn:(...a:A)=>R)=>(...a:A):R=>{
  if(table.lights_fragment_begin.includes('#define COMIC_LIT'))return fn(...a);// nested call: the table is already patched
  const p=patchedCached(table);if(!p)return fn(...a);
  const keep:Partial<Chunks>={};for(const k of Object.keys(p)){keep[k]=table[k];table[k]=p[k]!;}
  try{return fn(...a);}finally{for(const k of Object.keys(keep))table[k]=keep[k]!;}
 };
 // the patched table is built once per set of source chunks (it was rebuilt by string search / replace on every render call: ~1 % of
 // the frame's CPU at 4x throttle); a changed source chunk (another patcher) builds it again
 let cacheSrc:string[]|null=null,cacheOut:Partial<Chunks>|null=null;
 function patchedCached(t:Chunks):Partial<Chunks>|null{
  const src=[t.common,t.fog_fragment,t.lights_fragment_begin,t.opaque_fragment,t.color_fragment,t.lights_physical_pars_fragment];
  if(!cacheSrc||src.some((v,i)=>v!==cacheSrc![i])){cacheSrc=src;cacheOut=patched(t);}
  return cacheOut;
 }
 // the ink pass: one target (colour half-float, depth float), one full-screen triangle
 const inkOn=comicInkOn();let passOn=inkOn&&effectiveTier()<2;subscribeHeatTier(()=>{passOn=inkOn&&effectiveTier()<2;});
 let target:T.WebGLRenderTarget|null=null;
 const quadScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const aa=comicAaMode(),smooth=aa==='ink'||aa==='moveink',post=aa==='post'||aa==='auto'||aa==='none'||aa==='lite';
 // aa=post: the composite goes to postTarget (no depth, no MSAA), then the smoother pass draws it to the canvas
 let postTarget:T.WebGLRenderTarget|null=null;const postScene=new T.Scene(),postMat=post?new T.ShaderMaterial({toneMapped:false,vertexShader:POST_VERT,fragmentShader:COMIC_POST_FRAG,depthTest:false,depthWrite:false,uniforms:{tColor:{value:null},uTexel:{value:new T.Vector2()}}}):null;
 const mat=new T.ShaderMaterial({toneMapped:false,vertexShader:COMPOSITE_VERT,fragmentShader:smooth?(comicInkFold()?COMIC_FOLD_FRAG:COMIC_SMOOTH_FRAG):COMPOSITE_FRAG,depthTest:false,depthWrite:false,
  uniforms:{tColor:{value:null},tDepth:{value:null},uTexel:{value:new T.Vector2()},uNear:{value:1},uFar:{value:500},uLin:{value:new T.Vector2(1,.998)},uW:{value:1},uGrain:{value:comicGrade2()?COMIC_GRAIN.grade2:comicPaperOld()?COMIC_GRAIN.old:COMIC_GRAIN.clean},uOld:{value:comicPaperOld()?1:0},uInk:{value:new T.Vector3(INK[0],INK[1],INK[2])},uSoft:{value:1},uDof:{value:0},uHaze:{value:new T.Vector3(.8,.85,.95)},uRange:{value:new T.Vector4(COMIC_DEPTH.from,COMIC_DEPTH.to,90,220)},uUw:{value:new T.Vector4(-1e9,0,.75,COMIC_DEPTH.mix)},uUwRow:{value:new T.Vector3()},...(smooth?{uSmooth:{value:1}}:{})}});
 const hazeTmp=new T.Color(),inkDive=new T.Vector3();
 const quad=new T.Mesh(geo,mat);quad.frustumCulled=false;quadScene.add(quad);
 if(postMat){const pq=new T.Mesh(geo,postMat);pq.frustumCulled=false;postScene.add(pq);}
 const liteScene=new T.Scene(),liteMat=post?new T.ShaderMaterial({toneMapped:false,vertexShader:POST_VERT,fragmentShader:COMIC_POST_LITE_FRAG,depthTest:false,depthWrite:false,uniforms:{tColor:{value:null},uTexel:{value:new T.Vector2()}}}):null;
 if(liteMat){const lq=new T.Mesh(geo,liteMat);lq.frustumCulled=false;liteScene.add(lq);}
 if(inkOn)warmScenes.set(renderer,{scenes:post?[quadScene,postScene,liteScene]:[quadScene],camera:quadCam,post});/* lag_ink off (default): nothing to compile ahead */// prog-bg: compiled ahead (lib/graphics/progWarm.ts)
 const vp=new T.Vector4(),samples=comicPhone()?2:4;
 let rtCur:[number,number]|null=null;
 /** The comic targets' size for this frame; a change of it (= a target reallocation) is counted: beacon `rt:resize <w>x<h> <n>`. */
 const stableSize=(cssW:number,cssH:number,ratio:number):[number,number]=>{const [w0,h0]=rtSize(cssW,cssH,ratio),s=rtStable(rtCur,w0,h0);
  if(!rtCur||s[0]!==rtCur[0]||s[1]!==rtCur[1]){if(rtCur){rtResizes++;if(rtResizes<=RT_RESIZE_BEACONS||rtResizes%25===0)beacon(`rt:resize ${s[0]}x${s[1]} ${rtResizes}`);}rtCur=s;
   try{(window as unknown as {__fiRtResize?:number}).__fiRtResize=rtResizes;}catch{}}
  return rtCur;};
 const baseRender=renderer.render.bind(renderer);plainRenders.set(renderer,baseRender);// rooms R4: the shop studios draw on the island renderer without the look
 const render=(scene:T.Object3D,camera:T.Camera)=>{airOf(scene);
  const cam=camera as T.PerspectiveCamera;
  if(!passOn||renderer.getRenderTarget()!==null||!cam.isPerspectiveCamera||!(scene as T.Scene).isScene||scene===quadScene){comicStats.pass=false;return baseRender(scene,camera);}
  // coldfreeze item 0 (rtSets.ts rtStable): the size comes from the CSS viewport x ratio (one rounding, = rtSize) with a 1 px hysteresis,
  // never from three's current viewport (rounded by setViewport, floored by setRenderTarget(null): 1109 <-> 1110 every few frames)
  renderer.getViewport(vp);const [w,h]=stableSize(vp.z,vp.w,renderer.getPixelRatio());
  if(rt){rtRender(scene,camera,cam,w,h);return;}
  // aa=move / moveink: a second, MSAA-free target allocated with the first and resized with it; each frame picks one (no
  // re-allocation, no dispose on a switch). aa=ink: only the MSAA-free one. Default: only the MSAA one (as before).
  if(aa!=='msaa'){if(!targetNo){targetNo=makeTarget(w,h,0);}else if(targetNo.width!==w||targetNo.height!==h)targetNo.setSize(w,h);}
  // aa=auto: the smoother pass (and its target) only below the screen's own ratio; released COMIC_POST_RELEASE_MS after its last use
  const usePost=post?postWanted():0;
  if(post&&!postCompiled&&postMat){postCompiled=true;try{renderer.compile(postScene,quadCam);renderer.compile(liteScene,quadCam);}catch{}}// the smoother program is ready before a heat step first needs it (no compile hitch then)
  if(usePost){postUsed=performance.now();if(!postTarget)postTarget=new T.WebGLRenderTarget(w,h,{samples:0,depthBuffer:false});else if(postTarget.width!==w||postTarget.height!==h)postTarget.setSize(w,h);}
  else if(postTarget&&performance.now()-postUsed>COMIC_POST_RELEASE_MS){postTarget.dispose();postTarget=null;}
  comicStats.post=usePost>0;
  if(aa!=='ink'&&!post){if(!target){
   // Flagged as an XR target so three writes the SAME finished picture into it as to the canvas (tone mapping + sRGB encode in
   // every program, including the raw-output ShaderMaterials such as the sky dome), stored as plain RGBA8 (no hardware sRGB):
   // the program keys match the canvas path, so dropping the pass (heat tier) never recompiles anything.
   target=makeTarget(w,h,samples);}
  else if(target.width!==w||target.height!==h)target.setSize(w,h);}
  if(aa==='ink'||post||(aa!=='msaa'&&!aaStill()))pass(targetNo!,scene,camera,cam,w,h,usePost);else pass(target!,scene,camera,cam,w,h,0);
 };
 // lag_rt (lag4, lib/graphics/rtSets.ts): one target set per drawing size; a ratio change switches sets (allocated ahead in idle time)
 type RtSet={no:T.WebGLRenderTarget|null;msaa:T.WebGLRenderTarget|null;post:T.WebGLRenderTarget|null;postUsed:number};
 const rtWantPost=()=>post&&comicMotion.forcePost!==0;
 const rtMake=(key:string):RtSet=>{const [w,h]=key.split('x').map(Number);
  const set:RtSet={no:aa!=='msaa'?makeTarget(w,h,0):null,msaa:aa!=='ink'&&!post?makeTarget(w,h,samples):null,post:rtWantPost()?new T.WebGLRenderTarget(w,h,{samples:0,depthBuffer:false}):null,postUsed:-1e9};
  return set;};
 const rtFree=(set:RtSet)=>{set.no?.dispose();set.msaa?.dispose();set.post?.dispose();set.no=set.msaa=set.post=null;};
 const rt=lagOn('rt')?new TargetSets<RtSet>(rtMake,rtFree):null;
 let rtTimer:ReturnType<typeof setTimeout>|0=0,rtLastIdle=0;
 const rtIdle=()=>{rtTimer=0;if(!rt)return;const now=performance.now();rtLastIdle=now;const k=rt.pending();const did=rt.idle(now);
  if(did==='alloc'&&k){const set=rt.peek(k);if(set){for(const t of [set.no,set.msaa,set.post])if(t)try{renderer.initRenderTarget(t);}catch{}}rtStats.idleAllocs++;}
  if(rt.pending())rtSchedule();};
 const rtSchedule=()=>{if(!rtTimer)rtTimer=setTimeout(rtIdle,0);};
 const rtSize2=(ratio:number)=>{renderer.getViewport(rtVp);return rtSize(rtVp.z,rtVp.w,ratio);};const rtVp=new T.Vector4();
 if(rt)rtApis.set(renderer,{
  want(ratios){if(!passOn)return;rt.setWanted(ratios.map(r=>{const [w,h]=rtSize2(r);return rtKey(w,h);}));if(rt.pending())rtSchedule();},
  ready(ratio){if(!passOn)return true;const [w,h]=rtSize2(ratio),k=rtKey(w,h);if(rt.has(k))return true;rt.addWanted(k);rtSchedule();return false;},
  stats(){return {...rtStats,keys:rt.keys(),misses:rt.misses,allocs:rt.allocs,frees:rt.frees};},
 });
 function rtRender(scene:T.Object3D,camera:T.Camera,cam:T.PerspectiveCamera,w:number,h:number){
  const now=performance.now(),set=rt!.take(rtKey(w,h),now);
  const usePost=post?postWanted():0;
  if(post&&!postCompiled&&postMat){postCompiled=true;try{renderer.compile(postScene,quadCam);renderer.compile(liteScene,quadCam);}catch{}}
  if(usePost){set.postUsed=now;if(!set.post){set.post=new T.WebGLRenderTarget(w,h,{samples:0,depthBuffer:false});rtStats.lateAllocs++;}}
  else if(set.post&&!rtWantPost()&&now-set.postUsed>COMIC_POST_RELEASE_MS){set.post.dispose();set.post=null;}
  if(aa!=='msaa'&&!set.no){set.no=makeTarget(w,h,0);rtStats.lateAllocs++;}
  if(aa!=='ink'&&!post&&!set.msaa){set.msaa=makeTarget(w,h,samples);rtStats.lateAllocs++;}
  targetNo=set.no;postTarget=set.post;target=set.msaa;comicStats.post=usePost>0;
  if(aa==='ink'||post||(aa!=='msaa'&&!aaStill()))pass(targetNo!,scene,camera,cam,w,h,usePost);else pass(target!,scene,camera,cam,w,h,0);
  if(rt!.pending()||now-rtLastIdle>1000)rtSchedule();
 }
 function makeTarget(w:number,h:number,n:number){beacon('comic:targets');
  const t=new T.WebGLRenderTarget(w,h,{samples:n,depthBuffer:true,colorSpace:T.SRGBColorSpace});t.texture.internalFormat='RGBA8';
  (t as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;t.depthTexture=new T.DepthTexture(w,h,T.FloatType);return t;}
 let targetNo:T.WebGLRenderTarget|null=null,postUsed=-1e9,postCompiled=aa==='none';
 /** 0 = no smoother (straight to the canvas), 1 = the smoother (COMIC_POST_FRAG), 2 = the lite smoother (COMIC_POST_LITE_FRAG). Per
  *  frame, on the frame's own ratio: both smoothers draw from the same target, so a switch (the moving step, a heat step) allocates
  *  nothing and compiles nothing (both programs compiled on the first frame). */
 function postWanted():0|1|2{
  const f=comicMotion.forcePost;if(f!==undefined)return f;if(aa==='post')return 1;if(aa==='none')return 0;if(aa==='lite')return 2;
  let dpr=1;try{dpr=window.devicePixelRatio||1;}catch{}return comicNativeRatio(renderer.getPixelRatio(),dpr)?COMIC_NATIVE_POST:1;
 }
 let diagPassed=false;// load beacons for the first comic frame (lib/graphics/loadDiag.ts)
 // load2 c (Town): the frame-0 prime behind the card is not frame 0: its draw leaves the frame0:* beacons to the real first frame
 function pass(target:T.WebGLRenderTarget,scene:T.Object3D,camera:T.Camera,cam:T.PerspectiveCamera,w:number,h:number,usePost:0|1|2){
  if(smooth)mat.uniforms.uSmooth.value=comicMotion.forceSmooth??(aa==='ink'||!aaStill()?1:0);
  if(!diagPassed&&!primeQuiet)beacon('frame0:comic-scene');
  renderer.setRenderTarget(target);COMIC_GROUND_MARK.value=comicPaperOld()?1:0;try{baseRender(scene,camera);}finally{COMIC_GROUND_MARK.value=1;}
  if(!diagPassed&&!primeQuiet){diagPassed=true;beacon('frame0:ink');}
  const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;
  renderer.setRenderTarget(null);
  const u=mat.uniforms;u.tColor.value=target.texture;u.tDepth.value=target.depthTexture;u.uTexel.value.set(1/w,1/h);u.uNear.value=cam.near;u.uFar.value=cam.far;u.uLin.value.set(1/cam.near,(cam.far-cam.near)/(cam.near*cam.far));
  u.uW.value=Math.max(1,renderer.getPixelRatio()*.7);
  const hazeSet=()=>{const fog=(scene as T.Scene).fog as T.Fog|null,bg=(scene as T.Scene).background as T.Color|null,c=fog?.color??(bg&&(bg as T.Color).isColor?bg:null);if(c){hazeTmp.copy(c).getRGB(hazeTmp as unknown as T.RGB,T.SRGBColorSpace);u.uHaze.value.set(hazeTmp.r,hazeTmp.g,hazeTmp.b);}};
  u.uSoft.value=comicDepthSoft.value;u.uDof.value=comicDofOn()?COMIC_DEPTH.blur:0;hazeSet();
  {// under water (COMIC_UNDERWATER above): the dive room (scene.userData.comicDive, set by diveRoom.ts) or the island's sea level (scene.userData.comicSea, world.ts)
   const ud=(scene as T.Scene).userData as {comicDive?:{from:number;to:number}|null;comicSea?:number},dv=ud.comicDive,U=COMIC_UNDERWATER;
   if(dv){u.uRange.value.set(dv.from,dv.to,U.inkFrom,U.inkTo);u.uUw.value.set(-1e9,0,1,U.mix);u.uInk.value.copy(inkDive.set(INK[0],INK[1],INK[2]).lerp(u.uHaze.value as T.Vector3,U.tint));u.uSoft.value=1;u.uDof.value=comicUwBlurOn()?U.blur:0;u.uW.value=Math.max(1,u.uW.value*U.line);}
   else{u.uRange.value.set(COMIC_DEPTH.from,COMIC_DEPTH.to,90,220);const e=cam.matrixWorld.elements,ty=Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1),tx=ty*cam.aspect;
    u.uUw.value.set(ud.comicSea===undefined?-1e9:ud.comicSea-U.skin-e[13],0,.75,COMIC_DEPTH.mix);u.uUwRow.value.set(2*e[1]*tx,2*e[5]*ty,-e[9]-e[1]*tx-e[5]*ty);u.uInk.value.set(INK[0],INK[1],INK[2]);}}
  const pm=usePost===2?liteMat:postMat;
  if(usePost&&postTarget&&pm){renderer.setRenderTarget(postTarget);baseRender(quadScene,quadCam);renderer.setRenderTarget(null);pm.uniforms.tColor.value=postTarget.texture;pm.uniforms.uTexel.value.set(1/w,1/h);baseRender(usePost===2?liteScene:postScene,quadCam);}
  else baseRender(quadScene,quadCam);
  renderer.info.render.calls+=calls;renderer.info.render.triangles+=tris;// Town's heat feed reads the frame's totals
  comicStats.pass=true;comicStats.width=w;comicStats.height=h;lastTarget=target;
 }
 let lastTarget:T.WebGLRenderTarget|null=null;lastTargets.set(renderer,()=>passOn?lastTarget:null);
 const aaStill=()=>comicMotion.force?comicMotion.force==='still':comicMotion.still;
 // dev-only measuring hook (heat A/B scripts: time the composite alone against the last frame's target)
 if(devHooks()){const dev=comicStats as ComicStats&{quad?:()=>void;target?:()=>T.WebGLRenderTarget|null};dev.quad=()=>{if(target)baseRender(quadScene,quadCam);};dev.target=()=>lastTarget??target;(dev as {motion?:typeof comicMotion}).motion=comicMotion;(dev as {setPass?:(on:boolean)=>void}).setPass=on=>{passOn=on;};(dev as {rt?:()=>unknown}).rt=()=>rt?{...rtStats,keys:rt.keys(),misses:rt.misses,allocs:rt.allocs,frees:rt.frees}:null;try{(window as unknown as {__fiComic?:ComicStats}).__fiComic=comicStats;}catch{}}
 renderer.render=withChunks(render);
 plainCompiles.set(renderer,renderer.compile.bind(renderer));
 renderer.compile=withChunks(renderer.compile.bind(renderer));
 // compileAsync calls this.compile (wrapped above) synchronously, so it is not wrapped again
 return true;
}

/** Phone / tablet (the same test as quality.ts dynamicResolutionEnabled; not imported: quality.ts imports this file). */
export function comicShadowTaps():4|9{try{return new URLSearchParams(urlSearch()).get('shsoft')==='0'?4:9;}catch{return 9;}}
export function comicPhone():boolean{try{return window.matchMedia('(pointer: coarse)').matches||(window.devicePixelRatio||1)>2;}catch{return false;}}
/** URL switches read once (comparison aids for the owner, any build): `?sun=low` (longer shadows), `?cam=low` (low chase camera). */
let q:{sun:boolean;cam:boolean}|null=null,qSearch='';
function qs(){if(q&&urlSearch()===qSearch)return q;/* re-read when the query changes: a client-side navigation used to keep `cam=low` (owner 255: a low camera without the flag) */qSearch=urlSearch();
 try{const p=new URLSearchParams(urlSearch());q={sun:p.get('sun')==='low',cam:p.get('cam')==='low'};}catch{q={sun:false,cam:false};}return q;}
/** The island sun's offset from its target: the live one (36 degrees up) or, with `?sun=low`, 23 degrees up (shadows ~1.75x longer).
 *  Read at module load by islandLighting (ISLAND_SUN_POSITION) and islandShadows (SUN_OFFSET); Town uses SUN_OFFSET. */
export function islandSunOffset():readonly [number,number,number]{
 return typeof window!=='undefined'&&qs().sun?[-288,150,198]:[-288,252,198];
}
/** `?look=comic&time=day|sunset|night`: a time-of-day preset for review (the settings offer Day = the golden-hour preset, and Night). */
/** A time chosen in the settings ends the one in the address: the island turned to sunset, while whatever asked here again (the sea below, the surf, the train's lamps) stayed at the address's day (owner, Dec 25 2026). */
let timeChosen=false;export const comicTimeChosen=()=>{timeChosen=true;};
export function comicTimeOverride():'day'|'sunset'|'night'|null{if(timeChosen||!comicOn())return null;try{const t=new URLSearchParams(urlSearch()).get('time');return t==='day'||t==='sunset'||t==='night'?t:null;}catch{return null;}}
/** `?look=comic&sea=comic`: the rejected flat-band sea draft (waterSurface.ts COMIC_OCEAN). Read once. */
let seaFlag:boolean|null=null;
/** Which sea the comic look draws: 'same' = the shipped water's look through the cheaper program (waterSurface.ts sameSeaOcean: the
 *  same maths, work skipped only where it provably adds nothing; owner Nov 28 "keep the water the exact same colour"), 'live' = the
 *  shipped program itself (`&sea=shipped` or `&sea=live`, for an A / B), 'draft' = the rejected flat bands (`&sea=comic`), 'comic2' =
 *  the second redesign (waterSurface.ts COMIC_OCEAN2, `&sea=comic2`). Without the flag the comic look draws COMIC_SEA_DEFAULT. */
export const COMIC_SEA_DEFAULT:'same'|'live'|'comic2'='same';
export type ComicSeaMode='same'|'live'|'draft'|'comic2';
let seaMode:ComicSeaMode|null=null;
export function comicSeaMode():ComicSeaMode{if(seaMode===null){let m:ComicSeaMode=COMIC_SEA_DEFAULT;try{const v=new URLSearchParams(urlSearch()).get('sea');m=v==='comic'?'draft':v==='comic2'?'comic2':v==='live'||v==='shipped'?'live':v==='same'?'same':COMIC_SEA_DEFAULT;}catch{}seaMode=comicOn()?m:'live';}return seaMode;}
export function comicSeaOn():boolean{if(seaFlag===null){try{seaFlag=new URLSearchParams(urlSearch()).get('sea')==='comic';}catch{seaFlag=false;}}return seaFlag;}
export function lowCamOn():boolean{return typeof window!=='undefined'&&qs().cam;}
/**
 * `?cam=low`: a low, wide chase camera close behind the walker, for the DRAWN frame only (Town's own follow camera keeps its state:
 * lowChaseBegin saves it, lowChaseEnd puts it back after the render, like the tunnel's per-frame light). Comparison aid, not a mode.
 */
const saved={p:new T.Vector3(),q:new T.Quaternion(),fov:40,on:false};let chaseYaw=NaN;const tmp=new T.Vector3();
export function lowChaseBegin(camera:T.PerspectiveCamera,body:T.Object3D,dt:number){
 if(!lowCamOn())return;
 const yaw=body.rotation.y;if(chaseYaw!==chaseYaw)chaseYaw=yaw;
 let d=yaw-chaseYaw;d=Math.atan2(Math.sin(d),Math.cos(d));chaseYaw+=d*(1-Math.exp(-Math.max(0,dt)*3));
 saved.p.copy(camera.position);saved.q.copy(camera.quaternion);saved.fov=camera.fov;saved.on=true;
 const b=body.getWorldPosition(tmp),fx=Math.sin(chaseYaw),fz=Math.cos(chaseYaw);
 camera.position.set(b.x-fx*5.2,b.y+2.1,b.z-fz*5.2);camera.lookAt(b.x+fx*6,b.y+1.3,b.z+fz*6);
 camera.fov=58;camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
export function lowChaseEnd(camera:T.PerspectiveCamera){
 if(!saved.on)return;saved.on=false;camera.position.copy(saved.p);camera.quaternion.copy(saved.q);camera.fov=saved.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
