import {lagOn} from '../lagSwitches';
import * as T from 'three';
import {effectiveTier,subscribeHeatTier} from './heatTier';
import {comicOn,comicDevFlag,COMIC_GROUND_MARK} from './comicLook';
import {comicGroundTile,comicTileUv,comicGrassToneGlsl,comicFlatGlsl,comicPitchGlsl,COMIC_GRASS,COMIC_TRAIL,comicTileBias} from './comicGround';
import {gfxFlag} from './gfxFlags';
import {WALLS} from '../town/walls';import {shore,TINT} from '../town/shoreAll/gate';import {groundPaint} from '../town/groundPaint';
import {sunHighlightGlsl,ggxA2} from './sunHighlight';
import {STADIUM,STADIUM_OLD,STADIUM_PLAZA} from '../town/westParkLayout';
import {surfOn,EDGE as LAWN_EDGE,WEAR,WEAR_BASE} from '../town/surfaceEdges';

/**
 * Ground detail (Oct 17 2026; detail tile and surface kinds Nov 17 2026): the island's lawn, sand and land do not read as one flat
 * colour. Nothing runs per frame: the material's fragment shader multiplies the diffuse colour by
 *  (1) a low-frequency "mottle": 3 sine harmonics of the WORLD x/z (fixed constants, so every device and every frame agrees, and a
 *      batched or unbatched mesh looks the same), 1 ± amp (grass ±12 %, mixed Summit ground ±9.5 %, sand and sand-coloured paths ±9 %, land ±5 %; raised Oct 17 2026 so it reads from the phone follow camera) with a slight
 *      warm drift where it is brighter; sloped sand also darkens toward the waterline from its world height (-0.11..-0.30 m);
 *  (2) a fine detail TILE (Nov 17 2026, plan T4): ONE read of a tileable 64x64 RGBA noise (groundTileData: R clumps, G wind ripples,
 *      B speckle, A broad blotches; 16 KB, mipmapped so it fades to its mean with distance instead of shimmering). It replaces the
 *      one-hash-per-0.29 m grain, which could not be filtered and was therefore switched off from heat tier 1: a warm phone showed
 *      flat lawns. The tile stays on at tiers 0-2 and is skipped by a uniform branch at tiers 3-4 and in Battery saver;
 *  (3) drifting cloud shade (Nov 10 2026), tier 0 only, as before;
 *  (4) what the surface is (plan T5 / T3 notes), inside the same draw: slab joints and a per-slab tone on the stadium plaza and
 *      concourse (world-space rectangles, `path` kind), a worn edging line and a noise-broken blend into the lawn along the park
 *      trails (`trail` kind, a per-vertex edge attribute), a wet band with a noise-broken edge and a wet sheen along the main
 *      island's beach (`beach` kind, a per-vertex inland distance).
 * Lighting: three's LAMBERT program + the GGX sun highlight (see GROUND_SUN below), not the physical light loop.
 * Cost per fragment: pinned for every kind and tier by tests/ground-shader-cost.cjs (whole program). No new draw, mesh or program;
 * one 64x64 texture. Documented in docs/performance-guide.md ("Ground detail", "Nov 17 2026: terrain and surfaces").
 */
export type GroundKind='grass'|'sand'|'beach'|'path'|'trail'|'land'|'mixed'|'asphalt'|'pitch';
export const GROUND_TINT:Record<GroundKind,{amp:number;grain:number;wet:boolean}>={
 // Nov 10 2026: grain .14/.16/.09 -> .09/.11/.07 with a rotated cell (the axis-aligned 0.29 m cells read as a pixel checkerboard).
 grass:{amp:.12,grain:.09,wet:false},
 sand:{amp:.09,grain:.11,wet:true},
 /** The main island's beach ribbon (fields.ts): the sand's look, with the wet band driven by the ribbon's per-vertex inland distance. */
 beach:{amp:.09,grain:.11,wet:false},
 /** Sand-coloured paths, promenades and plazas: exactly the sand's mottle and grain (no waterline term), colour nudged toward the sand. */
 path:{amp:.09,grain:.11,wet:false},
 /** Stadium Park trails (westPark.ts): the path's look plus the edge treatment. */
 trail:{amp:.09,grain:.11,wet:false},
 /** The land base is the visible inner beach band (user Oct 17 2026: "inner sand still different"): exactly the sand's mottle and grain, no waterline term. */
 land:{amp:.09,grain:.11,wet:false},
 mixed:{amp:.095,grain:.07,wet:false},
 /** Carriageways (Nov 10 2026): a faint patchy wear and fine aggregate, so the roads are not one flat grey. */
 asphalt:{amp:.06,grain:.07,wet:false},
 /** Mown grass pitches (Dec 30 2026): their own short program (comicGround.ts comicPitchGlsl), comic look only. */
 pitch:{amp:.05,grain:.05,wet:false},
};
/** Shared by every ground material: 1 = cloud shade on, 0 = off (tiers 1-4, Battery saver). Heat offsets Oct 19 2026: off from tier 1
 * (was 3). Until Nov 17 2026 this also carried the hash grain; the detail tile (GROUND_DETAIL) replaced it. */
export const GROUND_GRAIN={value:1};
export const GROUND_GRAIN_OFF_TIER=1;
/** The detail tile's switch: 1 at tiers 0-2, 0 at tiers 3-4 and in Battery saver (effectiveTier() is 4 then): no texture read at all there. */
export const GROUND_DETAIL={value:1};
export const GROUND_DETAIL_OFF_TIER=3;
/** Cloud shadows (Nov 10 2026): seconds for the slow drift, wrapped at the pattern's period (2*PI/0.02 s) so it never jumps.
 *  Advanced from the island's existing water step (stepWaterTime, rendered frames only) at most 10 times a second; frozen when the water is still. */
export const GROUND_TIME={value:0};
/** How the dry sand is toned at this hour: 1 by day and night, calmer at sunset (owner, Dec 24 2026: "tone down the sand at sunset too"). seaSurfText.ts eases it with the water; the lawn's sandy rim takes it as well. */
export const SAND_TONE={value:new T.Vector3(1,1,1)};
/** The lawn by day: a fresher green (owner, Dec 25 2026); 1 at sunset and at night. Eased with the sand. */
export const GRASS_DAY=[1.04,1.26,.68] as const,/* fresh in the low sun, not grey green; a meadow's warm green beside the pitches' cool one (Dec 28 2026) */GRASS_SUNSET=[.96,1.24,.60] as const,GRASS_NIGHT=[.85,.95,1.1] as const,GRASS_TONE={value:new T.Vector3(1,1,1)};
/** The town's paving at night (?shore=1 only; Dec 31 2026): it kept its day cream under the moon and shone blue white beside the toned sand. A little lighter than the sand now; 1 by day and at sunset. */
export const PAVE_NIGHT=[.77,.64,.42] as const,PAVE_TONE={value:new T.Vector3(1,1,1)};
const paveToned=()=>toned()&&!!shore();
export const GROUND_TIME_WRAP=Math.PI*2/.02;
let groundTimeAcc=0;
export function stepGroundTime(dt:number,still:boolean){if(still||!(dt>0))return;groundTimeAcc+=Math.min(dt,.1);if(groundTimeAcc<.1)return;GROUND_TIME.value=(GROUND_TIME.value+groundTimeAcc)%GROUND_TIME_WRAP;groundTimeAcc=0;}
const syncGrain=()=>{GROUND_GRAIN.value=effectiveTier()>=GROUND_GRAIN_OFF_TIER?0:1;GROUND_DETAIL.value=effectiveTier()>=GROUND_DETAIL_OFF_TIER?0:1;};
let subscribed=false;
function ensureSubscribed(){if(subscribed)return;subscribed=true;syncGrain();subscribeHeatTier(syncGrain);}

/** The mottle noise in -1..1 (the shader's `groundMottle`, kept in step by tests/ground-detail.cjs). */
export function groundMottle(x:number,z:number){
 return Math.sin(x*.31+Math.sin(z*.23)*1.3)*.4+Math.sin(z*.47-x*.29+1.7)*.3+Math.sin(x*.83+z*.71+.9)*.3;
}
/** Brightness factor for a ground kind at world x/z: always within 1 ± GROUND_TINT[kind].amp (within 1 ± amp). */
export const groundTintFactor=(x:number,z:number,kind:GroundKind)=>1+GROUND_TINT[kind].amp*groundMottle(x,z);

export const GROUND_TINT_GLSL=`float groundMottle(vec2 q){return sin(q.x*.31+sin(q.y*.23)*1.3)*.4+sin(q.y*.47-q.x*.29+1.7)*.3+sin(q.x*.83+q.y*.71+.9)*.3;}`;

// ---- The detail tile -------------------------------------------------------------------------------------------------------------
/** Texels per side, and the tile's size on the ground (m): 10 cm texels, about two screen pixels near the player from the follow camera. */
export const GROUND_TILE={size:64,metres:6.4} as const;
/** Tileable value noise, period `n` texels, `cell` texels per lattice step (n % cell === 0), deterministic from `seed`. */
function tileNoise(n:number,cell:number,seed:number){
 const g=n/cell,lat=new Float32Array(g*g),out=new Float32Array(n*n);let s=seed|0;
 for(let i=0;i<lat.length;i++){s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;lat[i]=((t^t>>>14)>>>0)/4294967296;}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=x/cell,fy=y/cell,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty),jx=(ix+1)%g,jy=(iy+1)%g;
  out[y*n+x]=(lat[iy*g+ix]*(1-sx)+lat[iy*g+jx]*sx)*(1-sy)+(lat[jy*g+ix]*(1-sx)+lat[jy*g+jx]*sx)*sy;}
 return out;
}
/**
 * The 64x64 RGBA8 detail tile, built once on the CPU (about 1 ms), seamless on both axes. Every channel is shifted to a mean of
 * exactly .5, and the shader only ever uses (value - .5): at a distance the mip chain averages the tile to .5 and the detail fades
 * to nothing by itself (no shimmer, no visible repeat from the jetpack).
 *  R clumps: 2-texel and 8-texel noise (grass tufts, the fine grain of sand and paving)
 *  G wind ripples: 8 warped stripes per tile (0.8 m apart), for sand
 *  B speckle: sparse 2-texel dots (pebbles, aggregate, clover flecks)
 *  A blotches: 16- and 8-texel noise (the broken edges of the wet band and of the trail verges)
 */
export function groundTileData(){
 const n=GROUND_TILE.size,a=tileNoise(n,2,11),b=tileNoise(n,8,23),w=tileNoise(n,16,37),c=tileNoise(n,2,53),d=tileNoise(n,16,71),e=tileNoise(n,8,89),ch=[new Float32Array(n*n),new Float32Array(n*n),new Float32Array(n*n),new Float32Array(n*n)];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;
  ch[0][i]=a[i]*.55+b[i]*.45;
  ch[1][i]=.5+.5*Math.sin((y+(w[i]-.5)*9)*Math.PI*2*8/n)*(.55+.45*b[i]);
  ch[2][i]=Math.min(1,Math.max(0,(c[i]-.74)/.16));
  ch[3][i]=d[i]*.6+e[i]*.4;}
 const data=new Uint8Array(n*n*4);
 ch.forEach((f,k)=>{let mean=0;for(let i=0;i<f.length;i++)mean+=f[i];mean/=f.length;
  // two passes: clamping after the shift moves the mean a little, the second shift takes that out
  let shift=.5-mean;for(let pass=0;pass<3;pass++){let m=0;for(let i=0;i<f.length;i++)m+=Math.min(1,Math.max(0,f[i]+shift));shift+=.5-m/f.length;}
  for(let i=0;i<f.length;i++)data[i*4+k]=Math.round(Math.min(1,Math.max(0,f[i]+shift))*255);});
 return data;
}
/** Shared by every ground material (one texture for the whole island). Created on first use; lives as long as the page, like the water tiles. */
const GROUND_TILE_UNIFORM:{value:T.Texture|null}={value:null};
function groundTile(){
 if(!GROUND_TILE_UNIFORM.value){const t=new T.DataTexture(groundTileData(),GROUND_TILE.size,GROUND_TILE.size,T.RGBAFormat);t.name='ground-detail-tile';
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;GROUND_TILE_UNIFORM.value=t;}
 return GROUND_TILE_UNIFORM;
}
WALLS.g=[groundTile,GROUND_DETAIL];// the walls and leaves read the same tile (lib/town/wallArt.ts)
/** How each kind reads the tile: brightness weights for (R clumps, G ripples, B speckle), scaled by the kind's `grain`. */
export const GROUND_DETAIL_MIX:Record<GroundKind,readonly [number,number,number]>={
 grass:[2.2,0,.5],sand:[.5,1.3,1],beach:[.5,1.3,1],land:[.5,1.3,1],path:[1.1,0,1],trail:[1.1,0,1],mixed:[2,0,.6],asphalt:[.9,0,1.6],pitch:[1,0,0]};

// ---- What the surface is ---------------------------------------------------------------------------------------------------------
/** Slab joints (plan T5): the stadium plaza (with the gate's walk-in) and the pitch-level concourse inside the bowl. World-space
 *  rectangles {centre x, centre z, half width, half depth}; `path` pieces inside them show 2.4 m slabs. Everything else is untouched. */
export const GROUND_SLAB={size:2.4,joint:.03,rects:[
 [(STADIUM_OLD.x+40+-50.7)/2,STADIUM_PLAZA.minZ/2+STADIUM_PLAZA.maxZ/2,(-50.7-(STADIUM_OLD.x+40))/2,(STADIUM_PLAZA.maxZ-STADIUM_PLAZA.minZ)/2],
 [STADIUM.x,STADIUM.z,40,57.5],
] as readonly (readonly [number,number,number,number])[]} as const;
/** The beach's wet band (m inland of the sand ribbon's outline; the still waterline is about 1.1 m seaward of it and the moving shore
 *  strip covers the first metre or so): fully wet below `from`, dry above `to`, the edge moved ±0.75 m by the tile's blotches (a
 *  straight edge at tiers 3-4, where the tile is not read). Darkening as the old waterline term, a little stronger, plus a wet sheen. */
export const BEACH_WET={from:1.4,to:3.1,noise:1.5,dark:[.2,.17,.11],a2:.14,f0:.065} as const;
/** The trail verge (m from the ribbon's edge): the paving breaks into the lawn over `blend`, with a worn edging line at `line`. */
export const TRAIL_EDGE={blend:.42,noise:.5,line:.62,lineWidth:.16,lineDark:.07} as const;
export const TRAIL_EDGE_SOFT={blend:.85,noise:.85,line:1.05,lineWidth:.2,lineDark:.07} as const;
/** The lawn's colour under the trails (shoreline.ts INTERIOR_GRASS_COLOR), for the verge blend. */
const LAWN_COLOR='#608870';

/**
 * Ground lighting without three's PBR path (Nov 17 2026, docs/graphics/island-graphics-plan-nov17.md T2). Ground is roughness .85-1,
 * metalness 0, no environment map: of the whole physical light loop only two things reach the picture, the Lambert diffuse and a faint
 * broad sun highlight (strongest looking toward a low sun). The ground program is therefore built from three's LAMBERT shader source
 * (same diffuse, hemisphere, shadow, fog and tone code) plus lib/graphics/sunHighlight.ts: the same GGX sun highlight three computed
 * (D, Smith V, Schlick F with F0 .04), for the one sun, with the material's roughness as a uniform. What is gone: the roughness-from-normal-
 * derivative clamp, the PhysicalMaterial set-up and the indirect-specular / multiscatter maths that multiplied a zero environment.
 * The material object stays a MeshStandardMaterial (callers, clones and the paint batch keep working); only its shader source
 * changes, inside onBeforeCompile. `?gfx=pbr-ground` on a dev build keeps the old program for side-by-side shots.
 * Estimated cost (tests/ground-shader-cost.cjs, whole fragment program): see the table that test prints.
 */
// `?look=comic` (comicLook.ts defines COMIC_LIT in the patched light chunk): flat ground, no sun lobe on grass / paths (the wet sand keeps it)
export const GROUND_SUN_GLSL='\n#ifndef COMIC_LIT\n'+sunHighlightGlsl('uGroundA2','.04')+'#endif\n';
const f=(v:number)=>v.toFixed(3);
const lin=(hex:string)=>{const c=new T.Color(hex);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;};

/** The lawn's soft edge (surfaceEdges.ts): vEdge.x runs 0 (lawn) .. 1 (the bare rim), vEdge.y says what lies beyond (0 sand, 1 paving).
 *  The tile's blotches and clumps break the band up (none at either end: a tent weight), so grass thins to scattered tufts; a damp
 *  lip darkens the grass side, a soil shadow the bare side, and at the rim the colour is the neighbour's own maths (sand / path:
 *  same mottle, warm drift and tile mix), so the band ends without a step. Tiers 3-4 (no tile): a plain soft blend.
 *  Path wear (vEdge.y = WEAR_BASE + wear, on the sheet over a walkway and on its lips): the paving's tone, darker and dusty beside
 *  the grass (-1), a cut bank's soil on a slope (-2), lighter and blotchy where feet fall (+1). */
export function lawnEdgeGlsl(comic=true){const E=LAWN_EDGE,S=GROUND_TINT.sand,P=GROUND_TINT.path,sm=GROUND_DETAIL_MIX.sand,pm=GROUND_DETAIL_MIX.path;
 // Cost (Nov 27 2026): one scalar product for the whole tone (mottle x tile grain x soil x wear) and one colour multiply, straight
 // ramps in place of the three smoothsteps (the band is a noise-broken threshold: the curve's shape does not show), the tile's
 // rgb read once as a vector. tests/ground-shader-cost.cjs states the number.
 return `
#if defined( COMIC_LOOK ) && ${comic?1:0}
if(vEdge.x>.004){float eu=vEdge.y,et=vEdge.x+min(vEdge.x,1.-vEdge.x)*((gt.a-.5)*${f(E.noise*2)}*vEdge.w+gs*${f(E.clump*2)}),er=(et-vEdgeR.x)*vEdgeR.y*${f(COMIC_GRASS.sharp)};
 diffuseColor.rgb=mix(diffuseColor.rgb*(1.-${f(COMIC_GRASS.lip)}*clamp(er+1.,0.,1.)),mix(${rimSand()},${lin(PAVE_HEX)}${paveToned()?'*uPaveTone':''},eu)*((1.+${f(S.amp)}*n)*(1.-${f(E.soil)}*clamp((${f(E.soilTo)}-et)*${f(1/(E.soilTo-E.to))},0.,1.))*(1.+${f(WEAR.gain)}*vEdge.z*(.7+.6*gt.a))),clamp(er,0.,1.));}
#else
if(vEdge.x>.004){float eu=vEdge.y,ew=vEdge.z;vec3 gc=gt.rgb-.5;
 float et=vEdge.x+min(vEdge.x,1.-vEdge.x)*((gt.a-.5)*${f(E.noise*2)}*vEdge.w+gc.r*${f(E.clump*2)}),ek=clamp((et-vEdgeR.x)*vEdgeR.y,0.,1.);
 vec3 bare=mix(${rimSand()},${lin(PAVE_HEX)},eu)*((1.+${f(S.amp)}*n)*(1.+dot(gc,mix(vec3(${f(S.grain*sm[0])},${f(S.grain*sm[1])},${f(S.grain*sm[2])}),vec3(${f(P.grain*pm[0])},0.,${f(S.grain*sm[2])}),eu)))*(1.-${f(E.soil)}*clamp((${f(E.soilTo)}-et)*${f(1/(E.soilTo-E.to))},0.,1.))*(1.+${f(WEAR.gain)}*ew*(.7+.6*gt.a)));
 bare.rb*=vec2(1.+${f(S.amp*.5)}*w,1.-${f(S.amp*.8)}*w);
 diffuseColor.rgb=mix(diffuseColor.rgb*(1.-${f(E.damp)}*clamp(et*${f(1/E.from)},0.,1.)),bare,ek);}
#endif
`;}
const SAND_HEX='#f1d6a1',PAVE_HEX=groundPaint('#eddfbb');
/** The sand beyond the lawn's rim, toned with the hour (setSandTone); one ready colour, so the lawn's pixel costs what it did. */
const SAND_RIM={value:new T.Vector3()},RIM=new T.Color(SAND_HEX);SAND_RIM.value.set(RIM.r,RIM.g,RIM.b);
const toned=()=>lagOn('islandsea'),rimSand=()=>toned()?'uSandRim':lin(SAND_HEX);
export function easeSandTone(goal:T.Vector3,k:number,lawn?:T.Vector3,pave?:T.Vector3){if(pave)PAVE_TONE.value.lerp(pave,k);if(lawn)GRASS_TONE.value.lerp(lawn,k);const t=SAND_TONE.value.lerp(goal,k);SAND_RIM.value.set(RIM.r*t.x,RIM.g*t.y,RIM.b*t.z);}
/** The stadium plaza's edge (?surf=1, review Nov 28 2026): from the play camera the raised plaza had no crest line where it meets the
 *  lawn, the garden walls and the stadium. Heights untouched; in the slab branch of the `path` program (plaza and concourse pixels only; the distance to the slab area's edge is the one that branch already tests): a border
 *  course `course` m wide (the garden walls stand on its outer half), `line` darker, its inner edge a `soft` m ramp so it does not
 *  crawl. No tone gradient toward the edge: tried (7 to 11 % over 3 to 4.5 m), and the trail's rounded end, which lies on the plaza
 *  in another program, then showed as a pale disc. Cost stated by tests/ground-shader-cost.cjs. */
export const PLAZA_CREST={course:.85,soft:.1,line:.13} as const;
/** Per VERTEX (Nov 28 2026 review), so the band pixel pays nothing for it: what lies beyond (0 sand .. 1 paving), the path wear, and
 *  how the band blends there: against sand a noise-broken threshold (from..to), against paving a soft blend across the whole band
 *  with the break-up only as fine detail (paveFrom..paveTo, paveNoise). vEdge = (edge, beyond, wear, noise share), vEdgeR = (from, 1/width). */
/** paths-junctions (owner shot 173, Nov 27 2026: "the line for the grass is still very sharp"): a dirt / sand walkway's lip (aEdge.y =
 *  WEAR_BASE + wear) took the PAVING blend (a soft straight band). It now takes the sand edge's broken threshold, a little softer
 *  (LIP_BLEND): the tile's blotches wander the grass line, its clumps leave tufts on the path and bare patches in the verge. Per
 *  vertex: the band pixel's cost is unchanged. The town's pavements (aEdge.y = 1, the kerb verge) keep the paving blend. */
export const LIP_BLEND={from:.3,to:.7,noise:1} as const;
const LAWN_EDGE_VERTEX=(()=>{const E=LAWN_EDGE,i0=1/(E.to-E.from),i1=1/(E.paveTo-E.paveFrom),iL=1/(LIP_BLEND.to-LIP_BLEND.from);
 return `{float eu=min(aEdge.y,1.),el=step(1.5,aEdge.y);vEdge=vec4(aEdge.x,eu,el*(aEdge.y-${f(WEAR_BASE)}),mix(1.-${f(1-E.paveNoise)}*eu,${f(LIP_BLEND.noise)},el));vEdgeR=mix(vec2(${f(E.from)}+${f(E.paveFrom-E.from)}*eu,${f(i0)}+${f(i1-i0)}*eu),vec2(${f(LIP_BLEND.from)},${f(iL)}),el);}`;})();
/** `?look=comic` ground palette (rollout stage 1): a linear-space multiply per kind, compiled only under the grade-2 proposal's COMIC_GRADE2 define (`?look=comic&grade=2`)
 *  (comicLook.ts adds it to three's common chunk for the island renderer): vivid flat grass, warm cream paving, a lighter lavender-grey
 *  road, golden sand. The shipped look never sees the branch. */
export const COMIC_GROUND:Partial<Record<GroundKind,readonly [number,number,number]>>={grass:[.98,1.2,.8],mixed:[1.,1.15,.82],path:[1.04,1.01,.94],trail:[1.05,1.,.9],asphalt:[1.5,1.46,1.72],sand:[1.03,1.,.9],beach:[1.03,1.,.9],land:[1.02,1.03,.9]};
/** Comic look (`?look=comic`, comicLook.ts adds COMIC_LOOK to three's common chunk for the island renderer): the SAND is painted in the
 *  shader (owner Nov 27 2026, shot OURS-271: one flat peach tone, speckle, faint uniform ripples). Inside the approved sand colour:
 *  broad dry (lighter, warmer) and damp (darker, cooler) fields (the existing mottle field, 8 to 20 m, cut into three tones with soft drawn edges), a shade rim on the
 *  dry fields' edges (reads as low dunes without geometry), wind-ripple crest lines that
 *  curve and break (the tile's G channel cut to lines, strongest on the dry fields, none on damp sand), and a two-step wet band at
 *  the waterline. It REPLACES the generic tile detail on sand (its B speckle was the grain), so the comic sand pixel stays under the
 *  shipped one (tests/comic-look.cjs prints both). Numbers are multipliers on the surface colour: no palette change. */
export const COMIC_SAND={dry:[.05,.045,.02],damp:[.07,.075,.06],lee:[.9,.87,.93],leeMix:.8,ripple:.085,rippleLight:.045,wet:[.24,.2,.13],wetFrom:-.03,wetTo:-.16,dampBand:2.6} as const;
const SAND_KINDS:Partial<Record<GroundKind,boolean>>={sand:true,beach:true,land:true};
/** the sand kinds' picture: the shared tile until sandPicture.ts (lazy) puts the beaches' own in its place */
export const SAND_TILE:{value:T.Texture|null}={value:null};
const sandTile=()=>(SAND_TILE.value??=groundTile().value,SAND_TILE);
/** lag_islandsea: the wind lines as strong as the castle view shows them on the same sand (numbers only: the same program cost). */
export const ISLAND_SEA_RIPPLE=1.6;
/** By day (uSandTone.z tells) a fine grain, and calmer wind lines: they lay there as one sheet of big stripes (Dec 25 2026). */
export function comicSandGlsl(){const S=COMIC_SAND,K=lagOn('islandsea')?ISLAND_SEA_RIPPLE:1;return `${toned()?'diffuseColor.rgb*=uSandTone;':''}{float dry=clamp(n*5.-.5,0.,1.),damp=clamp(-n*4.5-.36,0.,1.);
 diffuseColor.rgb*=1.+vec3(${S.dry.map(f).join(',')})*dry-vec3(${S.damp.map(f).join(',')})*damp-vec3(${S.lee.map(v=>f((1-v)*S.leeMix*4)).join(',')})*(dry*(1.-dry));
 ${toned()?'float sg=clamp(uSandTone.z*3.-6.,0.,1.);diffuseColor.rgb*=1.+.20*sg*(gt.r+gt.b-1.);float rr=(gt.g*2.-1.)*(1.-.18*sg);':'float rr=gt.g*2.-1.;'}diffuseColor.rgb*=1.-clamp(abs(rr)*4.-2.,0.,1.)*clamp(n*2.+.6,0.,1.)*(rr>0.?${f(S.ripple*K)}:${f(-S.rippleLight*K)});}`;}
/** The grass pitches: the lambert source like the rest of the ground, the vertex colours (stripes, wear) as they are, and the turf's few lines. Not marked as ground for the ink pass: the ball and the players keep the
 *  outline they have on it. No cloud shade and no edge code: a pitch pixel costs less than a lawn pixel. */
/** The one read of the ground picture, whichever kind asks (none at heat tiers 3-4); the caller closes the brace. */
const tileRead=(uv:string)=>`if(uGroundDetail>0.){gt=texture2D(uGroundTile,${uv});`;
function pitchTint<M extends T.MeshStandardMaterial>(material:M):M{
 material.customProgramCacheKey=()=>'ground-tint-pitch';
 material.onBeforeCompile=sh=>{sh.uniforms.uGroundDetail=GROUND_DETAIL;sh.uniforms.uGroundTile=comicGroundTile('pitch')??groundTile();
  sh.vertexShader=T.ShaderLib.lambert.vertexShader.replace('#include <common>','#include <common>\nattribute float aWear;varying float vWear;varying vec4 vTurf;').replace('#include <project_vertex>','#include <project_vertex>\nvWear=aWear;vTurf=vec4(uv,(modelMatrix*vec4(transformed,1.)).xz);');
  sh.fragmentShader=T.ShaderLib.lambert.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vWear;varying vec4 vTurf;uniform float uGroundDetail;uniform sampler2D uGroundTile;\n${GROUND_TINT_GLSL}`).replace('#include <color_fragment>','#include <color_fragment>\n'+comicPitchGlsl(tileRead));};
 return material;}
export function applyGroundTint<M extends T.MeshStandardMaterial>(material:M,kind:GroundKind):M{
 ensureSubscribed();if(kind==='pitch')return pitchTint(material);
 const {amp,grain,wet}=GROUND_TINT[kind],[mr,mg,mb]=GROUND_DETAIL_MIX[kind];
 // Surface craft (?surf=1, lib/town/surfaceEdges.ts): the lawn's program gains the soft-edge branch (a per-vertex `aEdge`; meshes
 // without the attribute read 0 = plain lawn). With the flag off the source below is exactly what it was.
 const pbr=gfxFlag('pbr-ground'),beach=kind==='beach',trail=kind==='trail',edge=kind==='grass'&&surfOn(),crest=kind==='path'&&surfOn(),C=PLAZA_CREST,rim=edge&&!!shore();/* ?shore=1: shoreAll/lawnRim.ts */
 const paving=paveToned()&&(kind==='path'||trail||edge);
 material.customProgramCacheKey=()=>'ground-tint-'+kind+(paving?'-pave':'')+(pbr?'-pbr':'')+(edge?'-edge':'')+(crest?'-crest':'')+(rim?'-rim':'');
 const extraVary=beach?'varying float vShore;':trail?'varying vec3 vVerge;':edge?'varying vec4 vEdge;varying vec2 vEdgeR;':'';
 const detail=[mr?`${f(grain*mr)}*(gt.r-.5)`:'',mg?`${f(grain*mg)}*(gt.g-.5)`:'',mb?`${f(grain*mb)}*(gt.b-.5)`:''].filter(Boolean).join('+');
 // Surface craft (?surf=1): the trail's verge breaks into the lawn over twice the width, more unevenly (numbers only: same program cost).
 const B=BEACH_WET,E=surfOn()?TRAIL_EDGE_SOFT:TRAIL_EDGE,S=GROUND_SLAB,cuv=comicTileUv(kind),painted=SAND_KINDS[kind]||!!cuv,CT=COMIC_TRAIL;
 material.onBeforeCompile=sh=>{
  sh.uniforms.uGroundGrain=GROUND_GRAIN;sh.uniforms.uGroundTime=GROUND_TIME;if(toned()){sh.uniforms.uSandTone=SAND_TONE;sh.uniforms.uSandRim=SAND_RIM;sh.uniforms.uGrassTone=GRASS_TONE;}if(paving)sh.uniforms.uPaveTone=PAVE_TONE;sh.uniforms.uGroundDetail=GROUND_DETAIL;sh.uniforms.uGroundTile=comicGroundTile(kind)??(SAND_KINDS[kind]?sandTile():groundTile());sh.uniforms.uComicMark=COMIC_GROUND_MARK;
  if(!pbr){sh.uniforms.uGroundA2={value:ggxA2(material.roughness)};sh.vertexShader=T.ShaderLib.lambert.vertexShader;
   sh.fragmentShader=T.ShaderLib.lambert.fragmentShader.replace('#include <common>','#include <common>\nuniform float uGroundA2;')
    .replace('#include <lights_fragment_end>','#include <lights_fragment_end>'+(beach?'\n#ifndef COMIC_LIT\n'+sunHighlightGlsl(`mix(uGroundA2,${f(B.a2)},gWet)`,`mix(.04,${f(B.f0)},gWet)`)+'#endif\n':GROUND_SUN_GLSL));}
  sh.fragmentShader=sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\n#ifdef COMIC_LOOK\ngl_FragColor.a=uComicMark;\n#endif\n');
  if(comicOn()&&comicDevFlag('gband')!=='0')sh.fragmentShader='#define COMIC_GROUND_BAND\n'+sh.fragmentShader;// comicLook.ts: the ground's soft terminator (dev: &dev_gband=0 = the old crisp cut, for before / after)
  sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>\nvarying vec3 vGT;${beach?'attribute float aShore;':trail?'attribute vec3 aVerge;':edge?'attribute vec2 aEdge;':''}${extraVary}`)
   .replace('#include <project_vertex>',`#include <project_vertex>\nvGT=(modelMatrix*vec4(transformed,1.)).xyz;${beach?'vShore=aShore;':trail?'vVerge=aVerge;':edge?LAWN_EDGE_VERTEX:''}`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vGT;${extraVary}uniform float uGroundGrain,uGroundTime,uGroundDetail,uComicMark;${toned()?'uniform vec3 uSandTone,uSandRim,uGrassTone;':''}${paving?'uniform vec3 uPaveTone;':''}uniform sampler2D uGroundTile;\n${GROUND_TINT_GLSL}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
float gWet=0.;
{${kind==='asphalt'?'\n#ifdef COMIC_LOOK\nfloat n=0.,w=0.;\n#else\n':''}float n=groundMottle(vGT.xz),w=max(n,0.);${kind==='asphalt'?'\n#endif\n':''}${painted?'\n#ifndef COMIC_LOOK\n':''}diffuseColor.rgb*=(1.+${f(amp)}*n)*vec3(1.+${f(amp*.5)}*w,1.,1.-${f(amp*.8)}*w);
${kind==='grass'?'diffuseColor.rgb*=mix(vec3(.94,.99,1.03),vec3(1.07,1.05,.9),.5+.5*n);':''}${painted?'\n#endif\n':''}
vec4 gt=vec4(.5);
${tileRead(`${cuv?`\n#ifdef COMIC_LOOK\n${cuv}\n#else\n`:''}mat2(.83,.56,-.56,.83)*vGT.xz*${painted&&!cuv?.1:(1/GROUND_TILE.metres).toFixed(5)}+n*.11${cuv?`\n#endif\n#ifdef COMIC_LOOK\n,${f(comicTileBias())}\n#endif\n`:''}`)}
 ${kind==='grass'?`\n#ifndef COMIC_LOOK\nfloat gd=${detail};diffuseColor.rgb*=vec3(1.+gd*.8,1.+gd,1.+gd*.45);\n#endif\n`:SAND_KINDS[kind]||cuv?`\n#ifndef COMIC_LOOK\ndiffuseColor.rgb*=1.+${detail};\n#endif\n`:`\n#ifdef COMIC_LOOK\ndiffuseColor.rgb*=1.+${f(grain*mr*.45)}*(gt.r-.5);\n#else\ndiffuseColor.rgb*=1.+${detail};\n#endif\n`}}
${cuv?`\n#ifdef COMIC_LOOK\n${kind==='grass'?comicGrassToneGlsl()+(toned()?'diffuseColor.rgb*=cg*uGrassTone;':'diffuseColor.rgb*=cg;'):trail?comicGrassToneGlsl()+`diffuseColor.rgb*=(1.+${f(amp)}*n)*(1.+${f(COMIC_TRAIL.stroke)}*gs);`:comicFlatGlsl(kind==='asphalt'?'road':'paving',amp)}\n#endif\n`:''}
${SAND_KINDS[kind]?`\n#ifdef COMIC_LOOK\n${comicSandGlsl()}\n#endif\n`:''}
${COMIC_GROUND[kind]?`\n#ifdef COMIC_GRADE2\ndiffuseColor.rgb*=vec3(${COMIC_GROUND[kind]!.join(',')});\n#endif\n`:''}${paving&&!edge?'diffuseColor.rgb*=uPaveTone;':''}${wet?`\n#ifdef COMIC_LOOK\n{float wt=clamp((${f(COMIC_SAND.wetFrom)}-vGT.y-(gt.a-.5)*.05)*${f(1/(COMIC_SAND.wetFrom-COMIC_SAND.wetTo))},0.,1.);diffuseColor.rgb*=1.-vec3(${COMIC_SAND.wet.map(f).join(',')})*wt;}\n#else\nfloat wt=smoothstep(-.11,-.30,vGT.y);diffuseColor.rgb*=vec3(1.-.14*wt,1.-.12*wt,1.-.08*wt);\n#endif\n`:''}
${beach?`float sh=vShore+(gt.a-.5)*${f(B.noise)};gWet=1.-smoothstep(${f(B.from)},${f(B.to)},sh);diffuseColor.rgb*=1.-vec3(${B.dark.map(f).join(',')})*gWet;
#ifdef COMIC_LOOK
diffuseColor.rgb*=1.-vec3(.085,.08,.05)*clamp((${f(B.to+COMIC_SAND.dampBand)}-sh)*${f(1/COMIC_SAND.dampBand)},0.,1.);
diffuseColor.rgb*=1.+clamp((gt.b-.5)*clamp(5.-abs(sh-3.9)*7.,0.,4.),-.4,.16);
#endif
`:''}
${trail?`
#if defined( COMIC_LOOK ) && ${cuv?1:0}
{float ed=vVerge.y>.01?vVerge.y-abs(vVerge.x):9.,er=(ed+(gt.a-.5)*${f(CT.noise)}-${f(CT.from)})*${f(CT.sharp)};
 diffuseColor.rgb=mix(diffuseColor.rgb*(1.+${f(CT.worn)}*clamp(ed-.3,0.,1.)),${lin(LAWN_COLOR)}*cg*${toned()?'uGrassTone*':''}(1.-${f(COMIC_GRASS.lip)}*clamp(er+1.5,0.,1.)),(1.-clamp(er,0.,1.))*vVerge.z);}
#else
{float ed=vVerge.y>.01?vVerge.y-abs(vVerge.x):9.;if(ed<1.){float ek=smoothstep(.02,${f(E.blend)},ed+(gt.a-.5)*${f(E.noise)}+(gt.r-.5)*.2);
 diffuseColor.rgb*=1.-${f(E.lineDark)}*(1.-smoothstep(0.,${f(E.lineWidth)},abs(ed-${f(E.line)})))*ek;
 vec3 lawn=${lin(LAWN_COLOR)}*(1.+.12*n)*vec3(1.+.06*w,1.,1.-.096*w)*mix(vec3(.94,.99,1.03),vec3(1.07,1.05,.9),.5+.5*n);
 diffuseColor.rgb=mix(diffuseColor.rgb,lawn,(1.-ek)*vVerge.z);}}
#endif
`:''}
${edge?(rim?shore()!.lawnRim({sand:comicSandGlsl,base:lin(SAND_HEX),grade:COMIC_GROUND.land!,tile:comicGroundTile('grass')}):'')+lawnEdgeGlsl(!!cuv):''}
${kind==='path'?`{vec2 sa=abs(vGT.xz-vec2(${f(S.rects[0][0])},${f(S.rects[0][1])}))-vec2(${f(S.rects[0][2])},${f(S.rects[0][3])}),sb=abs(vGT.xz-vec2(${f(S.rects[1][0])},${f(S.rects[1][1])}))-vec2(${f(S.rects[1][2])},${f(S.rects[1][3])});
 ${crest?'float sd=min(max(sa.x,sa.y),max(sb.x,sb.y));if(sd<0.)':'if(min(max(sa.x,sa.y),max(sb.x,sb.y))<0.)'}{
#ifndef COMIC_LOOK
  vec2 sp=vGT.xz*${(1/S.size).toFixed(5)},sc=floor(sp),sf=abs(fract(sp)-.5);
  // joint: distance to the nearest slab edge (m), widened to the pixel's footprint on the ground and faded as it goes under a pixel
  

  float px=.0011/gl_FragCoord.w,dj=(.5-max(sf.x,sf.y))*${f(S.size)},jl=(1.-smoothstep(0.,max(px,${f(S.joint)})*1.5,dj))*min(1.,${f(S.joint*2)}/px);
  diffuseColor.rgb*=(1.+.05*(fract(dot(sc,vec2(.754877,.569840)))-.5))*(1.-.16*jl);
#endif
  ${crest?`{diffuseColor.rgb*=1.-${f(C.line)}*clamp(sd*${f(1/C.soft)}+${f(C.course/C.soft)},0.,1.);}`:''}}}`:''}
if(uGroundGrain>0.){vec2 q=vGT.xz;diffuseColor.rgb*=1.-.07*smoothstep(.35,.8,sin(q.x*.013+uGroundTime*.02+sin(q.y*.011)*1.5)*.5+.5);}}`);
 };
 return trail?shore()?.pathSkin(material,{sand:comicSandGlsl,tile:sandTile,lawn:lin(LAWN_COLOR),lip:COMIC_GRASS.lip,grade:COMIC_GROUND.land!,toned:toned(),color:lin})as M??material:material;
}

/** The beach sand colour ('#f1d6a1', fields.ts / coralCayWorld.ts); a path's cream is nudged this far toward it so the paving continues the sand. */
export const SAND_COLOR='#f1d6a1',PATH_SAND_MIX=0;// was .08: a tinted path then differed from untinted paving laid on it (roundabout-junctions coplanar check)
const tinted=new WeakMap<T.Material,Map<GroundKind,T.MeshStandardMaterial>>();
/** Give a mesh its own tinted clone of its (possibly cached and shared) material, so nothing else of that colour is tinted. */
export function tintGroundMesh(mesh:T.Mesh,kind:GroundKind){
 const source=mesh.material as T.MeshStandardMaterial;let byKind=tinted.get(source);if(!byKind){byKind=new Map();tinted.set(source,byKind);}
 let m=byKind.get(kind);if(!m){m=applyGroundTint(source.clone(),kind);if(kind==='path')m.color.lerp(new T.Color(SAND_COLOR),PATH_SAND_MIX);byKind.set(kind,m);}
 mesh.material=m;return mesh;
}
TINT.f=tintGroundMesh;
