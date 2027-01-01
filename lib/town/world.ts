import {bothFaces} from './signPosts';
import {stairTint} from './stairShade';
import type {SignalHead} from './trafficSignals';
import {lampPost,lampStyleFor,lampNear2} from './lampPost';import {nightLightOn,drawLampMap,windowSpots,streetSpots,glowLight,doorLight,type LampSpot} from '../graphics/nightLight';
import {SIGN_POST_SET} from './signPosts';
import {createUmbrellaReaction} from '../graphics/umbrellaReaction';
import type {PropReactionCue,PropReactionKind,PropSpec,PropTagger} from '../graphics/propReactions';
import {ARENA_BLOCKS,ARENA_QUEUES,KNOCKOUT_ROOF,KNOCKOUT_STAIR_RAILS} from '../games/rooftopKnockout';
import {shadeHex,STRIPE_LIGHT,STRIPE_DARK,mownPatch,stripedSlabGeometry} from '../graphics/pitchStripes';import {pitchTurf,turfTone} from '../graphics/comicGround';import {groundMottle,applyGroundTint} from '../graphics/groundTint';import {groundPaint} from './groundPaint';import {PITCH_GREEN} from './pitchPaint';
import {ISLAND_SUN_POSITION} from '../graphics/islandLighting';
import {FERRY_RAMP,FERRY_DECK,FERRY_CABIN,FERRY_RAILS} from './ferryBoarding';
import {buildFerryGeometry,FERRY_SHAPE} from './ferryModel';
import {foamMaterial} from './fishing/deepSeaBoat';
import {vehiclesOn} from '../graphics/vehicleSwitch';
import {SWELL_AMP,setBoatRing,swellPose} from '../graphics/boatSwell';
import {buildEastCoast} from './eastCoast';
import {buildEastPier,buildEastPier__steps} from './eastPierWorld';
import {buildCoralCay,CAY_ARCH_LANTERNS,buildCoralCay__steps} from './coralCayWorld';
import {elevBuild,buildLift,groundLift,regionLift,anchored,unlifted,rigid,elevationOn,insidePolygon,unliftedSteps,holdLate,lateLift,heldBack} from './elevation';
import {designedBox,designedShape,drapePieces,footAdded,footOnDrawn,plateCheck,seatProps,slopeSeat,slopeSheets,DRAWN_SEAT,SLOPE_SEAT} from './elevationDrape';import {createGroundDrop,s2LandPlaces} from './groundDrop';import {SETTLE,settleThings} from './settleThings';
import {surfOn,setSurfaceInput,surfaceStats,cayLawnEdges} from './surfaceEdges';
import {mergeLawnPatch} from './westTerrain';
import {trackNearest,TRAIN_STATIONS,trackAt,TUNNEL} from './trainTrack';
import {groundingOn,buildGrounding,registerUpright,UPRIGHT_SINK} from './grounding';
import {cayGround} from './coralCayElevation';
import {CAY_BOULEVARD,ROUNDABOUT,CAUSEWAY,CAUSEWAY_PATH,onCourtBeach,onCay,CAY_LAWN} from './coralCay';import {dressRoadsComic} from './comicRoads';
/** The town square's paving with its border (the shared civic centre below: box 57 x 33, moved by benchShift). */
const TOWN_SQUARE_PLATE={x:85,z:-35,w:57,d:33};
import {groundColor,groundAt as depthGroundAt,clipToStreets,pathClips,sheetCrossings,townDepthOn,depthLowTier,setDepthStreets,depthLift,depthStreets,asphaltBand,asphaltKnots,asphaltCorners,pavementCorners,pavementCell,pavementTrim,depthStats,depthNormal,kerbStrips,contactShade,smallObjects,depthLawn,depthWeight,Sink,DRAWN,KERB,type Crossing,type GroundedObject} from './townDepth';// town kerb depth (?depth=1, default off)
import {VENDING_MACHINES,VENDING_SIZE} from './vendingCatalog';
import {STADIUM_BUILD} from './westElevation';
import {buildWestWalls} from './westTerrain';
import {fixColliders,fixIsland,startColliderFixes} from './colliderFixes';
import {buildParkingGarage,GARAGE_ENTRANCE,GARAGE_BARRIER} from './parkingGarage';
import {westLawnTriangles} from './fields';
import {buildSeasideCafe,type CafeBuild,buildSeasideCafe__steps} from './seasideCafeWorld';
import {buildWestPark,buildWestPark__steps} from './westPark';
import {buildStadium,buildStadium__steps} from './stadiumWorld';
import {buildStadiumLights,buildStadiumLights__steps} from './stadiumLights';
import {createPlazaFlags} from './plazaFlags';
import {plazaFlagPoles} from './stadiumSeats';
import {patchStadiumNight,STADIUM_NIGHT_GAIN} from './stadiumNight';
import {STADIUM,PLAZA_ROAD} from './westParkLayout';
import {palmsCast} from './shoreHills/palmCast';import {buildSummitIsle,SUMMIT_TREE_SITES,buildSummitIsle__steps} from './summitIsleWorld';import {snapState,snapLoading,snapData,snapFallback,snapRelease,SNAP_TEX_WAIT_MS} from './snapLoad';import {buildSnapMaterials,applyTexSettings,type SnapMaterials} from './snapBuild';import {placeSnapLeftovers} from './snapData';import {strayCutMerged} from './islandPacksThree';import type {MaterialTable} from './materialRecipes';import {beacon} from '../loadBeacon';import {prebuiltOn,prebuiltDone,startPrebuiltManifest,prebuiltManifestWaiting,prebuiltManifestReady,freeGeometryArrays,prebuiltWorldData,prebuiltSlots,startPrebuiltStream,prebuiltStreaming,prebuiltStreamPromise,prebuiltChunkMap,PrebuiltFallback,prebuiltState,prebuiltFail} from './prebuiltIsland';import {applyWorldData,findByPath,applyWorldData__steps} from './prebuiltData';import {installBakeMath} from '../crMathProbe';import {stableMaterialKey,chunkKey,traversalMaterialOrder,chunkMaterialOrder,chunkKeyOf,materialSignature} from './prebuiltMeta';
import {buildSummitActivityProps} from './summitActivitiesWorld';
import {buildZiplineProps,type ZiplineRail} from './ziplineWorld';
import {buildTrainWorld,catenaryFeet,STATION_LANTERNS,buildTrainWorld__steps,stationAtlas,S2_BOARD_ID} from './trainWorld';import {createTrainRunning,DUSK_LIT,type TrainRunning,type TrainFrame,type TrainFrameResult} from './trainRunning';// The Island Line (train Phase 1, Nov 23 2026): track, trestles, tunnel, stations, crossings
import {trackPushOut,lineClearSpot} from './trainLayout';// Summit Isle → Coral Cay Hostel zipline (Oct 14 2026)
import {buildPaintEasel,buildPaintEasel__steps} from './paintEaselWorld';
import {buildGashaponProps,buildGashaponProps__steps} from './gashaponWorld';import {vendingGlowSpots} from '../graphics/vendingComic';
import {createCanopyCollector} from './canopySurfaces';// landable canopies (Oct 14 2026)
import {createCaySharks} from '../graphics/caySharks';
import {createCayMantas} from '../graphics/cayMantas';
import {createWhaleShark} from '../graphics/whaleShark';
import {createLighthouseBeam} from '../graphics/lighthouseBeam';
import {JETTY_BEACON} from './eastPier';
import {LIGHTHOUSE} from './lighthouseGallery';
import {createFarmDecor} from '../graphics/farmDecor';
import {buildIslandDecals} from './groundDecalSites';
import {buildFarmersMarket} from './farmersMarket';
import {MUSEUM_WING,MUSEUM_BUILDING} from '../museum/museumDoors';
import {buildMuseumExterior,MUSEUM_CANOPY,MUSEUM_ACCENT} from './museumExterior';
import {buildKitShopExterior} from './kitShopExterior';
import {createWaterRipples} from '../graphics/waterRipples';
import {patchOceanMaterial,stepWaterTime,setWaterNight,SEA_WATER_LOOK,WATER_UNIFORMS} from '../graphics/waterSurface';
import {onFixedLand} from './landmass';import {cove} from './shoreHills/gate';import {shore} from './shoreAll/gate';import {createIslandShore} from '../graphics/islandShore';
import {createSchemePicker,awningColour,type BuildingScheme} from './buildingStyles';
import {createShapePicker} from './buildingShapes';
import {buildSoftHouse,roofDeckColour,roofSlab} from './softHouses';
import * as T from 'three';import {memOn} from '../memSwitches';import {paceDue} from '../fastload';/* fastload-2: `if(paceDue())yield;` after the build's top-level statements = a task boundary every PACE_MS while the warm builds behind the title (off otherwise) */
import {releaseAfterUpload} from '../graphics/releaseAfterUpload';import {dlMark,dlTexWait} from './dlArea';import {bakedTexture,bakedSign,beginTexBuild,texOn,texFetchOn,startIslandTextures,texWaiting,atlasTexture,atlasesLoading,atlasPictureSize} from './islandTextures';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {memOn as geoMemOn,mergePacked,packStats,packValues,samplesUv} from '../graphics/vertexPack';
import {PALM_CROWNS,PALM_KNOB_COLOR} from './palmCrown';
import {SIGNAL_LENS,signalRing,signalVisor} from '../graphics/signalVisor';
import { propBox, puffGeo, puffLevel, softLow, softOn, softPatchGeometry, sillGeometry, SoftBoxGeometry, pebbleGeometry, puffBall, type SoftOpts } from '../graphics/softBox';
import {COACHES_DOOR,VENUES,FIELD_SURFACE_Y,fieldSurfaceHeight,parkingSurfaceHeight} from './venues';
import {benchYaw,BENCH_SQUARE,type BenchFace} from './benchFacing';
import {withScatterFootprint} from './scatterFootprint';
import {fieldLightLayout} from './fieldLightLayout';
import {goalPostRadius} from './goalCollisions';
import {NORTH_BEACH_UMBRELLAS,NORTH_BEACH_PATHS,PALM_COAST_PROMENADE,onIsland,INTERIOR_GRASS} from './shoreline';
import {comicOn,comicDevFlag,comicSeaMode,urlSearch} from '../graphics/comicLook';import {TOWN_DRESS} from './townDress';import {comicTrim,comicSmallCaster,BORE_HIDE,DRESS_SHADOW_NEAR,comicTrim2,comicTiles,TILE_CELL} from '../graphics/comicHeatTrim';import {farFadeMaterial,bindFarFade} from '../graphics/farFade';import {installComicTrees} from './comicTrees';installComicTrees();import {COMIC_GLOW_SPOTS} from './comicProps';import {dressBeachesComic,dressBeachesComic__steps} from './comicBeachDress';import {dressPlazasComic,dressPlazasComic__steps} from './comicPlazaDress';import {dressMatchdayComic,dressMatchdayComic__steps} from './comicMatchdayDress';import {dressHarbourComic,dressHarbourComic__steps} from './comicHarbourDress';import {dressParksComic,dressParksComic__steps} from './comicParkDress';import {COMIC_FACADES,COMIC_WALLS,COMIC_SMALL,placeComicFacade,placeComicWalls,placeComicSmall,finishComicFacades,facadesOn,landmarkFrontOn,finishComicFacades__steps,dropWaitingFacades} from './comicFacadesDress';import {COMIC_DUSK} from '../graphics/machineNightGlow';
import {tintGroundMesh,SAND_COLOR,comicSandGlsl,SAND_TILE,COMIC_GROUND,BEACH_WET} from '../graphics/groundTint';import {comicGrassToneGlsl,comicTileUv,comicTileBias,comicGroundTile} from '../graphics/comicGround';
import {createTrailMaterial} from '../graphics/pondWater';
import {BK_SQUARE,squareEdge,squareSurfaces} from './beachKitchenSquare';
import {LOUNGER,SET_LOUNGER,PALM_LOUNGER,PALM_COAST_UMBRELLAS,NORTH_SET_SIGN,loungerBack,bedFeet} from './beachLoungers';
import {loungerPad,loungerBackGeo,towelGeo,LOUNGER_WOOD,FOOT_DEEP} from './loungerGeo';
import {patchIslandWind,markSway,stepIslandWind,WIND_SWAY_KINDS} from '../graphics/islandWind';import {patchClothWind,markCloth,stepClothWind,clothFromWorld,CLOTH_PENNANT,pennantA,CLOTH_GLSL,CLOTH_WIND,packCloth} from '../graphics/clothWind';import {dressStreetBunting,dressStreetBunting__steps,streetBulbs} from './comicStreetBunting';
import {patchMachineGlowPaint,markMachineGlow,LANTERN_DUSK,MACHINE_NIGHT} from '../graphics/machineNightGlow';import {WALLS} from './walls';import {duskLights,lightMode} from '../graphics/sunsetLights';import {comicOn as comicLookOn} from '../graphics/comicLook';import {startPocketBridges,pocketBridgesNow,pocketBridgesFailed,POCKET_BRIDGES_WAIT_MS} from './pocketBridges';
import {ISLAND_SQUARE_KONBINI} from './vendingPlaces';
import {CAY_KONBINI} from './coralCay';
import {STADIUM_SHOP_X,STADIUM_SHOP_WALL_Z,STADIUM_SHOP_POOL} from './stadiumShops';
import { insideObstacle, Obstacle, trunkCollider } from './simulation';
import {createNeonFlicker,NEON_FLICKER_DISTANCE} from './arcadeNeonFlicker';
import {GARDEN_CELL,GARDEN_SOLIDS,GLASS_SOLIDS,gardenOn} from './garden/gate';
import {broadleafTreesOn,broadleafTree,broadleafBush,putClump,spotHash,treeSize,TREE_GREENS,PLANTER_LOBES,RAMP_BUSH_LOBES} from './broadleafTrees';

/** stadium-merge2: the new stadium's lazy chunk (lib/town/stadium2/mount.ts), handed over by stadium2Land.s2Enter BEFORE the game chunk (or by Node tools via stadium2Lazy.setStadium2Mod); undefined with the switch off. Read inline: no runtime import. */
const S2L=(globalThis as {__fiStadium2Land?:{S2RT:import('./stadium2Land').S2Runtime;S2_WEST_REGION_MIN_X:number}|null}).__fiStadium2Land,S2RT=S2L&&S2L.S2RT,S2M=()=>S2RT?S2RT.mod:null;
/* the bowl's chunk, fetched once the game's modules evaluate (switch on only; Node tools hand it in first) */
/** SPEED-1: so long a phone's own build waits for the comic dress (roofLife, lawnLife: files of their own, asked for in the middle of the build); on a line
 *  that died the browser only gives up after 120 s. The bowl's file is asked for with the town's code: no limit, as before. */
const LAZY_WAIT_MS=2e4;
/** Station boards are mostly white: at the signs' usual night strength (.75) they shone out of the dark (owner, Dec 30 2026). Low enough to sit in the night, bright enough to read. */
const STATION_SIGN_NIGHT=.1,STATION_SIGN_SHADE=.5;/* white paint also takes the night's own light: the board's paint goes down to this share of its day value */
if(S2RT&&!S2RT.mod&&typeof window!=='undefined')S2RT.wait=import('./stadium2/mount').then(async m=>{if((globalThis as {__fiShore?:unknown}).__fiShore)await m.s2FaceIn();/* ?shore=1: the stadium's new outside */S2RT.mod=m;},()=>{/* no bowl */}).finally(()=>{S2RT.wait=null;});


/** The island's static world (Town's scene). Synchronous: runs every slice of buildTownSteps at once. */
/** Oct 23 2026: x range of the 3 m beach gate in the ferry dock's south rail (z 215), linking the South Pier sand strip to the dock. */
export const DOCK_BEACH_GATE=[222.5,225.5] as const;
/** Nov 26 2026 (owner: "connect the path to the walking board area"): the opening (z range) in the boardwalk's west end rail (x 49)
 *  where the 4 m path from the north arrives, and the 1 m path piece that joins the path to the deck's edge over it. */
export const BOARDWALK_WEST_GATE=[209,213] as const;
export const BW_GATE_PATH={x:48.5,z:211,w:1,d:4} as const;
/** Nov 23 2026: the two openings in the boardwalk's south rail onto the South station platform (either side of its house). */
/** Nov 24 2026 (owner: a warmer, more inviting night): the four window-glass materials glow in slightly different warm tones at night
 *  (candle amber to soft cream) so lit streets are not one flat colour; the shared painted-window material keeps '#ffc176'. Colour
 *  values only, set once per time-of-day change. */
export const NIGHT_WINDOW_TONES=['#ffbe70','#ffcf8c','#ffb565','#ffd9a0'] as const;
/** A street lamp's ground pool (metres, square) when its site names no size. Nov 24 2026: 10 -> 12 (larger, warmer pools; same instanced
 *  batches, same texture, so no draw or texture cost; a little more additive fill on the ground under each lamp). */
export const STREET_POOL_SIZE=12;
/** Night pools (Nov 27 2026, owner 247 / 248): the shorter side of a pool is at least POOL_OVAL of the longer one (no streaks), every pool is
 *  POOL_SPREAD wider (the texture's long skirt), and the pool is drawn POOL_BIAS m nearer along the view ray (not cut by small steps). */
export const POOL_OVAL=.8,POOL_SPREAD=2.5,POOL_BIAS=.9;
/** Comic look, lighting 2 (Nov 28 2026; owner 293: the Summit 5s' floodlights were "harsh" yellow blobs): a floodlit pitch's ground
 *  light is ONE wash over the whole pitch (a LampSite with `flood`), drawn by the pool program per pixel: warm white, this peak (a
 *  lamp pool's is COMIC_POOL_PEAK), flat over the playing area and easing to nothing FLOOD_MARGIN x past the pitch's half sizes. */
export const COMIC_FLOOD_PEAK=.105,FLOOD_MARGIN=1.7;
/** Comic look: the pool texture's peak alpha (the shipped texture's is ~0.88). */
export const COMIC_POOL_PEAK=.55;
/** Comic look: two steady numbers 0 .. 1 from a lamp's position (its pool's size and strength). */
const POOL_VARY:[number,number]=[0,0];
export function comicPoolVary(x:number,z:number){const a=Math.sin(x*12.9898+z*78.233)*43758.5453,b=Math.sin(x*39.346+z*11.135)*24634.6345;POOL_VARY[0]=a-Math.floor(a);POOL_VARY[1]=b-Math.floor(b);return POOL_VARY;}
export const SOUTH_STATION_RAIL_GAPS:[number,number][]=[[146.5,155.2],[164.8,173.5]];
// rc-28: the pocket-bridge rows' lazy chunk starts as soon as the game code is evaluated (browser only; Node already has them).
if(typeof window!=='undefined')startPocketBridges();
if(typeof window!=='undefined')startColliderFixes();
export function buildTown(scene: T.Scene) {return runSteps(buildTownSteps(scene));}
export type TownWorld=ReturnType<typeof buildTown>;
/** Runs a sliced build to the end in one go. */
export function runSteps<R>(steps:Generator<unknown,R,unknown>):R{oneGo++;try{for(;;){const r=steps.next();if(r.done)return r.value;}}finally{oneGo--;}}
/** >0 while runSteps drives a build in one go (the prebuilt spike then never waits for its downloads). */
let oneGo=0;
/**
 * buildTown in slices (preload pass, Oct 9 2026): the same build, paused at about a dozen points (each slice ≲ 130 ms on a 4×-throttled
 * phone, ~30 ms on a laptop) so the title screen can build the island in idle time while a new player reads their save code
 * (lib/town/islandWarm.ts). Nothing between slices touches the scene, so the result is the one buildTown makes.
 */
/**
 * Image mode (?prebuilt=1) builds with CORRECTLY ROUNDED Math (lib/crMath.ts, Chrome's values; the bake uses the same), installed only
 * while a builder slice runs and restored before each yield: JavaScriptCore / Node's last-bit differences in sin / cos / atan2 … would
 * otherwise move the device-built leftovers away from the baked chunks and data (the sin-hash scatter amplifies them). `&pbmath=0`
 * (measurement only) builds with the engine's own Math. ?prebuilt=0: never installed.
 */
/** prebuilt-4 (Dec 1 2026): the build step running now (set by wBeacon at each `w:<step>` beacon). */
let wStep='';
let crSync:(()=>void)|null=null;
function wBeacon(s:string){wStep=s.slice(2);crSync?.();beacon(s);}
/** prebuilt-4: image-mode steps built with the engine's own Math even where it is not the bake's (JavaScriptCore): steps whose every
 *  observable output (leftover scene objects, world data after the baked data is applied, handles) was proven identical under a
 *  one-ulp-nudged Math (tests/prebuilt-image.cjs NUDGE=1). `&pb_crskip=a,b` sets the list, `&pb_crskip=0` = none (prebuilt-3). */
export const CR_SKIP_DEFAULT:readonly string[]=['*'];/* Dec 1 2026: ALL steps. A one-ulp nudge in ~2 % of sin / cos / exp / atan2 calls in every builder step
 changes no leftover and no world datum (tests/prebuilt-image.cjs NUDGE=1, and per step: summit-isle, roads, comic-facades … all 'same'):
 the scatter that amplifies last bits only builds chunk geometry, which comes from the bake. Module-level constants still load with
 crMath (gameLoader.ts). Saves ~1.5-2.6 s of crMath on JavaScriptCore (summit-isle). */
function crMathSkipSteps():Set<string>{try{const v=new URLSearchParams(urlSearch()).get('pb_crskip');if(v==='0')return new Set();if(v!==null)return new Set(v.split(',').filter(Boolean));}catch{/* default */}return new Set(CR_SKIP_DEFAULT);}
/** prebuilt-4: image mode's batch-objects slices end by time (ms), not every 500 objects. */
const IMG_SLICE_MS=60;
function imgSliceOn():boolean{try{return new URLSearchParams(urlSearch()).get('pb_slice')!=='0';}catch{return true;}}
/** Arcade roof neon strokes (snap-load: pure, shared by buildArcadeNeon and snapshot mode's flicker ranges / halo picture). */
type SnapTexInfo=MaterialTable['textures'][string];
export function arcadeNeonStrokes(){
  type P=[number,number];
  const arc=(cx:number,cy:number,rx:number,ry:number,a0:number,a1:number,n=12):P[]=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [cx+Math.cos(a)*rx,cy+Math.sin(a)*ry] as P;});
  const H=1.3,W=1.05,gap=.42,letters:P[][][]=[
    [[[0,0],[W/2,H],[W,0]],[[.2,.46],[W-.2,.46]]],
    [[[0,0],[0,H],[.58,H],...arc(.58,H-.34,.36,.34,Math.PI/2,-Math.PI/2,10).slice(1),[0,H-.68]],[[.42,H-.68],[W,0]]],
    [arc(.6,H/2,.56,H/2,Math.PI*.28,Math.PI*1.72,16)],
    [[[.36,0],[0,0],[0,H],[.36,H],...arc(.36,H/2,.66,H/2,Math.PI/2,-Math.PI/2,14).slice(1)]],
    [[[W-.05,H],[0,H],[0,0],[W-.05,0]],[[0,H/2],[W-.25,H/2]]],
  ],word=[0,1,2,0,3,4],total=word.length*W+(word.length-1)*gap;
  const strokes:{pts:P[];color:string;letter:number}[]=[];
  // k sizes the letters to the neighbouring STORE sign's lettering (~0.9 m caps).
  const k=.68;word.forEach((glyph,i)=>{const ox=-total/2+i*(W+gap),oy=-H/2+.04;for(const line of letters[glyph])strokes.push({pts:line.map(([x,y])=>[(x+ox)*k,(y+oy)*k] as P),color:'#ff4fb4',letter:i});});
  const bw=7.5,bh=1.56,r=.22;
  strokes.push({pts:[...arc(bw/2-r,bh/2-r,r,r,0,Math.PI/2,5),...arc(-bw/2+r,bh/2-r,r,r,Math.PI/2,Math.PI,5),...arc(-bw/2+r,-bh/2+r,r,r,Math.PI,Math.PI*1.5,5),...arc(bw/2-r,-bh/2+r,r,r,Math.PI*1.5,Math.PI*2,5),[bw/2,bh/2-r]],color:'#3fe6ff',letter:-1});
  return strokes;
}
/** The flicker's per-letter vertex ranges in the tube chunk (buildArcadeNeon's tube(): a sphere of 8x6 segments per point, an open
 *  8-sided cylinder per segment longer than 1 mm; letters are contiguous in stroke order). Pure: no geometry is made. */
export function arcadeNeonRangesOf(strokes:ReturnType<typeof arcadeNeonStrokes>):{start:number;count:number}[]{
  const ranges:{start:number;count:number}[]=[];let vertex=0;const SPHERE=(8+1)*(6+1),CYL=(8+1)*(1+1);
  const add=(n:number,letter:number)=>{if(letter>=0){const r=ranges[letter]??(ranges[letter]={start:vertex,count:0});r.count=vertex+n-r.start;}vertex+=n;};
  for(const {pts,letter} of strokes)pts.forEach(([x,y],i)=>{add(SPHERE,letter);if(i===0)return;const [px,py]=pts[i-1];if(Math.hypot(x-px,y-py)<1e-3)return;add(CYL,letter);});
  return ranges;
}
/** The neon halo picture (buildArcadeNeon's canvas): the strokes blurred into a 744x256 canvas. */
export function drawArcadeNeonHalo(strokes:ReturnType<typeof arcadeNeonStrokes>){
  const canvas=document.createElement('canvas'),scale=80,cw=9.3,ch=3.2;canvas.width=Math.round(cw*scale);canvas.height=Math.round(ch*scale);
  const ctx=canvas.getContext('2d')!;ctx.lineCap=ctx.lineJoin='round';
  const trace=(width:number,alpha:number,blur:number)=>{for(const {pts,color} of strokes){ctx.strokeStyle=color;ctx.shadowColor=color;ctx.shadowBlur=blur;ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.beginPath();pts.forEach(([x,y],i)=>{const px=(x+cw/2)*scale,py=(ch/2-y)*scale;if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);});ctx.stroke();}};
  trace(40,.28,48);trace(18,.5,26);trace(8,.7,10);
  return canvas;
}
const townPaint=(shared:T.Material)=>{patchMachineGlowPaint(patchIslandWind(shared));if(comicOn())patchClothWind(shared);};
/** snap-load: the picture loader (tex-load `bakedTexture(atlasId)`), injected by its owner; null = snapshot mode's standalone drawers only. */
let snapTexSource:((atlasId:string,colour?:string)=>T.Texture|null)|null=null;// snap-next: set to tex-load's atlasTexture below (tests may inject another)
export function setSnapTextureSource(f:((atlasId:string,colour?:string)=>T.Texture|null)|null){snapTexSource=f;}
setSnapTextureSource(atlasTexture);
export function* buildTownSteps(scene:T.Scene):Generator<unknown,BuiltTown,unknown>{
  const ctx={image:false,raised:!shore()};const inner=buildTownStepsInner(scene,ctx);let send:unknown;/* ?shore=1 (shoreAll/raise.ts): until the island goes up, the heights its builders ask for are the ones without the raised town; between two slices everybody else gets the real ones */
  const cr=(()=>{try{return new URLSearchParams(urlSearch()).get('pbmath')!=='0';}catch{return true;}})();
  const crSkip=crMathSkipSteps();
  let un:(()=>void)|null=null;const sync=()=>{const want=cr&&ctx.image&&prebuiltOn()&&!crSkip.has('*')&&!crSkip.has(wStep);if(want&&!un)un=installBakeMath(Math,urlSearch());else if(!want&&un){un();un=null;}};
  for(;;){crSync=sync;sync();let r:IteratorResult<unknown,BuiltTown>;
    const below=!ctx.raised;if(below)holdLate(true);try{r=inner.next(send as never) as IteratorResult<unknown,BuiltTown>;}finally{if(below&&!ctx.raised)holdLate(false);crSync=null;(un as (()=>void)|null)?.();un=null;}
    if(r.done)return r.value;
    // flipfix (Dec 1, verify all-blocked): the pack stream failed while the image-mode builders still run: stop now (islandWarm builds
    // the island on the device at once) instead of finishing every builder slice first and failing at chunk-merge
    if(ctx.image&&!prebuiltOn()){try{inner.return(undefined as never);}catch{/* finally blocks only */}throw new PrebuiltFallback('stream');}
    send=yield r.value;}
}
/** ?shore=1: the plaza's flags and the stadium's lamps hold on to their own buffers, in every way of building the island. */
function liveRuns(U:NonNullable<ReturnType<typeof shore>>,flags:ReturnType<typeof createPlazaFlags>,lights:ReturnType<typeof buildStadiumLights>){U.raiseRuns(U.townLift,flags.propSpecs);const f=flags.uniforms.uFoot.value;for(let k=0;k+2<f.length;k+=3)f[k+1]+=U.townLift(f[k],f[k+2]);U.raiseRuns(U.townLift,lights.propRuns,lights.lamps.geometry.getAttribute('position') as T.BufferAttribute);}
type BuiltTown=ReturnType<typeof buildTownStepsInner> extends Generator<unknown,infer R,unknown>?R:never;
function* buildTownStepsInner(scene: T.Scene,ctx:{image:boolean;raised:boolean}={image:false,raised:true}) {
  if(!comicOn())WALLS.m=null;// the walls' light belongs to the comic look: the classic island stays as shipped (tests/comic-inert.cjs)
  const existingRoots=new Set(scene.children);if(paceDue())yield;
  const memSlices=memOn('scratch');
  wBeacon('w:begin');
  const umbrellaReaction=createUmbrellaReaction();
  const town = new T.Group(); scene.add(town);if(paceDue())yield;
  // Prebuilt WORLD IMAGE MODE (Nov 30 2026 spike, ?prebuilt=1, PREBUILT-ISLAND-PLAN.md section 5): once the bake's manifest is here, the
  // geometry of every piece the batching pass will merge is freed at each step boundary (bounds kept, Object3D shell kept); the chunk
  // merge then takes the baked chunks (prebuiltIsland.ts). Only in a sliced build (the warm build): a one-go build never frees.
  // flipfix (verify B2 / F1): a one-go build never waits for the manifest (runSteps cannot yield: the wait spun forever) and never leaves
  // a pre-built load in flight behind it (a warm build disposed / taken while its stream ran kept phase 'ready' on a device-built page)
  if(prebuiltOn()&&oneGo&&(prebuiltState()==='loading'||prebuiltState()==='ready'))prebuiltFail('taken-early');if(paceDue())yield;
  if(prebuiltOn()&&!oneGo){startPrebuiltManifest();while(prebuiltManifestWaiting()){if(paceDue())yield;if(oneGo){prebuiltFail('taken-early');break;}yield;}}
  // tex-load (`&pb_tex=1`, lib/town/islandTextures.ts): the baked pictures (started with the title prefetch; started here when not). A
  // sliced build waits up to TEX_WAIT_MS for them; then each family takes its atlas if it is here, or draws as before.
  beginTexBuild();if(texFetchOn())void startIslandTextures();/* snap-next: pb_snap=1 downloads them too (snapshot mode's dresser pictures); only pb_tex waits here */if(texOn()){if(!oneGo){const tw=performance.now();while(texWaiting(tw)){if(paceDue())yield;yield;}dlTexWait(performance.now()-tw);/* dl-area ledger (off: nothing) */}}
  const image=prebuiltOn()&&!oneGo&&prebuiltManifestReady();let imgTotal=0;ctx.image=image;
    const imgFree=(step:string,late=false)=>{if(!image)return;const verdict=new Map<T.BufferGeometry,boolean>();
    const kit=new Set<T.BufferGeometry>(cylShared?cylShared.values():[]),drape=new Set<T.Object3D>(),imgSize=new T.Vector3();void late;// elev-drape reads (and re-cuts) these: freed after it (seatProps: anchored groups; drapePieces: flat or thin pieces)
    // elev-drape reads (and re-cuts) these: kept until it has run (seatProps: anchored groups; drapePieces: flat or thin pieces)
    for(const p of elevBuild.pieces as {mesh:T.Mesh;anchored:boolean;group?:number}[]){if(p.anchored){if(p.group)drape.add(p.mesh);continue;}const g=p.mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();g.boundingBox!.getSize(imgSize);if(imgSize.y<=.3&&Math.max(imgSize.x,imgSize.z)>=2.5||imgSize.y<=.05)drape.add(p.mesh);}
    town.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh||!m.geometry)return;const g=m.geometry,u=m.userData;
      const ok=!(m as unknown as T.InstancedMesh).isInstancedMesh&&!u.umbrellaAnimated&&!u.ownDraw&&m.parent?.name!=='southeast-ferry'&&!Array.isArray(m.material)&&!u.cloth&&!u.clothAt&&!u.propTag&&!u.depthColors&&!kit.has(g)&&!drape.has(m)&&(late||!['coral-cay-foundation','coral-cay-sand','coral-cay-lawn'].includes(m.name))&&!(g instanceof T.ConeGeometry&&g.parameters.radius>1.5&&g.parameters.height<=1)/* umbrella canopies: umbrellaReaction animates them (registered at town-depth) */;
      verdict.set(g,(verdict.get(g)??true)&&ok);});
    let bytes=0;for(const [g,ok] of verdict){if(!ok||g.userData.imgFreed)continue;bytes+=freeGeometryArrays(g);}
    imgTotal+=bytes;beacon(`img:free ${step} ${(bytes/1048576).toFixed(0)}`);};if(paceDue())yield;
  // Kick reactions (lib/graphics/propReactions.ts): meshes built inside prop(kind,…) carry a tag through the batching
  // pass below, which records where each prop's vertices land in the merged chunk buffers. Build-time only.
  type PropTag={kind:PropReactionKind;/** comic dressing (dressReact.ts): its kind stays out of the chunk meta's piece kinds */dress?:true;/** its own sound (dressReact.ts) */cue?:PropReactionCue};let propTag:PropTag|null=null;
  // Soft sweep (Nov 27 2026, lib/graphics/softBox.ts, `?soft=0` = before): boxes built inside these props come out rounded (same
  // BoxGeometry parameters, same batches, 0 draws). `softly(opts, fn)` does the same for builders that are not tagged props.
  const SOFT_KINDS:Partial<Record<PropReactionKind,SoftOpts&{maxDim?:number}>>={bench:{r:.32},table:{r:.32},planter:{r:.24,maxDim:14},sign:{r:.3},fence:{r:.4},post:{r:.28},crate:{r:.22},stall:{r:.2},bollard:{r:.4},signal:{r:.3},net:{r:.4},goal:{r:.4},pole:{r:.35},
    /* inflate pass (owner shot 180: "make all the lights more rounded"): box-built lamp heads, lenses and caps */lamp:{r:.4}};if(paceDue())yield;
  let softBoxOpts:(SoftOpts&{maxDim?:number})|null=null;const softLowTier=softLow();
  // Soft sweep 2: the west park's props (benches, signs, bins) take one rounding step less (the smooth-shaded chamfer): the whole west
  // region draws at once from the stadium, inside its triangle budget (tests/west-stadium.cjs).
  let softFar=false;if(paceDue())yield;
  const softly=<R,>(o:(SoftOpts&{maxDim?:number})|null,fn:()=>R):R=>{const was=softBoxOpts;softBoxOpts=o;try{return fn();}finally{softBoxOpts=was;}};
  const prop=<R,>(kind:PropReactionKind,build:()=>R):R=>{if(propTag)return build();propTag={kind};const was=softBoxOpts;softBoxOpts=was??SOFT_KINDS[kind]??null;try{return rigid(build);/* elevation: a prop is one rigid object on a slope */}finally{propTag=null;softBoxOpts=was;}};
  // Kick reactions for the comic dressing (Dec 6 2026, lib/town/dressReact.ts): the tag only. No box rounding, no elevation group, and put()
  // stores it as userData.dressTag (not propTag), so the passes that read propTag (grounding feet / root flares, depth lift and train
  // push-out groups, elevation drape, image-mode freeing, the chunk meta's piece kinds) see exactly what they saw before: the geometry
  // is unchanged and the prop-spec row (batchObject reads dressTag too) is the only addition.
  const dressProp=<R,>(kind:PropReactionKind,build:()=>R,cue?:PropReactionCue):R=>{if(propTag)return build();propTag={kind,dress:true,...(cue?{cue}:{})};try{return build();}finally{propTag=null;}};
  const dressTools={prop:dressProp as PropTagger,propNow:()=>propTag};
  const museumRails:(Obstacle&{floor:number;top:number})[]=[];
  const walkSurfaces:(Obstacle&{height:number})[]=[];if(paceDue())yield;
  const landingExclusions:Obstacle[]=[];
  const obstacles: Obstacle[] = [], textures: T.Texture[] = [], materials: T.Material[] = [];
  const assets:{kind:string;x:number;z:number;w:number;d:number;visualW?:number;visualD?:number;canopyHeight?:number;baseY?:number;/** benches: the facing (benchFacing.ts) */yaw?:number}[]=[];
  const surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[]=[];if(paceDue())yield;
  /** Rectangles laid by path() (surfaceEdges.ts: only these, and the other builders' true rectangles, get lips and wear). */
  const rectPaths=new Set<object>();let westAreas:[number,number]=[0,0];
  /** District sign posts (kerb depth: contact shade at each foot). */
  const signFeet:{x:number;z:number}[]=[];if(paceDue())yield;
  const palette = new Map<string,T.MeshStandardMaterial>();
  const nightSigns:T.MeshStandardMaterial[]=[];
  const mat = (color: string) => { if (!palette.has(color)) {const m=new T.MeshStandardMaterial({color:groundPaint(color),roughness:.85});palette.set(color,m);materials.push(m);}return palette.get(color)!;};
  const put = (g:T.BufferGeometry,color:string,x:number,y:number,z:number,parent:T.Group=town) => {const lift=parent===town?buildLift(x,z):0;if(parent===town&&g instanceof T.BoxGeometry&&y<.2&&['#7a9e67','#8b9e6b'].includes(color))surfaceAreas.push({kind:'garden',x,z,w:g.parameters.width,d:g.parameters.depth});const m=new T.Mesh(g,mat(color));if(propTag)m.userData[propTag.dress?'dressTag':'propTag']=propTag;m.position.set(x,y+lift,z);if(elevBuild.active&&parent===town)elevBuild.pieces.push({mesh:m,lift,anchored:elevBuild.anchor!==null,group:elevBuild.group});m.castShadow=!(g instanceof T.BoxGeometry&&g.parameters.height<=.2&&y<.2);m.receiveShadow=true;parent.add(m);return m;};if(paceDue())yield;
  // Elevation (?elev=1; lib/town/elevation.ts): from here to the batching pass every piece `put` / `sign` places stands on the raised
  // ground at its own spot (0 outside the regions), whole props at one height (anchored), and drapePieces lays the flat layers after.
  elevBuild.active=elevationOn();elevBuild.anchor=null;elevBuild.group=0;elevBuild.pieces.length=0;
  // inflate pass: a soft piece standing on the ground (foot within 3 cm of it) leaves out its never-seen underside (budget for the puff)
  const shadeStair=(m:T.Mesh,dx:number,dz:number,k:number)=>{m.userData.vertexTint=stairTint(m.geometry,dx,dz,k);return m;};if(paceDue())yield;// Leftovers A2 (owner 206): stairs read as steps
  const box=(w:number,h:number,d:number,c:string,x:number,y:number,z:number,p=town)=>put(softBoxOpts?propBox(w,h,d,p===town&&y-h/2<.03&&!softBoxOpts.openBottom?{...softBoxOpts,openBottom:true}:softBoxOpts,softLowTier||softFar):new T.BoxGeometry(w,h,d),c,x,y,z,p);
  /** Tree pit (soft sweep, owner shot 163): a round irregular lawn patch fading into the lawn instead of a square tile; `?soft=0` = the tile. */
  const PIT_LIN=new T.Color('#7a9e67');
  const treePit=(x:number,z:number,w:number,d:number)=>{if(!softOn())return box(w,.018,d,'#7a9e67',x,-.065,z);
    const tint=(lx:number,lz:number)=>{const g=groundColor('lawn',x+lx,z+lz);return [g[0]/(PIT_LIN.r*1.03),g[1]/(PIT_LIN.g*1.03),g[2]/(PIT_LIN.b*1.03)] as const;};
    const p=softPatchGeometry(w*.42,d*.42,x*7.13+z*3.71,-.075,-.108,tint);const m=put(p.geometry,'#7a9e67',x,0,z);m.userData.vertexTint=p.tint;m.userData.skipRoofObstacle=true;return m;};if(paceDue())yield;
  /** Night glow (machineNightGlow.ts): mark a piece to glow with the night factor, `w` 0…1; warm: a lit-interior white, else its own colour. */
  const lit=(m:T.Mesh,w:number,warm:boolean|'lantern'=false)=>{m.userData.machineGlow=[w,warm];return m;};
  /** Rail audit (soft sweep, owner shot 162: a rail ended in mid-air): every rail line and post built inside a 'fence' prop (tests/soft-sweep.cjs). */
  const railAudit:{rails:[number,number,number,number,number][];posts:[number,number,number][]}={rails:[],posts:[]};if(paceDue())yield;
  // mem_kit (Nov 30 2026, memory lane C part 2): one CylinderGeometry per (r, h): the pieces are only read by the chunk merge (never
  // mutated; the batch pass disposes them, a repeated dispose is harmless), so ~20 MB of identical arrays per load are not made again.
  const cylShared=geoMemOn('kit')?new Map<string,T.CylinderGeometry>():null;
  const cylinder=(r:number,h:number,c:string,x:number,y:number,z:number,p=town)=>{if(propTag?.kind==='fence'&&p===town&&h>=.5)railAudit.posts.push([x,z,y+h/2]);
    let g:T.CylinderGeometry|undefined;if(cylShared){const k=r+':'+h;g=cylShared.get(k);if(!g)cylShared.set(k,g=new T.CylinderGeometry(r,r,h,10));}return put(g??new T.CylinderGeometry(r,r,h,10),c,x,y,z,p);};if(paceDue())yield;
  const line=(a:T.Vector3,b:T.Vector3,r:number,c:string,p=town)=>{if(propTag?.kind==='fence'&&p===town&&Math.abs(a.y-b.y)<.05)railAudit.rails.push([a.x,a.z,b.x,b.z,a.y]);const m=cylinder(r,a.distanceTo(b),c,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,p);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());if(p===town&&r<=.05&&propTag?.kind!=='fence'&&comicOn()){const L=a.distanceTo(b);if(L>2.5&&L<24&&!m.userData.lampFar)m.userData.lampNear=[(a.x+b.x)/2,m.position.y,(a.z+b.z)/2];}/* a wire or a thin rail is less than a pixel wide past 60 m, where it can only flicker: near only (lampPost.ts LAMP_LOD) */return m;};
  const sign=(text:string,w:number,h:number,x:number,y:number,z:number,bg='#244d49',ink='#fff0cf',rotation=0)=>{
    // tex-load (`&pb_tex=1`, lib/town/islandTextures.ts): the plate's rect of the baked sign atlas, no canvas; null = drawn as before
    const texture=bakedSign(text,w,h,bg)??(function drawSignPlate(){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.round(512*h/w);const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=bg;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${Math.min(canvas.height*.54,canvas.width/(text.length*.64))}px monospace`;ctx.fillText(text,canvas.width/2,canvas.height/2);
    return new T.CanvasTexture(canvas);})();texture.colorSpace=T.SRGBColorSpace;textures.push(texture);
    // Keep the emissive-map shader present in every mode; mode changes only
    // adjust uniforms and reuse the existing sign texture (no extra image).
    const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9});materials.push(material);nightSigns.push(material);
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material);if(propTag)mesh.userData[propTag.dress?'dressTag':'propTag']=propTag;mesh.position.set(x,y+buildLift(x,z),z);mesh.rotation.y=rotation;town.add(mesh);return mesh;
  };if(paceDue())yield;

  // Arcade roof neon. Letters are polylines in a 1.3 m cap height; every tube
  // segment is a cylinder with a sphere at each joint, merged into one geometry.
  function buildArcadeNeon(){
    const strokes=arcadeNeonStrokes();
    const ranges:{start:number;count:number}[]=[];
    const tube=(radius:number,colored:boolean)=>{
      const parts:T.BufferGeometry[]=[],up=new T.Vector3(0,1,0),c=new T.Color();
      // Flicker (arcadeNeonFlicker.ts): each letter's vertex slice in the merged buffer (strokes are in word order, so contiguous).
      let vertex=0;const add=(g:T.BufferGeometry,letter:number)=>{const n=g.getAttribute('position').count;if(colored&&letter>=0){const r=ranges[letter]??(ranges[letter]={start:vertex,count:0});r.count=vertex+n-r.start;}vertex+=n;parts.push(g);};
      const paint=(g:T.BufferGeometry,color:string)=>{if(!colored)return g;c.set(color);const n=g.getAttribute('position').count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g;};
      for(const {pts,color,letter} of strokes)pts.forEach(([x,y],i)=>{
        add(paint(new T.SphereGeometry(radius,8,6).translate(x,y,0),color),letter);
        if(i===0)return;const [px,py]=pts[i-1],a=new T.Vector3(px,py,0),b=new T.Vector3(x,y,0),len=a.distanceTo(b);if(len<1e-3)return;
        const g=new T.CylinderGeometry(radius,radius,len,8,1,true);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize()));g.translate((px+x)/2,(py+y)/2,0);add(paint(g,color),letter);
      });
      for(const g of parts)g.deleteAttribute('uv');
      const merged=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());return merged;
    };
    // Tubes ignore scene light and tone mapping, so they read as lit glass day and night.
    const glass=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});materials.push(glass);
    const tubes=new T.Mesh(tube(.052,true),glass);tubes.castShadow=false;tubes.receiveShadow=false;tubes.name='arcade-neon-tubes';
    // Darker, fatter tube behind: the unlit glass/mounting that gives the letters depth.
    const backing=new T.Mesh(tube(.078,false),mat('#3a2340'));backing.name='arcade-neon-backing';
    // Halo: the same strokes blurred once into a canvas, added on top of the dark board.
    const cw=9.3,ch=3.2;const glowTexture=bakedTexture('tex:arcade-neon:halo')??new T.CanvasTexture(drawArcadeNeonHalo(strokes));/* tex-load: baked halo, else drawn (snap-load: drawArcadeNeonHalo = the pure strokes drawer) */glowTexture.colorSpace=T.SRGBColorSpace;textures.push(glowTexture);
    const glow=new T.MeshBasicMaterial({map:glowTexture,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,opacity:.8});materials.push(glow);
    const halo=new T.Mesh(new T.PlaneGeometry(cw,ch),glow);halo.castShadow=false;halo.receiveShadow=false;halo.renderOrder=1;halo.name='arcade-neon-halo';
    return {tubes,backing,halo,glow,glass,ranges};
  }if(paceDue())yield;
  let arcadeNeonGlow:T.MeshBasicMaterial|null=null;
  // Arcade neon flicker (Nov 21 2026, lib/town/arcadeNeonFlicker.ts; docs/performance-guide.md "Arcade neon flicker"): a step
  // scheduler drives values the sign already has (tube material colour, halo opacity, the letters' slice of the tube colour buffer).
  // Nothing runs between its scheduled changes; it holds steady when far, off screen, under reduced motion or tiers 3-4.
  const arcadeFlicker=createNeonFlicker(0x4a5c),arcadeNeonSphere=new T.Sphere(new T.Vector3(),5),arcadeNeonFrustum=new T.Frustum(),arcadeNeonView=new T.Matrix4();if(paceDue())yield;
  let arcadeNeonGlass:T.MeshBasicMaterial|null=null,arcadeNeonRanges:{start:number;count:number}[]=[],arcadeNeonTubes:T.Mesh|null=null,arcadeNeonBase:Float32Array|null=null,arcadeNeonMode='day',arcadeNeonHaloBase=.8;
  function applyArcadeNeon(letters:boolean){
    const f=arcadeFlicker,n=f.letters.length;let sum=0,min=1;for(let i=0;i<n;i++){sum+=f.letters[i];min=Math.min(min,f.letters[i]);}
    if(arcadeNeonGlow)arcadeNeonGlow.opacity=arcadeNeonHaloBase*f.breath*(.5+.25*min+.25*sum/n);// the halo sags with a dipped letter so the dip reads through it
    if(arcadeNeonGlass)arcadeNeonGlass.color.setScalar(f.breath);
    const colour=arcadeNeonTubes?.geometry.getAttribute('color') as T.BufferAttribute|undefined;
    if(!letters||!f.dirty||!colour||arcadeNeonRanges.length<n)return;
    const a=colour.array as Float32Array;
    if(!arcadeNeonBase){arcadeNeonBase=new Float32Array(n*3);for(let i=0;i<n;i++)arcadeNeonBase.set(a.subarray(arcadeNeonRanges[i].start*3,arcadeNeonRanges[i].start*3+3),i*3);}
    for(let i=0;i<n;i++){if(!(f.dirty&1<<i))continue;const {start,count}=arcadeNeonRanges[i],k=f.letters[i],r=arcadeNeonBase[i*3]*k,g=arcadeNeonBase[i*3+1]*k,b=arcadeNeonBase[i*3+2]*k;
      for(let v=start*3,end=(start+count)*3;v<end;v+=3){a[v]=r;a[v+1]=g;a[v+2]=b;}colour.addUpdateRange(start*3,count*3);}
    colour.needsUpdate=true;
  }if(paceDue())yield;

  // A single ocean surrounds the curved foundation on every side.
  const waterRipples=createWaterRipples();textures.push(waterRipples.texture);
  const oceanMat=new T.MeshStandardMaterial({...SEA_WATER_LOOK,map:waterRipples.texture});materials.push(oceanMat);if(paceDue())yield;// SEA_WATER_LOOK: shared with the park pond's water (pondWater.ts)
  // Moving water (lib/graphics/waterSurface.ts): two drifting ripple layers off one shared clock; the fishing shore box adds swells.
  patchOceanMaterial(oceanMat);
  // 2100 × 1700 m (Oct 12 2026: the whole map rectangle x −152…864, z −318…300 is playable): from any edge or corner the plane
  // runs past the camera's 500 m far plane in every direction the follow camera looks (north-west). Still one mesh, two
  // triangles. UVs are stretched with the size so the ripple tiles keep their size (texture repeat is set for 1400 m).
  const oceanGeometry=new T.PlaneGeometry(2100,1700),oceanUv=oceanGeometry.getAttribute('uv');for(let i=0;i<oceanUv.count;i++){if(paceDue())yield;oceanUv.setX(i,oceanUv.getX(i)*2100/1400);oceanUv.setY(i,oceanUv.getY(i)*1700/1400);}if(paceDue())yield;
  const water=new T.Mesh(oceanGeometry,oceanMat);water.rotation.x=-Math.PI/2;water.position.set(350,-.43,-90);
  water.name='surrounding-ocean';scene.add(water);
  // Comic look, same-look sea (Nov 28 2026, audit/WATER-PERF.md): the ocean is one 2100 m quad sorted by its far-off centre, so it
  // could draw before land / buildings / trees that then cover it and pay its whole program for nothing. Drawn after the other opaque
  // meshes (before the shore strip, .5; swimClear / underwater keep their own late order on top of this base) the depth test drops
  // those pixels before they are shaded; what is seen is unchanged. `&sea=shipped` keeps the shipped order.
  if(comicSeaMode()==='same'&&!comicDevFlag('oceanorder0'))water.renderOrder=.4;if(comicOn())scene.userData.comicSea=water.position.y;if(paceDue())yield;/* comic look: the ink pass skips what lies under the sea surface (comicLook.ts COMIC_UNDERWATER) */
  // Island-wide moving shoreline (lib/graphics/islandShore.ts): swash, foam, wet sand and the ocean's depth gradient off ONE shore
  // field baked once at mount (Town calls islandShore.bake). It replaces the static shallows bands, the foam rings/lines round the
  // cay, causeway and East Pier, and the 30 static wave boxes off the west coast (Oct 12 2026).
  const shoreGroup=new T.Group();shoreGroup.name='island-shore-water';scene.add(shoreGroup);if(paceDue())yield;
  const islandShore=createIslandShore(shoreGroup);{const C=cove();if(C){const m=C.skinMaterial(T,{applyGroundTint,comicSandGlsl,SAND_TILE,COMIC_GROUND,BEACH_WET,comicGrassToneGlsl,comicTileUv,comicTileBias,comicGroundTile});scene.add(C.coveMesh(T,m));for(const o of C.WEST?.meshes(T,m)??[])scene.add(o);}}/* ?cove=1: the south cove's bank and headland, one mesh */
  // Trees and palms are solid (Oct 13 2026, user: "don't allow going into trees and bushes"): a round collider of the trunk's
  // radius plus TRUNK_CLEARANCE, so walkers and rides (their own radius on top) stop at the trunk and slide round it.
  // yaw / ribs (Nov 13 2026, West Beach): turns the palm so its gentle trunk lean points its own way, and ribs=false drops the
  // 56 thin frond midrib cylinders (~2.2k of a palm's ~2.4k triangles) for the West Beach's many palms. Defaults: as before.
  const PALM_FROND_TYPE='PalmFrondPlane';if(paceDue())yield;
  function palm(x:number,z:number,height=6,yaw=0,ribs=true){if(cove()?.WEST?.noPalm(x,z))return;/* ?shore=1: the open sand of West Beach */
    // Soft sweep (owner Nov 27 2026: "many are the same. some need to be taller than others"): height ~0.75x-1.35x by spot, a few
    // taller heroes to ~1.5x, and palms left at the default yaw lean their own way (the line-clearance step still wins in palmParts).
    if(softOn()){const sz=treeSize(x,z,{hero:.25});height*=sz.height;if(yaw===0)yaw=spotHash(x,z,95)*Math.PI*2;}
    prop('palm',()=>anchored(x,z,()=>palmParts(x,z,height,yaw,ribs)));}if(paceDue())yield;
  function palmParts(x:number,z:number,height=6,yaw=0,ribs=true){
    // Soft sweep 2 (Nov 27 2026): a frond is a leaf sheet, never a roof: its geometry type carries 'Plane' so the canopy collector
    // (canopySurfaces.ts NOT_ROOF) and tests/roof-landing.cjs read it as foliage, whatever height the size variety gives the palm.
    // Island Line clearance (Nov 24 2026, owner shot 34: palms through a moving car): every palm keeps its crown out of the train's
    // envelope; one within PALM_LINE_CLEAR m of the line steps straight back from it and its trunk leans away (lineClearSpot).
    {const c=lineClearSpot(x,z);if(c){x=c.x;z=c.z;yaw=Math.atan2(-c.uz,c.ux);}}const lean=cove()?.WEST?.leanAt(x,z);if(lean)yaw=-lean.to;/* ?shore=1: the west side's lean out to the sea (shoreWest/leanOld.ts) */
    assets.push({kind:'palm',x,z,w:.45,d:.45,visualW:6.5,visualD:6.5,canopyHeight:height});
    const group=new T.Group();group.position.set(x,0,z);group.rotation.y=yaw;town.add(group);
    // PALMS-1 (Dec 29 2026): the comic look's palm is palmArt.ts palmPieces (in the walls' file, WALLS.m); what follows is the classic look's, and the way out when that file did not come.
    {const art=WALLS.m;if(art){const near=[x,height*.7,z],foot=lean?0:Math.sin(.07)*(.975-height/2)/* it stands where the leaning trunk stood at a player's height: its box is there (colliderFixes.ts) */,made=(cove()?.WEST?.palm??art.palmPieces)({x,z,height,tilt:lean?.tilt,full:ribs,knob:ribs||x>=-100,bare:image,put:(g,c,px,py,pz,o)=>{const m=put(g,c,px+foot,py,pz,group),u=m.userData;u.once=true;u.vertexTint=o.tint;if(o.stay)u.stay=true;if(o.boughs)u.boughs=o.boughs;if(o.lod)u[o.lod>1?'lampNear':'lampFar']=near;return m;}});
      PALM_CROWNS.push({x,z,where:'world',gap:Math.hypot(...made.hub.map((v,q)=>v-made.top[q]))});obstacles.push(trunkCollider(x,z,.22));return;}}
    // Grounding 2 (owner, Nov 26: "palm trees and poles ... not look like it's floating"; ?ground=0 keeps the old trunk): the trunk
    // carries on 0.35 m into the sand (no flat cut on top of it), its foot swells into a 9-sided flare with a growth-ring scar
    // above it (same paint batch, +36 tris). The sand mound / lawn ring round it come from grounding.ts.
    const sunk=groundingOn()?.35:0,trunk=put(new T.CylinderGeometry(.11,.22+sunk*.04,height+sunk,9),'#9d805b',0,(height-sunk)/2,0,group);trunk.rotation.z=-.07;
    if(sunk){const c=(height-sunk)/2,ax=(y:number)=>Math.sin(.07)*(y-c);// the leaning trunk's axis at height y
      put(new T.CylinderGeometry(.215,.33,.3,9,1,true),'#8c7150',ax(.02),.02,0,group).rotation.z=-.07;
      for(const [y,r] of [[.55,.21]] as const){const scar=put(new T.CylinderGeometry(r,r+.012,.045,9,1,true),'#7f6547',ax(y),y,0,group);scar.rotation.z=-.07;}}
    // Soft sweep 2 (west-stadium triangle budget): the rib-less palms (the West Beach's many, seen from the stadium) bend each frond in 6
    // steps, not 8 (its back face doubles every step): 56 triangles less a palm, the same arc at beach distance.
    const FS=ribs||!softOn()?8:6;
    // Owner shot 212 (Nov 27): the crown hangs from the trunk's REAL tip (the leaning cylinder's top centre: up to ~0.3 m off the axis
    // on the taller palms), with a knob over the joint; was hung on the axis at y = height (palmCrown.ts, tests/palm-crown.cjs).
    const tipY=(height+sunk)/2,tip=new T.Vector3(0,tipY,0).applyEuler(trunk.rotation).add(trunk.position),hubX=tip.x,hubY=tip.y-height;
    // knob: 20 / 8 tris; none on the West Beach's rib-less palms west of x -100 (the west stadium's 115k cap is full; there the
    // fronds' roots meet over the tip on their own now)
    if(ribs||x>=-100)put(ribs?new T.IcosahedronGeometry(.17,0):new T.OctahedronGeometry(.16,0),PALM_KNOB_COLOR,tip.x,tip.y-.02,0,group).scale.y=.75;
    for(let i=0;i<7;i++){
      const angle=i/7*Math.PI*2, points:T.Vector3[]=[];
      const positions:number[]=[],indices:number[]=[];
      for(let j=0;j<=FS;j++){const t=j/FS,r=t*3.25,w=Math.sin(t*Math.PI)*.44;const y=height+.45*Math.sin(t*Math.PI)-t*t*1.05;points.push(new T.Vector3(Math.cos(angle)*r+hubX,y+hubY,Math.sin(angle)*r));positions.push(Math.cos(angle)*r-Math.sin(angle)*w,y,Math.sin(angle)*r+Math.cos(angle)*w,Math.cos(angle)*r+Math.sin(angle)*w,y-.05,Math.sin(angle)*r-Math.cos(angle)*w);if(j<FS){const n=j*2;indices.push(n,n+1,n+2,n+1,n+3,n+2);}}
      // Without ribs the frond carries its own back face (a mirrored copy) in a one-step-off palette shade, so it joins the chunk's
      // ordinary front-sided paint batch instead of adding the double-sided one to every West Beach chunk (a draw call each).
      if(!ribs){const n=positions.length/3;positions.push(...positions);for(let k=0,m=indices.length;k<m;k+=3)indices.push(indices[k]+n,indices[k+2]+n,indices[k+1]+n);}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();(geo as unknown as {type:string}).type=PALM_FROND_TYPE;const m=put(geo,ribs?(i%2?'#5b895e':'#7a9e67'):(i%2?'#5b895f':'#7a9e68'),hubX,hubY,0,group);
      if(i===0){group.updateMatrixWorld(true);const hub=new T.Vector3(0,height,0).applyMatrix4(m.matrixWorld),tw=tip.clone().applyMatrix4(group.matrixWorld);PALM_CROWNS.push({x,z,where:'world',gap:hub.distanceTo(tw)});}if(ribs)(m.material as T.MeshStandardMaterial).side=T.DoubleSide;
      if(ribs)for(let j=0;j<points.length-1;j++)line(points[j],points[j+1],.019,'#a1ac6d',group);
    }
    obstacles.push(trunkCollider(x,z,.22));
  }if(paceDue())yield;
  function roundedBlock(w:number,h:number,d:number,r:number,color:string,x:number,y:number,z:number){
    const a=w/2,b=d/2,shape=new T.Shape();
    shape.moveTo(-a+r,-b);shape.lineTo(a-r,-b);shape.absarc(a-r,-b+r,r,-Math.PI/2,0,false);
    shape.lineTo(a,b-r);shape.absarc(a-r,b-r,r,0,Math.PI/2,false);
    shape.lineTo(-a+r,b);shape.absarc(-a+r,b-r,r,Math.PI/2,Math.PI,false);
    shape.lineTo(-a,-b+r);shape.absarc(-a+r,-b+r,r,Math.PI,Math.PI*1.5,false);shape.closePath();
    const geometry=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:8,steps:1});geometry.rotateX(-Math.PI/2);
    const mesh=put(geometry,color,x,y,z);mesh.userData.skipRoofObstacle=true;return mesh;
  }if(paceDue())yield;
  const softBuildings=new Set(['PARK LIBRARY','COMMUNITY WORKSHOP','BEACH KITCHEN','COAST CAFÉ','ISLAND MARKET',
    'CAFÉ MARÉ','PALM HOUSE','SURF & SOLE','COAST ROOMS','BAKERY',
    'RUA DO SOL','WEST END BOOKS','CASA DO SOL','CORNER DELI','PIER BAKERY']);
  const buildingRadius=(label:string)=>label==='HALF-TIME CAFÉ'?4:softBuildings.has(label)?1.5:0;if(paceDue())yield;
  // Paint schemes (lib/town/buildingStyles.ts): recolour only plain palette boxes, which the batching pass folds into the
  // same vertex-colour chunk draws, so varied streets cost no draw call, triangle or texture. Landmarks get null (as before).
  // Soft sweep 2 (Nov 27 2026, owner: "less blocky"): building trims (sills, balcony slabs, awnings, doorsteps, window boxes, the
  // roof unit) take the smooth-shaded chamfer (seg 0, 44 tris); the building masses keep their own shapes. ?soft=0: boxes.
  const TRIM:SoftOpts={r:.35,seg:0};if(paceDue())yield;
  const trimBox=(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>softly(TRIM,()=>box(w,h,d,c,x,y,z));
  // Leftovers B (Nov 27): window sills = a 14-tri bullnose strip (softBox.ts sillGeometry; +2 tris a sill). West of x -100 (the west
  // stadium's 115k chunk cap) and ?soft=0 keep the plain box.
  const sillBox=(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>softOn()&&x>=-100?put(sillGeometry(w,h,d),c,x,y,z):box(w,h,d,c,x,y,z);if(paceDue())yield;
  function building(x:number,z:number,w:number,d:number,h:number,color:string,label:string,accent='#bd7657',scheme:BuildingScheme|null=null){
    const radius=buildingRadius(label),rounded=radius>0,knockout=label==='ROOFTOP KNOCKOUT',arcade=label==='ARCADE',front=w-radius*2;
    const roofPaint=scheme?.roof??'#eddfbb',plinth='#d2bc94',sill=scheme?.trim??'#f0debb',mullion=scheme?.trim??'#d7c49e';
    if(rounded){roundedBlock(w,h,d,radius,color,x,0,z);roundedBlock(w+.45,.23,d+.5,radius+.2,roofPaint,x,h-.035,z);roundedBlock(w+.15,.35,d+.16,radius+.1,plinth,x,.005,z);}
    else{box(w,h,d,color,x,h/2,z);roofSlab(put,box,w+.45,.23,d+.5,roofPaint,x,h+.08,z);/* inflate pass 2: rolled roof edge */box(w+.15,.35,d+.16,plinth,x,.18,z);}
    // Nov 10 2026: inset roof deck (a shade darker/cooler than the roof slab), folded into the chunk's paint batch (no draw call).
    if(!knockout){const deck=rounded?roundedBlock(w-.9,.02,d-.9,Math.max(.1,radius-.45),roofDeckColour(roofPaint),x,h+.195,z):box(w-.9,.02,d-.9,roofDeckColour(roofPaint),x,h+.205,z);deck.userData.skipRoofObstacle=true;}
    obstacles.push({x,z,w,d,...(rounded?{cornerRadius:radius}:{})});
    const floors=Math.min(label==='HALF-TIME CAFÉ'?2:4,Math.floor(h/2.5)),columns=Math.max(2,Math.min(6,Math.floor(front/2)));
    const dressedFront=comicOn()&&facadesOn()&&!!COMIC_WALLS.get(label)?.faces.some(q=>q.side==='front'&&q.rows.length);// comic look: the wall dress draws the front's windows
    for(let floor=0;floor<floors;floor++)for(let col=0;col<columns;col++){
      const xx=x-front/2+(col+.5)*front/columns, yy=1.35+floor*2.45;
      if(dressedFront)continue;
      // The knockout stair occupies the western 21 m of this facade.
      if(knockout&&(floor===0||xx<x+w/2-5))continue;
      // Arcade: keep the wall above the double door clear of windows/balconies.
      if(arcade&&floor>0&&Math.abs(xx-x)<2.4)continue;
      box(.88,1.25,.06,'#365b56',xx,yy,z+d/2+.04);sillBox(1.04,.09,.21,sill,xx,yy-.65,z+d/2+.1);
      // Signs audit (Nov 25 2026): no first-floor balcony behind the Coaches Centre's NOW OPEN board (its rail's balusters stood
      // 0.4 m in front of the words).
      const nowOpen=label==='PLAYER DEVELOPMENT'&&floor===1&&Math.abs(xx-x)<3.2;
      if(!knockout&&!nowOpen&&floor>0&&col%2===(scheme?.balconyOdd&&columns>2?1:0)){trimBox(1.4,.11,.7,'#e9cfa5',xx,yy-.64,z+d/2+.35);for(let q=-2;q<=2;q++)cylinder(.018,.55,'#647169',xx+q*.26,yy-.32,z+d/2+.65);box(1.4,.04,.045,'#526b5e',xx,yy-.04,z+d/2+.65);}
    }
    // Side windows remain visible from the follow camera.
    const dressed=comicOn()&&facadesOn()?COMIC_WALLS.get(label):undefined;// comic look: the wall dress draws these walls' windows / the awning
    if(!dressed?.faces.some(q=>q.side==='right'))for(let floor=0;floor<floors;floor++)for(let k=0;k<3;k++)if(!knockout||k!==1)box(.065,1.22,.86,'#3d625c',x+w/2+.035,1.4+floor*2.45,z-d/2+(k+.5)*d/3);
    if(knockout)return; // Plain stair wall: no shopfront, balcony or awning projections.
    // The arcade's name lives on its roof neon only; its awning splits around the door.
    // Signs audit (Nov 25 2026): the Coral Cay hostel's ground-floor name sat 3 m behind its verandah's columns (one stood across the
    // words); the big lit sign on its roof names it.
    if(label&&!arcade&&label!=='CORAL CAY HOSTEL')sign(label,front*.86,.62,x,2.45,z+d/2+.1,scheme?.sign);
    if(arcade)for(const side of [-1,1])for(let col=0;col<3;col++){const inner=2.35,span=(front/2-inner)/3,awning=trimBox(span,.10,1.3,col%2?'#ecdcb8':accent,x+side*(inner+(col+.5)*span),2.08,z+d/2+.58);awning.rotation.x=.14;}
    else if(!dressed?.faces.some(q=>q.awning))for(let col=0;col<8;col++){const awning=trimBox(front/8,.10,1.3,scheme?awningColour(scheme,col,8):col%2?'#ecdcb8':accent,x-front/2+(col+.5)*front/8,2.08,z+d/2+.58);awning.rotation.x=.14;}
    box(front-.6,1.65,.06,'#274c48',x,.97,z+d/2+.07);
    for(let col=1;col<3;col++)box(.055,1.7,.09,mullion,x-front/2+col*front/3,.96,z+d/2+.13);
    if(label!=='ROOFTOP KNOCKOUT')softly({r:.22,seg:1},()=>box(1.2,1.1,1.1,'#dbccaa',x+w*.22,h+.7,z-d*.2));
  }if(paceDue())yield;

  // The four towns surround the island's civic square. No district changes lighting.
  const warm=['#d6b58a','#b88472','#d5aa83','#e2c69a'];
  const buildings:{x:number;z:number;w:number;d:number;height:number;name:string;cornerRadius?:number}[]=[];if(paceDue())yield;
  const roads:{x:number;z:number;w:number;d:number;carriageway:number;boulevard:boolean;vertical:boolean}[]=[];
  const pickScheme=createSchemePicker();
  // Soft silhouettes (lib/town/softHouses.ts): every building with a paint scheme (all but the landmarks) is drawn with rounded
  // corners and one of the curated shapes. Same data as the box recipe: footprint, obstacle, height and roof furniture boxes.
  const pickShape=createShapePicker();if(paceDue())yield;
  // Comic look: landmarks that keep their own front get the kit's windows on their blank side and back walls (comicFacadesDress.ts WALL_DRESS).
  // Comic look: small separate-code houses (keeper's hut, Coral Cay homes) wear the full kit on their own footprint (comicFacadesDress.ts SMALL_BUILDINGS)
  const comicSmallOf=(label:string)=>{if(!comicOn()||!facadesOn())return;const b=COMIC_SMALL.get(label),f=COMIC_FACADES.get(label);if(b&&f)try{placeComicSmall({put,lit,town,textures,materials,nightSigns},f.def,f.slot,b);}catch(error){console.error('Comic small building failed to build: '+label,error);}};
  const comicWallsFor=(label:string,x:number,z:number,w:number,d:number,h:number)=>{if(!comicOn()||!facadesOn())return;const dress=COMIC_WALLS.get(label);if(dress)try{placeComicWalls({put,lit,town,textures,materials,nightSigns},dress,{x,z,w,d,h,radius:label.startsWith('HALF-TIME CAFÉ')?4:buildingRadius(label)});}catch(error){console.error('Comic walls failed to build: '+label,error);}};if(paceDue())yield;
  const comicWallsOf=(name:string)=>{const b=buildings.find(q=>q.name===name);if(b)comicWallsFor(name,b.x,b.z,b.w,b.d,b.height-.23);};
  function house(x:number,z:number,w:number,d:number,h:number,label:string,index:number){anchored(x,z,()=>houseParts(x,z,w,d,h,label,index));}
  function houseParts(x:number,z:number,w:number,d:number,h:number,label:string,index:number){
    const scheme=pickScheme(label),shape=scheme?pickShape(label,buildingRadius(label)):null;
    if(scheme&&shape){
      const radius=buildingRadius(label);
      obstacles.push({x,z,w,d,...(radius?{cornerRadius:radius}:{})});
      // Comic look facade kit (comicFacades.ts, Nov 28 2026): a building with a FacadeDef wears its own front, colours, roof and visual
      // extra storeys. Same footprint, collider, door spot, record and walkable roof height as the soft house below.
      const facade=comicOn()&&facadesOn()?COMIC_FACADES.get(label):undefined;
      if(facade){try{placeComicFacade({put,lit,town,textures,materials,nightSigns},facade.def,facade.slot,{x,z,w,d,h,radius});buildings.push({x,z,w,d,height:h+.23,name:label,...(radius?{cornerRadius:radius}:{})});return;}catch(error){console.error('Comic facade failed to build: '+label,error);}}
      buildSoftHouse({put,box,cylinder,sign,trimBox,sillBox},{x,z,w,d,h,label,index,scheme,shape,dataRadius:radius,wall:scheme.wall});
      buildings.push({x,z,w,d,height:h+.23,name:label,...(radius?{cornerRadius:radius}:{})});
      return;
    }
    // Landmarks built by building() (the six Eleven Park school blocks, the Arcade, Player Development, the Coral Cay hostel): with the
    // comic look and a FacadeDef they wear the facade kit too (Nov 28 2026). Same collider, record and roof height as building().
    {const lm=comicOn()&&facadesOn()?COMIC_FACADES.get(label):undefined;
     if(lm){try{const radius=buildingRadius(label);placeComicFacade({put,lit,town,textures,materials,nightSigns},lm.def,lm.slot,{x,z,w,d,h,radius});obstacles.push({x,z,w,d,...(radius?{cornerRadius:radius}:{})});buildings.push({x,z,w,d,height:h+.23,name:label,...(radius?{cornerRadius:radius}:{})});return;}catch(error){console.error('Comic facade failed to build: '+label,error);}}}
    if(label==='HALF-TIME CAFÉ'){
      building(x,z,w,d,9,warm[index%warm.length],label,'#bd7657');
      buildings.push({x,z,w,d,height:9.23,name:label,cornerRadius:4});
      const northZ=z-10;
      roundedBlock(w,9,20,4,warm[index%warm.length],x,9,northZ);
      roundedBlock(w+.45,.23,20.5,4.2,'#eddfbb',x,17.965,northZ);
      buildings.push({x,z:northZ,w,d:20,height:18.23,name:'HALF-TIME CAFÉ NORTH WING',cornerRadius:4});
      obstacles.push({x,z:northZ,w,d:20,cornerRadius:4});
      comicWallsFor(label,x,z,w,d,18);comicWallsFor('HALF-TIME CAFÉ NORTH WING',x,northZ,w,20,18);
      return;
    }
    building(x,z,w,d,h,scheme?.wall??warm[index%warm.length],label,index%3?'#bd7657':'#477c6a',scheme);
    buildings.push({x,z,w,d,height:h+.23,name:label,...(buildingRadius(label)?{cornerRadius:buildingRadius(label)}:{})});
    if(label==='ROOFTOP KNOCKOUT')comicWallsFor(label,x,z,w,d,h);
    if(label==='HALF-TIME CAFÉ'||label==='ROOFTOP KNOCKOUT')return;
    // Roof tanks, stepped roof rooms and visible drainpipes vary silhouettes. The straight roof-edge rails are gone (user, Oct 12
    // 2026: "remove these side things on the building"); they were 0.18 m thin, never roof obstacles, so roof walking is unchanged.
    if(index%3===0){cylinder(.75,1.25,'#d2bc94',x-w*.23,h+.8,z-d*.18);cylinder(.82,.12,'#9d805b',x-w*.23,h+1.46,z-d*.18);}
    if(index%3===1)box(w*.35,1.45,d*.42,scheme?.wall??warm[index%4],x-w*.16,h+.78,z-d*.12);
    cylinder(.045,h,'#9d805b',x+w/2-.18,h/2,z+d/2+.14);
    // Doors, doorstep, number plaque and shutters make ordinary homes readable too.
    box(1.15,1.95,.13,scheme?.door??'#365b56',x-w*.26,1.02,z+d/2+.2);
    trimBox(1.65,.15,.8,'#d2bc94',x-w*.26,.1,z+d/2+.45);
    box(.18,.07,.05,'#f8d9a2',x-w*.26+.34,1.01,z+d/2+.29);
    if(index%2===0){trimBox(1.1,.34,.42,'#b88472',x+w*.25,3.1,z+d/2+.45);for(const dx of [-.3,0,.3])put(new T.IcosahedronGeometry(.22,0),'#739568',x+w*.25+dx,3.38,z+d/2+.45);}
  }if(paceDue())yield;
  function street(x:number,z:number,length:number,vertical=true,boulevard=false){
    const carriageway=8,footprint=12;
    roads.push({x,z,w:vertical?footprint:length,d:vertical?length:footprint,carriageway,boulevard,vertical});
  }if(paceDue())yield;
  function path(x:number,z:number,w:number,d:number){const area={kind:'path',x,z,w,d};surfaceAreas.push(area);rectPaths.add(area);const m=tintGroundMesh(box(w,.035,d,'#eddfbb',x,-.055,z),'path');m.userData.pathSlab=area;return m;}
  /** The Beach Kitchen square (lib/town/beachKitchenSquare.ts, Nov 13 2026): paving from both facades to the grass line, then a
   *  vertex-colour fade into the sand (no straight edge across the beach, no grass strip under the shop fronts). */
  function beachKitchenSquare(){
    for(const s of squareSurfaces())surfaceAreas.push(s);
    const trail=createTrailMaterial();materials.push(trail);
    const pathC=new T.Color(groundPaint('#eddfbb')),sandC=new T.Color(SAND_COLOR),c=new T.Color(),pos:number[]=[],col:number[]=[],idx:number[]=[];
    const rows=8,cx=(BK_SQUARE.minX+BK_SQUARE.maxX)/2,cz=BK_SQUARE.northZ+10;let n=0;
    for(let x:number=BK_SQUARE.minX;x<=BK_SQUARE.maxX+1e-6;x+=BK_SQUARE.step,n++){
      const e=squareEdge(x),zs=[BK_SQUARE.northZ,e.paved];for(let r=1;r<=rows;r++)zs.push(e.paved+BK_SQUARE.blend*r/rows);
      zs.forEach((z,r)=>{const k=r<2?0:(r-1)/rows,s=k*k*(3-2*k);c.copy(pathC).lerp(sandC,s);
        pos.push(x-cx,(BK_SQUARE.sandY-BK_SQUARE.y)*s,z-cz);col.push(c.r,c.g,c.b);});
      if(n){const a=(n-1)*(rows+2),b=n*(rows+2);for(let r=0;r<rows+1;r++)idx.push(a+r,a+r+1,b+r,b+r,a+r+1,b+r+1);}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
    const m=new T.Mesh(g,trail);m.position.set(cx,BK_SQUARE.y+.004,cz);/* 4 mm over the coast promenade's slab, whose west end (x -49.5..-43) lies under the square: at one height the two flickered */m.receiveShadow=true;m.name='beach-kitchen-square';town.add(m);
  }if(paceDue())yield;
  // (?elev=1, west audit Nov 26) a rigid prop on a grade is SEATED: anchored at the lowest ground under its footprint (r m either way), so no leg or post
  // floats at the downhill end (the uphill end stands a few cm into the ground instead). On level ground this is anchored(x, z).
  const seated=<R,>(x:number,z:number,r:number,build:()=>R,rz=r):R=>{if(!elevBuild.active)return build();let bx=x,bz=z,low=groundLift(x,z);for(const [ox,oz] of [[r,0],[-r,0],[0,rz],[0,-rz]]){const h=groundLift(x+ox,z+oz);if(h<low){low=h;bx=x+ox;bz=z+oz;}}return anchored(bx,bz,build);};
  // Benches (Dec 6 2026, benches job): every bench states its facing (lib/town/benchFacing.ts: 'auto' = the rule on its FINAL world
  // position, i.e. plus the district's later shift(), benchShift; or an override). yaw 0 = the sitter looks south (+z).
  /** The shift() still to come for the district being built (bench facing is decided at the bench's final spot). */
  let benchShift={dx:0,dz:0},benchFrom=0;
  // benches3 (Dec 6 2026): 'auto' counts a pitch only when no building built so far stands across the line to it (the district's own
  // buildings from benchFrom on are still unshifted); tests/seat-view.cjs re-runs the rule on the finished world.
  const benchSight=(x0:number,z0:number,x1:number,z1:number)=>{const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.25);
   for(let i=1;i<n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;for(let k=0;k<buildings.length;k++){const b=buildings[k],sx=k>=benchFrom?benchShift.dx:0,sz=k>=benchFrom?benchShift.dz:0;
    if(Math.abs(x-b.x-sx)<=b.w/2&&Math.abs(z-b.z-sz)<=b.d/2)return true;}}return false;};
  /** `from`: where a moved bench stood (same frame as x, z): the seeded scatter passes keep clearing that old 2 x 0.7 footprint (scatterFootprint.ts). */
  function bench(x:number,z:number,face:BenchFace,from?:readonly [number,number]){const yaw=benchYaw(x+benchShift.dx,z+benchShift.dz,face,benchSight);prop('bench',()=>seated(x,z,1.1,()=>benchParts(x,z,yaw,from)));}if(paceDue())yield;
  function benchParts(x:number,z:number,yaw:number,from?:readonly [number,number]){const ox=from?from[0]-x:0,oz=from?from[1]-z:0;
    const c=Math.cos(yaw),s=Math.sin(yaw),quarter=Math.abs(s)>.99,square=quarter||Math.abs(c)>.99;
    // footprint: 2 m long (local x), 0.7 m deep (local z); its axis-aligned extent for the grounding / depth passes
    const w=square?(quarter?.7:2):Math.abs(c)*2+Math.abs(s)*.7,d=square?(quarter?2:.7):Math.abs(s)*2+Math.abs(c)*.7;
    assets.push(yaw===0?{kind:'bench',x,z,w,d}:{kind:'bench',x,z,w,d,yaw:+yaw.toFixed(4)});
    const part=(bw:number,bh:number,bd:number,lx:number,y:number,lz:number,color:string)=>{const m=box(bw,bh,bd,color,x+lx*c+lz*s,y,z-lx*s+lz*c);if(yaw!==0)m.rotation.y=yaw;return m;};
    part(2,.12,.65,0,.58,0,'#a67d55');part(2,.52,.09,0,.875,-.25,'#a67d55');/* its foot is 2 cm in the seat: 4.5 cm over it and on no brackets, every back hung in the air */
    for(const dx of [-.75,.75])part(.13,.5,.5,dx,.27,0,'#385a4e');
    // the collider turns with the bench: one box when it is square to the axes, else three short boxes along its length
    // (scatter passes: the pre-turn 2 x 0.7 footprint, scatterFootprint.ts)
    // benches3 (Dec 6 2026): a turned bench is four boxes sized to its 0.7 m depth (was three 0.75 m boxes, which stood 0.35 m proud of
    // the visible seat at 45°: a ball bounced short of it); the first carries the old footprint for the scatter passes.
    if(square)obstacles.push(withScatterFootprint({x,z,w,d},{dx:ox,dz:oz,w:2,d:.7}));
    else{const a=.7/(Math.abs(c)+Math.abs(s));for(const t of [-.75,-.25,.25,.75])obstacles.push(withScatterFootprint({x:x+t*c,z:z-t*s,w:a,d:a},t===-.75?{dx:ox+.75*c,dz:oz-.75*s,w:2,d:.7}:null));}
  }if(paceDue())yield;
  function planter(x:number,z:number){prop('planter',()=>seated(x,z,.8,()=>planterParts(x,z)));}
  function planterParts(x:number,z:number){
    assets.push({kind:'planter',x,z,w:1.6,d:1.6,visualW:1.9,visualD:1.9});
    box(1.6,.55,1.6,'#d2bc94',x,.3,z);
    if(broadleafTreesOn()){const b=broadleafBush(x,z,.95,{foot:-.45});put(b.leaves,b.paint??'#5b8c5c',x,1,z).userData.leafShade=b.shade;}// broadleafTrees.ts: 3 clumps, not one ball
    else put(new T.IcosahedronGeometry(.95,0),'#5b8c5c',x,1,z);
    obstacles.push({x,z,w:1.6,d:1.6});
  }if(paceDue())yield;
  function tree(x:number,z:number){prop('tree',()=>treeParts(x,z));}
  function treeParts(x:number,z:number,s=1,species?:'shade'|'tall'|'blossom'|'fruit'|'street'):number{let tris=80;
    /* ?shore=1: three whose low leaves hung over a pavement at the height of a face, a step back from it (tests/shore-clear-roads.cjs) */if(shore()){const at=(u:number,v:number)=>Math.abs(x+benchShift.dx-u)<.06&&Math.abs(z+benchShift.dz-v)<.06;/* a quarter is built elsewhere, then shifted */if(at(-9.6,-59)||at(-9.6,-95))x+=1;else if(at(175,70))x-=.6;}
    if(broadleafTreesOn()){// broadleafTrees.ts (Nov 26 2026): clumped canopy, one of 7 shapes, forked trunk; same pieces, same batches
      const t=broadleafTree(x,z,s,{trunkFoot:.2,trunkTop:.13,sides:7,context:'street',...(species?{species,count:'lawn'}:{})});tris=t.triangles;assets.push({kind:'tree',x,z,w:.45,d:.45,visualW:2*t.reach,visualD:2*t.reach,canopyHeight:t.top-.7});put(t.bark,'#9d805b',x,0,z);put(t.leaves,t.paint??TREE_GREENS[Math.floor(spotHash(x,z,11)*TREE_GREENS.length)],x,0,z).userData.leafShade=t.shade;}
    else{assets.push({kind:'tree',x,z,w:.45,d:.45,visualW:3.6,visualD:3.6,canopyHeight:4.4});cylinder(.18,2.4,'#9d805b',x,1.18,z);put(new T.IcosahedronGeometry(1.8,1),'#5b8c5c',x,3.3,z);}
    obstacles.push(trunkCollider(x,z,.18));return tris;
  }if(paceDue())yield;
  function table(x:number,z:number){prop('table',()=>anchored(x,z,()=>tableParts(x,z)));}
  function tableParts(x:number,z:number){
    assets.push({kind:'table',x,z,w:3.1,d:1.5});
    cylinder(.75,.12,'#a67d55',x,.85,z);cylinder(.08,.78,'#385a4e',x,.4,z);
    for(const dx of [-1.15,1.15]){const was=elevBuild.anchor;if(elevBuild.active)elevBuild.anchor=groundLift(x+dx,z);/* (?elev=1) each stool stands on its own ground: on a 9-13% pavement one stool's leg hung 11 cm in the air */box(.6,.12,.6,'#a67d55',x+dx,.5,z);box(.12,.5,.55,'#385a4e',x+dx,.25,z);elevBuild.anchor=was;}
    obstacles.push({x,z,w:3.1,d:1.5});
  }if(paceDue())yield;
  function districtSign(text:string,x:number,z:number){signFeet.push({x:x-3.3,z:z-SIGN_POST_SET},{x:x+3.3,z:z-SIGN_POST_SET});prop('sign',()=>seated(x,z,Math.min(4.2,text.length*.275),()=>districtSignParts(text,x,z),.3));}
  function districtSignParts(text:string,x:number,z:number){
    // Signs audit (Nov 25 2026, owner: "make sure the poles don't run up into the sign and cover the text"): the posts stand
    // SIGN_POST_SET behind the face (hidden by it from the readable side) and the same mesh and material, turned round (no new
    // texture or program), closes the back twice that far behind: the arch reads both ways, the posts sandwiched between faces.
    const face=sign(text,8,.9,x,2.5,z,'#477c6a'),back=face.clone();back.position.z=z-SIGN_POST_SET*2;back.rotation.y=Math.PI;town.add(back);
    box(8.2,1.02,SIGN_POST_SET*2-.03,'#9d805b',x,2.5,z-SIGN_POST_SET);// the board between the faces: from the side they were two sheets with air between them
    for(const dx of [-3.3,3.3]){cylinder(.06,2.4,'#9d805b',x+dx,1.2,z-SIGN_POST_SET);obstacles.push({x:x+dx,z:z-SIGN_POST_SET,w:.15,d:.15});}
  }if(paceDue())yield;
  function arcadeWalk(x:number,z:number,w:number){
    // A shaded colonnade, with walkable openings between stone piers.
    box(w,.35,2,'#eddfbb',x,3.3,z);
    for(let dx=-w/2+.3;dx<w/2;dx+=3){box(.4,3.2,.4,'#d2bc94',x+dx,1.6,z);obstacles.push({x:x+dx,z,w:.4,d:.4});}
  }if(paceDue())yield;
  // Palm Coast: low seaside houses, striped awnings, a promenade and concrete court.
  const coast:[number,number,number,number,number,string][]=[
    [-30,-26,11,11,6,'CAFÉ MARÉ'],[-30,-8,11,12,7,'PALM HOUSE'],[-30,13,11,12,5.5,'SURF & SOLE'],[-30,34,11,12,6.5,'COAST ROOMS'],
    [-3,-23,12,11,5.5,'BAKERY'],[14,-23,12,12,7,'RUA DO SOL'],[32,-23,12,12,6,'FISH MARKET'],[62,5,12,12,5.5,'COURTSIDE'],
    [-30,52.5,14,11,6.5,'PROMENADE CAFÉ']
  ];coast.forEach(([x,z,w,d,h,label],i)=>house(x,z,w,d,h+4,label,i));if(paceDue())yield;
  street(-16,13.75,102.5);street(48,13.75,102.5);street(21,65,68,false);
  // Oct 22 2026 path audit: the north strip stays inside the garage walls (x -3..25; at 38 m it ran out through both walls as two
  // stubs ending at a wall), and the promenade palms stand beside the 3 m walk (x -9), not in its middle (1 m either side).
  path(11,43,27.5,3);path(-6,15,3,64);if(paceDue())yield;
  for(const z of [-14,9,29,48]){if(paceDue())yield;palm(-9,z,6+(z%3)*.2);}
  for(const z of [-17.25,2.5,23.5,43.5]){if(paceDue())yield;palm(-37,z,6.5);}

  for(const [x,z] of [[-24,-.5],[-26,43]]){if(paceDue())yield;table(x,z);}if(paceDue())yield;

  // Futsal is a real rooftop street court above a parking garage.
  // Parent ground support uses exactly this deck/ramp/bridge geometry.
  box(28,.35,56,'#d2bc94',11,5.825,18);if(paceDue())yield;
  box(12,.25,5,'#d2bc94',28,5.875,-7.5);
  // Parking garage under the court (Nov 27 2026, owner: "should be a parking garage with cars"; lib/town/parkingGarage.ts): the
  // timber frame stays outside (posts, base and top beams); the blank panels and the mid rail are gone, so you see in over low
  // concrete parapets; the street-side posts frame the door at x 2.75..9.05 (GARAGE_ENTRANCE).
  for(const x of [-3,25]){if(paceDue())yield;
    for(const z of [-9,4,17,30,45]){if(paceDue())yield;box(.7,5.8,.7,'#d6b58a',x,2.9,z);}
    for(const y of [.3,5.5]){if(paceDue())yield;box(.45,.48,56,'#d6b58a',x,y,18);}
  }if(paceDue())yield;
  for(const z of [-10,46]){if(paceDue())yield;
    for(const x of z<0?[-2,5,12,19,24]:[-2.6,2.4,9.4,17,24.6]){if(paceDue())yield;box(.7,5.8,.7,'#d6b58a',x,2.9,z);}
    box(28,.48,.45,'#d6b58a',11,5.5,z);
    if(z<0)box(28,.48,.45,'#d6b58a',11,.3,z);else{box(5.75,.48,.45,'#d6b58a',-.125,.3,z);box(15.95,.48,.45,'#d6b58a',17.025,.3,z);}
  }if(paceDue())yield;
  sign('P',1.5,1.6,23,2,46.65,'#477c6a');
  {const g=buildParkingGarage({doc:document,textures,materials,nightSigns});town.add(g.root);
   surfaceAreas.push({kind:'garage',x:11,z:18,w:28,d:56});path(GARAGE_ENTRANCE.x,(46.2+GARAGE_ENTRANCE.apronTo)/2,GARAGE_ENTRANCE.w,GARAGE_ENTRANCE.apronTo-46.2);}
  // Continuous perimeter collisions are walls at ground level and guards on the roof; the street side is two walls and the
  // barrier arm across the door (see-in only: the deck above is the court, venues.ts parkingSurfaceHeight).
  for(const o of [{x:-3,z:18,w:.25,d:56},{x:25,z:20.5,w:.25,d:51},{x:11,z:-10,w:28,d:.25},{x:-.15,z:46,w:5.8,d:.25},{x:17.15,z:46,w:16.2,d:.25},{x:GARAGE_BARRIER.x,z:GARAGE_BARRIER.z,w:GARAGE_ENTRANCE.w,d:.3,door:true}]){if(paceDue())yield;obstacles.push(o);}if(paceDue())yield;
  function roofRail(x:number,z:number,length:number,vertical:boolean,y=6){
    box(vertical?.1:length,.08,vertical?length:.1,'#477c6a',x,y+1.05,z);
    for(let t=-length/2;t<=length/2;t+=3)box(.08,1.05,.08,'#477c6a',x+(vertical?0:t),y+.53,z+(vertical?t:0));
  }if(paceDue())yield;
  roofRail(-3,18,56,true);roofRail(25,20.5,51,true);roofRail(11,-10,28,false);roofRail(11,46,28,false);
  roofRail(29.5,-10,9,false);roofRail(26.5,-5,3,false);
  // The upper bridge right edge continues the ramp guard all the way to its north corner.
  roofRail(34.15,-7.5,5,true);obstacles.push({x:34.15,z:-7.5,w:.15,d:5.15});if(paceDue())yield;
  obstacles.push({x:29.5,z:-10,w:9,d:.15},{x:26.5,z:-5,w:3,d:.15});
  const ramp=box(6,.25,Math.hypot(50,6),'#d2bc94',31,3-.125*Math.cos(Math.atan(.12)),20-.125*Math.sin(Math.atan(.12)));ramp.rotation.x=Math.atan(.12);
  path(31,52,6,14); // Ramp foot at z45 meets the north sidewalk at z59.
  for(const x of [27.85,34.15]){if(paceDue())yield;
    line(new T.Vector3(x,1.05,45),new T.Vector3(x,7.05,-5),.05,'#477c6a');
    for(let z=-5;z<=45;z+=5){if(paceDue())yield;box(.08,1.05,.08,'#477c6a',x,(45-z)*.12+.53,z);}
    obstacles.push({x,z:20,w:.15,d:50});
  }if(paceDue())yield;
  // Roof furniture stays outside all field markings and safety runoff.
  for(const [x,z] of [[5,-7],[17,-7],[3,43]]){if(paceDue())yield;const n=town.children.length;bench(x,z,'auto',x===3?[1,43]:undefined);/* benches3: (1, 43) -> (3, 43): a floodlight mast stood 4 m in front */for(const child of town.children.slice(n)){if(paceDue())yield;child.position.y+=6;}}
  // Venue lettering belongs on the garage front, never across the roadside.
  box(20.4,1.65,.25,'#244d49',11,6.7,46.5);if(paceDue())yield;
  bothFaces(sign('PALM STREET FUTSAL',20,1.4,11,6.7,46.65,'#477c6a'),.3);

  const checkpoint=()=>({child:town.children.length,obstacle:obstacles.length,building:buildings.length,road:roads.length,asset:assets.length,surface:surfaceAreas.length});
  const shift=(start:ReturnType<typeof checkpoint>,dx:number,dz:number)=>{
    benchShift={dx:0,dz:0};
    for(const child of town.children.slice(start.child)){child.position.x+=dx;child.position.z+=dz;}
    for(const o of obstacles.slice(start.obstacle)){o.x+=dx;o.z+=dz;}
    for(const b of buildings.slice(start.building)){b.x+=dx;b.z+=dz;}
    for(const r of roads.slice(start.road)){r.x+=dx;r.z+=dz;}
    for(const a of assets.slice(start.asset)){a.x+=dx;a.z+=dz;}
    for(const a of surfaceAreas.slice(start.surface)){a.x+=dx;a.z+=dz;}
  };if(paceDue())yield;
  const oldStart=checkpoint();benchFrom=buildings.length;benchShift={dx:-24,dz:155};
  // Old Town: a dense quarter of taller stucco homes, arcades and intimate courtyards.
  const ox=24,oz=-65;
  const old:[number,number,number,number,number,string][]=[
    [-29,-200,10,13,10,'RUA 90'],[-29,-182,10,13,12,'CASA ROSA'],[-29,-163,10,13,9,'THE CORNER'],[-29,-145,10,13,7,'PARK CAFÉ'],
    [-1,-224,15,13,12,'PARK VISITOR CENTRE'],[16,-224,15,13,10,'MERCADO'],[34,-224,15,13,13,'RUA NOVA']
  ];old.forEach(([x,z,w,d,h,label],i)=>house(x+ox,z+oz,w,d,h,label,i+10));if(paceDue())yield;
  // The historic quarter's street ring follows its translated field bounds.
  street(-16+ox,-232.75,80.5);
  street(40,-273,64,false);
  path(35,-201,3,9);arcadeWalk(-5,-202,9);if(paceDue())yield;
  for(const [x,z] of [[-4,-201],[-6,-153]]){if(paceDue())yield;table(x,z);if(z!==-201)planter(x+3,z-2);}
  // Dec 6 2026 (benches job): both benches look north at the 7v7 now. The west one (x 21, world -3) moved to the other side of Wei's bench
  // (x 46, world 22): turned, it would have looked into the back of the ground's 8 m sign board 0.6 m away, and the gap by the goal is
  // taken by the gashapon and the vending machine.
  for(const x of [39,50]){if(paceDue())yield;bench(x,-201.5,'auto',x===50?[46,-201.5]:undefined);}/* benches3: the east one 4 m further east (world 26): at 22 the RAKE THE LEAVES job board (20.5, -49.5) and its compost bin stood in front */
  districtSign('COMMUNITY PARK',21,-202);

  // Trees and footways sit directly on the shared island lawn.
  for(const [x,z] of [[14.4,-214],[14.4,-230],[14.4,-250],[56,-246],[56,-222],[42,-202]]){if(paceDue())yield;tree(x,z);}if(paceDue())yield;
  for(const [x,z] of [[18,-200],[24,-197],[32,-196]]){if(paceDue())yield;path(x,z,8,3);}

  shift(oldStart,-24,155);
  // Westward extension completes the park's streets with real bunting anchors.
  // West Stadium (Nov 12 2026): CORNER DELI made way for Stadium Plaza (westPark.ts). Its scheme and shape are still drawn so every
  // later building keeps its deterministic paint and silhouette (as the Kit Shop's two old blocks do below).
  const skipForPlaza=(label:string)=>{if(pickScheme(label))pickShape(label,buildingRadius(label));};if(paceDue())yield;
  for(const [i,z] of [-109,-91,-73,-55].entries()){if(paceDue())yield;const label=['WEST END BOOKS','CASA DO SOL','MAKERS HOUSE','CORNER DELI'][i];if(label==='CORNER DELI'){skipForPlaza(label);continue;}house(-64,z,14,13,[10,11,9,8][i],label,i+44);}
  street(-45,-80.25,85.5);street(-30.5,-37.5,29,false);
  for(const z of [-73]){if(paceDue())yield;// the z -55 string hung from CORNER DELI (now Stadium Plaza)
    const from=-56.95,to=-34.05,height=6.5;
    const y=(t:number)=>height-Math.sin(t*Math.PI)*.75;
    for(let i=0;i<24;i++){if(paceDue())yield;const a=i/24,b=(i+1)/24;line(new T.Vector3(from+(to-from)*a,y(a),z),new T.Vector3(from+(to-from)*b,y(b),z),.022,'#9d805b').userData.clothAt=[CLOTH_PENNANT,0,(px:number)=>[0,pennantA(Math.sin(Math.PI*Math.max(0,Math.min(1,(px-from)/(to-from)))))]];}// comic look: the cord sways (clothWind.ts); unread in the shipped look
    for(const x of [from,to]){if(paceDue())yield;const hook=put(new T.SphereGeometry(.1,8,6),'#385a4e',x,height,z);hook.name='bunting-wall-anchor';}
    for(let i=1;i<15;i++){if(paceDue())yield;const t=i/15,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.35,0,0,.35,0,0,0,-.8,0],3));g.computeVertexNormals();const flag=put(g,i%2?'#d69b61':'#eddfbb',from+(to-from)*t,y(t),z);(flag.material as T.MeshStandardMaterial).side=T.DoubleSide;const top=flag.position.y;flag.userData.clothAt=[CLOTH_PENNANT,.288/* motion audit 2: .36 of its .8 m drop (the swing's radius; was .24) */,(px:number,py:number)=>[(top-py)/.8,pennantA(Math.sin(Math.PI*Math.max(0,Math.min(1,(px-from)/(to-from)))))]];}
  }if(paceDue())yield;

  const clubStart=checkpoint();benchFrom=buildings.length;benchShift={dx:-140,dz:125};
  // Club Grounds: garden homes, tree-lined residential streets and a local clubhouse.
  const cx=100,cz=-35;if(paceDue())yield;
  const club:[number,number,number,number,number,string][]=[
    [149,-228,13,13,7,'GARDEN HOUSE'],[149,-207,13,13,8,'CLUB COTTAGES'],[149,-193,13,13,6,'THE NURSERY'],
    [251,-228,13,13,7.5,'CEDAR HOUSE'],[251,-207,13,13,6.5,'LOCAL LIBRARY'],[251,-185,13,13,8,'GREEN TERRACE'],[251,-164,13,12,6,'CLUB KITCHEN'],
    [177,-267,15,13,7,'JUNIOR CLUB'],[199,-267,15,13,8,'CLUB GROUNDS'],[221,-267,15,13,7,'COMMUNITY HALL'],[240,-135,14,12,6.5,'THE GARDEN CAFÉ']
  ];club.forEach(([x,z,w,d,h,label],i)=>{
    // Kit Shop (Oct 12 2026): CLUB GROUNDS and COMMUNITY HALL became one flagship (lib/town/kitShopExterior.ts, built after the
    // shift below). Still draw their scheme and shape so every other building keeps its deterministic paint and silhouette.
    if(label==='CLUB GROUNDS'||label==='COMMUNITY HALL'){if(pickScheme(label))pickShape(label,buildingRadius(label));return;}
    house(x+cx,z+cz,w,d,h,label,i+22);
  });if(paceDue())yield;
  street(264,-235,98);street(336,-235,98);street(300,-284,72,false);street(300,-186,72,false);
  path(300,-193.5,3,13);
  yield;
  imgFree('cafe-school');wBeacon('w:cafe-school');if(paceDue())yield;
  // ---- snapshot mode (snap-load, Dec 1 2026, DOWNLOAD-ONLY-PLAN-DEC1.md P2b; `&pb_snap=1`, DEFAULT OFF; lib/town/snapLoad.ts) -------
  // The static region (end of step cafe-school .. the resume point w:batch-prep) is one nested generator (staticRegion: today's code,
  // byte for byte, run in place); snapshot mode runs snapRegion instead: no static builder, the island from the material table,
  // handles and leftovers, the LIVE parts from their constructors. Both return the names the code after the region reads.
  /** (also declared in staticRegion: read after the region) */type LampSite={x:number;z:number;ground:number;region?:'pier'|'north-beach'|'market'|'garden'|'coral-cay'|'east-pier';poolDepth?:number;poolWidth?:number;chunk?:string;/** comic look: a floodlit pitch's wash (poolWidth x poolDepth is the whole quad) */flood?:boolean};
  const ferryBlock=function*(){
  const ferry=new T.Group();ferry.name='southeast-ferry';town.add(ferry);if(paceDue())yield;
  // Nov 26 2026 (owner shot 149, `?vehicles=0` = the boxes below): ONE rounded, vertex-coloured body (ferryModel.ts) with a waterline
  // foam collar; same deck, colliders, gangway opening and name board. 16 box meshes -> 1 draw.
  const ferryRound=vehiclesOn();
  if(ferryRound){const fm=foamMaterial();materials.push(fm);const body=new T.Mesh(buildFerryGeometry(),fm);body.name='matchday-ferry-body';body.castShadow=body.receiveShadow=true;body.position.set(246,0,199);ferry.add(body);
   // the name board on the transom face, below the deck (it stood on the old box's stern at the same height); 5 cm proud of the
   // transom so the hull face sits behind the words (island-signs: a face 2 cm back is on the POST_GAP line)
   ferry.attach(sign('MATCHDAY FERRY',5.4,.6,246,.85,199+FERRY_SHAPE.transomZ+.05,'#294f43','#f4cc7c'));}
  else{
  box(8,1.6,17,'#477c6a',246,.5,199,ferry);box(8.3,.2,17.3,'#eddfbb',246,1.4,199,ferry);
  box(6,3,10,'#fff0cf',246,3,199,ferry);box(6.5,.22,10.5,'#bd7657',246,4.6,199,ferry);
  for(const z of [195.5,198,200.5,203]){if(paceDue())yield;for(const x of [242.95,249.05]){if(paceDue())yield;box(.06,1,1.6,'#365b56',x,3.3,z,ferry);}}
  box(5,1.1,.08,'#365b56',246,3.3,193.95,ferry);
  ferry.attach(sign('MATCHDAY FERRY',6,.6,246,2,207.56,'#294f43','#f4cc7c'));}if(paceDue())yield;
  for(const child of ferry.children){if(paceDue())yield;child.position.x-=246;child.position.z-=199;}
  ferry.position.set(246,0,199);
  // A broad gangway crosses the open dock rail and reaches the aft passenger deck.
  const ferryDeckSurface={...FERRY_DECK};walkSurfaces.push(ferryDeckSurface);if(paceDue())yield;
  const rampStart=FERRY_RAMP.x-FERRY_RAMP.w/2,rampEnd=FERRY_RAMP.x+FERRY_RAMP.w/2;
  const gangway=box(Math.hypot(FERRY_RAMP.w,1.5),.12,FERRY_RAMP.d,'#b98f62',FERRY_RAMP.x,.69,FERRY_RAMP.z);
  gangway.rotation.z=Math.atan2(1.5,FERRY_RAMP.w);gangway.userData.skipRoofObstacle=true;
  for(let i=0;i<40;i++){if(paceDue())yield;
    const x=rampStart+(i+.5)*FERRY_RAMP.w/40,height=(i+1)/40*1.5;
    const tread={x,z:FERRY_RAMP.z,w:FERRY_RAMP.w/40+.01,d:FERRY_RAMP.d,height,stepAccess:true};walkSurfaces.push(tread);obstacles.push(tread);
    const seam=box(.025,.012,FERRY_RAMP.d,'#91704d',x,height-.015,FERRY_RAMP.z);seam.rotation.z=gangway.rotation.z;
  }if(paceDue())yield;
  for(const z of [204,207.2]){if(paceDue())yield;
    line(new T.Vector3(rampStart,1.1,z),new T.Vector3(rampEnd,2.6,z),.045,'#eddfbb');
    for(let i=0;i<=20;i++){if(paceDue())yield;const x=rampStart+i/20*FERRY_RAMP.w,y=i/20*1.5;if(i%4===0)cylinder(.055,1.1,'#9d805b',x,y+.55,z);museumRails.push({x,z,w:.16,d:.16,floor:0,top:y+1.1});}
  }if(paceDue())yield;
  // Cabin and deck rails remain solid while the hull gently moves beneath them.
  // The cabin's collider matches its drawn 6 m walls (was 6.6: the deck strips beside it were too narrow to walk; ferryBoarding.ts).
  museumRails.push({...FERRY_CABIN});
  for(const {x,z,w,d} of FERRY_RAILS){if(paceDue())yield;
    if(!ferryRound)box(w,.07,d,'#eddfbb',x,2.55,z,ferry); // World placement is attached below. (Rounded: the rails with posts are in the body.)
    museumRails.push({x,z,w,d,floor:1.35,top:2.6});
  }if(paceDue())yield;
  // Newly added rails are converted to the ferry's local coordinates.
  for(const child of ferry.children){if(paceDue())yield;if(child.position.x>200){child.position.x-=246;child.position.z-=199;}}
  // Owner, Dec 27 2026: the green lock that floated over the ferry, its particles and its tap are gone ("keep the boat, remove the lock").
  let ferryTime=0;const ferrySwell={heave:0,pitch:0,roll:0};
  // its water ring (foam + lapping ripples round the hull, the ocean shader's slot 0): the hull's plan centre and half sizes
  if(ferryRound)setBoatRing(0,246,199+(FERRY_SHAPE.noseZ+FERRY_SHAPE.transomZ)/2,Math.PI/2,(FERRY_SHAPE.transomZ-FERRY_SHAPE.noseZ)/2,FERRY_SHAPE.hb*.96,1);if(paceDue())yield;
  function updateFerry(dt:number,reduced:boolean){
    if(reduced){ferryDeckSurface.height=1.5;ferry.position.set(246,0,199);ferry.rotation.set(0,0,0);return;}
    ferryTime+=Math.min(dt,.05);
    if(ferryRound){// Nov 26 2026: tied at the pier it rocks with the same long swell as the boats at sea (boatSwell.ts), much less;
      // a few cm of surge on its lines. Bow -z = yaw pi/2 in the swell's frame (bow = local +x there): pitch about x, roll about z here.
      swellPose(246,199,WATER_UNIFORMS.uWaterTime.value,Math.PI/2,SWELL_AMP.moored,ferrySwell);
      const bob=Math.sin(ferryTime*.85)*.02;
      ferry.position.set(246+Math.sin(ferryTime*.38)*.04,ferrySwell.heave+bob,199+Math.sin(ferryTime*.46)*.07);
      ferry.rotation.set(ferrySwell.pitch,Math.sin(ferryTime*.32)*.003,-ferrySwell.roll,'XYZ');
    }else{
    ferry.position.set(246+Math.sin(ferryTime*.38)*.12,Math.sin(ferryTime*.85)*.10,199+Math.sin(ferryTime*.46)*.22);
    ferry.rotation.set(Math.sin(ferryTime*.57)*.012,Math.sin(ferryTime*.32)*.008,Math.sin(ferryTime*.71)*.016);}
    ferryDeckSurface.height=1.5+ferry.position.y;
  }if(paceDue())yield;
  return {ferry,updateFerry};};
  const staticRegion=function*(){
  for(const x of [272,328]){if(paceDue())yield;for(const z of [-270,-250,-229,-207]){if(paceDue())yield;tree(x,z);}}
  // benches3 (Dec 6 2026): the four benches by the house fronts sat across the street from the 9v9 (27 m, houses and the road between):
  // they moved to the pitch's verges, 3.5-4 m from the touchline between the street trees, and watch it (Bisi, Lan west; Mbali east, clear
  // of the cone-setup job board at 185.5, -89); the planters stay by the houses. Pieter's (327, -176) stays by the Garden Café and looks
  // south-west down the lawn at the roofs across it (the pitch is 26 m off behind the road). `from` = the old spot (scatterFootprint.ts).
  const clubBenches:[number,number,number,number,BenchFace][]=[[249,-254,275.5,-254,'auto'],[351,-254,325,-254,'auto'],[248,-213.5,275.5,-213.5,'auto'],[350,-211,325,-222,'auto'],[327,-176,330,-176,'SW']];
  for(const [x,z,bx,bz,face] of clubBenches){if(paceDue())yield;planter(x,z);bench(bx,bz,face,[x+3,z]);}
  districtSign('CLUB GROUNDS',316,-192);

  shift(clubStart,-140,125);
  buildKitShopExterior({box,put,town,obstacles,rails:museumRails,buildings,surfaceAreas,textures,materials,nightSigns});comicWallsOf('KIT SHOP');
  // Garden Café's east patio: a clear central aisle connects four outdoor tables.
  const patio={kind:'cafe-patio',x:217,z:-45,w:20,d:14} as const,patioThickness=.035;
  box(patio.w,patioThickness,patio.d,'#d2bc94',patio.x,-patioThickness,patio.z);
  surfaceAreas.push(patio);if(paceDue())yield;
  for(const x of [213,221]){if(paceDue())yield;for(const z of [-48.5,-41.5]){if(paceDue())yield;
    table(x,z);
    for(const side of [-1,1]){if(paceDue())yield;box(.09,.55,.62,'#477c6a',x+side*1.43,.8,z);}
    if((x===213&&z===-48.5)||(x===221&&z===-41.5)){
      cylinder(.045,3.2,'#9d805b',x,1.6,z);
      put(new T.ConeGeometry(2.1,.6,8),x===213?'#d7ad62':'#739568',x,3.1,z);
    }
  }}if(paceDue())yield;
  for(const z of [-50,-40]){if(paceDue())yield;planter(226.5,z);}
  // A tiny tactics board invites football conversations after a match.
  box(.9,.025,.58,'#477c6a',221,.9275,-48.5);
  for(const z of [-48.75,-48.25]){if(paceDue())yield;box(.8,.01,.018,'#eddfbb',221,.946,z);}if(paceDue())yield;
  for(const x of [220.6,221,221.4]){if(paceDue())yield;box(.018,.01,.5,'#eddfbb',x,.946,-48.5);}
  // A framed, freestanding sign at the patio edge, with posts reaching the ground.
  prop('sign',()=>{box(6.2,.8,.14,'#9d805b',218,1.8,-38.3);
  for(const x of [215.3,220.7])cylinder(.075,2.15,'#9d805b',x,1.075,-38.3);
  bothFaces(sign('POST-MATCH TABLES',6,.65,218,1.8,-38.22,'#477c6a'),.16);});if(paceDue())yield;
  obstacles.push({x:218,z:-38.3,w:6.2,d:.3});
  const schoolStart=checkpoint();benchFrom=buildings.length;benchShift={dx:-230,dz:80};
  // Eleven Park: a formal high-school campus with bigger club buildings and supporter cafés.
  const ex=15,ez=80;if(paceDue())yield;
  const eleven:[number,number,number,number,number,string][]=[
    [287,-112,18,15,11,'ARTS WING'],[285,-81,18,15,13,'CLASSROOMS'],[285,-55,18,18,10,'DINING HALL'],
    [415,-110,18,17,12,'SCHOOL OFFICES'],[415,-84,18,17,10,'LIBRARY'],[415,-55,18,18,13,'STUDENT CENTRE'],[415,-13.5,18,40,18,'HALF-TIME CAFÉ'],
    [281,-8.25,28,50.5,10,'ROOFTOP KNOCKOUT']
  ];eleven.forEach(([x,z,w,d,h,label],i)=>house(x+ex,z+ez,w,d,h,label,label==='ROOFTOP KNOCKOUT'?44:i+34));if(paceDue())yield;
  // One school, five touching volumes: the central hall is the summit and both
  // teaching wings descend into planted roof terraces. No per-frame garden work.
  const schoolX=365,schoolZ=-67;
  function schoolRoofRail(x:number,z:number,length:number,vertical:boolean,roof:number){
    const w=vertical?.075:length,d=vertical?length:.075;
    for(const y of [.65,1.2])box(w,.065,d,'#477c6a',x,roof+y,z);
    const count=Math.ceil(length/1.5);
    for(let i=0;i<=count;i++){
      const offset=-length/2+i*length/count;
      box(.07,1.2,.07,'#477c6a',x+(vertical?0:offset),roof+.6,z+(vertical?offset:0));
    }
    museumRails.push({x:x-230,z:z+80,w,d,floor:roof-.1,top:roof+1.3});
  }if(paceDue())yield;
  const schoolVolumes=[{dx:0,w:24,h:17,name:'ISLAND HIGH SCHOOL'},
    {dx:-18,w:12,h:13,name:'HIGH SCHOOL WEST WING'},{dx:18,w:12,h:13,name:'HIGH SCHOOL EAST WING'},
    {dx:-30,w:12,h:9,name:'HIGH SCHOOL WEST GARDEN'},{dx:30,w:12,h:9,name:'HIGH SCHOOL EAST GARDEN'}];
  for(const {dx,w,h,name} of schoolVolumes){if(paceDue())yield;
    const x=schoolX+dx,d=20,roof=h+.23;
    // Comic look (Nov 28 2026): each of the five volumes wears the facade kit (comicFacadesDress.ts ISLAND_HIGH): walls, windows on
    // every face, cornice. The portal, signs, roof parapets, rails, gardens and stairs below are unchanged, as are record and collider.
    const hsDef=comicOn()&&facadesOn()?COMIC_FACADES.get(name):undefined;let hsKit=false;
    if(hsDef)try{placeComicFacade({put,lit,town,textures,materials,nightSigns},hsDef.def,hsDef.slot,{x,z:schoolZ,w,d,h,radius:0});hsKit=true;}catch(error){console.error('Comic facade failed to build: '+name,error);}
    if(!hsKit){box(w,h,d,'#d6b58a',x,h/2,schoolZ);
    box(w,.5,d+.12,'#b88472',x,.25,schoolZ);
    box(w+.18,.23,d+.3,'#eddfbb',x,h+.115,schoolZ);}
    buildings.push({x,z:schoolZ,w,d,height:roof,name});obstacles.push({x,z:schoolZ,w,d});
    // Deep green window bays, warm reveals and continuous floor bands tie all
    // five pieces together; the middle bay leaves room for the entrance portal.
    if(!hsKit)for(let y=2;y<h-1;y+=3.5){if(paceDue())yield;
      for(let col=0;col<w/3;col++){if(paceDue())yield;
        const xx=x-w/2+1.5+col*3;
        if(dx===0&&Math.abs(xx-schoolX)<4.6&&y<9)continue;
        for(const side of [-1,1]){if(paceDue())yield;
          const zz=schoolZ+side*(d/2+.04);
          box(2.05,2.1,.1,'#eddfbb',xx,y,zz);
          box(1.7,1.8,.13,'#365b56',xx,y,zz+side*.08);
          box(.09,1.8,.16,'#d2bc94',xx,y,zz+side*.16);
          box(2.2,.12,.4,'#eddfbb',xx,y-1.06,zz+side*.13);
        }
      }
      for(const side of [-1,1]){if(paceDue())yield;box(w,.16,.26,'#eddfbb',x,y+1.35,schoolZ+side*10.08);}
    }
    // Outer end walls carry the same window rhythm in the oblique island view.
    if(Math.abs(dx)===30&&!hsKit)for(const z of [-73,-67,-61]){if(paceDue())yield;for(const y of [2,5.5]){if(paceDue())yield;
      box(.12,2.1,2.05,'#eddfbb',x+Math.sign(dx)*6.05,y,z);
      box(.14,1.8,1.7,'#365b56',x+Math.sign(dx)*6.13,y,z);
    }}
    for(const side of [-1,1]){if(paceDue())yield;
      box(w,.75,.22,'#d2bc94',x,roof+.375,schoolZ+side*9.7);
      box(w+.08,.12,.34,'#eddfbb',x,roof+.8,schoolZ+side*9.7);
      schoolRoofRail(x,schoolZ+side*9.7,w,false,roof);
    }
    if(dx===0){
      for(const side of [-1,1]){if(paceDue())yield;for(const [z,length] of [[-73.975,5.45],[-63.025,11.45]]){if(paceDue())yield;schoolRoofRail(x+side*(w/2-.15),z,length,true,roof);}}
      continue;
    }
    const end=x+Math.sign(dx)*(w/2-.15);
    // An open section aligns with the landing from the next lower roof.
    for(const [z,length] of [[-74.1,5.2],[-61.9,9.2]]){if(paceDue())yield;
      box(.22,.75,length,'#d2bc94',end,roof+.375,z);
      box(.34,.12,length,'#eddfbb',end,roof+.8,z);
      museumRails.push({x:end-230,z:z+80,w:.25,d:length,floor:roof,top:roof+.9});
    }
    for(const [z,length] of [[-73.975,5.45],[-63.025,11.45]]){if(paceDue())yield;schoolRoofRail(end,z,length,true,roof);}
    // North gardens retain the stepped silhouette; the south and middle stay
    // open for unimpeded walking between successive stair flights.
    for(const z of [-73]){if(paceDue())yield;
      const bedX=x+Math.sign(dx)*1.6;
      box(5.6,.55,2.8,'#bd7657',bedX,roof+.275,z);
      box(5.2,.06,2.4,'#9d805b',bedX,roof+.58,z);
      for(const ox of [-1.8,0,1.8]){if(paceDue())yield;
        putClump(put,[1,.74,.95],-.56,bedX+ox,roof+1.15,z,()=>{const shrub=put(new T.IcosahedronGeometry(.95,0),ox===0?'#8baa69':'#477c6a',bedX+ox,roof+1.15,z);
        shrub.scale.set(1,.72,.85);return shrub;});
      }
    }
    // Short masonry piers articulate the terrace ends without rail grids.
    for(const z of [-76.65,-57.35]){if(paceDue())yield;box(.55,1.05,.55,'#eddfbb',end,roof+.525,z);}
  }if(paceDue())yield;
  // A tall civic entrance anchors the highest volume, with shaded double doors
  // and a football-learning motto readable from the school forecourt.
  box(10,9,.38,'#bd7657',schoolX,4.5,-56.8);
  box(8.5,7.8,.18,'#eddfbb',schoolX,4.1,-56.55);if(paceDue())yield;
  box(7.6,6.5,.16,'#365b56',schoolX,3.7,-56.39);
  for(const x of [schoolX-2.5,schoolX,schoolX+2.5]){if(paceDue())yield;box(.16,6.5,.18,'#d2bc94',x,3.7,-56.25);}
  box(7.6,.18,.13,'#d2bc94',schoolX,3.1,-56.275);// inflate pass 2 trim sweep: the transom sits behind the mullions' faces (was coplanar: z-fight)
  box(12,.45,3,'#eddfbb',schoolX,4.1,-55.5);if(paceDue())yield;
  sign('ISLAND HIGH SCHOOL',20,1.35,schoolX,10,-56.65,'#477c6a');// 12 cm out (was -56.77): the top window row's mullions stood 5 cm proud of it (signs audit, Nov 25 2026)
  sign('LEARN THE GAME · PLAY TOGETHER',13,.65,schoolX,8.35,-56.5,'#bd7657');
  // Six real flights connect ground → garden → wing → central roof on both
  // sides. Rise stays below the walking solver's .35 m step limit. Stair bodies
  // are registered as surfaces, never mistaken for rooftop props by the batch scan.
  function schoolStair(x:number,base:number,top:number,landingX:number,landingW:number){
    const count=Math.ceil((top-base)/.30),run=.5,start=-69,width=2.6;
    const tread=(xx:number,z:number,w:number,d:number,height:number,visualX=xx,visualW=w)=>{
      const m=box(visualW,height-base,d,'#d2bc94',visualX,base+(height-base)/2,z);m.userData.skipRoofObstacle=true;
      walkSurfaces.push({x:xx-230,z:z+80,w,d,height,stepAccess:true});obstacles.push({x:xx,z,w,d});return m;
    };
    // The receiving roof already draws the inner part of the landing. Stop
    // this mesh at its cornice edge so no two top faces occupy the same plane.
    // Keep continuous walk support across that join, including the overhang.
    const side=Math.sign(x-schoolX),outer=landingX+side*landingW/2;
    const receivingEdge=schoolX+side*(base===0?36:base<10?24:12),join=receivingEdge+side*.09;
    tread(landingX,-70,landingW,2,top,(outer+join)/2,Math.abs(outer-join));
    for(let i=0;i<count;i++){
      const height=top-(i+1)*(top-base)/count,z=start+(i+.5)*run;
      // Last tread is raised one rise: the top landing provides the final step.
      const y=height+(top-base)/count;
      shadeStair(tread(x,z,width,run,y),0,1,i);// lit nosing, shaded back and riser (stairShade.ts, owner 206)
      const lip=box(width,.025,.075,'#eddfbb',x,y+.015,z+run/2-.04);lip.userData.skipRoofObstacle=true;
      if(i%2===0)for(const side of [-1,1]){
        const post=box(.07,1.05,.07,'#477c6a',x+side*width/2,y+.525,z);post.userData.skipRoofObstacle=true;
      }
    }
    // Continuous narrow colliders keep descending walkers on the stairs.
    for(const side of [-1,1]){
      line(new T.Vector3(x+side*width/2,top+1.05,start),new T.Vector3(x+side*width/2,base+1.05,start+count*run),.045,'#477c6a');
      museumRails.push({x:x+side*width/2-230,z:start+count*run/2+80,w:.1,d:count*run,floor:base,top:top+1.2});
    }
    // Back guard and short exposed end of the landing; the roof-facing end is open.
    for(const edge of [{x:landingX,z:-71,w:landingW,d:.1},{x:outer,z:-70,w:.1,d:2}]){
      schoolRoofRail(edge.x,edge.z,Math.max(edge.w,edge.d),edge.d>edge.w,top);
    }
    // Polish Nov 14 2026 (QA): between the flight's roof-side rail and the receiving roof's end wall there is a slot (0.9 m by
    // the wing → garden stair, 1 m by the top flight). A kid stepping south off the landing, or west off the wing roof, dropped
    // 4 m into it. A rail closes the landing's south edge over the slot, and one closes the roof's end from the landing to where
    // that roof's own end rail starts (wing -66.5 = -61.9-9.2/2; the main roof's starts at -68.75, too short a gap to need one).
    const inner=x-side*width/2,roofEnd=receivingEdge-side*.15,slot=Math.abs(roofEnd-inner);
    if(slot>.4){
      schoolRoofRail((inner+roofEnd)/2,start,slot,false,top);
      const openTo=base<10?-66.5:-68.75;
      if(openTo-start>.3)schoolRoofRail(roofEnd,(start+openTo)/2,openTo-start,true,top);
    }
  }if(paceDue())yield;
  for(const side of [-1,1]){if(paceDue())yield;
    schoolStair(schoolX+side*37.5,0,9.23,schoolX+side*36.5,4.6);
    schoolStair(schoolX+side*26.2,9.23,13.23,schoolX+side*24.5,6);
    schoolStair(schoolX+side*14.2,13.23,17.23,schoolX+side*12.5,6);
  }if(paceDue())yield;
  // A two-level seaside cafe with open terraces for post-match conversations.
  // Coordinates here precede the campus shift below; keep the old north wall fixed.
  sign('HALF-TIME CAFÉ',9.5,1.5,430,6.8,86.62,'#294f43','#f4cc7c');
  sign('COFFEE, CLUBS & CONVERSATION',9.5,.7,430,5.25,86.64,'#477c6a','#fff0cf');if(paceDue())yield;
  sign('HALF-TIME CAFÉ',11.5,2.3,420.55,13.9,56.5,'#294f43','#f4cc7c',-Math.PI/2);
  for(const z of [51,61.3,71.7,82]){if(paceDue())yield;const h=z<66.5?17.5:8.5;box(.34,h,.6,'#eddfbb',420.85,h/2,z);}
  for(const [z,label] of [[54,'THE GAME'],[66.5,'CLUBS'],[79,'PLAYERS']] as [number,string][]){if(paceDue())yield;
    sign(label,6,1.5,420.8,4.1,z,'#bd7657','#fff0cf',-Math.PI/2);
  }if(paceDue())yield;
  // Large glazed double doors open visually onto the south terrace of the tall wing.
  box(6,4,.22,'#eddfbb',430,11.23,66.62);
  box(5.5,3.55,.12,'#244d49',430,11.155,66.79);
  for(const side of [-1,1]){if(paceDue())yield;
    box(2.5,3.25,.06,'#678f8d',430+side*1.33,11.155,66.88);
    box(.075,.75,.10,'#f4cc7c',430+side*.2,10.95,66.96);
  }if(paceDue())yield;
  box(.12,3.6,.08,'#eddfbb',430,11.18,66.94);
  sign('CAFE TERRACE',5.7,.6,430,13.65,66.88,'#294f43','#f4cc7c');
  // Follow the rounded terrace edge with a waist-high fence and real roof-level barriers.
  const terraceEdge:{x:number;z:number}[]=[{x:421.5,z:66.5},{x:421.5,z:82.5}];if(paceDue())yield;
  for(let i=1;i<=8;i++){if(paceDue())yield;const a=Math.PI-i*Math.PI/16;terraceEdge.push({x:425+Math.cos(a)*3.5,z:82.5+Math.sin(a)*3.5});}
  terraceEdge.push({x:435,z:86});
  for(let i=1;i<=8;i++){if(paceDue())yield;const a=Math.PI/2-i*Math.PI/16;terraceEdge.push({x:435+Math.cos(a)*3.5,z:82.5+Math.sin(a)*3.5});}
  terraceEdge.push({x:438.5,z:70},{x:438.5,z:67.5},{x:438.5,z:66.5},{x:433.1,z:66.5},{x:426.9,z:66.5},terraceEdge[0]);if(paceDue())yield;
  for(let i=1;i<terraceEdge.length;i++){if(paceDue())yield;
    const a=terraceEdge[i-1],b=terraceEdge[i];
    if((a.x===438.5&&a.z===70&&b.z===67.5)||(a.z===66.5&&a.x===433.1&&b.x===426.9))continue;
    const length=Math.hypot(b.x-a.x,b.z-a.z),count=Math.ceil(length/.8);
    for(const y of [9.62,10.48]){if(paceDue())yield;line(new T.Vector3(a.x,y,a.z),new T.Vector3(b.x,y,b.z),.045,'#477c6a');}
    for(let n=0;n<count;n++){if(paceDue())yield;const t=n/count;cylinder(.035,1.25,'#477c6a',a.x+(b.x-a.x)*t,9.855,a.z+(b.z-a.z)*t);}
    museumRails.push({x:(a.x+b.x)/2-230,z:(a.z+b.z)/2+80,w:Math.abs(b.x-a.x)+.12,d:Math.abs(b.z-a.z)+.12,floor:9.23,top:10.55});
  }if(paceDue())yield;
  // Southeast stair: a top landing connects through the fence opening, then descends south.
  function stairSurface(x:number,z:number,w:number,d:number,height:number){
    const mesh=box(w,height,d,'#d2bc94',x,height/2,z);mesh.userData.skipRoofObstacle=true;
    const surface={x:x-230,z:z+80,w,d,height,stepAccess:true};walkSurfaces.push(surface);
    obstacles.push({x,z,w,d});return mesh;
  }if(paceDue())yield;
  stairSurface(440.5,68.75,5,2.5,9.23);
  const stairCount=31,stairRun=.45,stairRise=9.23/stairCount;
  for(let i=0;i<stairCount;i++){if(paceDue())yield;
    const top=9.23-i*stairRise,z=70+(i+.5)*stairRun;
    shadeStair(stairSurface(441.5,z,3,stairRun,top),0,1,i);
    const nosing=box(3.02,.035,.09,'#eddfbb',441.5,top+.012,z+stairRun/2-.04);/* 1 cm proud of the step's sides, 5 mm of its riser: flush, they flickered */nosing.userData.skipRoofObstacle=true;
    for(const x of [440,443]){if(paceDue())yield;
      const post=cylinder(.035,1.1,'#477c6a',x,top+.55,z);post.userData.skipRoofObstacle=true;
      museumRails.push({x:x-230,z:z+80,w:.13,d:stairRun+.03,floor:Math.max(0,top-.5),top:top+1.15});
    }
  }if(paceDue())yield;
  for(const x of [440,443]){if(paceDue())yield;line(new T.Vector3(x,10.33,70),new T.Vector3(x,1.1,83.95),.045,'#477c6a');}
  for(const z of [67.5,70]){if(paceDue())yield;
    line(new T.Vector3(438.5,10.33,z),new T.Vector3(z===70?440:443,10.33,z),.045,'#477c6a');
    // Leave the south side open above the actual stair flight.
    museumRails.push({x:z===70?209.25:210.5,z:z+80,w:z===70?1.5:5,d:.12,floor:9.23,top:10.4});
  }if(paceDue())yield;
  // The top landing's east rail connects with the outside stair handrail.
  line(new T.Vector3(443,10.33,67.5),new T.Vector3(443,10.33,70),.045,'#477c6a');
  museumRails.push({x:213,z:148.75,w:.12,d:2.5,floor:9.23,top:10.4});
  // A second flight rises along the west side of the terrace onto the tall north roof.
  stairSurface(424.3,66.5,3,2,18.23);if(paceDue())yield;
  for(let i=0;i<stairCount;i++){if(paceDue())yield;
    const top=18.23-i*9/stairCount,z=67.5+(i+.5)*stairRun;
    shadeStair(stairSurface(424.3,z,3,stairRun,top),0,1,i);
    const nosing=box(3.02,.035,.09,'#eddfbb',424.3,top+.012,z+stairRun/2-.04);nosing.userData.skipRoofObstacle=true;
    for(const x of [422.8,425.8]){if(paceDue())yield;
      const post=cylinder(.035,1.1,'#477c6a',x,top+.55,z);post.userData.skipRoofObstacle=true;
      museumRails.push({x:x-230,z:z+80,w:.13,d:stairRun+.03,floor:top-.5,top:top+1.15});
    }
  }if(paceDue())yield;
  for(const x of [422.8,425.8]){if(paceDue())yield;for(const y of [18.62,19.48]){if(paceDue())yield;line(new T.Vector3(x,y,67.5),new T.Vector3(x,y-9,81.45),.045,'#477c6a');}}
  // Rounded safety railing on the upper roof, with an opening above the stair landing.
  const upperEdge:{x:number;z:number}[]=[];
  for(const [cx,cz,start] of [[435,62.5,0],[425,62.5,Math.PI/2],[425,50.5,Math.PI],[435,50.5,Math.PI*1.5]]){if(paceDue())yield;
    for(let i=0;i<=8;i++){if(paceDue())yield;const a=start+i*Math.PI/16;upperEdge.push({x:cx+Math.cos(a)*3.5,z:cz+Math.sin(a)*3.5});}
  }if(paceDue())yield;
  upperEdge.push(upperEdge[0]);
  // Split the rounded perimeter exactly at both stair sides, then join those
  // endpoints to the landing. Keep only the stair mouth open.
  for(let i=1;i<upperEdge.length;i++){if(paceDue())yield;
    const a=upperEdge[i-1],b=upperEdge[i];
    if(a.z<62.5||b.z<62.5)continue;
    const cuts=[422.8,425.8].filter(x=>x>Math.min(a.x,b.x)&&x<Math.max(a.x,b.x))
      .map(x=>({x,z:a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x)}))
      .sort((p,q)=>(p.x-q.x)*Math.sign(b.x-a.x));
    if(cuts.length){upperEdge.splice(i,0,...cuts);i+=cuts.length;}
  }if(paceDue())yield;
  for(const x of [422.8,425.8]){if(paceDue())yield;
    const edge=upperEdge.find(p=>p.x===x&&p.z>62.5)!;
    for(const y of [18.62,19.48]){if(paceDue())yield;line(new T.Vector3(x,y,edge.z),new T.Vector3(x,y,67.5),.045,'#477c6a');}
    const count=Math.ceil((67.5-edge.z)/.8);
    for(let n=0;n<=count;n++){if(paceDue())yield;cylinder(.035,1.25,'#477c6a',x,18.855,edge.z+(67.5-edge.z)*n/count);}
    museumRails.push({x:x-230,z:(edge.z+67.5)/2+80,w:.12,d:67.5-edge.z+.12,floor:18.23,top:19.55});
  }if(paceDue())yield;
  for(let i=1;i<upperEdge.length;i++){if(paceDue())yield;
    const a=upperEdge[i-1],b=upperEdge[i],mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
    if(mz>62.5&&mx>422.8&&mx<425.8)continue;
    const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.8));
    for(const y of [18.62,19.48]){if(paceDue())yield;line(new T.Vector3(a.x,y,a.z),new T.Vector3(b.x,y,b.z),.045,'#477c6a');}
    for(let n=0;n<count;n++){if(paceDue())yield;const t=n/count;cylinder(.035,1.25,'#477c6a',a.x+(b.x-a.x)*t,18.855,a.z+(b.z-a.z)*t);}
    museumRails.push({x:mx-230,z:mz+80,w:Math.abs(b.x-a.x)+.12,d:Math.abs(b.z-a.z)+.12,floor:18.23,top:19.55});
  }if(paceDue())yield;
  // Outdoor cafe furniture keeps the door, east landing and west stair route clear.
  function roofCafeTable(x:number,z:number,y:number,shade:boolean){prop('table',()=>roofCafeTableParts(x,z,y,shade));}
  function roofCafeTableParts(x:number,z:number,y:number,shade:boolean){
    cylinder(.08,.8,'#477c6a',x,y+.4,z);
    cylinder(1.05,.12,'#d2bc94',x,y+.86,z);
    for(const side of [-1,1]){
      box(.7,.12,.7,'#bd7657',x+side*1.6,y+.48,z);
      box(.12,.7,.7,'#477c6a',x+side*1.94,y+.81,z);
      for(const dx of [-.24,.24])for(const dz of [-.24,.24])cylinder(.035,.43,'#477c6a',x+side*1.6+dx,y+.215,z+dz);
    }
    cylinder(.15,.23,'#bd7657',x,y+1.03,z);
    put(new T.IcosahedronGeometry(.23,0),'#7a9e67',x,y+1.25,z);
    if(shade){
      cylinder(.045,2.9,'#9d805b',x,y+1.45,z);
      const canopy=put(new T.ConeGeometry(2.35,.65,8),'#739568',x,y+2.9,z);
      canopy.userData.skipRoofObstacle=false;
    }
  }if(paceDue())yield;
  function roofCafePlant(x:number,z:number,y:number){prop('planter',()=>roofCafePlantParts(x,z,y));}
  function roofCafePlantParts(x:number,z:number,y:number){
    assets.push({kind:'small-tree',x,z,w:.9,d:.9,visualW:1.5,visualD:1.5,baseY:y,canopyHeight:y+2.55});
    box(.9,.65,.9,'#bd7657',x,y+.325,z);
    cylinder(.06,1.4,'#9d805b',x,y+1,z);
    if(broadleafTreesOn()){const b=broadleafBush(x,z,.75);put(b.leaves,b.paint??'#477c6a',x,y+1.65,z).userData.leafShade=b.shade;}
    else put(new T.IcosahedronGeometry(.75,1),'#477c6a',x,y+1.65,z);
    put(new T.IcosahedronGeometry(.5,1),'#8baa69',x+.25,y+2.05,z);
  }if(paceDue())yield;
  for(const z of [73,79.5]){if(paceDue())yield;roofCafeTable(432,z,9.23,z===73);}
  for(const x of [426,434]){if(paceDue())yield;for(const z of [52,59.5]){if(paceDue())yield;roofCafeTable(x,z,18.23,z===52);}}
  for(const [x,z] of [[423,51],[437,51],[437,63],[429,64]]){if(paceDue())yield;roofCafePlant(x,z,18.23);}
  // A tabletop pitch invites friends to discuss passing routes over a drink.
  box(.9,.02,.58,'#477c6a',432,10.16,79.5);if(paceDue())yield;
  for(const x of [431.6,432,432.4]){if(paceDue())yield;box(.018,.012,.5,'#fff0cf',x,10.18,79.5);}
  for(const z of [79.25,79.75]){if(paceDue())yield;box(.8,.012,.018,'#fff0cf',432,10.18,z);}
  street(318,19.5,131);street(412,19.5,131);street(365,-46,94,false);street(365,85,94,false);
  path(365,78,4,13);path(365,76,42,3);if(paceDue())yield;
  path(439.5,85.75,7,3.9);// paths-junctions (Nov 27 2026): the south-east stair's foot (x 440..443, z 84) joins the walk at x 436
  for(const x of [325,405]){if(paceDue())yield;for(const z of [-34,-10,16,41,65]){if(paceDue())yield;if(x===405&&z===16)continue;tree(x,z);bench(x,z+4,'auto');}}
  // Signs audit (Nov 25 2026): over the gate path between the fences (was at x 390, 1 m behind the east gate pillar and fence,
  // which stood in front of its words).
  districtSign('ISLAND HIGH SCHOOL',365,78);if(paceDue())yield;

  // A continuous shaded frontage joins the terraces to the central entrance.
  path(365,-54.5,78.4,5);// paths-junctions (Nov 27 2026): 78.4 m (was 73): the two ground flights' feet (x 365 +-37.5) land on it, not 1 m short on the grass
  for(const side of [-1,1]){if(paceDue())yield;arcadeWalk(365+side*23,-55,26);}if(paceDue())yield;
  for(let row=0;row<3;row++){if(paceDue())yield;
    box(.9,.4+row*.4,18,'#d2bc94',402+row,(.4+row*.4)/2,10);
    for(let z=2;z<=18;z+=1){if(paceDue())yield;box(.7,.12,.7,'#477c6a',402+row,.5+row*.4,z);}
  }if(paceDue())yield;
  obstacles.push({x:403,z:10,w:3,d:18});
  for(const x of [339,391]){if(paceDue())yield;box(.45,2.8,.45,'#d2bc94',x,1.4,78);obstacles.push({x,z:78,w:.45,d:.45});}
  for(const x of [345,385]){if(paceDue())yield;
    prop('fence',()=>{box(10,.08,.12,'#477c6a',x,1.15,78);
    for(let dx=-5;dx<=5;dx+=1)box(.06,1.1,.06,'#477c6a',x+dx,.55,78);});
    obstacles.push({x,z:78,w:10,d:.15});
  }if(paceDue())yield;
  prop('fence',()=>{for(let z=48;z<55;z+=1.5){line(new T.Vector3(324.5,0,z),new T.Vector3(324.5,.75,z),.035,'#477c6a');line(new T.Vector3(324.5,.75,z),new T.Vector3(326,.75,z),.035,'#477c6a');line(new T.Vector3(326,.75,z),new T.Vector3(326,0,z),.035,'#477c6a');}});// kick audit: the bike rack ripples
  obstacles.push({x:325.25,z:51,w:1.5,d:7});
  shift(schoolStart,-230,80);
  // North-roof hangout: the stairs meet a clear east–west lane at z10 and the
  // entire south half remains open. Pergola beams never become a solid roof box.
  const schoolRoofY=17.23;if(paceDue())yield;
  const pergola={x:128.7,z:6.1,w:8.4,d:4.8};
  box(8.6,.045,5,'#c59b72',pergola.x,schoolRoofY+.025,pergola.z);
  for(const x of [124.5,132.9]){if(paceDue())yield;for(const z of [3.7,8.5]){if(paceDue())yield;
    const post=box(.16,2.8,.16,'#9d805b',x,schoolRoofY+1.4,z);post.userData.skipRoofObstacle=true;
    museumRails.push({x,z,w:.18,d:.18,floor:schoolRoofY,top:schoolRoofY+2.85});
  }}if(paceDue())yield;
  for(const z of [3.7,8.5]){if(paceDue())yield;const beam=box(8.8,.2,.2,'#9d805b',128.7,schoolRoofY+2.85,z);beam.userData.skipRoofObstacle=true;}
  for(let i=0;i<12;i++){if(paceDue())yield;
    const slat=box(.25,.12,5.2,i%3===0?'#eddfbb':'#d2bc94',124.65+i*.735,schoolRoofY+3,6.1);slat.userData.skipRoofObstacle=true;
  }if(paceDue())yield;
  // Cushions on low timber seats, two round tables and a small tabletop pitch.
  for(const [x,z,color] of [[126,4.65,'#bd7657'],[130.8,4.65,'#739568'],[125.6,7.2,'#678f8d'],[131.2,7.2,'#d69b61']] as [number,number,string][]){if(paceDue())yield;
    box(1.65,.18,1.15,'#9d805b',x,schoolRoofY+.13,z);
    box(1.55,.3,1.05,color,x,schoolRoofY+.37,z);
    const bolster=box(1.55,.36,.24,color,x,schoolRoofY+.65,z-.42);bolster.rotation.x=-.12;
  }if(paceDue())yield;
  for(const x of [127.6,129.7]){if(paceDue())yield;
    cylinder(.085,.73,'#477c6a',x,schoolRoofY+.365,6.15);
    cylinder(.66,.12,'#d2bc94',x,schoolRoofY+.79,6.15);
  }if(paceDue())yield;
  box(.72,.018,.42,'#477c6a',127.6,schoolRoofY+.86,6.15);
  for(const x of [127.27,127.6,127.93]){if(paceDue())yield;box(.014,.012,.36,'#fff0cf',x,schoolRoofY+.878,6.15);}
  for(const z of [5.97,6.33]){if(paceDue())yield;box(.66,.012,.014,'#fff0cf',127.6,schoolRoofY+.878,z);}
  // Small static bulbs reuse the same emissive material as existing street lamps.
  line(new T.Vector3(124.6,schoolRoofY+2.7,8.4),new T.Vector3(132.8,schoolRoofY+2.7,8.4),.018,'#477c6a');if(paceDue())yield;
  for(let i=0;i<8;i++){if(paceDue())yield;
    const bulb=put(new T.SphereGeometry(.09,6,4),'#ffe8ae',125+i*1.05,schoolRoofY+2.58,8.4);bulb.castShadow=false;bulb.userData.skipRoofObstacle=true;
  }
  // A painted-tile vending nook adds colour without changing the cabinet or its
  // unobstructed southern approach. The north plants and recycling stay out of it.
  box(7.6,.026,5.4,'#eddfbb',138.1,schoolRoofY+.018,6.3);if(paceDue())yield;
  for(let row=0;row<5;row++){if(paceDue())yield;for(let col=0;col<7;col++){if(paceDue())yield;if((row+col)%2===0)box(.9,.008,.9,(row+col)%4===0?'#678f8d':'#bd7657',135.1+col,schoolRoofY+.036,4.3+row);}}
  for(const [x,z] of [[135.4,4.4],[141,4.4]]){if(paceDue())yield;
    cylinder(.45,.65,'#bd7657',x,schoolRoofY+.325,z);
    putClump(put,[.68,.65,.68],-.37,x,schoolRoofY+1,z,()=>put(new T.IcosahedronGeometry(.65,0),'#477c6a',x,schoolRoofY+1,z));
  }if(paceDue())yield;
  for(const [x,color] of [[141,'#477c6a'],[142.05,'#678f8d']] as [number,string][]){if(paceDue())yield;
    box(.68,.95,.65,color,x,schoolRoofY+.475,8);
    box(.74,.12,.71,'#d2bc94',x,schoolRoofY+1,8);
    box(.35,.05,.2,'#365b56',x,schoolRoofY+1.065,8);
  }if(paceDue())yield;
  sign('SORT & RECYCLE',2.15,.35,141.52,schoolRoofY+.65,8.36,'#477c6a');
  const arenaRails:(Obstacle&{floor:number;top:number})[]=[],ar=KNOCKOUT_ROOF;
  // Rooftop turf in eight 5.5 m mown bands (pitchStripes.ts). Two palette shades of the old turf colour: both batch into the
  // same vertex-colour chunk draw as before, so the stripes add no draw call, material or shader.
  // Dec 30 2026 (owner: the fields feel flat): the bands get the pitches' soft fields in their corners, in as many triangles as the eight boxes had (mownPatch).
  if(pitchTurf()){const m=mownPatch(24,44,8,6,(x,z)=>turfTone(ar.x+x,ar.z+z,groundMottle));put(m.geometry,PITCH_GREEN,ar.x,ar.height+.0375,ar.z).userData.vertexTint=m.tint;}
  else{const light=shadeHex(PITCH_GREEN,STRIPE_LIGHT),dark=shadeHex(PITCH_GREEN,STRIPE_DARK);for(let i=0;i<8;i++){if(paceDue())yield;box(24,.035,5.5,i%2?light:dark,ar.x,ar.height+.02,ar.z-22+(i+.5)*5.5);}}if(paceDue())yield;
  for(const side of [-1,1]){if(paceDue())yield;box(.09,.04,44,'#f8edc9',ar.x+side*12,ar.height+.05,ar.z);box(24,.04,.09,'#f8edc9',ar.x,ar.height+.05,ar.z+side*22);}
  box(24,.04,.09,'#f8edc9',ar.x,ar.height+.05,ar.z);
  for(const side of [-1,1]){if(paceDue())yield;
   const x=ar.x+side*13,z=ar.z+side*24.25;
   arenaRails.push({x,z:ar.z,w:.2,d:48.5,floor:ar.height,top:ar.height+5},{x:side===1?68:ar.x,z,w:side===1?22:26,d:.2,floor:ar.height,top:ar.height+5});
   for(let h=0;h<=5;h+=.5){if(paceDue())yield;box(.035,.055,48.5,'#315b50',x,ar.height+h,ar.z);box(side===1?22:26,.035,.035,'#315b50',side===1?68:ar.x,ar.height+h,z);}
   for(let dz=-24.25;dz<=24.3;dz+=.5){if(paceDue())yield;box(.035,5,.035,'#315b50',x,ar.height+2.5,ar.z+dz);}
   for(let dx=side===1?-9:-13;dx<=13;dx+=.5){if(paceDue())yield;box(.035,5,.035,'#315b50',ar.x+dx,ar.height+2.5,z);}
  }if(paceDue())yield;
  // Arena inflatables (Nov 27 2026, owner shot 190: "these boxes are still not rounded inflatables?"): each cover block is a bouncy-castle
  // block: a fat puffed base (radii ~47% of its height), a white piped bumper tube round the waist seam, a domed sunny top pillow and a
  // darker turf footprint. Visual only: the game's solids are ARENA_BLOCKS rectangles (rooftopKnockout.ts), unchanged; same top height
  // (1.52 m); puffed pieces carry the pool-float bake (batched, 0 draws); low tier / Battery saver drop one rounding step (puffGeo).
  // `?soft=0` = the old two boxes.
  for(const b of ARENA_BLOCKS){if(paceDue())yield;const x=ar.x+b.x,z=ar.z+b.z,y=ar.height,low=softLow(),R=.72,body=puffGeo(b.w,1.5,b.d,{puff:2,openBottom:true,dome:.1,seg:2,maxR:[R,R,R]});
   if(!body){box(b.w,1.4,b.d,'#d4ab68',x,y+.7,z);box(b.w+.08,.12,b.d+.08,'#f0d291',x,y+1.46,z);continue;}
   // the base sits squashed into the turf (its lower curve under the deck), so the flank stands up and bulges like a pumped block
   const foot=puffGeo(b.w+.3,.02,b.d+.3,{puff:2,openBottom:true,dome:-1,seg:low?1:2,maxR:[R+.15,1,R+.15]});if(foot)put(foot,'#5a8552',x,y+.048,z);
   put(body,'#e5673a',x,y+.35,z);
   put(puffGeo(b.w-.06,.13,b.d-.06,{puff:2,openBottom:true,seg:2,maxR:[R-.03,1,R-.03]})!,'#fff3dc',x,y+1.02,z);
   put(puffGeo(b.w-.34,.42,b.d-.34,{puff:2,openBottom:true,dome:.14,seg:2,maxR:[R-.17,1,R-.17]})!,'#f7c64a',x,y+1.25,z);}if(paceDue())yield;
  const queueFloorMaterial=new T.MeshStandardMaterial({color:'#bb6266',roughness:.85,transparent:true,opacity:.28,depthWrite:false});materials.push(queueFloorMaterial);
  for(const q of ARENA_QUEUES){if(paceDue())yield;const floor=new T.Mesh(new T.PlaneGeometry(q.w,q.d),queueFloorMaterial);floor.rotation.x=-Math.PI/2;floor.position.set(ar.x+q.x,ar.height+.065,ar.z+q.z);floor.receiveShadow=true;town.add(floor);}
  // South stair runs parallel to the facade, rising west into the cage landing.
  for(let i=0;i<=40;i++){if(paceDue())yield;const height=i===0?ar.height:ar.height*(41-i)/41,x=i===0?55:57+(i-.5)*.4,z=i===0?178.2:179,w=i===0?4:.4,d=i===0?5.4:4;
    const mesh=box(w,height,d,'#d2bc94',x,height/2,z);mesh.userData.skipRoofObstacle=true;if(i>0)shadeStair(mesh,1,0,i);
    walkSurfaces.push({x,z,w,d,height,stepAccess:true});obstacles.push({x,z,w,d});
    if(i>0)for(const rz of KNOCKOUT_STAIR_RAILS){if(paceDue())yield;box(.07,1.15,.07,'#315b50',x,height+.575,rz);line(new T.Vector3(x-.2,height+1.15,rz),new T.Vector3(x+.2,height+1.15-ar.height/41,rz),.04,'#315b50');}
  }if(paceDue())yield;
  // paths-junctions (owner shot 181, Nov 27 2026: "fix this railing going through the wall"): the wall-side handrail stood at z 177, the
  // building's own south face, so its posts were half inside the facade and near the top it ran through the roof's coping. It now stands
  // on the treads 35 cm off the wall, and each handrail ends on a stouter capped newel post at the top tread (the landing's own guard takes
  // over) and at the foot. The foot lands on a path down to the beach walk (x 72.8..76.8, z 177..186.2).
  for(const rz of KNOCKOUT_STAIR_RAILS){if(paceDue())yield;for(const [nx,nh] of [[57.2,ar.height*40/41],[72.8,ar.height/41]]){if(paceDue())yield;box(.12,1.25,.12,'#315b50',nx,nh+.625,rz);box(.16,.06,.16,'#315b50',nx,nh+1.28,rz);}}if(paceDue())yield;
  path(74.8,181.6,4,9.2);
  // Continuous side barriers cannot activate around a rider halfway up a tread.
  for(const z of KNOCKOUT_STAIR_RAILS){if(paceDue())yield;arenaRails.push({x:65,z,w:16,d:.12,floor:0,top:ar.height+1.3});}
  // Guard the exposed top landing edges, leaving the north cage gate and east stairs open.
  for(const edge of [{x:53,z:178.2,w:.12,d:5.4},{x:55,z:180.9,w:4,d:.12}]){if(paceDue())yield;
    arenaRails.push({...edge,floor:ar.height-.3,top:ar.height+1.3});
    // Open guardrails retain fall protection without large green wall panels.
    box(edge.w, .07,edge.d,'#315b50',edge.x,ar.height+1.2,edge.z);
    const length=Math.max(edge.w,edge.d),vertical=edge.d>edge.w;
    for(let offset=-length/2;offset<=length/2+.01;offset+=length/Math.ceil(length/.8)){if(paceDue())yield;box(.07,1.2,.07,'#315b50',edge.x+(vertical?0:offset),ar.height+.6,edge.z+(vertical?offset:0));}
  }if(paceDue())yield;
  // Readable from the street, clear of the south stair and its upper landing.
  const knockoutSign=sign('ROOFTOP KNOCKOUT',22,1.5,ar.x+ar.w/2+.13,7.8,ar.z,'#294f43','#f4cc7c');knockoutSign.rotation.y=Math.PI/2;


  const hubStart=checkpoint();benchFrom=buildings.length;benchShift={dx:-105,dz:65};if(paceDue())yield;
  // Shared civic centre: the existing square and arcade, moved between all four cities.
  const sx=130,sz=-118;
  box(57,.045,33,'#c1b699',60+sx,.005,18+sz);tintGroundMesh(box(54,.045,30,'#eddfbb',60+sx,.035,18+sz),'path');
  for(let x=34;x<88;x+=3){if(paceDue())yield;box(.035,.008,30,'#d2bc94',x+sx,.062,18+sz);}if(paceDue())yield;
  for(let z=3;z<=33;z+=3){if(paceDue())yield;box(54,.008,.035,'#d2bc94',60+sx,.063,z+sz);}
  // Japanese convenience-store frontage: the market keeps its existing plot,
  // with a low flat canopy, wraparound stripe fascia and a glazed shopfront.
  {const x=46+sx,z=-5+sz,front=z+5;
   box(10,4.5,10,'#eee9d8',x,2.25,z);
   box(10.5,.22,10.6,'#d7ded7',x,4.61,z);
   const designed=landmarkFrontOn('KONBINI');// comic look: comicLandmarkFronts.ts draws the front's frames, awning and false front
   if(!designed)box(10.5,.12,1.7,'#fff1d3',x,3.45,front+.55);
   lit(box(10.5,.95,1.15,'#fff1d3',x,4.02,front+.35),.18);
   // Continuous stripes read around both corners as on a neighbourhood konbini, in our own "しま KONBINI" colours (coral,
   // yellow, teal, matching the interior) rather than any real chain's stripe livery (Sep 29 2026).
   // Nov 13 2026 (owner: the Konbini looks dark at night): the stripe band, fascia, windows, shelves and doors glow with the night
   // factor (machineNightGlow.ts: `lit` marks a piece; the windows and doors a warm interior white, the rest their own colour).
   // comic look: the colour rule (one accent): the stripes in the shop's teal, its light step and white
   for(const [y,h,c] of (designed?[[4.31,.13,'#2f6f70'],[4.15,.10,'#fdfaf0'],[3.96,.2,'#3f8f8a']]:[[4.31,.13,'#e8745f'],[4.15,.10,'#f2c14e'],[3.96,.2,'#2f8f8a']]) as readonly (readonly [number,number,string])[]){if(paceDue())yield;
    lit(box(10.54,h,.06,c,x,y,front+.96),.5);
    for(const side of [-1,1]){if(paceDue())yield;lit(box(.06,h,10.6,c,x+side*5.26,y,z+.25),.4);}
   }
   (sign('KONBINI',3.15,.68,x-.3,4.08,front+1.01,'#fff7e5','#2f8f8a').material as T.Material).userData.nightGlow=1.25;// glows brighter than the street signs
   // Window backing, bright shelves, aluminium frames and two sliding doors.
   lit(box(9.4,2.7,.08,'#284e50',x,1.9,front+.04),.45,true);
   for(const wx of [x-3.5,x+2.8]){if(paceDue())yield;
    lit(box(2.5,2.2,.07,'#759f98',wx,1.8,front+.09),.62,true);
    for(const y of [.9,1.55,2.2]){if(paceDue())yield;
     lit(box(2.35,.08,.13,'#eee9d8',wx,y,front+.17),.5);
     for(let i=0;i<5;i++){if(paceDue())yield;lit(box(.25,.31,.08,['#f3d88e','#d78563','#b4ceab'][i%3],wx-1+i*.48,y+.20,front+.14),.55);}
    }
    box(.04,2.3,.06,'#dde6db',wx,1.8,front+.2);
   }
   const door=x-.55;
   for(const side of [-1,1]){if(paceDue())yield;
    lit(box(.86,2.6,.08,'#87b1ad',door+side*.46,1.55,front+.22),.5,true);
    box(.035,2.65,.06,'#e8e7d5',door+side*.92,1.55,front+.28);
    box(.86,.13,.04,'#fff1d3',door+side*.46,1.52,front+.28);
    box(.045,.5,.08,'#244d49',door+side*.12,1.4,front+.3);
   }
   box(.04,2.65,.06,'#e8e7d5',door,1.55,front+.28);
   box(2, .06,.1,'#e8e7d5',door,2.9,front+.28);
   box(2.15,.07,.75,'#879b92',door,.04,front+.35);
   for(const side of [-1,1]){if(paceDue())yield;box(.18,3.2,.22,'#eee9d8',x+side*4.83,1.65,front+.14);}
   sign('MATCH DAY',1.6,.55,x-3.5,2.65,front+.26,'#fff1d3','#247957');// 3 cm proud of the window's centre mullion (was flush: signs audit, Nov 25 2026)
   box(1.8,.65,1.3,'#bac5bc',x+2.6,4.98,z-2);
   for(let i=0;i<5;i++){if(paceDue())yield;box(1.3,.025,.05,'#536b65',x+2.6,5.32,z-2.4+i*.18);}
   buildings.push({x,z,w:10,d:10,height:4.72,name:'KONBINI'});comicWallsFor('KONBINI',x,z,10,10,4.49);
   obstacles.push({x,z,w:10,d:10});
  }if(paceDue())yield;
  house(78+sx,-6+sz,14,12,6.2,'ARCADE',1);
  // Roof neon: static glass tubes on a dark board. One vertex-coloured unlit
  // tube mesh + one additive halo plane, drawn once; no lights, no loop.
  for(const dx of [-3,3]){if(paceDue())yield;box(.16,2,.18,'#385a4e',78+sx+dx,7.2,-.2+sz);}if(paceDue())yield;
  box(8.3,1.95,.34,'#1c2530',78+sx,8.3,.1+sz);box(8.6,.12,.42,'#385a4e',78+sx,9.3,.1+sz);box(8.6,.12,.42,'#385a4e',78+sx,7.3,.1+sz);
  const neon=buildArcadeNeon();arcadeNeonGlow=neon.glow;arcadeNeonGlass=neon.glass;arcadeNeonRanges=neon.ranges;neon.tubes.position.set(78+sx,8.3,.36+sz);neon.backing.position.set(78+sx,8.3,.3+sz);neon.halo.position.set(78+sx,8.3,.28+sz);
  town.add(neon.backing,neon.halo,neon.tubes);
  box(4.1,3.35,.22,'#eddfbb',78+sx,1.72,.25+sz);box(3.4,2.94,.08,'#274c48',78+sx,1.5,.39+sz);box(.1,2.9,.1,'#d7c49e',78+sx,1.5,.47+sz);if(paceDue())yield;
  for(const dx of [-.3,.3]){if(paceDue())yield;box(.07,.48,.1,'#f8d9a2',78+sx+dx,1.35,.56+sz);}
  if(!(comicOn()&&facadesOn()&&COMIC_FACADES.has('ARCADE')))for(const side of [-1,1]){if(paceDue())yield;for(const [dx,dy] of [[0,0],[-1,0],[1,0],[0,1],[0,-1]]){if(paceDue())yield;box(.34,.34,.09,'#d69b61',78+sx+side*5.7+dx*.35,2.9+dy*.35,.4+sz);}}
  // Keep the square’s southern landing/runout lane clear; move its corner planter north-east.
  for(const [x,z] of [[165,-109],[215,-109],[165,-89],[218,-95]]){if(paceDue())yield;planter(x,z);}if(paceDue())yield;
  // (213,-104) lands at (108,-39) after the hub shift: at (108,-35) the table sat in the middle of the 4 m plaza walk path(112,-35).
  for(const [x,z] of [[177,-96],[213,-104],[212,-92]]){if(paceDue())yield;if(x===177&&comicOn())continue;/* owner, Nov 28 2026: in the comic look the table by the kiosk (72,-31 after the hub shift) read as a stray canopy: "not needed" */table(x,z);}
  for(const x of [181,210]){if(paceDue())yield;bench(x,-90,{toward:BENCH_SQUARE});}
  // play-snags (Dec 7 2026, tests/obstacle-pockets.cjs): Kwame's bench, turned to the square on Dec 6, left a 0.34 m slot between its
  // south end and the table (212,-92): narrower than a walker, a notch to wedge in. A small box closes it (the scatter passes ignore it).
  obstacles.push(withScatterFootprint({x:210.42,z:-91.075,w:.44,d:.45},null));


  shift(hubStart,-105,65);if(paceDue())yield;
  // Pocket futsal court fills the entire gap: Konbini ends at x76,
  // the arcade begins at x96. A central gate opens straight onto the square.
  {
   const cx=86,cz=-59;
   surfaceAreas.push({kind:'court',x:cx,z:cz,w:20,d:12});
   box(20,.10,12,'#477c6a',cx,0,cz);
   box(16,.012,9,'#648c72',cx,.057,cz);
   for(const z of [-63.5,-54.5]){if(paceDue())yield;box(16,.014,.075,'#fff1d3',cx,.069,z);}
   for(const x of [78,94,86]){if(paceDue())yield;box(.075,.014,9,'#fff1d3',x,.069,cz);}
   const circle=put(new T.RingGeometry(1.5,1.57,48),'#fff1d3',cx,.079,cz);circle.rotation.x=-Math.PI/2;circle.castShadow=false;
   cylinder(.09,.018,'#fff1d3',cx,.075,cz);
   // Wire cage with robust posts, fine mesh and a 2.4 m front entrance.
   const fence=(x:number,z:number,length:number,vertical=false)=>{
    const w=vertical?.12:length,d=vertical?length:.12;
    obstacles.push({x,z,w,d});arenaRails.push({x,z,w,d,floor:0,top:3.6});
    for(const y of [.16,3.6])box(vertical?.07:length,.07,vertical?length:.07,'#315b50',x,y,z);
    const count=Math.ceil(length/2.5);
    const sk=groundingOn()?UPRIGHT_SINK.fence:0;/* Leftovers A: posts run on under the paving */
    for(let i=0;i<=count;i++){const px=x+(vertical?0:-length/2+i*length/count),pz=z+(vertical?-length/2+i*length/count:0);box(.09,3.6+sk,.09,'#315b50',px,1.8-sk/2,pz);}
    if(sk)registerUpright({what:'fence',x,z,r:.06,sink:sk,run:{hw:vertical?.06:length/2,hd:vertical?length/2:.06}});
    for(let t=-length/2;t<=length/2;t+=.4)box(.018,3.5,.018,'#536b65',x+(vertical?0:t),1.82,z+(vertical?t:0)).castShadow=false;
    for(let y=.4;y<3.6;y+=.4)box(vertical?.018:length,.018,vertical?length:.018,'#536b65',x,y,z).castShadow=false;
   };
   fence(76,cz,12,true);fence(96,cz,12,true);fence(cx,-65,20);
   fence(80.4,-53,8.8);fence(91.6,-53,8.8);
   // Recessed mini goals at both ends, with shallow nets and penalty boxes.
   for(const side of [-1,1]){if(paceDue())yield;
    const gx=cx+side*8,back=gx+side*1.3,wall=cx+side*10;
    // Solid side nets and back (filled to the cage wall so nothing slips behind); the mouth stays open for the ball.
    for(const o of [{x:(gx+back)/2,z:cz-1.6,w:1.4,d:.12},{x:(gx+back)/2,z:cz+1.6,w:1.4,d:.12},{x:(back+wall)/2,z:cz,w:Math.abs(wall-back)+.1,d:3.32}]){if(paceDue())yield;obstacles.push(o);arenaRails.push({...o,floor:0,top:2.1});}
    for(const z of [cz-1.6,cz+1.6]){if(paceDue())yield;
     if(puffLevel()>0){// inflate pass 2 (goal frame joints): round posts, bars and a knuckle at each corner, no box ends crossing
      put(new T.CylinderGeometry(.055,.055,2.04,8,1,true),'#fff1d3',gx,1.05,z);put(puffBall(.075),'#fff1d3',gx,2.07,z);
      for(const y of [2.07,.12]){if(paceDue())yield;const g=new T.CylinderGeometry(.038,.038,1.3,6,1,true);g.rotateZ(Math.PI/2);put(g,'#fff1d3',(gx+back)/2,y,z);}continue;}
     box(.10,2,.10,'#fff1d3',gx,1.07,z);
     box(1.3,.07,.07,'#fff1d3',(gx+back)/2,2.07,z);
     box(1.3,.07,.07,'#fff1d3',(gx+back)/2,.12,z);
    }
    if(puffLevel()>0){const g=new T.CylinderGeometry(.055,.055,3.2,8,1,true);g.rotateX(Math.PI/2);put(g,'#fff1d3',gx,2.07,cz);}
    else box(.10,.10,3.3,'#fff1d3',gx,2.07,cz);
    for(let y=.15;y<=2.08;y+=.25){if(paceDue())yield;box(.022,.022,3.2,'#c3d1b9',back,y,cz).castShadow=false;}
    for(let z=cz-1.6;z<=cz+1.61;z+=.25){if(paceDue())yield;box(.022,2,.022,'#c3d1b9',back,1.07,z).castShadow=false;box(1.3,.022,.022,'#c3d1b9',(gx+back)/2,2.07,z).castShadow=false;}
    // Side nets (owner Nov 25: open side frames): cords on both sides, same batch as the back net.
    for(const z of [cz-1.6,cz+1.6]){if(paceDue())yield;for(let y=.15;y<2.05;y+=.25){if(paceDue())yield;box(1.3,.022,.022,'#c3d1b9',(gx+back)/2,y,z).castShadow=false;}
     for(let f=.26;f<1.3;f+=.26){if(paceDue())yield;box(.022,2,.022,'#c3d1b9',gx+(back-gx)/1.3*f,1.07,z).castShadow=false;}}
    for(const z of [cz-2.5,cz+2.5]){if(paceDue())yield;box(2.5,.014,.07,'#fff1d3',gx-side*1.25,.069,z);}
    box(.07,.014,5,'#fff1d3',gx-side*2.5,.069,cz);
   }
  }if(paceDue())yield;
  // Small konbini parking court west of the market. Open south entrance and
  // pedestrian strip connect to the square; all details join static batches.
  {const x=59.5,z=-58.75;
   // End at the storefront path; leave the existing grass and paths exposed below.
   surfaceAreas.push({kind:'path',x,z,w:11,d:13.5});
   box(11,.10,13.5,'#65716e',x,0,z);
   // Pale raised edging on the back and outside, leaving the drive mouth open.
   box(11,.16,.22,'#d2bc94',x,.05,-65.5);
   box(.22,.16,13.5,'#d2bc94',54,.05,z);
   box(1.05,.12,13.5,'#eddfbb',64.48,.01,z);
   for(let i=0;i<=3;i++){if(paceDue())yield;box(.09,.014,5.4,'#fff1d3',54.55+i*3.05,.062,-61.7);}
   box(9.15,.014,.09,'#fff1d3',59.125,.062,-64.4);
   for(let i=0;i<3;i++){if(paceDue())yield;
    const bx=56.075+i*3.05;
    box(1.75,.18,.32,'#d2bc94',bx,.13,-63.55);
    for(const dx of [-.58,.58]){if(paceDue())yield;box(.19,.018,.34,'#fff1d3',bx+dx,.229,-63.55);}
    obstacles.push({x:bx,z:-63.55,w:1.75,d:.32});
   }
   // Painted pedestrian crossing from the bays to the storefront walkway.
   for(let i=0;i<6;i++){if(paceDue())yield;box(.32,.012,1.3,'#fff1d3',61.55+i*.55,.063,-54.2);}
  }if(paceDue())yield;
  // Continuous paved frontage, with open approaches to all three storefronts.
  surfaceAreas.push({kind:'path',x:88,z:-49,w:48,d:6});
  tintGroundMesh(box(48,.12,6,'#eddfbb',88,0,-49),'path');
  box(48,.15,.22,'#d2bc94',88,.025,-46);
  yield;
  imgFree('streets-coast');wBeacon('w:streets-coast');if(paceDue())yield;
  for(let x=64;x<=112;x+=2){if(paceDue())yield;box(.025,.008,5.7,'#d2bc94',x,.065,-49);}
  for(const z of [-50,-48]){if(paceDue())yield;box(48,.008,.025,'#d2bc94',88,.065,z);}
  for(const x of [67,75,94,111]){if(paceDue())yield;
    assets.push({kind:'planter',x,z:-46.8,w:2.4,d:1.1,visualW:2.6,visualD:1.3});
    prop('planter',()=>{box(2.4,.52,1.1,'#bd7657',x,.22,-46.8);/* down into the paving (it ended 6 cm over it, rolled under) */box(2.1,.08,.85,'#6b6049',x,.5,-46.8);
    if(broadleafTreesOn()){const b=broadleafBush(x,-46.8,1,{soft:true,low:depthLowTier(),lobes:PLANTER_LOBES,foot:-.32});put(b.leaves,b.paint??'#6a9662',x,.83,-46.8).userData.leafShade=b.shade;}// Leftovers B: one soft 3-clump shrub row
    else for(const dx of [-.7,0,.7]){const shrub=put(new T.IcosahedronGeometry(.6,1),dx===0?'#7a9e67':'#5b895e',x+dx,.83,-46.8);shrub.scale.y=.8;}
    for(const dx of [-.5,.45])put(new T.IcosahedronGeometry(.13,0),'#f4cc7c',x+dx,1.2,-46.7);});
    obstacles.push({x,z:-46.8,w:2.4,d:1.1});
  }if(paceDue())yield;
  bench(71,-46.8,{toward:BENCH_SQUARE})/* benches3: looks at the square again (as live; 'auto' turned it to the court through the Konbini front and its machines 4 m away) */;planter(63,-49);planter(114,-49);


  // Tall bushes frame the west/high end of the landing ramp; the jump clears their tops.
  for(const [i,z] of [-21.65,-20.3,-18.95].entries()){if(paceDue())yield;
    const x=55.05;
    assets.push({kind:'ramp-bush',x,z,w:1.2,d:1.25,visualW:1.5,visualD:1.4});
    prop('bush',()=>{if(broadleafTreesOn()){const b=broadleafBush(x,z,.7,{soft:true,low:depthLowTier(),lobes:RAMP_BUSH_LOBES,stretch:[.85,1.9,.95],foot:-1.6});put(b.leaves,b.paint??i%2?'#7a9e67':'#5b895e',x,1.55,z).userData.leafShade=b.shade;return;}// Leftovers B: soft clumps
      for(const [dx,dy,r] of [[-.15,1.45,.65],[.15,1.65,.7]]){
      const shrub=put(new T.IcosahedronGeometry(r,1),i%2?'#7a9e67':'#5b895e',x+dx,dy,z);
      shrub.scale.set(.85,1.9,.95);
    }});
    obstacles.push({x,z,w:1.2,d:1.25});
  }if(paceDue())yield;

  // The original island's compact promenade grid now serves all four settings.
  // Adjacent districts share streets instead of carrying duplicate road rings.
  street(48,-65,106,true,true);street(124,-46,68,true,true);if(paceDue())yield;
  street(86,-80,76,false,true);street(86,-12,76,false,true);
  street(16,-37.5,64,false);street(88,11,46,true,true);
  street(71.5,65,33,false);
  path(60,-35,24,4);path(112,-35,16,4);path(95,-17,4,10);if(paceDue())yield;
  // Everyday shared spaces fill the short walk from the arcade to the school.
  // Buildings already face these streets; no additional generic houses are needed.
  box(16,.018,18,'#7a9e67',69,-.065,23);path(69,23,13,15);
  for(const [x,z] of [[74,15],[72,29]]){if(paceDue())yield;tree(x,z);}if(paceDue())yield;
  table(68,23);bench(68,33,'N');planter(75,34);
  // A small shuttle shelter and cycle stop sit on the pedestrian side of the avenue.
  path(72,-24,11,7);bench(62,-28,{toward:BENCH_SQUARE});planter(78,-29);
  // Kick audit (Nov 13 2026): the shelter and its sign shiver as one ('post') when a ball hits a post.
  prop('post',()=>{box(7,.18,3,'#d2bc94',72,3,-27);
  for(const x of [69,75])box(.15,3,.15,'#9d805b',x,1.5,-27);
  // on a board that hangs from the roof slab (it hung in the air 13 cm under it)
  box(5.2,.85,.12,'#9d805b',72,2.53,-26.89);bothFaces(sign('ISLAND SHUTTLE',5,.65,72,2.48,-26.82,'#477c6a'),.14);});if(paceDue())yield;
  for(const x of [69,75]){if(paceDue())yield;obstacles.push({x,z:-27,w:.2,d:.2});}
  for(const [x,z] of [[64,-70],[114,-87],[138,-47],[211,-45]]){if(paceDue())yield;
    treePit(x,z,4,5);tree(x,z);
  }if(paceDue())yield;
  // Palm Coast beach opens south of the garage; static shoreline costs no animation.

  path(11,79,5,22);path(PALM_COAST_PROMENADE.x,PALM_COAST_PROMENADE.z,PALM_COAST_PROMENADE.w,PALM_COAST_PROMENADE.d);path(53,79.5,4,17);
  // The coast's edge is the sand ribbon's own rounded slope into the sea (fields.ts); the old row of 160 pale cylinders here
  // read as a segmented pipe with gaps at every joint (Oct 12 2026).
  for(const [x,z] of [[-29,80],[-12,94],[35,96],[51,119],[51,138]]){if(paceDue())yield;palm(x,z,5.5);}if(paceDue())yield;
  const lPad=(w:number,h:number,len:number,c:string,x:number,y:number,z:number):T.Mesh[]=>{const L=loungerPad(w,h,len,y);if(!L)return [box(w,h,len,c,x,y,z)];const sh=!(h<=.2&&y<.2),bm=put(L.base.g,LOUNGER_WOOD,x,L.base.y,z),cm=put(L.cushion.g,c,x,L.cushion.y,z);bm.castShadow=true;cm.castShadow=sh;/* batch keys as before: the base joins the umbrella pole's batch, the cushion the old pad's */return [bm,cm];},
   lBack=(w:number,h:number,len:number,c:string,x:number,y:number,z:number)=>{const g=loungerBackGeo(w,h,len);return g?put(g,c,x,y,z):box(w,h,len,c,x,y,z);},
   lTowel=(w:number,d:number,c:string,x:number,z:number)=>{const t=towelGeo(w,d);if(!t)return box(w,.015,d,c,x,.008,z);const m=put(t.g,c,x,t.y,z);m.castShadow=false;return m;};// Rail + beach props (owner 185): puffy cushions on rounded bases, padded backrests, puffy mats
  for(const {x,z} of PALM_COAST_UMBRELLAS){if(paceDue())yield;
    cylinder(.045,2.5+FOOT_DEEP,'#9d805b',x,1.25-FOOT_DEEP/2,z);/* the pole goes as deep as the beds: its shadow starts at its foot (loungerGeo.ts) */
    const umbrella=put(new T.ConeGeometry(2,.65,8),'#bd7657',x,2.6,z);umbrella.castShadow=true;
    const L=PALM_LOUNGER,mat=lPad(.85,L.padH,L.padLen,'#eddfbb',x+L.dx,L.padY,z+L.padDz);obstacles.push({x:x+L.dx,z:z+L.padDz,w:.85,d:L.padLen});
    // Nov 13 2026: a backrest makes the mat a lounger (Tama sunbathes on the middle one, lib/town/beachLoungers.ts).
    const bk=loungerBack(z+L.padDz-L.padLen/2,L.top),back=lBack(.8,.1,LOUNGER.backLen,'#c8734f',x+L.dx,bk.y,bk.z);back.rotation.x=LOUNGER.backTilt;umbrella.userData.umbrellaTargets=[...mat,back];
    obstacles.push({x,z,w:.2,d:.2});
  }if(paceDue())yield;
  districtSign('PALM COAST BEACH',23,79);
  // Northern dunes and simple beach furniture use the same footprints as the map.
  for(const p of NORTH_BEACH_PATHS){if(paceDue())yield;path(p.x,p.z,p.w,p.d);}
  for(const [i,{x,z}] of NORTH_BEACH_UMBRELLAS.entries()){if(paceDue())yield;
    assets.push({kind:'beach-umbrella',x,z,w:.25,d:.25,visualW:4.2,visualD:4.2});
    cylinder(.055,2.7+FOOT_DEEP,'#9d805b',x,1.35-FOOT_DEEP/2,z);const canopy=put(new T.ConeGeometry(2.1,.7,10),i%2?'#477c6a':'#bd7657',x,2.8,z);canopy.rotation.y=i*.4;const umbrellaTargets:T.Mesh[]=[];canopy.userData.umbrellaTargets=umbrellaTargets;
    obstacles.push({x,z,w:.25,d:.25});
    for(const dx of [-1.1,1.1]){if(paceDue())yield;const NS=NORTH_SET_SIGN;/* Dec 6 2026 (benches2): mirrored, the sunbathers look north out to sea (they faced inland) */umbrellaTargets.push(...lPad(.8,.18,2.2,'#eddfbb',x+dx,.12,z+NS*1.2));const bk=loungerBack(z+NS*(SET_LOUNGER.padDz-SET_LOUNGER.padLen/2),SET_LOUNGER.top,NS),back=lBack(.8,.1,LOUNGER.backLen,i%2?'#589aa0':'#c8734f',x+dx,bk.y,bk.z);back.rotation.x=LOUNGER.backTilt*NS;/* Nov 13 2026: the backrest rises toward the head end (it leaned over the pad) */umbrellaTargets.push(back);obstacles.push(withScatterFootprint({x:x+dx,z:z+NS,w:.8,d:2.5},{dx:0,dz:1-NS,w:.8,d:2.5}));}
    const towel=lTowel(1.1,1.7,i%2?'#d69b61':'#8b9e6b',x+3,z+1);towel.rotation.y=.15*i;umbrellaTargets.push(towel);
    if(i%2===0)palm(x-4,z+9,5.5);
    for(let j=0;j<3;j++){if(paceDue())yield;const rock=put(softOn()?pebbleGeometry(.22+j*.1,x+j,softLowTier):new T.IcosahedronGeometry(.22+j*.1,0),'#d2bc94',x-2+j*.65,.1,z-3*NORTH_SET_SIGN);rock.scale.y=.5;}
  }if(paceDue())yield;
  for(const x of [-30,45,125,182]){if(paceDue())yield;const z=x>160?-199:x>100?-206:-210;/* surf: no slab under the tufts (its 4 cm side drew a dark step on the sand) */if(!surfOn())tintGroundMesh(box(5,.04,2,'#d6c394',x,-.045,z),'sand');for(let i=0;i<7;i++){if(paceDue())yield;
   // Surface craft review (?surf=1): the row of seven dark cones read as spikes. Same count and the same eight triangles each, as
   // marram tufts: four blades (both faces) splayed from one root and leaning downwind, scattered over the mound, lit like the sand.
   if(surfOn()){const h=.42+(i%3)*.12,pos:number[]=[];for(let k=0;k<4;k++){if(paceDue())yield;const a=k*1.571+i*.9,c=Math.cos(a),sn=Math.sin(a),tx=c*h*.3+h*.38,tz=sn*h*.3,w=.035;
     pos.push(c*.03-sn*w,0,sn*.03+c*w, c*.03+sn*w,0,sn*.03-c*w, tx,h*(.8+.2*((k+i)%2)),tz, c*.03+sn*w,0,sn*.03-c*w, c*.03-sn*w,0,sn*.03+c*w, tx,h*(.8+.2*((k+i)%2)),tz);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const n=new Float32Array(pos.length);for(let q=1;q<n.length;q+=3){if(paceDue())yield;n[q]=1;}g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(Array.from({length:pos.length/3},(_,q)=>q));
    const tuft=put(g,'#8b9e6b',x-2.1+i*.62+Math.sin(i*5.3)*.3,-.07,z+Math.sin(i*2.7)*.75);tuft.rotation.y=Math.sin(i*1.9)*.35;tuft.castShadow=false;continue;}
   const grass=put(new T.ConeGeometry(.09,.5+(i%3)*.1,4),'#8b9e6b',x-2+i*.55,.22,z+Math.sin(i)*.4);grass.rotation.z=Math.sin(i)*.25;}}if(paceDue())yield;
  bench(-40,-211.5,'N');bench(83,-215,'N');districtSign('NORTH BEACH',80,-201);// AAA audit (Nov 24 2026): the sign's arch stood ON the Island Line (z -207 is the rail centre, the north-beach-east crossing) and the bench 2.7 m from it; now the arch spans the path 6 m on the town side, the bench 6 m on the sand
  // Southern boardwalk sits on the extended shoreline, with open ocean beyond.

  // Southeast ferry dock: a broad deck follows the inside of the curved coast.
  const dockOutline=[{x:210,z:190},{x:238,z:190},{x:235,z:204},{x:235,z:207.2},{x:226.5,z:215},{x:210,z:215}];if(paceDue())yield;
  const dockShape=new T.Shape();dockOutline.forEach((p,i)=>i?dockShape.lineTo(p.x,-p.z):dockShape.moveTo(p.x,-p.z));dockShape.closePath();
  const dockGeo=new T.ShapeGeometry(dockShape);dockGeo.rotateX(-Math.PI/2);
  // Upward-facing planks share the pier material and lighting.
  put(dockGeo,'#b98f62',0,0,0);if(paceDue())yield;
  for(let x=210.4;x<238;x+=.6){if(paceDue())yield;const south=x<=226.5?215:x<=235?207.2+(235-x)*7.8/8.5:190+(238-x)*14/3;box(.025,.008,Math.max(.01,south-190),'#91704d',x,.004,(190+south)/2);}
  for(let i=1;i<dockOutline.length-1;i++){if(paceDue())yield;
    const a=dockOutline[i],b=dockOutline[i+1],cuts=[0,1];
    for(const z of [204,207.2]){if(paceDue())yield;if(z>Math.min(a.z,b.z)&&z<Math.max(a.z,b.z))cuts.push((z-a.z)/(b.z-a.z));}
    // Oct 23 2026 (docs/ISLAND_CONNECTIVITY_OCT22.md): a 3 m beach gate in the south rail near its east end, so the sand strip
    // seaward of the South Pier fence joins the dock (it could only be left by swimming). Static rail + collider data only.
    if(i===4)for(const x of DOCK_BEACH_GATE){if(paceDue())yield;cuts.push((x-a.x)/(b.x-a.x));}
    cuts.sort((a,b)=>a-b);
    for(let k=1;k<cuts.length;k++){if(paceDue())yield;
      const lo=cuts[k-1],hi=cuts[k],mid=a.z+(b.z-a.z)*(lo+hi)/2,midX=a.x+(b.x-a.x)*(lo+hi)/2;
      if(i===2&&mid>204&&mid<207.2)continue;
      if(i===4&&midX>DOCK_BEACH_GATE[0]&&midX<DOCK_BEACH_GATE[1])continue;
      const start=new T.Vector3(a.x+(b.x-a.x)*lo,1.05,a.z+(b.z-a.z)*lo),end=new T.Vector3(a.x+(b.x-a.x)*hi,1.05,a.z+(b.z-a.z)*hi);
      const n=Math.ceil(start.distanceTo(end)/.55);
      prop('fence',()=>{line(start,end,.055,'#eddfbb');for(let j=0;j<=n;j++){const p=start.clone().lerp(end,j/n);if(j%4===0||j===n)cylinder(.07,1.05,'#9d805b',p.x,.525,p.z);}});
      for(let j=0;j<=n;j++){if(paceDue())yield;const p=start.clone().lerp(end,j/n);obstacles.push({x:p.x,z:p.z,w:.24,d:.24});}
    }
  }if(paceDue())yield;
  // The beach gate: two taller gate posts with round caps and a sand step pad on the beach side (shares the rail colliders' end posts).
  prop('fence',()=>{for(const x of DOCK_BEACH_GATE){cylinder(.11,1.3,'#9d805b',x,.65,215);put(new T.SphereGeometry(.14,8,6),'#eddfbb',x,1.36,215);}});
  tintGroundMesh(box(DOCK_BEACH_GATE[1]-DOCK_BEACH_GATE[0],.05,1.6,'#d9c08e',(DOCK_BEACH_GATE[0]+DOCK_BEACH_GATE[1])/2,-.02,215.9),'sand');
  // The level paved forecourt meets the dock directly; no bridge or interior rails.
  // Looks audit (Dec 22 2026): a plate is drawn from its front only; from behind, a sign without a board was two bare posts.
  box(12.3,2,.22,'#9d805b',222,4.2,190);bothFaces(sign('FERRY DOCK',12,1.8,222,4.2,190.12,'#294f43','#f4cc7c'),.24);if(paceDue())yield;
  for(const x of [216,228]){if(paceDue())yield;cylinder(.1,4.4,'#9d805b',x,2.2,190);}
  for(const z of [196,202]){if(paceDue())yield;bench(213,z===202?200:z,'S',z===202?[213,202]:undefined);planter(216,z);}/* benches3: Seo-yeon's bench 2 m back from the Dockside Kick cage (her knees were 0.5-1 m from its net) */
  // Moored passenger ferry, animated by the existing island frame loop.
  const {ferry,updateFerry}=yield* ferryBlock();
  for(const z of [193,205]){if(paceDue())yield;line(new T.Vector3(237,.7,z),new T.Vector3(242,1,z),.045,'#9d805b');}
  // Keep wide routes from both the beach and the school to the pier.
  // Path to deck (owner, Nov 26 2026: "connect the path to the walking board area"): the 4 m path ended at z 209 beside the boardwalk's
  // west end, 1 m short of it across grass, with the end rail closed (the boardwalk moved 6 m east for the Island Line on Nov 23). It now
  // runs on to z 213 and a 1 m piece meets the deck's edge (x 49) over the same 4 m; the end rail opens there (BOARDWALK_WEST_GATE).
  path(46,152.5,4,121);path(BW_GATE_PATH.x,BW_GATE_PATH.z,BW_GATE_PATH.w,BW_GATE_PATH.d).userData.batchCell='0:3';/* joins the path's own batch: no new draw */path(90,188,88,4);path(135,190,5,40);if(paceDue())yield;
  // Nov 23 2026 (Island Line): the boardwalk starts 6 m further east (x 49, was 43) so the line's SW curve clears it, and its south
  // rail opens either side of the South station house (SOUTH_STATION_RAIL_GAPS) onto the platform.
  const BW0=49,railOpen=(x:number)=>SOUTH_STATION_RAIL_GAPS.some(([a,b])=>x>a&&x<b);
  for(let x=BW0;x<210;x+=6){if(paceDue())yield;
    const width=Math.min(6,210-x);box(width,.2,8,'#b98f62',x+width/2,-.1,211);
    for(let dx=.4;dx<width;dx+=.6){if(paceDue())yield;box(.025,.008,8,'#91704d',x+dx,.004,211);}
    for(const z of [207.4,214.6]){if(paceDue())yield;cylinder(.12,1.8,'#9d805b',x+.3,-1.08,z);}// leftovers A2 (owner 219): the deck's piles end under the boards (their tops stood 0.3 m up as lone stumps)
  }if(paceDue())yield;
  {const runs:[number,number][]=[];let a=BW0;for(const [g0,g1] of SOUTH_STATION_RAIL_GAPS){if(paceDue())yield;runs.push([a,g0]);a=g1;}runs.push([a,210]);
  prop('fence',()=>{for(let x=BW0;x<=209;x+=3){if(!railOpen(x))cylinder(.065,1.05,'#9d805b',x,.525,214.65);}
  for(const [x0,x1] of runs){for(const x of [x0,x1])if(x!==BW0&&(x!==210||softOn()))/* soft sweep: the east end (x 210) hung 2 m past the last post */cylinder(.065,1.05,'#9d805b',x,.525,214.65);
   line(new T.Vector3(x0,1.05,214.65),new T.Vector3(x1,1.05,214.65),.045,'#eddfbb');
   line(new T.Vector3(x0,.55,214.65),new T.Vector3(x1,.55,214.65),.032,'#eddfbb');}});
  for(const [x0,x1] of runs){if(paceDue())yield;obstacles.push({x:(x0+x1)/2,z:214.65,w:x1-x0,d:.16});}}if(paceDue())yield;
  // the west end rail, open where the path arrives (posts at the gap's ends, the same posts as the south rail)
  // Soft sweep (owner shot 162): the north end of this rail (z 207, the deck's NW corner) hung in mid-air over a deck-support stub; it
  // now lands on a full post, and the run gets the south rail's lower bar too.
  {const [g0,g1]=BOARDWALK_WEST_GATE;const fixed=softOn();prop('fence',()=>{for(const [z0,z1] of [[207,g0],[g1,214.65]]){line(new T.Vector3(BW0,1.05,z0),new T.Vector3(BW0,1.05,z1),.045,'#eddfbb');if(fixed)line(new T.Vector3(BW0,.55,z0),new T.Vector3(BW0,.55,z1),.032,'#eddfbb');}});
   for(const [z0,z1] of [[207,g0],[g1,214.65]]){if(paceDue())yield;obstacles.push({x:BW0,z:(z0+z1)/2,w:.16,d:z1-z0});}
   prop('fence',()=>{for(const z of fixed?[207,g0,g1]:[g0,g1])cylinder(.065,1.05,'#9d805b',BW0,.525,z);});}if(paceDue())yield;
  for(const x of [65,105,173,208.5]){if(paceDue())yield;bench(x,208,x===65?'N':'S');}
  districtSign('SOUTH PIER',146,203);
  // A sand court at the western pier approach; paths stay open on every side.
  surfaceAreas.push({kind:'sand',x:72,z:198,w:24,d:16});if(paceDue())yield;
  const sand=tintGroundMesh(box(24,.07,16,'#e8d5a3',72,-.02,198),'sand');sand.name='pier-volleyball-sand';
  assets.push({kind:'volleyball-court',x:72,z:198,w:24,d:16});
  for(const x of [64,80]){if(paceDue())yield;box(.085,.018,8,'#fff4d5',x,.03,198);}
  for(const z of [194,202]){if(paceDue())yield;box(16,.018,.085,'#fff4d5',72,.03,z);}if(paceDue())yield;
  prop('net',()=>{for(const z of [193.4,202.6]){cylinder(.085,2.6,'#477c6a',72,1.3,z);cylinder(.14,1.1,'#e6c477',72,.55,z);}
  for(const y of [1.2,2.35])box(.05,.07,9.2,'#fff4d5',72,y,198);
  for(let z=193.4;z<=202.61;z+=.38)line(new T.Vector3(72,1.2,z),new T.Vector3(72,2.35,z),.012,'#526b5e');
  for(let y=1.4;y<2.35;y+=.2)line(new T.Vector3(72,y,193.4),new T.Vector3(72,y,202.6),.012,'#526b5e');});if(paceDue())yield;
  for(const z of [193.4,202.6]){if(paceDue())yield;obstacles.push({x:72,z,w:.28,d:.28});}
  // Full net barrier prevents walking or riding through the mesh.
  obstacles.push({x:72,z:198,w:.12,d:9.2});
  bench(86,198,'auto');palm(88,203,5.5);if(paceDue())yield;
  box(6,.86,.18,'#9d805b',84,1.8,191-SIGN_POST_SET);bothFaces(sign('BEACH VOLLEYBALL',5.8,.7,84,1.8,191,'#477c6a'),2*SIGN_POST_SET);
  for(const x of [81.5,86.5]){if(paceDue())yield;cylinder(.055,1.8,'#9d805b',x,.9,191-SIGN_POST_SET);}// behind the face (signs audit, Nov 25 2026)



  // Western infill completes a lived-in market street, facing the existing coastal
  // blocks. Its two junctions join the established road network, not a new enclave.
  street(-45,13.75,102.5);street(-29,65,32,false);if(paceDue())yield;
  // PRAÇA HOMES gave way to Stadium Plaza (West Stadium, Nov 12 2026); its scheme/shape draw keeps the later houses' looks.
  for(const [z,h,label] of [[-18,8,'PRAÇA HOMES'],[2,9,'THE GROCER'],[22,7,'MARÉ WORKSHOP'],[42,8.5,'COAST APARTMENTS']] as [number,number,string][]){if(paceDue())yield;if(label==='PRAÇA HOMES'){skipForPlaza(label);continue;}house(-64,z,14,12,h,label,3);}
  path(-62,62,24,15);table(-66,61);table(-59,66);bench(-71,65,{toward:[-62,62]});
  planter(-70,55);planter(-53,56);tree(-76,62);if(paceDue())yield;
  house(-70,82,12,10,4.5,'BEACH KITCHEN',2);house(-49,83,12,10,5,'SURF & REPAIR',0);
  beachKitchenSquare();table(-68,96);table(-58,96);bench(-71,101,{toward:[-63,96]});
  path(-40.5,76,12,3);path(-36,83,3,14);
  for(const [x,z] of [[-80,87],[-78,101],[-44,100]]){if(paceDue())yield;palm(x,z,5.5);}if(paceDue())yield;
  // A small shared learning/workshop square fills the gap between park and club.
  street(48,-138.5,41);
  // A continuous northern cross street closes the western, park, library and
  // academy routes into loops, providing alternatives to returning through the hub.
  street(39.5,-159,169,false);if(paceDue())yield; // west avenue (-45) to academy avenue (124).
  street(-45,-141,36);        // extends the west row from z -123 to -159.
  street(-16,-138.5,41);      // park approach meets its existing street at z -118.
  house(78,-146,14,12,7,'PARK LIBRARY',0);house(78,-126,14,12,6,'COMMUNITY WORKSHOP',1);
  path(80,-110,24,16);path(63,-108,20,4);if(paceDue())yield;
  table(76,-108);table(85,-108);bench(78,-103,'N')/* benches3: looks at the library square's café tables (south was an empty lawn) */;planter(70,-104);planter(89,-115);tree(92,-107);
  // Pier trading rooms frame the school-to-water route; the middle stays open.
  for(const [x,label] of [[99,'PIER BAKERY'],[118,'COAST CAFÉ']] as [number,string][]){if(paceDue())yield;house(x,181,12,9,5,label,2);}
  // The History Museum and its west wing ("L shape building", Oct 3 2026), restyled Oct 10 2026 as a modern art museum to match
  // the gallery inside: lib/town/museumExterior.ts (same footprints, roof height, door, names and obstacles; plaza included).
  buildMuseumExterior({box,put,town,obstacles,rails:museumRails,buildings,surfaceAreas,textures,materials});comicWallsOf('HISTORY MUSEUM');comicWallsOf('HISTORY MUSEUM WEST WING');if(paceDue())yield;
  // comic look: the civic front's two treads before the portal (comicLandmarkFronts.ts 'museum': 8 cm and 15 cm, face-local x -10.9..-4.7 /
  // -10.5..-5.1, out .6..1.38 / .6..0.98 past the face's .012 offset) had no floor, so feet sank into them: two step-up surfaces, no obstacle
  // (low enough to walk on from anywhere; the door and its enter hint stay clear: nothing is added at the portal itself).
  if(landmarkFrontOn('HISTORY MUSEUM')){const M=MUSEUM_BUILDING,fz=M.z+M.d/2+.012;
   for(const [x0,x1,z1,height] of [[-10.9,-4.7,1.38,.08],[-10.5,-5.1,.98,.15]] as const){if(paceDue())yield;walkSurfaces.push({x:M.x+(x0+x1)/2,z:fz+(.6+z1)/2,w:x1-x0,d:z1-.6,height});}}if(paceDue())yield;
  // Connected promenades: museum front, cafe entrance, and the southern boardwalk.
  path(190.75,190,30.5,4);path(204,177,4,30);path(204,205.25,4,3.5);
  path(200,169,12,4);
  for(const x of [99,118]){if(paceDue())yield;path(x,196,15,15);table(x-2,195);bench(x+4,200,'S');}if(paceDue())yield;
  // Path to deck sweep (Nov 26 2026): these two picnic patios stopped 3.5 m short of the boardwalk's open north edge across grass; a
  // 4 m walk joins each to it like the museum's and the café's (the first one west of the pier lamp at x 100).
  path(95,205.25,4,3.5).userData.batchCell='1:3';path(118,205.25,4,3.5).userData.batchCell='2:3';// in their patios' batches (cell z 150-200): no new draw
  path(203.25,196,13.5,15);table(200,195);bench(207,200,'S');if(paceDue())yield;
  // The museum plaza (museumExterior.ts) keeps a clear central route to the pier.
  path(168,205.25,4,3.5);
  table(163,195);bench(172,200,'S');
  // Fixed shade structures, showers and a fishing station give the shoreline use.
  for(const [x,z] of [[100,196],[200,196]]){if(paceDue())yield;
    prop('pole',()=>{cylinder(.055,2.8,'#9d805b',x,1.4,z);put(new T.ConeGeometry(2.2,.7,8),'#bd7657',x,2.9,z);});// kick audit: the shade sways
    obstacles.push({x,z,w:.15,d:.15});
  }if(paceDue())yield;
  for(const x of [-36,-33]){if(paceDue())yield;
    prop('pole',()=>{cylinder(.05,2.3,'#477c6a',x,1.15,102);box(.55,.07,.13,'#477c6a',x+.23,2.3,102);});
    obstacles.push({x,z:102,w:.15,d:.15});
  }if(paceDue())yield;
  prop('table',()=>{box(3,.12,1,'#a67d55',219,.9,202);for(const x of [218,220])box(.12,.85,.7,'#477c6a',x,.43,202);});
  obstacles.push({x:219,z:202,w:3,d:1});
  for(const x of [58,216]){if(paceDue())yield;prop('lifebuoy',()=>{const ring=put(new T.TorusGeometry(.36,.085,6,16),'#bd7657',x,.8,214.48);ring.castShadow=true;});}// kick audit: the ring swings
  const destinations=[{name:'Courtside Courtyard',x:69,z:29},{name:'West Market',x:-60,z:60},{name:'Beach Kitchen Courtyard',x:-63,z:94},{name:'Library Square',x:80,z:-105},{name:'Pier Cafés',x:108,z:196},{name:'Fishing Station',x:216,z:200}];if(paceDue())yield;


  // Player-development centre is an exterior destination; IDP and tactics tools
  // will live inside in a future update. The marked wall supports the shared drill.
  house(161,-43,22,12,7.5,'PLAYER DEVELOPMENT',0);if(paceDue())yield;
  // The small COACHES board over the door was removed (user, Oct 10 2026): the large lit sign on top already names it.
  for(const dx of [-5,5]){if(paceDue())yield;box(.16,2.1,.18,'#385a4e',161+dx,8.55,-36.9);}
  box(14.2,2.4,.3,'#294f43',161,9.7,-36.8);
  const coachesSign=sign('COACHES',13.7,2.1,161,9.7,-36.63,'#294f43','#f4cc7c');coachesSign.name='coaches-sign';if(paceDue())yield;
  sign('NOW OPEN',5,.6,161,3.5,-36.75,'#477c6a');// Lane 2 (Sep 30 2026): the Coaches Centre is live (Coaches Board + IDP); was OPENING SOON (lib/town/openingSoon.ts)
  path(145,-34,40,4);path(174,-24,6,26);
  // Dec 30 2026: mown like the pitches (six bands across its long side) in their own grass paint; it was one flat green, already a draw of its own. The four lines are tops only: 28 triangles in all, 60 before.
  if(pitchTurf()){const flat=(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>{const m=put(g,c,x,y,z);m.castShadow=false;return m;},m=applyGroundTint(new T.MeshStandardMaterial({color:PITCH_GREEN,vertexColors:true,roughness:.94}),'pitch');materials.push(m);flat(stripedSlabGeometry(19.3,.035,28,{bands:6,bandLength:28/6,lanes:0},19.3,28,undefined,true).rotateY(Math.PI/2),'#7ba476',156,-.055,-19.65).material=m;
   for(const x of [142.4,169.6]){if(paceDue())yield;flat(new T.PlaneGeometry(.1,18.5).rotateX(-Math.PI/2),'#f5eed5',x,-.018,-19.65);}if(paceDue())yield;for(const z of [-28.9,-10.4]){if(paceDue())yield;flat(new T.PlaneGeometry(27.2,.1).rotateX(-Math.PI/2),'#f5eed5',156,-.018,z);}}
  else{box(28,.035,19.3,'#7ba476',156,-.055,-19.65);
  for(const x of [142.4,169.6]){if(paceDue())yield;box(.1,.008,18.5,'#f5eed5',x,-.022,-19.65);}if(paceDue())yield;
  for(const z of [-28.9,-10.4]){if(paceDue())yield;box(27.2,.008,.1,'#f5eed5',156,-.022,z);}}
  // Arena inflatables (Nov 27 2026): the rebound wall is an inflatable rebounder: a puffed wall (round ends and top edge; the long run and
  // the kicking face stay flat for the target frames) under a fat piped bumper tube. Visual only: the obstacle below is unchanged.
  {const wall=puffGeo(26,2.3,.35,{puff:2,openBottom:true,dome:-1,maxR:[.32,.3,.16]}),cap=puffGeo(26.3,.24,.52,{puff:2,openBottom:true,maxR:[.26,.12,.26]});
   if(wall&&cap){put(wall,'#e3a35e',156,1.15,-29.5);put(cap,'#fff1d6',156,2.36,-29.5);}
   else{box(26,2.3,.35,'#d6b58a',156,1.15,-29.5);box(26.3,.15,.5,'#eddfbb',156,2.33,-29.5);}}if(paceDue())yield;
  obstacles.push({x:156,z:-29.5,w:26,d:.35});
  for(const x of [150,162]){if(paceDue())yield;
    // Breakable quest targets fill these permanent practice-wall frames.
    for(const dx of [-1.9,1.9]){if(paceDue())yield;box(.075,1.35,.025,'#f5eed5',x+dx,1.02,-29.298);}
    for(const y of [.38,1.66]){if(paceDue())yield;box(3.85,.075,.025,'#f5eed5',x,y,-29.298);}

  }if(paceDue())yield;
  for(const z of [-25,-20,-15]){if(paceDue())yield;const cone=put(new T.ConeGeometry(.22,.55,8),'#d69b61',143.5,.275,z);cone.castShadow=true;}
  bench(175,-20,'W');tree(179,-34);
  destinations.push({name:'Coaches Centre',...COACHES_DOOR});

  // Community allotments east of Coaches: broad paths remain open to every ride.
  // Keep the shared island grass visible through the whole allotment area.
  // A separate tinted lawn slab made a hard rectangular colour seam here.
  surfaceAreas.push({kind:'garden',x:208,z:-5,w:54,d:70});if(paceDue())yield;
  // Low lawn tufts sit outside the paths, leaving the garden gates unobstructed.
  for(const [x,z] of [[184,-33],[184,-25],[184,-5],[184,5],[232,-33],[232,-23],[232,-12],[232,0],[232,7],[193,8],[220,8],[184,16],[184,25]]){if(paceDue())yield;
    for(let i=0;i<3;i++){if(paceDue())yield;
      const tuft=put(new T.ConeGeometry(.12,.35+i*.04,4),'#739568',x+(i-1)*.23,.12,z+(i%2)*.2);tuft.castShadow=false;
    }
  }if(paceDue())yield;
  const gardenPieces:T.Object3D[]=[path(208,-15,42,38)],gardenFrom=town.children.length;/* its own cell in the merge (garden/gate.ts), so that the new garden can take the old one's place in one step */
  path(181,-15,14,4); // Connect the Coaches walkway directly to the garden gate.
  prop('sign',()=>{box(13.3,1.3,.18,'#9d805b',207,2.5,5.4);bothFaces(sign('COMMUNITY GARDEN',13,1.1,207,2.5,5.5,'#477c6a'),.2);
  for(const x of [201,213])cylinder(.08,2.4,'#9d805b',x,1.2,5.4);/* in the board, not over its letters */});if(paceDue())yield;
  for(const x of [201,213]){if(paceDue())yield;obstacles.push({x,z:5.5,w:.2,d:.2});}
  const gardenPlantMaterials=new Map<T.Material,T.MeshStandardMaterial>();
  // Twelve timber beds, with a generous central crossing and paths between rows.
  for(let row=0;row<3;row++){if(paceDue())yield;for(let col=0;col<4;col++){if(paceDue())yield;
    const x=192+col*10,z=-28+row*11;
    box(6,.55,6,'#a67d55',x,.275,z);
    box(5.65,.08,5.65,'#6e5540',x,.58,z);
    obstacles.push({x,z,w:6,d:6});
    for(let a=0;a<3;a++){if(paceDue())yield;for(let b=0;b<3;b++){if(paceDue())yield;
      const px=x-1.8+a*1.8,pz=z-1.8+b*1.8;
      const crop=(row+col)%3;
      const r=crop===1?.5:.64,plant=putClump(put,[r,r*.95,r],-.36,px,.95,pz,()=>put(new T.IcosahedronGeometry(crop===1?.48:.62,0),crop===2?'#739568':'#547b50',px,.95,pz));
      // Dec 30 2026 (live: every crop a white lump): a comic mound is painted white and carries its greens in userData.leafShade, which only the batching pass writes, and only for palette paints. An own copy of the paint is not one: no greens. Only the plain balls (their colour is the paint's) take it.
      if(!plant.userData.leafShade){const source=plant.material as T.MeshStandardMaterial;let bedPaint=gardenPlantMaterials.get(source);if(!bedPaint){bedPaint=source.clone();bedPaint.emissive.set('#d3ac72');bedPaint.emissiveIntensity=0;gardenPlantMaterials.set(source,bedPaint);materials.push(bedPaint);}plant.material=bedPaint;}
      if(crop===1){cylinder(.035,1.35,'#9d805b',px,1.15,pz);put(new T.IcosahedronGeometry(.2,0),'#bd7657',px+.25,1.05,pz);}
      if(crop===2)put(new T.IcosahedronGeometry(.25,0),'#e8be71',px,1.45,pz);
    }}
  }}if(paceDue())yield;
  gardenPieces.push(...town.children.slice(gardenFrom).filter(o=>o instanceof T.Mesh&&o.position.x>187&&!(o.position.z>5&&o.position.y>1)));/* the beds; not the name board over the gate and its posts */
  // A shaded gathering strip at the southern entrance and a shared potting table.
  // Nov 27 2026 (owner shots 167 + 205: "remove this canopy thing"): the big lone table at (207, 0) by the benches is gone.
  bench(191,1,'S');bench(222,1,'S');
  {const from=town.children.length;for(const [x,z] of [[186,-34],[230,-34],[230,4]]){if(paceDue())yield;tree(x,z);}gardenPieces.push(...town.children.slice(from));for(const o of gardenPieces)o.userData.batchCell=GARDEN_CELL;}if(paceDue())yield;
  // Soft sweep (Nov 27 2026, owner shot 167: "remove this thing next to the bench. out of place"): the lone potting table at (229, -15)
  // (a decorative slab + two pots, no feature) is gone with its collider; `?soft=0` keeps it for comparison.
  if(!softOn()){prop('table',()=>{box(4,.15,1.5,'#a67d55',229,1,-15);
  for(const x of [227.5,230.5])box(.15,.95,1.3,'#385a4e',x,.475,-15);
  for(const x of [228,230]){cylinder(.28,.4,'#bd7657',x,1.25,-15);put(new T.IcosahedronGeometry(.35,0),'#739568',x,1.65,-15);}});
  obstacles.push({x:229,z:-15,w:4,d:1.5});}if(paceDue())yield;
  destinations.push({name:'Community Garden',x:207,z:4});

  // A broad garden glasshouse fills the southern lawn, leaving the school stair
  // corridor to its west and the existing market promenade to its east open.
  // Thin tinted panes share one non-refractive material and the static batches.
  const gh={x:202,z:19,w:28,d:18,eave:4.4,ridge:8.2};if(paceDue())yield;
  landingExclusions.push({x:gh.x,z:gh.z,w:28.4,d:18.4});
  // Glass is not a landing terrace: keeping it out of building roof surfaces
  // lets the existing walking solver pass underneath it through both doors.
  assets.push({kind:'greenhouse',x:gh.x,z:gh.z,w:gh.w,d:gh.d,canopyHeight:gh.ridge});if(paceDue())yield;
  for(const wall of [{x:188,z:19,w:.28,d:18},{x:216,z:19,w:.28,d:18},
    {x:194,z:10,w:12,d:.28},{x:210,z:10,w:12,d:.28},{x:194,z:28,w:12,d:.28},{x:210,z:28,w:12,d:.28}]){if(paceDue())yield;
    obstacles.push(wall);museumRails.push({...wall,floor:0,top:gh.eave});
  }if(paceDue())yield;
  box(28.4,.18,18.4,'#d2bc94',gh.x,-.06,gh.z);
  box(27.5,.08,17.5,'#bfae87',gh.x,.04,gh.z);
  box(3.8,.012,18,'#eddfbb',gh.x,.086,gh.z);
  yield;
  imgFree('greenhouse');wBeacon('w:greenhouse');if(paceDue())yield;
  const greenhouseGlass=new T.MeshStandardMaterial({color:'#a6d0bd',roughness:.28,metalness:.04,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
  greenhouseGlass.forceSinglePass=true;materials.push(greenhouseGlass);
  function greenhousePane(points:[number,number,number][]){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
    const indices:number[]=[];for(let i=1;i<points.length-1;i++)indices.push(0,i,i+1);
    g.setIndex(indices);g.computeVertexNormals();g.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap((_,i)=>[i%2,i>1?1:0]),2));
    const pane=new T.Mesh(g,greenhouseGlass);pane.position.set(gh.x,0,gh.z);pane.castShadow=false;pane.receiveShadow=false;town.add(pane);
  }if(paceDue())yield;
  // A low masonry plinth supports cream steel posts, dark green rails and gutters.
  for(const side of [-1,1]){if(paceDue())yield;
    for(const x of [194,210]){if(paceDue())yield;
      box(12,.65,.28,'#b88472',x,.425,gh.z+side*9);
      box(12,.15,.42,'#eddfbb',x,.82,gh.z+side*9);
      box(12,.13,.12,'#477c6a',x,2.35,gh.z+side*9);// inflate pass 2 trim sweep: 3 cm behind the posts' faces (was 1 cm: shimmer)
    }
    box(28.25,.13,.12,'#477c6a',gh.x,gh.eave,gh.z+side*9);// inflate pass 2 trim sweep: behind the posts' faces
    box(28.6,.22,.36,'#477c6a',gh.x,gh.eave+.03,gh.z+side*9.08);
    for(let bay=0;bay<7;bay++){if(paceDue())yield;
      const x0=-14+bay*4,x1=x0+4;
      for(const [y0,y1] of bay===3?[[3.5,gh.eave]]:[[.9,2.35],[2.35,gh.eave]]){if(paceDue())yield;greenhousePane([[x0,y0,side*9],[x1,y0,side*9],[x1,y1,side*9],[x0,y1,side*9]]);}
      // Each roof slope is divided by a continuous purlin halfway to the ridge.
      for(let half=0;half<2;half++){if(paceDue())yield;
        const z0=side*half*4.5,z1=side*(half+1)*4.5,y0=gh.ridge-half*1.9,y1=y0-1.9;
        greenhousePane([[x0,y0,z0],[x1,y0,z0],[x1,y1,z1],[x0,y1,z1]]);
      }
    }
    box(28.3,.13,.15,'#eddfbb',gh.x,6.3,gh.z+side*4.5);
    for(let i=0;i<=7;i++){if(paceDue())yield;
      const x=188+i*4;
      box(.16,3.65,.18,'#eddfbb',x,2.625,gh.z+side*9);
      line(new T.Vector3(x,gh.eave,gh.z+side*9),new T.Vector3(x,gh.ridge,gh.z),.085,'#eddfbb');
    }
  }if(paceDue())yield;
  box(28.4,.2,.22,'#477c6a',gh.x,gh.ridge+.03,gh.z);
  // Glazed gable ends expose the planting rows through a strong fan-shaped frame.
  for(const side of [-1,1]){if(paceDue())yield;
    const x=side*14;
    box(.3,.65,18,'#b88472',gh.x+x,.425,gh.z);
    for(const y of [.82,2.35,gh.eave]){if(paceDue())yield;box(.2,.14,18,'#eddfbb',gh.x+x,y,gh.z);}
    greenhousePane([[x,.9,-9],[x,.9,9],[x,gh.eave,9],[x,gh.eave,-9]]);
    greenhousePane([[x,gh.eave,-9],[x,gh.eave,9],[x,gh.ridge,0]]);
    for(const z of [-6,-3,0,3,6]){if(paceDue())yield;
      const top=gh.ridge-Math.abs(z)/9*(gh.ridge-gh.eave);
      box(.18,top-.8,.13,'#eddfbb',gh.x+x,(top+.8)/2,gh.z+z);
    }
  }if(paceDue())yield;
  // Three propped-open ridge vents and restrained pale reflections remain static.
  for(const x of [194,202,210]){if(paceDue())yield;
    const vent=box(3,.09,1.7,'#a6c9b5',x,7.97,17.5);vent.rotation.x=-.12;
    for(const dx of [-1.5,1.5]){if(paceDue())yield;const edge=box(.09,.14,1.75,'#477c6a',x+dx,7.97,17.5);edge.rotation.x=-.12;}
    for(const z of [16.65,18.35]){if(paceDue())yield;box(3.1,.14,.09,'#477c6a',x,7.97+(z-17.5)*.12,z);}
    for(const dx of [-1.35,1.35]){if(paceDue())yield;line(new T.Vector3(x+dx,7.25,17),new T.Vector3(x+dx,7.95,16.65),.035,'#477c6a');}
  }if(paceDue())yield;
  // Eight planted benches surround a broad central aisle, visible through glass.
  const benchesFrom=town.children.length;/* they go out with the old garden (garden/gate.ts): ?garden=1 has its own things in here (garden/glass.ts) */
  for(const x of [192,197,207,212]){if(paceDue())yield;for(const z of [14.5,23.5]){if(paceDue())yield;
    box(3,.74,5.8,'#a67d55',x,.43,z)/* down to the floor (looks audit, Dec 22 2026: 10 cm of air under it) */;box(2.7,.09,5.5,'#6e5540',x,.85,z);
    if(!gardenOn())obstacles.push({x,z,w:3,d:5.8});
    for(const dz of [-1.8,0,1.8]){if(paceDue())yield;
      putClump(put,[.95,.62,.74],-.48,x,1.36,z+dz,()=>{const plant=put(new T.IcosahedronGeometry(.7,0),x<202?'#739568':'#477c6a',x,1.36,z+dz);plant.scale.set(1.3,.85,1);return plant;});
      if(dz===0){cylinder(.035,1.65,'#9d805b',x,1.65,z);put(new T.IcosahedronGeometry(.2,0),'#bd7657',x+.35,1.6,z);}
    }
  }}if(paceDue())yield;
  for(const o of town.children.slice(benchesFrom))o.userData.batchCell=GARDEN_CELL;if(gardenOn())for(const [x,z,w,d] of GLASS_SOLIDS)obstacles.push({x,z,w,d});
  // Open double doors join a four-metre aisle from garden to boardwalk.
  // Door leaves stay outside the passage; no automatic door or animation loop.
  for(const side of [-1,1]){if(paceDue())yield;
    const z=gh.z+side*9;
    box(4.2,.15,.22,'#477c6a',gh.x,3.5,z);
    for(const x of [200,204]){if(paceDue())yield;
      box(.2,3.5,.22,'#477c6a',x,1.75,z);// round the cream steel post (0.16 x 0.18): one size with it, the two flickered through each other
      // Signs audit (Nov 25 2026): the open leaves are 2.6 m tall (were 3.3 m: their outer stiles, 1.7 m out, rose into GROW &
      // SHARE's words above the door); the frame and lintel stay 3.5 m.
      box(.1,2.5,1.6,'#97bcb0',x,1.45,z+side*.85);
      for(const y of [.2,2.65]){if(paceDue())yield;box(.14,.12,1.75,'#477c6a',x,y,z+side*.85);}
      box(.14,2.6,.12,'#477c6a',x,1.4,z+side*1.7);
      obstacles.push({x,z:z+side*.85,w:.16,d:1.7});
    }
  }if(paceDue())yield;
  // boards behind both: from inside, through the glass and the open doors, the plates were not there
  box(12.2,1,.06,'#9d805b',gh.x,3.88,28.2);box(9.2,.6,.08,'#9d805b',gh.x,3.05,28.22);
  sign('COMMUNITY GREENHOUSE',12,.85,gh.x,3.88,28.25,'#477c6a');
  sign('GROW & SHARE · MATCH-DAY TABLE',9,.48,gh.x,3.05,28.28,'#eddfbb','#365b56');
  path(202,19,3.8,24);destinations.push({name:'Community Greenhouse',x:202,z:29.3});

  yield;
  imgFree('market');wBeacon('w:market');if(paceDue())yield;
  // Soft sweep 2: every market stall (not only Rosa's tagged one) takes the stall's rounding (counters, crates, fascia, posts).
  destinations.push(softly(softOn()?SOFT_KINDS.stall??null:null,()=>buildFarmersMarket({softly,box,cylinder,put,sign,path,obstacles,buildings,roads,prop})));

  buildEastCoast({box,put,obstacles,prop});if(paceDue())yield;
  // East Jetty (eastPierWorld.ts): static pieces join the same batches; its lamps join the night pools below.
  const eastPier=(yield* buildEastPier__steps({box,cylinder,put,sign,obstacles,assets,prop}));destinations.push(eastPier.destination);comicSmallOf('KEEPER\'S HUT');
  // Coral Cay, its causeway and the two sandbar stops (lib/town/coralCayWorld.ts). Built before the batching pass below,
  // so it shares the same 50 m spatial paint batches; its lamps join the night pools after the lamp placement pass.
  yield;
  imgFree('coral-cay');wBeacon('w:coral-cay');if(paceDue())yield;
  CAY_ARCH_LANTERNS.length=0;STATION_LANTERNS.length=0;// filled by the builds below (polish Nov 27: lantern night glows)
  const coralCay=(yield* buildCoralCay__steps({box,cylinder,put,line,sign,palm,house,table,planter,path,districtSign,obstacles,buildings,assets,surfaceAreas,prop}));comicWallsOf('CORAL CAY KONBINI');for(const n of [1,2,3,5]){if(paceDue())yield;comicSmallOf('CAY HOME '+n);}
  // Café by the Sea + butterfly garden on the cay's east point (seasideCafeWorld.ts, Nov 24 2026): batched; one signs-atlas draw.
  // 'fi-no-cafe' (localStorage '1'): build without the café's scenery, for the gfx-budget before column (GFX_NO_CAFE=1) only.
  const noCafe=(()=>{try{return typeof localStorage!=='undefined'&&localStorage.getItem('fi-no-cafe')==='1';}catch{return false;}})();if(paceDue())yield;
  let cafe:CafeBuild|null=null;if(!noCafe)try{cafe=(yield* buildSeasideCafe__steps({box,cylinder,put,line,lit,town,obstacles,walkSurfaces,buildings,textures,materials,nightSigns,prop}));}catch(error){console.error('Café by the Sea failed to build',error);}
  // Comic look: the beach and shore kit dresses two beaches by data (comicBeachDress.ts: Nutmeg Cove at the café, Kick-About Sands at North
  // station). Paint-batch kits (0 draws) + one small signs mesh a beach on one shared atlas. The shipped look's beaches are untouched.
  // Heat trim 1 (comicHeatTrim.ts): every piece the comic dressers place is marked, so the batching pass can keep the small ones out of the shadow pass.
  const cput:typeof put=(...a)=>{const m=put(...a);m.userData.comicDress=true;return m;};if(paceDue())yield;
  // Late planting on a finished cell (roof life, lawn life): a GUEST joins a batch its cell has already and never opens one of its own for its shadow (batchObject).
  const placeGuest:typeof put=(...a)=>{const m=cput(...a);m.userData.guest=true;return m;};
  if(comicOn()&&comicDevFlag('beach')!=='0')try{town.userData.comicBeaches=(yield* dressBeachesComic__steps({put:cput,lit,obstacles,town,textures,materials,nightSigns,...dressTools}));}catch(error){console.error('Comic beach dressing failed to build',error);}
  // Comic look: the town square dressed by data (comicPlazaDress.ts: fountain, kiosk, lamps, bunting, kick wall...). Its own benches, tables and planters stay.
  imgFree('comic-facades');wBeacon('w:comic-facades');if(comicOn())try{town.userData.comicFacades=(yield* finishComicFacades__steps({put:cput,lit,town,textures,materials,nightSigns}));}catch(error){console.error('Comic facade signs failed to build',error);}
  // Street bunting by data (comicStreetBunting.ts, comic look only): more lines up Stadium Road, every flag in the cloth wind.
  if(comicOn()&&comicDevFlag('bunting')!=='0')try{town.userData.comicStreetBunting=(yield* dressStreetBunting__steps({put:cput}));}catch(error){console.error('Comic street bunting failed to build',error);}if(paceDue())yield;
  // Roof life (Dec 28 2026, roofLife.ts, comic look only): furniture and planters on the bare roofs (no painted courts or drills: owner, Dec 29 2026). Paint batch only (0 draws); what stands up is in the roof list.
  if(comicOn()&&!oneGo){TOWN_DRESS.enter();const t0=performance.now();while(TOWN_DRESS.wait&&!oneGo&&performance.now()-t0<LAZY_WAIT_MS)yield;}/* a device that builds the island itself fetches these builders now; the ready-made island holds what they made */
  if(comicOn()&&TOWN_DRESS.m)try{const dress=TOWN_DRESS.m;town.userData.roofLife=unlifted(()=>dress.buildRoofLife({put:placeGuest,rails:museumRails}));/* roof heights are final heights: Coral Cay's hill is in them already */}catch(error){console.error('Roof life failed to build',error);}if(paceDue())yield;
  if(comicOn())try{town.userData.comicPlazas=(yield* dressPlazasComic__steps({put:cput,lit,obstacles,town,textures,materials,nightSigns,...dressTools}));}catch(error){console.error('Comic plaza dressing failed to build',error);}
  // Comic look: the stadium approach dressed by data (comicMatchdayDress.ts: club arch, matchday stalls, the Wall of Legends, the stadium wall's mural and ticket windows...). The plaza's own props stay.
  if(comicOn())try{town.userData.comicMatchday=(yield* dressMatchdayComic__steps({put:cput,lit,obstacles,town,textures,materials,nightSigns,...dressTools}));}catch(error){console.error('Comic matchday dressing failed to build',error);}
  // Comic look: the ferry dock and the southern boardwalk dressed by data (comicHarbourDress.ts: harbour master hut, ticket booth, Matchday Ferry board, sea-wall mural, kick-about cage, harbour lamps...). The dock and boardwalk's own rails, benches, sign, ferry and colliders stay.
  if(comicOn())try{town.userData.comicHarbour=(yield* dressHarbourComic__steps({put:cput,lit,obstacles,town,textures,materials,nightSigns,...dressTools}));}catch(error){console.error('Comic harbour dressing failed to build',error);}if(paceDue())yield;
  // West Stadium (Nov 12 2026, docs/stadium/PLAN.md): Stadium Park, Stadium Plaza.
  westAreas[0]=surfaceAreas.length;
  softFar=true;
  const westPark=(yield* buildWestPark__steps({box,put,cylinder,sign,palm,bench,planter,path,districtSign,obstacles,assets,surfaceAreas,materials,add:o=>town.add(o),prop,seaRipples:waterRipples.texture/* the pond's water: the sea's own ripple tile */}));if(paceDue())yield;
  softFar=false;
  // Comic look (Nov 28 2026): Lily Pond Park dressed by data (comicParkDress.ts); the shipped park above is untouched.
  if(comicOn())try{town.userData.comicPark=(yield* dressParksComic__steps({put:cput,lit,obstacles,town,textures,materials,nightSigns,...dressTools}));}catch(error){console.error('Comic park dressing failed to build',error);}
  // Comic look: the matchday places built AFTER the park (`late`: the stadium's west side by the railway), so their colliders cannot shift the park's seeded tree scatter (tests/comic-trees.cjs).
  if(comicOn())try{(town.userData.comicMatchday??=[]).push(...(yield* dressMatchdayComic__steps({put:cput,lit,obstacles,town,textures,materials,nightSigns,...dressTools},true)));}catch(error){console.error('Comic matchday dressing (west side) failed to build',error);}if(paceDue())yield;
  // Comic look: Golden Goal Beach (West Beach) after the park too, for the same reason (its colliders lie west of x -90).
  if(comicOn()&&comicDevFlag('beach')!=='0')try{(town.userData.comicBeaches??=[]).push(...(yield* dressBeachesComic__steps({put:cput,lit,obstacles,town,textures,materials,nightSigns,...dressTools},true)));}catch(error){console.error('Comic beach dressing (west) failed to build',error);}
  westAreas[1]=surfaceAreas.length;
  // Stadium Plaza's national flags (plazaFlags.ts): poles + waving cloth, one mesh of its own (never batched), 'flag' prop reactions.
  const plazaFlags=createPlazaFlags(plazaFlagPoles());town.add(plazaFlags.mesh);textures.push(plazaFlags.texture);materials.push(plazaFlags.material);if(paceDue())yield;
  // West Stadium phase 2 (stadiumWorld.ts): walkable stands, seats, gate, roofs; its rails join the roof props below.
  // stadium-S1 (`&lag_stadium2=1`, DARK; lib/town/stadium2Lazy.ts): a sliced build waits here for the new stadium's chunk; with it the old
  // bowl below is built and then taken out again (not drawn, no colliders) and the new one is mounted after the batch pass. Off: no change.
  // stadium-S1b: the old builder's PITCH-LEVEL pieces are kept (stadium2/mount.ts s2Cut: the counts below and at each mark; S1c moved it there).
  while(S2RT&&S2RT.wait&&!oneGo)yield;/* a sliced build waits for the bowl's chunk */const s2m0=S2M(),s2c=s2m0?s2m0.s2Begin(town,[obstacles,walkSurfaces,surfaceAreas]):void 0;/* stadium-merge2: the counts are kept in the lazy chunk */
  const stadiumRails:(Obstacle&{floor:number;top:number})[]=[],stadiumSurface0=walkSurfaces.length;const {stats:stadium,roofFade:stadiumRoofs,roofCanopies:stadiumRoofCanopies,gateSign:stadiumGateSign,goalNets:stadiumGoalNets}=(yield* buildStadium__steps({box,put,cylinder,sign,obstacles,walkSurfaces,rails:stadiumRails,surfaceAreas,mark:s2c&&s2c.mark,add:o=>{if(STADIUM_BUILD){o.position.y+=STADIUM_BUILD;o.userData.ownHeight=true;if(!o.matrixAutoUpdate)o.updateMatrix();}town.add(o);},materials,prop}));
  // Elevation (?elev=1): the bowl stands on the west terrace (westElevation.ts STADIUM_BUILD; `put` lifted its pieces): its walk
  // surfaces, rails and landable roofs carry absolute heights, so they rise with it. Then the terrace's retaining wall and stairs.
  if(STADIUM_BUILD){for(let i=stadiumSurface0;i<walkSurfaces.length;i++){if(paceDue())yield;walkSurfaces[i].height+=STADIUM_BUILD;}for(const r of stadiumRails){if(paceDue())yield;r.floor+=STADIUM_BUILD;r.top+=STADIUM_BUILD;}for(const c of stadiumRoofCanopies){if(paceDue())yield;c.height+=STADIUM_BUILD;}}if(paceDue())yield;
  if(s2c)s2c.at();
  const westWalls=unlifted(()=>buildWestWalls({put,obstacles}));
  // Stadium night lights (stadiumLights.ts): lamp posts round the plaza, apron and trails, uplights, bollards, gate lamps (1 draw)
  // and the roof beams / glows (1 additive draw, night only); the posts' pools join the night pools below as one batch.
  if(s2c)s2c.at();
  const stadiumLights=(yield* buildStadiumLights__steps({obstacles,assets,add:o=>town.add(o),materials,roofFade:stadiumRoofs.fade}));if(paceDue())yield;
  if(s2c)yield* s2c.cut(stadiumGateSign,[stadiumRails,stadiumRoofCanopies,stadiumRoofs.roofs as unknown[]],stadiumLights.lamps,{put,palm,bench,planter,prop,assets});/* positional: first-frame JS; stadium-dress: + the land round the new bowl (lazy chunk, baked) */
  destinations.push(...coralCay.destinations);
  // Summit Isle (lib/town/summitIsleWorld.ts, Oct 12 2026): its terrain, sandbar and Summit 5s join the same batches.
  // Guarded: a failure here must never stop the island loading (the island's land and flight rules still apply without it).
  let summitIsle:ReturnType<typeof buildSummitIsle>={lampSites:[],materials:[]};if(paceDue())yield;
  imgFree('summit-isle');wBeacon('w:summit-isle');try{summitIsle=(yield* buildSummitIsle__steps({box,cylinder,sign,town,obstacles,assets,surfaceAreas,prop}));}catch(error){console.error('Summit Isle scenery failed to build',error);}
  materials.push(...summitIsle.materials);
  if(memSlices)yield;// mem_scratch (Nov 30 2026, audit/MEMLOAD-NOV30.md): a task boundary after a big builder, so the engine can collect its garbage
  imgFree('summit-acts');wBeacon('w:summit-acts');if(paceDue())yield;
  // Summit Isle activities (summitActivitiesWorld.ts): the Summit Kick post (and the Ball Cannon), static and batched.
  try{/* arena inflatables (Nov 27 2026): the kick crate, cannon seat, crate and launchers come out puffed (visual only) */softly(softOn()?{r:.3}:null,()=>buildSummitActivityProps({box,cylinder,put,sign,obstacles}));}catch(error){console.error('Summit Isle activity props failed to build',error);}
  // The zipline (ziplineWorld.ts): the launch platform, the cable, the hostel roof deck and its outside stair (static, batched).
  const ziplineRails:ZiplineRail[]=[];try{unlifted(()=>buildZiplineProps({box,cylinder,put,line,sign,obstacles,walkSurfaces,rails:ziplineRails}));/* its heights are absolute (zipline.ts HOSTEL_BASE) */}catch(error){console.error('Zipline props failed to build',error);}if(paceDue())yield;
  // The Island Line (trainWorld.ts, train Phase 1): all static pieces join the paint batches below; the tunnel tube is its own mesh.
  let train:ReturnType<typeof buildTrainWorld>|null=null;
  // A/B switch for heat measurements (localStorage 'fi-no-train' = '1': the island without the line; never set by the game).
  const noTrain=(()=>{try{return typeof localStorage!=='undefined'&&localStorage.getItem('fi-no-train')==='1';}catch{return false;}})();if(paceDue())yield;
  imgFree('train-rail');wBeacon('w:train-rail');if(!noTrain)try{train=(yield* buildTrainWorld__steps({put,lit,town,obstacles,walkSurfaces,boardMaterial:(draw,texId)=>{/* tex-load: the baked board / station art, else drawn */const texture=bakedTexture(texId)??new T.CanvasTexture(draw());texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;textures.push(texture);releaseAfterUpload(texture);
    const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9});material.userData.nightGlow=STATION_SIGN_NIGHT;material.userData.nightShade=STATION_SIGN_SHADE;materials.push(material);nightSigns.push(material);return material;}}));}catch(error){console.error('Island Line failed to build',error);}
  if(memSlices)yield;// mem_scratch (Nov 30 2026, audit/MEMLOAD-NOV30.md): a task boundary after a big builder, so the engine can collect its garbage
  imgFree('easel-etc');wBeacon('w:easel-etc');if(paceDue())yield;
  // Summit Isle painting easel (lib/town/paintEaselWorld.ts, Oct 14 2026): easel, stool and paint table, static and batched.
  try{(yield* buildPaintEasel__steps({box,cylinder,put,obstacles}));}catch(error){console.error('Summit Isle painting easel failed to build',error);}
  // Gashapon capsule machines (lib/town/gashaponWorld.ts, Nov 8 2026): 12 island machines, solid pieces in the paint batches,
  // the globes in one shared glass material; footprints become obstacles.
  try{(yield* unliftedSteps(()=>buildGashaponProps__steps({put,town,obstacles,materials})));/* a machine's y is already on the raised ground (machines.ts onGround) */}catch(error){console.error('Gashapon machines failed to build',error);}

  // Canonical centre lines remove offsets and duplicated dash phases. Touching
  // collinear sections become one street before any road surface is generated.
  yield;
  imgFree('roads');wBeacon('w:roads');if(paceDue())yield;
  const aligned=new Map<string,typeof roads>();
  for(const r of roads){if(paceDue())yield;const key=(r.vertical?'x:':'z:')+(r.vertical?r.x:r.z);const group=aligned.get(key)||[];group.push(r);aligned.set(key,group);}
  const canonical:typeof roads=[];
  for(const group of aligned.values()){if(paceDue())yield;
    const vertical=group[0].vertical,axis=vertical?group[0].x:group[0].z;
    const intervals=group.map(r=>({start:(vertical?r.z:r.x)-(vertical?r.d:r.w)/2,end:(vertical?r.z:r.x)+(vertical?r.d:r.w)/2})).sort((a,b)=>a.start-b.start);
    const spans:{start:number;end:number}[]=[];
    for(const span of intervals){if(paceDue())yield;const previous=spans[spans.length-1];if(previous&&span.start<=previous.end+.001)previous.end=Math.max(previous.end,span.end);else spans.push({...span});}
    for(const span of spans){if(paceDue())yield;const centre=(span.start+span.end)/2,length=span.end-span.start;canonical.push({x:vertical?axis:centre,z:vertical?centre:axis,w:vertical?12:length,d:vertical?length:12,vertical,carriageway:8,boulevard:false});}
  }if(paceDue())yield;
  roads.splice(0,roads.length,...canonical);
  const roadJunctions:{x:number;z:number;w:number;d:number;carriageway:number}[]=[],junctionKeys=new Set<string>();
  for(const v of roads.filter(r=>r.vertical)){if(paceDue())yield;for(const h of roads.filter(r=>!r.vertical)){if(paceDue())yield;
    if(v.x<h.x-h.w/2-.001||v.x>h.x+h.w/2+.001||h.z<v.z-v.d/2-.001||h.z>v.z+v.d/2+.001)continue;
    const key=v.x+':'+h.z;if(junctionKeys.has(key))continue;junctionKeys.add(key);roadJunctions.push({x:v.x,z:h.z,w:12,d:12,carriageway:8});
  }}if(paceDue())yield;
  // Union the axis-aligned streets into non-overlapping cells. Coplanar slabs at
  // junctions used to shimmer from above; each layer now contains each cell once.
  function roadRects(carriageway:boolean){return [...roads.map(r=>({x:r.x,z:r.z,w:carriageway&&r.vertical?r.carriageway:r.w,d:carriageway&&!r.vertical?r.carriageway:r.d})),...roadJunctions.map(j=>({x:j.x,z:j.z,w:carriageway?8:12,d:carriageway?8:12}))];}
  const asphaltRects=roadRects(true);if(paceDue())yield;
  // Town kerb depth (?depth=1, lib/town/townDepth.ts; default off = nothing below changes). The streets are final here: register
  // them (the height function every mover reads), then the layers below are cut to it. Same chunks and materials: no new draw.
  const depthCrossings:Crossing[]=[];
  const registerDepth=()=>setDepthStreets({roads,junctions:roadJunctions,crossings:depthCrossings,joins:[{x:CAUSEWAY.roadStart,z:CAUSEWAY.z}],hard:[...surfaceAreas.filter(a=>a.kind!=='garden'&&a.kind!=='grass'),...VENUES.map(v=>({kind:'pitch',x:v.x,z:v.z,w:v.width+6,d:v.length+6}))],
   // a rounded corner keeps its kerb clear of the corner signal poles (placed below at +-5.3 m) and of small things already standing
   keep:[...roadJunctions.flatMap(j=>[[-5.3,-5.3],[5.3,5.3]].map(([dx,dz])=>({x:j.x+dx,z:j.z+dz,w:.5,d:.5}))),...obstacles.filter(o=>o.w<4&&o.d<4)]});if(paceDue())yield;
  if(townDepthOn()){for(const j of roadJunctions){if(paceDue())yield;for(const vertical of [true,false]){if(paceDue())yield;for(const side of [-1,1]){if(paceDue())yield;const x=j.x+(vertical?0:side*6),z=j.z+(vertical?side*6:0);
    if(roads.some(r=>r.vertical===vertical&&Math.abs((vertical?r.x:r.z)-(vertical?x:z))<.001&&(vertical?z:x)>(vertical?r.z-r.d/2:r.x-r.w/2)+1&&(vertical?z:x)<(vertical?r.z+r.d/2:r.x+r.w/2)-1))depthCrossings.push({x,z,vertical});}}}
   depthCrossings.push(...sheetCrossings(roads,surfaceAreas.filter(a=>a.kind==='path'),depthCrossings));
   registerDepth();}if(paceDue())yield;
  const depth=depthStreets();
  function roadSurface(carriageway:boolean){
    const rects=carriageway?asphaltRects:roadRects(false);
    // Cut the sidewalk around the asphalt instead of layering nearly coplanar
    // surfaces underneath it, which can flicker at parachute viewing distances.
    const boundaries=carriageway?rects:[...rects,...asphaltRects];
    const xs=[...new Set(boundaries.flatMap(r=>[r.x-r.w/2,r.x+r.w/2]))].sort((a,b)=>a-b);
    const zs=[...new Set(boundaries.flatMap(r=>[r.z-r.d/2,r.z+r.d/2]))].sort((a,b)=>a-b);
    const chunks=new Map<string,{x:number;z:number;positions:number[]}>();
    // rounded street corners: the cell vertices beside each corner's asphalt patch (asphaltCorners threads them into its seams)
    const cornerPts:number[]=[],fl=depth?.asphalt.fillets??[],cornerSquare=(x0:number,x1:number,z0:number,z1:number)=>fl.some(f=>{const B=KERB.channel+.01;
     return x1>=Math.min(f.vx-f.bx*B,f.cx)-.01&&x0<=Math.max(f.vx-f.bx*B,f.cx)+.01&&z1>=Math.min(f.vz-f.az*B,f.cz)-.01&&z0<=Math.max(f.vz-f.az*B,f.cz)+.01;});
    for(let ix=0;ix<xs.length-1;ix++)for(let iz=0;iz<zs.length-1;iz++){
      const x=(xs[ix]+xs[ix+1])/2,z=(zs[iz]+zs[iz+1])/2;
      if(!rects.some(r=>Math.abs(x-r.x)<r.w/2+1e-7&&Math.abs(z-r.z)<r.d/2+1e-7))continue;
      if(!carriageway&&asphaltRects.some(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2))continue;
      const ox=Math.floor(x/50)*50,oz=Math.floor(z/50)*50,key=ox+':'+oz;
      let chunk=chunks.get(key);if(!chunk){chunk={x:ox,z:oz,positions:[]};chunks.set(key,chunk);}
      const a=xs[ix]-ox,b=xs[ix+1]-ox,c=zs[iz]-oz,d=zs[iz+1]-oz,y=carriageway?-.01:-.02;
      if(depth){// kerb depth: the carriageway is cut on the camber's knots and laid on the height function (the kerb strips own the
       // first half metre: asphaltBand); a pavement cell with a dropped kerb gets its ramp.
       if(carriageway){const x0=xs[ix],x1=xs[ix+1],z0=zs[iz],z1=zs[iz+1],vary=[[x0,z0],[x1,z0],[x0,z1],[x1,z1],[x,z]].some(p=>depthWeight(p[0],p[1])<.999);
        const local=(lo:number,hi:number,list:number[],step:boolean)=>{const k=[lo,hi,...list.filter(v=>v>lo+.01&&v<hi-.01)];if(step&&vary)for(let v=Math.ceil(lo/5)*5;v<hi;v+=5)if(v>lo+.01&&!k.some(q=>Math.abs(q-v)<.01))k.push(v);return [...new Set(k)].sort((p,q)=>p-q);};
        const kx=local(x0,x1,depthKnots!.xs.filter((_,i)=>{const g=depthKnots!.xSeg[i];return g.bz>z0-.6&&g.az<z1+.6;}),true),kz=local(z0,z1,depthKnots!.zs.filter((_,i)=>{const g=depthKnots!.zSeg[i];return g.bx>x0-.6&&g.ax<x1+.6;}),true);
        for(let i=0;i<kx.length-1;i++)for(let k=0;k<kz.length-1;k++){const xa=kx[i],xb=kx[i+1],za=kz[k],zb=kz[k+1];if(asphaltBand((xa+xb)/2,(za+zb)/2))continue;
         if(cornerSquare(xa,xb,za,zb))cornerPts.push(xa,za,xa,zb,xb,za,xb,zb);
         const h=(px:number,pz:number)=>DRAWN.asphalt+depthLift(px,pz);chunk.positions.push(xa-ox,h(xa,za),za-oz,xa-ox,h(xa,zb),zb-oz,xb-ox,h(xb,zb),zb-oz,xa-ox,h(xa,za),za-oz,xb-ox,h(xb,zb),zb-oz,xb-ox,h(xb,za),za-oz);}
        continue;}
       // rounded street corners (Nov 26 2026): the pavement gives the corner's curve to the asphalt (pavementTrim; asphaltCorners below)
       const x0=xs[ix],x1=xs[ix+1],z0=zs[iz],z1=zs[iz+1],cut=pavementTrim(x0,x1,z0,z1,pavementCell(x0,x1,z0,z1)??[x0,y,z0,x0,y,z1,x1,y,z1,x0,y,z0,x1,y,z1,x1,y,z0]);
       for(let i=0;i<cut.length;i+=3)chunk.positions.push(cut[i]-ox,cut[i+1],cut[i+2]-oz);continue;}
      chunk.positions.push(a,y,c,a,y,d,b,y,d,a,y,c,b,y,d,b,y,c);
    }
    if(depth)for(const c of carriageway?asphaltCorners(cornerPts):pavementCorners()){const ox=Math.floor(c.x/50)*50,oz=Math.floor(c.z/50)*50,key=ox+':'+oz;
      let chunk=chunks.get(key);if(!chunk){chunk={x:ox,z:oz,positions:[]};chunks.set(key,chunk);}for(let i=0;i<c.tris.length;i+=3)chunk.positions.push(c.tris[i]-ox,c.tris[i+1],c.tris[i+2]-oz);}
    for(const chunk of chunks.values()){
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(chunk.positions,3));geometry.computeVertexNormals();
      roadTriangles[carriageway?'asphalt':'pave']+=chunk.positions.length/9;
      if(depth){const P=chunk.positions,N:number[]=[];for(let i=0;i<P.length;i+=9){const cx=(P[i]+P[i+3]+P[i+6])/3+chunk.x,cz=(P[i+2]+P[i+5]+P[i+8])/3+chunk.z;for(let k=0;k<9;k+=3)depthNormal(P[i+k]+chunk.x,P[i+k+2]+chunk.z,cx,cz,N);}geometry.setAttribute('normal',new T.Float32BufferAttribute(N,3));}// smooth ramps and camber
      const mesh=put(geometry,carriageway?'#737c75':'#eddfbb',chunk.x,0,chunk.z);mesh.castShadow=false;mesh.userData.depthOwn=true;
      tintGroundMesh(mesh,carriageway?'asphalt':'path');// Nov 10 2026: asphalt and sidewalks get the ground mottle/grain (same batch count)
    }
  }if(paceDue())yield;
  const depthKnots=depth?asphaltKnots():null,roadTriangles={asphalt:0,pave:0};
  roadSurface(false);roadSurface(true);

  // Dashes share a world-space phase and stop before the intersection square.
  // Comic look: comicRoads.ts paints its own (hand-painted, worn) dashes and junction zebras instead of these boxes (`&roads=0`: these, the before).
  const comicRoadsQ=comicOn()?(()=>{try{return typeof location==='undefined'?null:new URLSearchParams(location.search).get('roads');}catch{return null;}})():null,comicRoadsOff=comicRoadsQ!==null&&comicRoadsQ!==''&&+comicRoadsQ===0;if(paceDue())yield;
  if(!comicOn()||comicRoadsOff)for(const r of roads){if(paceDue())yield;const start=(r.vertical?r.z:r.x)-(r.vertical?r.d:r.w)/2,end=(r.vertical?r.z:r.x)+(r.vertical?r.d:r.w)/2;
    for(let t=Math.ceil((start+8)/6)*6;t<end-8;t+=6){if(paceDue())yield;
      const x=r.vertical?r.x:t,z=r.vertical?t:r.z;
      if(roadJunctions.some(j=>Math.abs(x-j.x)<7&&Math.abs(z-j.z)<7))continue;
      box(r.vertical?.12:2,.008,r.vertical?2:.12,'#e6d7b5',x,.008,z);
    }
  }if(paceDue())yield;
  // Crossings are generated only on genuine approaches, never across a dead arm.
  if(!comicOn()||comicRoadsOff)for(const j of roadJunctions){if(paceDue())yield;for(const vertical of [true,false]){if(paceDue())yield;for(const side of [-1,1]){if(paceDue())yield;
    const x=j.x+(vertical?0:side*6),z=j.z+(vertical?side*6:0);
    if(!roads.some(r=>r.vertical===vertical&&Math.abs((vertical?r.x:r.z)-(vertical?x:z))<.001&&(vertical?z:x)>(vertical?r.z-r.d/2:r.x-r.w/2)+1&&(vertical?z:x)<(vertical?r.z+r.d/2:r.x+r.w/2)-1))continue;
    for(let n=-3;n<=3;n+=1.5){if(paceDue())yield;box(vertical?.65:1.6,.008,vertical?1.6:.65,'#f5eed5',x+(vertical?n:0),.009,z+(vertical?0:n));}
  }}}if(paceDue())yield;
  // Comic look (Nov 28 2026 night): road details by data (comicRoads.ts): hand-painted markings, covers, patches, kerb life, furniture.
  if(comicOn())try{const q=comicRoadsQ,density=q!==null&&q!==''&&Number.isFinite(+q)?Math.max(0,Math.min(1,+q)):undefined;
   if(density!==0){const R=ROUNDABOUT,armEnd=R.roadOuter+5,arm=(west:boolean)=>CAUSEWAY_PATH.filter(p=>west?p.x<R.x:p.x>R.x).reduce((b,p)=>Math.abs(Math.hypot(p.x-R.x,p.z-R.z)-armEnd)<Math.abs(Math.hypot(b.x-R.x,b.z-R.z)-armEnd)?p:b);
    const inBox=(o:{x:number;z:number;w:number;d:number},x:number,z:number,m:number)=>Math.abs(x-o.x)<o.w/2+m&&Math.abs(z-o.z)<o.d/2+m;
    town.userData.comicRoads=dressRoadsComic({put,obstacles,...dressTools},{roads,junctions:roadJunctions,crossings:depthCrossings.filter(k=>!roadJunctions.some(j=>Math.abs(k.x-j.x)<8&&Math.abs(k.z-j.z)<8)),
     ground:(x,z)=>depthGroundAt(x,z),rail:(x,z,r)=>!!trackNearest(x,z,r),sand:(x,z)=>x<200&&depthGroundAt(x,z)===null&&!buildings.some(b=>inBox(b,x,z,1))&&!VENUES.some(v=>inBox({x:v.x,z:v.z,w:v.width,d:v.length},x,z,3)),
     keepClear:(x,z,r)=>obstacles.some(o=>inBox(o,x,z,r))||inBox(TOWN_SQUARE_PLATE,x,z,r)||buildings.some(b=>inBox(b,x,z,r+2.5))||VENUES.some(v=>inBox({x:v.x,z:v.z,w:v.width,d:v.length},x,z,r+4))||!!trackNearest(x,z,r+3)||surfaceAreas.some(a=>a.kind!=='grass'&&a.kind!=='garden'&&inBox(a,x,z,r+.3)),
     cay:{line:CAUSEWAY_PATH.filter(p=>p.x>R.x+armEnd&&p.x<CAY_BOULEVARD.x1-2),ring:R,arms:[arm(true),arm(false)],sand:(x,z)=>onCourtBeach(x,z)||onCay(x,z)&&!insidePolygon(CAY_LAWN,x,z),shore:CAUSEWAY_PATH.filter(p=>p.x<R.x-armEnd&&onCay(p.x,p.z))},stadium:{x:STADIUM.x,z:STADIUM.z}},density);}}
  catch(error){console.error('Comic road details failed to build',error);}if(paceDue())yield;
  // Corner poles carry mast arms over the approaching traffic lanes.
  // The lamps themselves are not built here (Nov 18 2026): every lamp on the island is one instanced draw that the traffic
  // drives through red, yellow and green (lib/graphics/trafficSignalLamps.ts); `signalHeads` tells it where each head hangs.
  const signalHeads:SignalHead[]=[],signalRims:T.Mesh[]=[]/* the top ring of each head */;if(paceDue())yield;
  const signalPoints:{x:number;z:number}[]=[];
  // A street leaves the junction this way (the same 8 m test as an approach below).
  const armAt=(junction:{x:number;z:number},axis:'x'|'z',face:number)=>{const approach=axis==='x'?junction.x+face*8:junction.z+face*8;
    return roads.some(r=>r.vertical===(axis==='z')&&Math.abs((axis==='z'?r.x:r.z)-(axis==='z'?junction.x:junction.z))<.001&&approach>(axis==='z'?r.z-r.d/2:r.x-r.w/2)&&approach<(axis==='z'?r.z+r.d/2:r.x+r.w/2));};if(paceDue())yield;
  const lightJunction=(j:{x:number;z:number})=>(armAt(j,'x',1)?1:0)+(armAt(j,'x',-1)?1:0)+(armAt(j,'z',1)?1:0)+(armAt(j,'z',-1)?1:0)>=3;
  // The street a head would face is the short one inside a shared box (another lit junction under 24 m away along it: the two run
  // as one set of lights, lib/graphics/streetTraffic.ts): no head there. Cars on that street entered the box on its green and
  // always clear it, so any colour shown to them would be wrong for someone (a car that turned in on the cross street's green
  // would drive under a red), and a flashing amber reads as broken. One set of heads at the box's outer edges, as in real boxes.
  const shortStreetAt=(junction:{x:number;z:number},axis:'x'|'z',face:number)=>roadJunctions.some(o=>o!==junction&&lightJunction(o)&&(axis==='x'
    ?Math.abs(o.z-junction.z)<.001&&(o.x-junction.x)*face>0&&Math.abs(o.x-junction.x)<24
    :Math.abs(o.x-junction.x)<.001&&(o.z-junction.z)*face>0&&Math.abs(o.z-junction.z)<24));if(paceDue())yield;
  for(const junction of roadJunctions){if(paceDue())yield;for(const [dx,dz] of [[-5.3,-5.3],[5.3,5.3]]){if(paceDue())yield;
    const x=junction.x+dx,z=junction.z+dz;
    // Nov 24 2026 (owner, the corner by Pier Bakery: "fix this light ... it's just blinking yellow"): corners and dead ends (fewer
    // than three streets) have nothing to cross and the traffic never stops there (lib/town/trafficSignals.ts signalledNodes), so
    // they get no signal at all instead of a head flashing amber. Every head left runs a real red / yellow / green cycle.
    if(!lightJunction(junction))continue;
    if(!onIsland(x,z)||signalPoints.some(p=>Math.hypot(p.x-x,p.z-z)<5)||obstacles.some(o=>Math.abs(x-o.x)<o.w/2+.55&&Math.abs(z-o.z)<o.d/2+.55))continue;
    // A dead-end corner can have no incoming approach. Only create its support
    // (and collision footprint) when at least one signal head will use it.
    const axes=(['x','z'] as const).filter(axis=>{const face=axis==='x'?-Math.sign(dx):-Math.sign(dz);return armAt(junction,axis,face)&&!shortStreetAt(junction,axis,face);});
    if(!axes.length)continue;
    signalPoints.push({x,z});assets.push({kind:'traffic-signal',x,z,w:.45,d:.45,visualW:8.5,visualD:8.5});
    prop('signal',()=>{const thin=comicOn()?.76:1;cylinder(.24,.25,'#384443',x,.125,z);cylinder(.11*thin,7,'#384443',x,3.5,z);
    // Suspend each head over its incoming lane on the far side of the crossing.
    // Roadside supports keep the pavement clear; lenses face approaching drivers.
    for(const axis of axes){
      const face=axis==='x'?-Math.sign(dx):-Math.sign(dz);
      const hx=axis==='z'?junction.x-Math.sign(dz)*2:x,hz=axis==='x'?junction.z+Math.sign(dx)*2:z;
      if(softOn()){// soft sweep (owner shot 158): a rounded cap on the pole, the arm sweeping down into the hanger through a curved elbow
       const R=.22,len=Math.hypot(hx-x,hz-z),ux=(hx-x)/len,uz=(hz-z)/len;
       line(new T.Vector3(x,6.9,z),new T.Vector3(hx-ux*R,6.9,hz-uz*R),.1*thin,'#384443');put(new T.SphereGeometry(.13*thin,10,6),'#384443',x,7.0,z);
       const elbow=put(new T.TorusGeometry(R,.075,6,8,Math.PI/2),'#384443',hx-ux*R,6.9-R,hz-uz*R);
       const d=new T.Vector3(ux,0,uz),up=new T.Vector3(0,1,0);elbow.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(d,up,d.clone().cross(up)));
       cylinder(.06,6.9-R-6.6,'#384443',hx,(6.9-R+6.6)/2,hz);
       line(new T.Vector3(x,5.8,z),new T.Vector3(x+(hx-x)*.4,6.9,z+(hz-z)*.4),.045,'#384443');}
      else{line(new T.Vector3(x,6.9,z),new T.Vector3(hx,6.9,hz),.1,'#384443');
      line(new T.Vector3(x,5.8,z),new T.Vector3(x+(hx-x)*.4,6.9,z+(hz-z)*.4),.045,'#384443');
      cylinder(.06,.35,'#384443',hx,6.725,hz);}
      const head=new T.Group();head.position.set(hx,5.5,hz);head.rotation.y=axis==='x'?face*Math.PI/2:face<0?Math.PI:0;town.add(head);
      const soft=softOn();
      if(soft){put(new SoftBoxGeometry(.87,2.22,.35,{radius:.16,seg:softLowTier?0:1}),'#d6a944',0,0,0,head);put(new SoftBoxGeometry(.71,2.06,.08,{radius:.035,seg:0}),'#202c2b',0,0,.21,head);}
      else{box(.87,2.22,.35,'#d6a944',0,0,0,head);box(.71,2.06,.08,'#202c2b',0,0,.21,head);}
      signalHeads.push({x:hx,y:5.5,z:hz,yaw:head.rotation.y,jx:junction.x,jz:junction.z,axis});
      for(let i=0;i<3;i++){
        const y=.64-i*.64;
        const rim=soft?put(signalRing(),'#131e1d',0,y,.28,head):cylinder(.285,.09,'#131e1d',0,y,.28,head);rim.rotation.x=Math.PI/2;if(!i)signalRims.push(rim);
        // soft: a curved visor over each lens (lib/graphics/signalVisor.ts), standing in the ring and closed onto it
        if(soft)put(signalVisor(),'#202c2b',0,y,SIGNAL_LENS.ring-.01,head);
        else box(.58,.055,.29,'#202c2b',0,y+.28,.35,head);
      }
    }});
    obstacles.push({x,z,w:.45,d:.45});
  }}if(paceDue())yield;
  const squareArrival={x:95,z:-35},arcadeDoor={x:103,z:-48};

  // Steady welcoming pools connect learning venues and the surrounding streets.
  // These are painted light, not extra real-time lights or shadow passes.
  const windowSources=['#365b56','#3d625c','#274c48','#3e5f73'].map(color=>mat(color));if(paceDue())yield; // + the museum's cooler glass (museumExterior.ts)
  for(const material of windowSources){if(paceDue())yield;material.emissive.set('#ffd294');material.emissiveIntensity=0;}
  const windowPaint=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.85,emissive:'#ffd294',emissiveIntensity:0});materials.push(windowPaint);townPaint(windowPaint);/* the same chain as the walls': one program */
  const lampLens=mat('#ffe8ae');lampLens.emissive.set('#ffd294');lampLens.emissiveIntensity=0;
  // Four inward-facing floodlights fixed to the shop/arcade walls.
  // Shared emissive lenses and baked floor washes avoid shadow-casting lights.
  softly(puffLevel()>0?{r:.4}:null,()=>{// inflate pass: rounded floodlight housings (owner shot 180)
  for(const side of [-1,1])for(const z of [-61.6,-56.4]){
   const wall=side<0?76:96,x=wall-side*.48,y=side<0?4.05:4.8;
   box(.12,.52,.34,'#384443',wall-side*.04,y,z);
   box(.62,.08,.08,'#384443',wall-side*.31,y,z);
   const fixture=new T.Group();fixture.position.set(x,y,z);fixture.rotation.z=side*.62;town.add(fixture);
   box(.22,.55,1.04,'#384443',0,0,0,fixture);
   const lens=box(.025,.39,.88,'#ffe8ae',-side*.125,0,0,fixture);lens.material=lampLens;lens.castShadow=false;
   for(const dz of [-.24,0,.24])box(.03,.39,.018,'#d7ded7',-side*.145,0,dz,fixture).castShadow=false;
  }});if(paceDue())yield;
  type LampSite={x:number;z:number;ground:number;region?:'pier'|'north-beach'|'market'|'garden'|'coral-cay'|'east-pier';poolDepth?:number;poolWidth?:number;chunk?:string;/** comic look: a floodlit pitch's wash (poolWidth x poolDepth is the whole quad) */flood?:boolean};
  const lampSites:LampSite[]=[];
  const lampCandidates:LampSite[]=[{x:79,z:-45,ground:.075},{x:108,z:-45,ground:.075},{x:62,z:-28,ground:.075},{x:113,z:-22,ground:.075}];
  const litVenues=new Set(['COACHES','HISTORY MUSEUM','HALF-TIME CAFÉ','PARK LIBRARY','COMMUNITY WORKSHOP','COAST CAFÉ','BEACH KITCHEN','ISLAND HIGH SCHOOL']);if(paceDue())yield;
  for(const building of buildings){if(paceDue())yield;if(litVenues.has(building.name))lampCandidates.push({x:building.x+building.w*.35,z:building.z+building.d/2+2.5,ground:.075});}
  // Destination paths need their own sites: road sampling misses the coast and allotments.
  // Poles and their light pools sit on the lawn inland of the boardwalk (z207).
  // Skip the volleyball sand and the east dock; keep patio/path connections open.
  for(const x of [52,86,100,124,148,176,196,208]){if(paceDue())yield;lampCandidates.push({x,z:205.5,ground:-.10,region:'pier',poolDepth:3});}if(paceDue())yield;
  for(const [x,z]of [[-42,-184],[-42,-202],[-21,-215],[20,-219],[60,-218],[83,-183],[83,-203],[104,-216],[145,-210],[180,-202]]){if(paceDue())yield;lampCandidates.push({x,z,ground:-.09,region:'north-beach'});}
  for(const z of [14,42,70,112,140,168,190]){if(paceDue())yield;lampCandidates.push({x:224.3,z,ground:z>=30?.025:-.022,region:'market'});}
  for(const [x,z]of [[187,-36],[207,-36],[228,-26],[187,-13],[196,3],[228,1],[190,22],[218,23]]){if(paceDue())yield;lampCandidates.push({x,z,ground:-.022,region:'garden'});}
  // Alternate sidewalk edges every 32m. Round-robin sampling spreads the bounded
  // budget among roads, rather than filling the first district in build order.
  const streetRows=roads.map((r,index)=>{
    const length=r.vertical?r.d:r.w,count=Math.max(1,Math.floor((length-12)/32));
    return Array.from({length:count},(_,i)=>{
      const along=-length/2+(i+.5)*length/count,side=(i+index)%2?1:-1;
      const offset=(r.vertical?r.w:r.d)/2+1;
      return {x:r.x+(r.vertical?side*offset:along),z:r.z+(r.vertical?along:side*offset),ground:-.10};
    });
  });if(paceDue())yield;
  for(let i=0;i<Math.max(0,...streetRows.map(row=>row.length));i++){if(paceDue())yield;for(const row of streetRows){if(paceDue())yield;if(row[i])lampCandidates.push(row[i]);}}
  const pavedLampExclusions=[...roads,...roadJunctions,...surfaceAreas.filter(a=>a.kind==='path'||a.kind==='sand')];
  /* nor up through a street tree's crown (Dec 23 2026: (131, -103.9) stood 1 m from the trunk) */
  const lampTrees=assets.filter(a=>a.kind==='tree');
  const blocksLamp=(site:{x:number;z:number})=>lampTrees.some(t=>Math.hypot(t.x-site.x,t.z-site.z)<1.7)||pavedLampExclusions.some(r=>Math.abs(site.x-r.x)<r.w/2+.65&&Math.abs(site.z-r.z)<r.d/2+.65);
  for(const candidate of lampCandidates){if(paceDue())yield;
    if(candidate.x>188&&candidate.x<216&&candidate.z>10&&candidate.z<28)continue; // No street poles inside the greenhouse.
    // One-time placement search moves entrance lights off paving too. No frame work.
    let site=candidate;
    {const push=trackPushOut(site.x,site.z,.4);if(push)site={...site,x:site.x+push.dx,z:site.z+push.dz};}// Island Line: lamps off the track
    if(blocksLamp(site)){
      const alternatives:LampSite[]=[];
      for(let dx=-6;dx<=6;dx++){if(paceDue())yield;for(let dz=-6;dz<=6;dz++){if(paceDue())yield;alternatives.push({...candidate,x:candidate.x+dx,z:candidate.z+dz,ground:-.10});}}
      const clear=alternatives.sort((a,b)=>Math.hypot(a.x-candidate.x,a.z-candidate.z)-Math.hypot(b.x-candidate.x,b.z-candidate.z)).find(p=>!blocksLamp(p)&&onIsland(p.x,p.z)&&!obstacles.some(o=>Math.abs(p.x-o.x)<o.w/2+.5&&Math.abs(p.z-o.z)<o.d/2+.5));
      if(!clear)continue;site=clear;
    }
    // Keep the ferry lettering clear; this gateway has its own paired lamps.
    if(site.x>214&&site.x<230&&site.z>184&&site.z<196)continue;
    const onPierDeck=site.region==='pier'&&site.x>=48&&site.x<=225&&site.z>=208&&site.z<=214;
    if(lampSites.length>=96||(!onIsland(site.x,site.z)&&!onPierDeck)||lampSites.some(p=>Math.hypot(p.x-site.x,p.z-site.z)<12)
      ||asphaltRects.some(r=>Math.abs(site.x-r.x)<r.w/2+.45&&Math.abs(site.z-r.z)<r.d/2+.45)
      ||roadJunctions.some(j=>Math.abs(site.x-j.x)<8&&Math.abs(site.z-j.z)<8)
      ||obstacles.some(o=>Math.abs(site.x-o.x)<o.w/2+.5&&Math.abs(site.z-o.z)<o.d/2+.5))continue;
    lampSites.push(site);const {x,z}=site,base=site.ground-.015;
    // Tiny poles need no additional shadow geometry. They join existing spatial
    // material batches; all pools reuse the same small texture below.
    // Promenade lamp (lampPost.ts, owner shot 145); ?ground=0 keeps the old stick.
    prop('lamp',()=>{if(groundingOn()){lampPost(put,x,z,base,lampStyleFor(site.region));return;}
    cylinder(.19,.22,'#384443',x,base+.11,z).castShadow=false;cylinder(.065,4.2,'#384443',x,base+2.1,z).castShadow=false;
    box(.62,.12,.62,'#384443',x,base+4.22,z).castShadow=false;box(.43,.32,.43,'#ffe8ae',x,base+3.99,z).castShadow=false;});
    obstacles.push({x,z,w:.38,d:.38});assets.push({kind:'street-lamp',x,z,w:.38,d:.38,visualW:.65,visualD:.65});
  }if(paceDue())yield;
  // Frame the ferry sign from outside its two posts, never across its lettering.
  for(const x of [214.8,229.2]){if(paceDue())yield;
   const z=190.6;
   prop('lamp',()=>{if(groundingOn()){lampPost(put,x,z,0,'town');return;}cylinder(.19,.22,'#384443',x,.11,z).castShadow=false;
   cylinder(.065,4.2,'#384443',x,2.1,z).castShadow=false;
   box(.62,.12,.62,'#384443',x,4.22,z).castShadow=false;
   box(.43,.32,.43,'#ffe8ae',x,3.99,z).castShadow=false;});
   obstacles.push({x,z,w:.38,d:.38});assets.push({kind:'street-lamp',x,z,w:.38,d:.38,visualW:.65,visualD:.65});
   lampSites.push({x,z,ground:.018,poolWidth:9,poolDepth:9});
  }if(paceDue())yield;
  // Short warm lamps on both cafe terraces; shared lenses and cached pool texture.
  for(const [x,z,floor] of [[199,165.55,9.23],[208.05,159,9.23],[208.05,152,9.23],[200,127.45,18.23],[208.05,136,18.23],[202,145.55,18.23],[132.3,4.2,17.23],[142.2,4.2,17.23]]){if(paceDue())yield;
    prop('lamp',()=>{cylinder(.16,.12,'#384443',x,floor+.06,z).castShadow=false;
    cylinder(.055,1.2,'#384443',x,floor+.6,z).castShadow=false;
    box(.36,.24,.36,'#ffe8ae',x,floor+1.15,z).castShadow=false;
    box(.48,.08,.48,'#384443',x,floor+1.31,z).castShadow=false;});
    lampSites.push({x,z,ground:floor+.025,poolWidth:5,poolDepth:5});
    museumRails.push({x,z,w:.4,d:.4,floor,top:floor+1.35});
    assets.push({kind:'terrace-lamp',x,z,w:.4,d:.4,baseY:floor});
  }if(paceDue())yield;
  // South-end practice floodlights point north at the rebound wall. Keep poles
  // outside the marked playing width and leave the direct approach unobstructed.
  for(const x of [141,171]){if(paceDue())yield;
    prop('pole',()=>{cylinder(.1,5.4,'#384443',x,2.7,-8.6).castShadow=false;
    const bank=box(1.5,.65,.3,'#384443',x,5.3,-8.6);bank.rotation.x=-.24;bank.castShadow=false;
    const lens=box(1.22,.43,.045,'#ffe8ae',x,5.28,-8.77);lens.rotation.x=-.24;lens.castShadow=false;});
    obstacles.push({x,z:-8.6,w:.3,d:.3});assets.push({kind:'practice-light',x,z:-8.6,w:.3,d:.3,visualW:1.5,visualD:.5});
  }if(paceDue())yield;
  // Low bed stakes sit inside existing bed obstacles, never narrowing paths.
  softly(puffLevel()>0?{r:.45}:null,()=>{for(let row=0;row<3;row++)for(let col=0;col<4;col++){// inflate pass: round stake-light caps
    const x=192+col*10,z=-28+row*11;
    for(const o of [cylinder(.035,.5,'#384443',x+2.35,.86,z+2.35),box(.22,.12,.22,'#ffe8ae',x+2.35,1.12,z+2.35)]){o.castShadow=false;o.userData.batchCell=GARDEN_CELL;}
  }});if(paceDue())yield;
  lampSites.push(...coralCay.lampSites,...eastPier.lampSites);
  lampSites.push(...summitIsle.lampSites);
  if(!s2c)/* night-n3: with lag_stadium2 the old bowl's lamps are cut (s2Cut): so are their pools */lampSites.push(...stadiumLights.lampSites);// one pool batch for the whole stadium area (chunk 'stadium'), not one per 50 m cell
  // Nov 13 2026: warm pools on the pavement in front of the two lit Konbinis and the stadium's machine row (instances in the existing
  // pool batches: the stadium's joins chunk 'stadium').
  lampSites.push({x:ISLAND_SQUARE_KONBINI.x-.3,z:ISLAND_SQUARE_KONBINI.front+2.6,ground:.05,poolWidth:10,poolDepth:4.5},{x:CAY_KONBINI.x-.3,z:CAY_KONBINI.front+2.6,ground:.05,poolWidth:10,poolDepth:4.5},
   {x:STADIUM_SHOP_X,z:STADIUM_SHOP_WALL_Z+STADIUM_SHOP_POOL.dz,ground:.02+STADIUM_BUILD,poolWidth:STADIUM_SHOP_POOL.width,poolDepth:STADIUM_SHOP_POOL.depth,chunk:'stadium'});if(s2c)lampSites.pop();/* night-n3: and the old shop row's pool */if(paceDue())yield;
  const signStates=nightSigns.map(material=>({material,intensity:material.emissiveIntensity}));

  // Spatial/material batches preserve culling: a distant city's meshes never share
  // one giant visible bounding sphere with the current neighborhood.
  // Island Line (Nov 23 2026, PLAN.md §2): small props within TRACK_CLEAR m of the line (or on a station's platform and house strip)
  // step aside, whole: pieces grouped by their prop tag or their own group, moved by one offset; colliders, assets and lamp pools
  // with them. Build-time only. Buildings, ground patches and anything wider than 3 m stay put.
  // Elevation: placement ends here. Drape the flat layers over each region's terrain; roofs stand on the raised ground (rooftop landing).
  // Props built as their own Group (a palm: pieces `put` into the group) stand at the group's spot: lifted here, once. A Group left at
  // the origin holds pieces at world coordinates: each is lifted at its own spot. `userData.ownHeight` opts a Group out.
  imgFree('elev-drape');wBeacon('w:elev-drape');if(paceDue())yield;// Rigid props on a grade stand level with their foot carried down to the ground (elevationDrape.ts seatProps; pre-push Nov 26 2026).
  // The groups of the town are lifted onto the raised ground after the foot rules: the group itself, or each child of one at the origin.
  const standsLater=(o:T.Object3D)=>o instanceof T.Group&&!o.userData.ownHeight&&!o.userData.train?(o.position.x===0&&o.position.y===0&&o.position.z===0?o.children:[o]):null;
  const sheets=elevBuild.active?slopeSheets(['coral-cay-foundation','coral-cay-sand'],['coral-cay-lawn']):undefined;/* decided before any foot rule changes a height */
  if(elevBuild.active){elevBuild.seated=seatProps();
   // The floors above natural ground: a thing with its foot on one is never seated on the ground below it.
   const floors=[...walkSurfaces,...buildings] as (Obstacle&{height:number})[],raised=(x:number,z:number)=>parkingSurfaceHeight(x,z)||(VENUES.some(v=>v.elevation&&Math.abs(x-v.x)<=v.width/2+3&&Math.abs(z-v.z)<=v.length/2+3)?fieldSurfaceHeight(x,z):0)/* garage roof, rooftop court: walk heights that are floors */,onFloor=(x:number,z:number,y:number)=>{const top=raised(x,z);if(top&&y>top-.3&&y<top+.5)return true;for(const o of floors){const h=o.height;if(h>y+.03||h<y-.3)continue;const r=(o.w+o.d)/2;if(Math.abs(x-o.x)>r||Math.abs(z-o.z)>r)continue;if(insideObstacle(x,z,o,0)&&h>=fieldSurfaceHeight(x,z)-.02)return true;}return false;};
   if(SLOPE_SEAT.on)(elevBuild as {slope?:unknown}).slope=slopeSeat(onFloor);/* FIX-1221 item 2 */
   if(DRAWN_SEAT.on&&!image){
    // Before the old stadium's floor table arrives, seat the café tree on the patio, above the lawn.
    // Match the generated plate in both groundPlaces tables. Its west edge starts one 25 cm grid step
    // inside the slab, leaving the two west posts on the lawn. The new stadium carries this plate already.
    const places=s2LandPlaces();
    const floorsForProps=places.length||!comicOn()?places:[
     (patio.x-patio.w/2)*4+1,(patio.z-patio.d/2)*4,patio.w*4-1,patio.d*4,Math.round(patioThickness/2*200)];
    const drop=createGroundDrop({surfaceAreas,roads},floorsForProps).raw;const drawnAt=(x:number,z:number)=>fieldSurfaceHeight(x,z)-drop(x,z);(elevBuild as {drawn?:unknown}).drawn=yield* footOnDrawn(fieldSurfaceHeight,drawnAt,paceDue,onFloor,sheets?.set);
    if(SETTLE.on){const single=new Set((elevBuild.pieces as {mesh:unknown}[]).map(p=>p.mesh)),merged:T.Mesh[]=[],liftedLater=new Map<T.Object3D,number>();for(const o of town.children)for(const q of standsLater(o)??[]){const g=regionLift(q.position.x,q.position.z);if(g)liftedLater.set(q,g);}
     const liftOf=(o:T.Object3D)=>{for(let a:T.Object3D|null=o;a&&a!==town;a=a.parent){const g=liftedLater.get(a);if(g)return g;}return 0;};
     town.traverse(o=>{const m=o as T.Mesh,u=m.userData,g=m.geometry;if(!m.isMesh||(m as unknown as T.InstancedMesh).isInstancedMesh||single.has(m)||!g?.getAttribute('position')||u.train||u.shuttle||u.ownDraw||u.cloth||u.clothAt||u.umbrellaAnimated||u.gashaponId||u.stay||/foundation|sand|lawn|ground|terrain|water|sea|tunnel|pond/i.test(m.name))return;merged.push(m);});(elevBuild as {settled?:unknown}).settled=yield* settleThings(merged,fieldSurfaceHeight,drawnAt,paceDue,onFloor,plateCheck(fieldSurfaceHeight,drawnAt),liftOf);}}/* CONTACT-1: baked; with the baked island there is nothing to do here */}
  if(elevBuild.active){elevBuild.stats={...drapePieces(['coral-cay-foundation','coral-cay-sand'],['coral-cay-lawn'],sheets),westWall:westWalls.triangles,westLawn:westLawnTriangles};for(const b of buildings){if(paceDue())yield;b.height+=regionLift(b.x,b.z);}
   const stand=(o:T.Object3D)=>{const g=regionLift(o.position.x,o.position.z);if(g)o.position.y+=g;};
   for(const o of town.children){if(paceDue())yield;standsLater(o)?.forEach(stand);}}if(paceDue())yield;
  /* ?shore=1: a machine's record stands on the raised town already */const machinesHere=()=>shore()?VENDING_MACHINES.map(m=>({...m,y:m.y-heldBack(m.x,m.z)})):VENDING_MACHINES;
  const rigidOf=shore()?new Map((elevBuild.pieces as {mesh:T.Object3D;group?:number;anchored:boolean}[]).filter(p=>p.group&&p.anchored).map(p=>[p.mesh,p.group!])):null;/* ?shore=1: what stands as one thing goes up as one */
  elevBuild.active=false;elevBuild.anchor=null;elevBuild.pieces.length=0;
  if(memSlices)yield;// mem_scratch (Nov 30 2026, audit/MEMLOAD-NOV30.md): a task boundary after a big builder, so the engine can collect its garbage
  imgFree('town-depth');wBeacon('w:town-depth');
  // Town kerb depth (?depth=1): (1) whatever stands ON the sunk carriageway goes down with it (dashes, zebra stripes, a manhole, a
  // cone): one height per prop / group, only things that touch the ground; (2) the kerbs, contact shade and small ground objects
  // join each 50 m chunk's plain-paint batch as one vertex-coloured piece (userData.depthColors, read by the batching pass below).
  // Surface craft (?surf=1, surfaceEdges.ts): the lawn's lips need every path and whatever covers the lawn (fields.ts builds them).
  if(surfOn()){// Stadium Park's `path` areas are the bounding boxes of slanted trail runs, the pond and the jetty, not paving: they only block
   const soft=(a:object,i:number)=>i>=westAreas[0]&&i<westAreas[1]&&!rectPaths.has(a),paths=surfaceAreas.filter((a,i)=>a.kind==='path'&&!soft(a,i));
   const cover=[...roads.map(r=>({x:r.x,z:r.z,w:r.w,d:r.d})),...roadJunctions.map(j=>({x:j.x,z:j.z,w:12,d:12})),...surfaceAreas.filter((a,i)=>a.kind!=='path'||soft(a,i)),...VENUES.map(v=>({x:v.x,z:v.z,w:v.width+6,d:v.length+6})),...buildings.map(b=>({x:b.x,z:b.z,w:b.w,d:b.d}))];
   const ringPaving=ROUNDABOUT.roadOuter+3.6;/* the roundabout's pavement and arm flares reach roadOuter + 3 m (coralCayWorld.ts Rp); they are paving, not lawn: a path lip laid there sat 1-4 mm from the pavement's top and flickered (ship triage, Nov 26 2026) */
   const blocked=(x:number,z:number)=>{if(Math.hypot(x-ROUNDABOUT.x,z-ROUNDABOUT.z)<ringPaving)return true;for(let i=0;i<cover.length;i++){const r=cover[i];if(Math.abs(x-r.x)<r.w/2+.25&&Math.abs(z-r.z)<r.d/2+.25)return true;}return false;};
   const street=roadRects(false),onStreet=(x:number,z:number)=>street.some(r=>Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2);/* path into the street (Nov 26 2026): no wear sheet or lip corner past the pavement's back edge (the slab ends there with ?depth=1) */
   setSurfaceInput({paths,blocked,paved:(x,z)=>onStreet(x,z)||Math.hypot(x-ROUNDABOUT.x,z-ROUNDABOUT.z)<ROUNDABOUT.roadOuter+3||(x>ROUNDABOUT.x&&x<CAY_BOULEVARD.x1&&Math.abs(z-CAY_BOULEVARD.z)<CAUSEWAY.deckHalf)/* the boulevard's pavements: the footpaths that leave it start 1.5 m under them */});void surfaceStats;
   // Coral Cay's lawn: its rim onto the sand ring (which lies over the lawn's plane), the lips and the wear along its paths join the
   // lawn's own geometry (after the drape: the paths are final, and the patch is not ground for it). 0 draws, same material.
   const lawn=town.getObjectByName('coral-cay-lawn') as T.Mesh|undefined;
   if(lawn&&!image){const P=lawn.position,low=depthLowTier(),R=ROUNDABOUT;
    const skip=(x:number,z:number)=>blocked(x,z)||(Math.abs(z-CAUSEWAY.z)<CAUSEWAY.deckHalf+7&&x<CAY_BOULEVARD.x1+8)||Math.hypot(x-R.x,z-R.z)<R.walkOuter+3||!!trackNearest(x,z,4.5);
    const e=cayLawnEdges(low,elevationOn()?cayGround:null,skip,-P.y);
    if(e&&e.triangles){const g0=lawn.geometry,count=e.position.length/3,base=g0.getAttribute('position').count,pos=e.position.slice(),up=new Array(count*3).fill(0);
     for(let i=0;i<count;i++){if(paceDue())yield;pos[i*3]-=P.x;pos[i*3+2]-=P.z;up[i*3+1]=1;}
     if(!g0.getAttribute('uv'))g0.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(base*2),2));if(!g0.getAttribute('normal'))g0.computeVertexNormals();
     const g=mergeLawnPatch(g0,{position:pos,normal:up,uv:new Array(count*2).fill(0),index:e.index,triangles:e.triangles} as Parameters<typeof mergeLawnPatch>[1]);
     const a=new Float32Array(g.getAttribute('position').count*2);a.set(e.edge,base*2);g.setAttribute('aEdge',new T.Float32BufferAttribute(a,2));g0.dispose();lawn.geometry=g;}}}if(paceDue())yield;
  // image mode: the slab clip and the kerb / contact-shade pieces are baked (chunks); the moves stay (grounding reads the positions)
  if(depth){registerDepth();/* again: every path laid since is known to the verge */
   // Path into the street (owner, Nov 26 2026): a path slab that ran on past the pavement onto the carriageway showed as a pale tongue on the sunk asphalt
   // (and, at a dropped kerb, through the lowered pavement). Each slab now ends where the street (carriageway + pavement) begins; its area stays as laid
   // (walking, the minimap, the dropped kerbs of sheetCrossings and the verge read the areas). Flat (?depth=0) the road hid that end: nothing changes there.
   if(!image){const streets=roadRects(false),clips:number[][]=[],gone:T.Object3D[]=[];for(const o of town.children){if(paceDue())yield;const a=o.userData.pathSlab as {x:number;z:number;w:number;d:number}|undefined;if(!a||!(o instanceof T.Mesh))continue;
    const c=clipToStreets(a,streets);if(!c.trimmed)continue;if(!c.whole){gone.push(o);clips.push([a.x,a.z,0,0]);continue;}
    const g=o.geometry as T.BufferGeometry,P=g.getAttribute('position') as T.BufferAttribute,ox=o.position.x,oz=o.position.z;
    for(let i=0;i<P.count;i++){if(paceDue())yield;P.setX(i,Math.min(c.x+c.w/2-ox,Math.max(c.x-c.w/2-ox,P.getX(i))));P.setZ(i,Math.min(c.z+c.d/2-oz,Math.max(c.z-c.d/2-oz,P.getZ(i))));}
    P.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();clips.push([a.x,a.z,+c.w.toFixed(2),+c.d.toFixed(2)]);}
    for(const o of gone){if(paceDue())yield;o.removeFromParent();}/* wholly under the street: the batching pass ignores `visible` */pathClips.value=clips;}
   town.updateMatrixWorld(true);const groups=new Map<unknown,T.Mesh[]>(),bb=new T.Box3(),gb=new T.Box3(),v=new T.Vector3();let moved=0;const movedList:number[][]=[];
   town.traverse(o=>{if(!(o instanceof T.Mesh)||o.userData.train||o.userData.depthOwn||o.parent===ferry)return;const k=o.userData.propTag??(o.parent&&o.parent!==town?o.parent:o);const l=groups.get(k);if(l)l.push(o);else groups.set(k,[o]);});
   for(const [k,list] of groups){if(paceDue())yield;gb.makeEmpty();for(const m of list){if(paceDue())yield;gb.union(designedBox(m,bb.setFromObject(m)));}
    if(gb.min.y>.12||gb.min.y<-.2||gb.max.x-gb.min.x>14||gb.max.z-gb.min.z>14)continue;const lift=depthLift((gb.min.x+gb.max.x)/2,(gb.min.z+gb.max.z)/2);if(lift>-.004)continue;moved++;if(movedList.length<400)movedList.push([+((gb.min.x+gb.max.x)/2).toFixed(1),+((gb.min.z+gb.max.z)/2).toFixed(1),+(gb.max.x-gb.min.x).toFixed(2),+(gb.max.z-gb.min.z).toFixed(2),+gb.max.y.toFixed(2),+lift.toFixed(3)]);
    const roots=k instanceof T.Object3D&&!(k instanceof T.Mesh)&&k!==town?[k]:list;for(const r of roots){if(paceDue())yield;r.getWorldPosition(v);v.y+=lift;r.parent!.worldToLocal(v);r.position.copy(v);}}
   town.updateMatrixWorld(true);
   if(!image){const low=depthLowTier(),sink=new Sink(),inTown=(o:{x:number;z:number})=>o.x>depth.box.minX&&o.x<depth.box.maxX&&o.z>depth.box.minZ&&o.z<depth.box.maxZ;
   kerbStrips(sink,low,comicOn());const kerbTriangles=sink.triangles;
   const round:Record<string,number>={tree:.26,'small-tree':.3,'street-lamp':.2,'terrace-lamp':.2,'traffic-signal':.24,table:.5,palm:.3};
   const objects:GroundedObject[]=[...buildings.filter(inTown).map(b=>({kind:'building',x:b.x,z:b.z,w:b.w,d:b.d})),
    ...assets.filter(a=>inTown(a)&&!a.baseY).flatMap((a):GroundedObject[]=>round[a.kind]?[{kind:a.kind,x:a.x,z:a.z,r:round[a.kind]}]:a.kind==='bench'||a.kind==='planter'?[{kind:a.kind,x:a.x,z:a.z,w:a.visualW??a.w,d:a.visualD??a.d}]:[]),
    ...signFeet.filter(inTown).map(f=>({kind:'sign',x:f.x,z:f.z,r:.07})),
    ...machinesHere().filter(m=>inTown(m)&&!m.y).map(m=>({kind:'vending',x:m.x,z:m.z,w:VENDING_SIZE.w,d:VENDING_SIZE.d,yaw:m.yaw}))];
   const shades=contactShade(sink,objects),shadeTriangles=sink.triangles-kerbTriangles,small=low?null:smallObjects(sink,assets.filter(a=>a.kind==='tree'&&inTown(a)),!surfOn()/* surf: the three-sided pebbles along the verge read as tiny pyramids (audit B5); the soft verge carries the edge instead */),lawn=depthLawn(sink,low);
   for(const c of sink.cells.values()){if(paceDue())yield;if(!c.indices.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(c.positions,3));g.setIndex(c.indices);g.computeVertexNormals();
    const m=put(g,'#737c75',c.x,0,c.z);m.userData.depthColors=new Float32Array(c.colors);m.userData.depthOwn=true;m.userData.skipRoofObstacle=true;}
   depthStats.value={crossings:depth.crossings.length,roadTriangles,movedList,holesOk:lawn?.holesOk,moved,kerbTriangles,shades,shadeTriangles,small,soil:lawn?.soil??0,total:sink.triangles,chunks:sink.cells.size,low};}
   town.updateMatrixWorld(true);}if(paceDue())yield;
  if(train){town.updateMatrixWorld(true);const groups=new Map<unknown,T.Mesh[]>(),bb=new T.Box3(),gb=new T.Box3(),v=new T.Vector3();
   town.traverse(o=>{if(!(o instanceof T.Mesh)||o.userData.train)return;const k=o.userData.propTag??(o.parent&&o.parent!==town?o.parent:o);const l=groups.get(k);if(l)l.push(o);else groups.set(k,[o]);});
   let moved=0;
   /* the lettering of a dressing piece is part of one merged sign mesh (dressReact.ts): it goes along (Dec 30 2026: the beach board at West Beach went .65 m, its letters stayed behind it) */
   const letters=new Map<unknown,[T.Mesh,number,number][]>();town.traverse(o=>{for(const [tag,first,count] of (o.userData.propQuads as [PropTag,number,number][]|undefined)??[]){if((o as T.Mesh).geometry.userData.imgFreed)continue;const l=letters.get(tag);if(l)l.push([o as T.Mesh,first,count]);else letters.set(tag,[[o as T.Mesh,first,count]]);}});
   for(const [k,list] of groups){if(paceDue())yield;gb.makeEmpty();for(const m of list){if(paceDue())yield;gb.union(designedBox(m,bb.setFromObject(m)));}
    const w=gb.max.x-gb.min.x,d=gb.max.z-gb.min.z,h=gb.max.y-gb.min.y;if(w>3||d>3||(h<.25&&gb.min.y<.1)||gb.min.y>3)continue;
    const cx=(gb.min.x+gb.max.x)/2,cz=(gb.min.z+gb.max.z)/2,push=trackPushOut(cx,cz,Math.max(w,d)/2);if(!push)continue;moved++;
    const tag=list[0].userData.dressTag;for(const [m,first,count] of letters.get(tag)??[]){const p=m.geometry.getAttribute('position') as T.BufferAttribute;for(let i=first;i<first+count;i++)p.setXYZ(i,p.getX(i)+push.dx,p.getY(i),p.getZ(i)+push.dz);}letters.delete(tag);
    const roots=k instanceof T.Object3D&&!(k instanceof T.Mesh)&&k!==town?[k]:list;
    for(const r of roots){if(paceDue())yield;r.getWorldPosition(v);v.x+=push.dx;v.z+=push.dz;r.parent!.worldToLocal(v);r.position.copy(v);}}
   town.updateMatrixWorld(true);
   const shift=(o:{x:number;z:number;w?:number;d?:number})=>{const r=Math.max(o.w??0,o.d??0)/2;if(r>1.5)return;const push=trackPushOut(o.x,o.z,r);if(push){o.x+=push.dx;o.z+=push.dz;}};
   for(const o of obstacles){if(paceDue())yield;if(!(o as {train?:boolean}).train)shift(o);}for(const a of assets){if(paceDue())yield;shift(a);}
   train.addMoved(moved);}if(paceDue())yield;
  const umbrellas=()=>town.traverse(o=>{if(o instanceof T.Mesh&&o.geometry instanceof T.ConeGeometry&&o.geometry.parameters.radius>1.5&&o.geometry.parameters.height<=1){const b=buildings.find(b=>Math.abs(o.position.x-b.x)<b.w/2&&Math.abs(o.position.z-b.z)<b.d/2&&o.position.y>b.height);umbrellaReaction.register(o,b?.height??0,o.userData.umbrellaTargets??[]);}});if(ctx.raised)umbrellas();/* ?shore=1: once they stand up there */
  town.updateMatrixWorld(true);
  // Lawn life (Dec 28 2026, lawnLife.ts, comic look only): groups of palms and trees, flower beds and stepping stones to the doors, on the lawn that everything above leaves free. Paint batches only (0 draws); its colliders do not move the scatter passes.
  if(comicOn()&&TOWN_DRESS.m)try{const before=obstacles.length,late=(from:number)=>{for(const o of obstacles.splice(from))obstacles.push(withScatterFootprint(o,null));};
   town.userData.lawnLife=TOWN_DRESS.m.lawnLife({town,put:placeGuest,roads,junctions:roadJunctions,areas:surfaceAreas,buildings,obstacles,assets,points:[...destinations,...signFeet,...(shore()?.northKeep()??[])],houses:(town.userData.comicFacades??[]) as {label:string;x?:number;z?:number}[],
    solid:(x,z,w,d)=>{obstacles.push({x,z,w,d,cornerRadius:Math.min(w,d)/2/* a bush and a trunk are round: a walker and a ride brush past, a box stopped them dead */});late(obstacles.length-1);},palm:(x,z,h,yaw)=>{const n=obstacles.length;palm(x,z,h,yaw,false);const g=town.children[town.children.length-1],trunk=g.children[0];g.traverse(o=>{o.userData.once=true;});g.position.y=groundLift(x,z);g.updateMatrixWorld(true);/* a palm leans: its box stands round the trunk at a player's height */const at=new T.Vector3(0,.8-trunk.position.y,0).applyMatrix4(trunk.matrixWorld);for(const o of obstacles.slice(n)){o.x=+at.x.toFixed(2);o.z=+at.z.toFixed(2);if(o.cornerRadius){/* its box is its trunk, like every other tree's (colliderFixes.ts TRUNK_BUILT - TRUNK_AIR; that one looks for a box at the foot, this one has moved) */o.w=o.d=+(o.w-.4).toFixed(2);o.cornerRadius=o.w/2;(o as {trunk?:boolean}).trunk=true;}}late(n);},
    crown:(x,z,s,species)=>{if(!broadleafTreesOn())return 9;const p=broadleafTree(x,z,s,{trunkFoot:.2,trunkTop:.13,sides:7,context:'street',species,count:'none'}).leaves.getAttribute('position');let low=9;for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i),p.getZ(i))>.5)low=Math.min(low,p.getY(i));return low;},
    tree:(x,z,s,species)=>{const n=obstacles.length,k=town.children.length;let tris=0;prop('tree',()=>{tris=treeParts(x,z,s,species);});/* on the grass itself: the same step down as the lawn's sheet */for(const o of town.children.slice(k)){o.position.y+=groundLift(x,z)-.112;o.updateMatrixWorld(true);o.userData.once=true;}late(n);return tris;},
    ground:(x,z)=>{if(trackNearest(x,z,3.4))return null;if(depth&&townDepthOn()&&x>depth.box.minX&&x<depth.box.maxX&&z>depth.box.minZ&&z<depth.box.maxZ){const t=depthGroundAt(x,z);if(t)return t.sort==='lawn'?t.y+regionLift(x,z)/* the depth's lawn is level: on the south cove's knoll (?shore=1) a tree stood 2.3 m in the ground, its leaves and their strips at a player's chest (28.6, 105.7) */:null;}return (x<450?insidePolygon(INTERIOR_GRASS,x,z):insidePolygon(CAY_LAWN,x,z))?groundLift(x,z)-.112:null;}});town.userData.lawnSolids=obstacles.slice(before);town.updateMatrixWorld(true);
  }catch(error){console.error('Lawn life failed to build',error);}if(paceDue())yield;
  // Grounding (?ground=0 off; lib/town/grounding.ts): one soft contact-shade mesh under every foot (1 draw) and small detail pieces
  // (skirting, sand drifts, tufts, root flares, machine pads) that join the chunk paint batches below (0 draws). After every move.
  if(groundingOn())try{
   const clear=[...roads.map(r=>({x:r.x,z:r.z,w:r.w+.6,d:r.d+.6})),...roadJunctions.map(j=>({x:j.x,z:j.z,w:12.6,d:12.6})),...surfaceAreas.filter(a=>a.kind!=='garden'&&a.kind!=='grass').map(a=>({x:a.x,z:a.z,w:a.w+.3,d:a.d+.3})),...VENUES.map(v=>({x:v.x,z:v.z,w:v.width+6,d:v.length+6}))];
   const inRects=(x:number,z:number)=>{for(const r of clear)if(Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)return true;return false;};
   const townGround=(x:number,z:number)=>depth&&townDepthOn()&&x>depth.box.minX&&x<depth.box.maxX&&z>depth.box.minZ&&z<depth.box.maxZ?depthGroundAt(x,z):null;
   const grass=(x:number,z:number)=>x<450&&insidePolygon(INTERIOR_GRASS,x,z);
   const sunL=Math.hypot(ISLAND_SUN_POSITION[0],ISLAND_SUN_POSITION[2]);
   // Leftovers A: the pitches' field-light masts and goal posts (fields.ts builds them outside the town group; same layout functions)
   for(const v of VENUES){if(paceDue())yield;if((v.elevation??0)>0)continue;for(const p of fieldLightLayout(v).posts){if(paceDue())yield;registerUpright({what:'mast',x:v.x+p.x,z:v.z+p.z,r:.38,sink:UPRIGHT_SINK.mast,detail:'none'});}
    for(const side of [-1,1]){if(paceDue())yield;for(const hand of [-1,1]){if(paceDue())yield;registerUpright({what:'goal',x:v.x+hand*v.goalWidth/2,z:v.z+side*v.length/2,r:goalPostRadius(v.id),sink:UPRIGHT_SINK.goal,detail:'none'});}}}
   const g=buildGrounding({town,buildings,machines:machinesHere(),machineSize:VENDING_SIZE,
    masts:train?catenaryFeet:[],
    umbrellas:assets.filter(a=>a.kind==='beach-umbrella'),beds:bedFeet(assets.filter(a=>a.kind==='beach-umbrella')),
    stations:train?TRAIN_STATIONS.filter(s=>s.id!=='summit').map(s=>{const c=trackAt(s.s);return {id:s.id,x:c.x,z:c.z,tx:c.tx,tz:c.tz,side:s.side,at:(u:number)=>trackAt(s.s+u)};}):[],
    ground:(x,z)=>{const t=townGround(x,z);if(t)return t.y;const l=groundLift(x,z);return l+(inRects(x,z)?DRAWN.path:grass(x,z)?DRAWN.lawn:-.105);},
    surface:(x,z)=>{const t=townGround(x,z);if(t)return t.sort==='lawn'?'lawn':'other';if(x>=450||!onIsland(x,z))return 'other';return grass(x,z)?'lawn':'sand';},
    keepClear:(x,z)=>inRects(x,z)||townGround(x,z)?.sort==='asphalt'||!!trackNearest(x,z,2.4),
    covered:(kind,x,z)=>kind!=='house'&&kind!=='platform'&&kind!=='bush'&&kind!=='upright'&&!!townGround(x,z),
    sun:[ISLAND_SUN_POSITION[0]/sunL,ISLAND_SUN_POSITION[2]/sunL],lift:groundLift,low:depthLowTier(),put});
   if(g.decal){if(comicTrim2('tiles')){for(const geo of comicTiles(g.decal.geometry,TILE_CELL.grounding)){if(paceDue())yield;const m=g.decal.clone();m.geometry=geo;town.add(m);}}else town.add(g.decal);}/* heat trim 2 (comicHeatTrim.ts): the contact shade (~33k triangles) as tiles frustum culling can drop; multiply blend: order free */town.updateMatrixWorld(true);
  }catch(error){console.error('Grounding failed to build',error);}if(paceDue())yield;
  // The raised town (?shore=1; shoreAll/raise.ts): the finished island goes up here, pieces and records, before anything is measured or merged. Off: nothing.
  {const U=shore();if(U&&!ctx.raised){holdLate(false);ctx.raised=true;const was=(x:number,z:number)=>regionLift(x,z)-U.townLift(x,z),old=(x:number,z:number)=>fieldSurfaceHeight(x,z)-U.townLift(x,z);
   const raised=yield* U.raiseTown(T,town,U.townLift,was,old,o=>rigidOf?.get(o),paceDue,o=>o===plazaFlags.mesh||o===stadiumLights.lamps||o.name==='island-line-trains'||o.name==='coral-cay-sharks'||o.name.startsWith('summit-whale-shark')/* they travel: their own places are no places on the island */);
   raised.records=U.raiseRecords(U.townLift,[obstacles,walkSurfaces,buildings,assets,landingExclusions,museumRails,arenaRails,ziplineRails,stadiumRails,lampSites,stadiumLights.lampSites,signalHeads,COMIC_GLOW_SPOTS,STATION_LANTERNS]);
   /* the six old palms the west cliffs carry up: their crowns' written height knows the ground too (a ball that hits one shakes its leaves) */{const W=cove()?.WEST;if(W)for(const a of assets)if(a.canopyHeight!==undefined&&a.baseY===undefined){const y=W.groundFor(a.x,a.z,30);if(y!==undefined&&y>.3&&U.townLift(a.x,a.z)===0){a.baseY=y;a.canopyHeight+=y;}}}
   liveRuns(U,plazaFlags,stadiumLights);
   const bank=scene.children.find(o=>o.name==='island-chunk-cove');if(bank)raised.added+=U.raiseCove(T,bank as T.Mesh,U.townLift,was);
   raised.added+=U.buildWalls({T,put,obstacles,was});town.userData.raised=raised;town.updateMatrixWorld(true);umbrellas();}}
  const roofObstacles:(Obstacle&{floor:number;top:number;noLanding?:boolean})[]=[...museumRails,...arenaRails,...ziplineRails,...stadiumRails];
  // Same layout as the visible lights; roof poles must not block the street below.
  for(const v of [...VENUES,{id:'knockout',x:KNOCKOUT_ROOF.x,z:KNOCKOUT_ROOF.z,elevation:KNOCKOUT_ROOF.height,width:24,length:44}]){if(paceDue())yield;
    const layout=fieldLightLayout(v),floor=(v.elevation??0)+lateLift(v.x,v.z)+FIELD_SURFACE_Y;
    for(const post of layout.posts){if(paceDue())yield;const body={x:v.x+post.x,z:v.z+post.z,w:.75,d:.75};
      if(v.elevation)roofObstacles.push({...body,floor,top:floor+layout.height});else obstacles.push(body);
      assets.push({...body,kind:'field-light',baseY:floor});
    }
  }if(paceDue())yield;
  const roofBounds=new T.Box3();
  // Landable canopies over open ground (canopySurfaces.ts, Oct 14 2026): measured in this same pass, made after it.
  const canopyCollector=createCanopyCollector(buildings);
  yield;
  imgFree('canopies',true);wBeacon('w:canopies');if(paceDue())yield;
  // Image mode: the roof obstacles and landable canopies come from the bake (this traverse reads every mesh's freed geometry).
  const bakedData=image?prebuiltWorldData():null;
  // SPEED-1 (Dec 29 2026): a loop, not a callback, so that the slices can cut it: every mesh of the island in one piece froze a phone that builds its own island for 3.9 s (chip slowed twice)
  if(!bakedData){const all:T.Object3D[]=[];town.traverse(o=>{all.push(o);});for(const object of all){if(paceDue())yield;
    // userData.noLanding = strips [dx, dz, w, d, floor, top] (comic dressing whose top is not a floor: a tree crown, an arch's truss): a no-landing strip, so a parachute or jetpack landing is moved beside it instead of falling through what it shows. Narrow (< 0.9 m one way): never a landing surface itself.
    if(object instanceof T.Mesh&&object.userData.noLanding)for(const n of object.userData.noLanding as number[][])roofObstacles.push({x:object.position.x+n[0],z:object.position.z+n[1],w:n[2],d:n[3],floor:object.position.y+n[4],top:object.position.y+n[5],noLanding:true});
    if(!(object instanceof T.Mesh)||object.userData.skipRoofObstacle)continue;
    designedBox(object,roofBounds.setFromObject(object),true);
    if(object.parent!==ferry&&!object.userData.umbrellaAnimated)canopyCollector.consider(object,roofBounds);
    const w=roofBounds.max.x-roofBounds.min.x,d=roofBounds.max.z-roofBounds.min.z;
    if(object.geometry instanceof T.ConeGeometry&&object.geometry.parameters.radius>1.5&&object.geometry.parameters.height<=1){roofObstacles.push({x:(roofBounds.min.x+roofBounds.max.x)/2,z:(roofBounds.min.z+roofBounds.max.z)/2,w,d,floor:0,top:0,noLanding:true});}
    if(w<.5||d<.5)continue; // Low parapets can be stepped over at the roof edge.
    const x=(roofBounds.min.x+roofBounds.max.x)/2,z=(roofBounds.min.z+roofBounds.max.z)/2;
    const roof=buildings.find(b=>Math.abs(x-b.x)<b.w/2&&Math.abs(z-b.z)<b.d/2&&roofBounds.min.y>=b.height-.3&&roofBounds.max.y>b.height+.4);
    if(roof)roofObstacles.push({x,z,w,d,floor:roof.height,top:roofBounds.max.y,noLanding:x>=191&&x<=209&&z>=127&&z<=166});
  }}if(paceDue())yield;
  let canopies:ReturnType<typeof canopyCollector.finish>=[];if(!bakedData)for(const g=canopyCollector.steps();;){const r=g.next();if(r.done){canopies=r.value;break;}if(paceDue())yield;}if(!bakedData)canopies.push(...stadiumRoofCanopies);// the stadium roofs (own meshes, stadiumWorld.ts): landable slabs
  yield;
  // The lamps are drawn apart from their heads (trafficSignalLamps.ts): each follows its head to where the ground rules above have set it (the arm hangs
  // over the sunk carriageway, so the kerb rule takes every signal down 12 to 15 cm; the lamps stayed at 5.5 m, half over their visors).
  signalRims.forEach((r,i)=>{r.updateWorldMatrix(true,false);const h=signalHeads[i];if(h)h.y=+(r.matrixWorld.elements[13]-SIGNAL_LENS.gap).toFixed(3);});
  return {ar,ferry,updateFerry,destinations,gardenPlantMaterials,coralCay,cafe,westPark,plazaFlags,stadium,stadiumRoofs,stadiumGateSign,stadiumGoalNets,stadiumLights,train,roadJunctions,registerDepth,depth,signalHeads,squareArrival,arcadeDoor,windowSources,windowPaint,lampLens,lampSites,signStates,roofObstacles,bakedData,canopies};};
  type RegionOut=ReturnType<typeof staticRegion> extends Generator<unknown,infer R,unknown>?R:never;
  // Snapshot decision, BEFORE anything is skipped (no side effect yet): the files are in (or their watchdog fired), every picture can
  // be made and every recipe rebuilds with its fingerprint. Any failure here = today's image mode for this load (snap:fallback).
  type SnapPrep={data:NonNullable<ReturnType<typeof snapData>>;mats:SnapMaterials;pending:Map<string,{ph:T.Texture;real:T.Texture|null}>};
  let snapIn:SnapPrep|null=null;
  if(image&&snapState()!=='off'){
    // snap-next: the atlases (started with the title prefetch / at build start) are waited for too, at most SNAP_TEX_WAIT_MS more
    while(snapLoading()){if(paceDue())yield;yield;}{const tw=performance.now();while(atlasesLoading()&&performance.now()-tw<SNAP_TEX_WAIT_MS){if(paceDue())yield;yield;}}
    const sd=snapData();
    if(sd){const t0=performance.now();try{
      const pending:SnapPrep['pending']=new Map();
      const atlasOk=(info:SnapTexInfo)=>{if(!snapTexSource||!info.atlas)return false;const sz=snapTexSource===atlasTexture?atlasPictureSize(info.atlas):null;return !sz||!info.w||(sz[0]===info.w&&sz[1]===info.h);};
      const holder=(info:{cls:string;settings:Record<string,unknown>})=>{const t=info.cls==='CanvasTexture'?new T.CanvasTexture(undefined as unknown as HTMLCanvasElement):new T.Texture();applyTexSettings(t,info.settings);return t;};
      const texFor=(id:string,info:SnapTexInfo):T.Texture|null=>{
        // the sea's live ripple tile (the pond's water): never a picture file
        if(info.atlas==='tex:ripple:sea')return waterRipples.texture;
        if(info.atlas===S2_BOARD_ID&&!atlasPictureSize(S2_BOARD_ID)){const t=new T.CanvasTexture(stationAtlas());t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;textures.push(t);releaseAfterUpload(t);return t;}/* merge-a: the switch-on board sheet has no baked picture: drawn */
        // the neon halo: pure stroke maths, drawn here
        if(info.from==='neon'&&!(texOn()&&info.atlas&&atlasOk(info))){const t=new T.CanvasTexture(drawArcadeNeonHalo(arcadeNeonStrokes()));t.colorSpace=T.SRGBColorSpace;textures.push(t);return t;}
        // made by a LIVE constructor below (café signs / chalkboard, the stadium's gate plate, the rail boards): bound after it runs
        // (snap-next: the rail boards ('train') are the atlases: the minimal Island Line constructor makes no board)
        if(info.from&&info.from!=='neon'&&info.from!=='train'){const ph=holder(info);pending.set(id,{ph,real:null});return ph;}
        // the baked atlases (tex-load's atlasTexture, injected): checked against the table's settings, swapped in after the check. Rule
        // (snap-next): a family with a standalone drawer (sign plates) keeps drawing unless pb_tex=1; the rest (the 8 dressers, parking,
        // kit shop, museum, ...) take the atlas; a missing / failed / late atlas = null = snap:fallback materials (today's image mode).
        const baked=(texOn()||info.draw?.k!=='sign')&&info.atlas&&atlasOk(info)?snapTexSource!(info.atlas,info.draw?.bg):null;
        if(baked){const ph=holder(info);pending.set(id,{ph,real:baked});return ph;}
        // a plain sign plate: world.ts sign()'s drawing, standalone (what the bake recorded it painted)
        if(info.draw?.k==='sign'&&info.w&&info.h){const d=info.draw,canvas=document.createElement('canvas');canvas.width=info.w;canvas.height=info.h;const ctx=canvas.getContext('2d')!;
          ctx.fillStyle=d.bg;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle=d.ink;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${Math.min(canvas.height*.54,canvas.width/(d.text.length*.64))}px monospace`;ctx.fillText(d.text,canvas.width/2,canvas.height/2);
          const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;textures.push(t);return t;}
        return null;};
      const mats=buildSnapMaterials(sd.table,texFor);
      snapIn={data:sd,mats,pending};beacon(`snap:materials ${Math.round(performance.now()-t0)}ms`);
    }catch(e){snapFallback('materials',e);}}
  }
  let snapLive:Map<string,T.Object3D>|null=null;
  const snapRegion=function*(S:SnapPrep):Generator<unknown,RegionOut,unknown>{
    const bail:(why:string)=>never=why=>{snapFallback(why);prebuiltFail('snap');throw new PrebuiltFallback('snap');};
    const h=S.data.handles,M=S.mats,before=new Set(town.children),signs0=nightSigns.length,t0=performance.now();
    // arcade neon: the flicker's letter ranges from the stroke maths; tubes / halo are chunks with the table's materials
    arcadeNeonRanges=arcadeNeonRangesOf(arcadeNeonStrokes());
    arcadeNeonGlass=(M.role('arcadeNeonGlass')[0]??null) as T.MeshBasicMaterial|null;arcadeNeonGlow=(M.role('arcadeNeonGlow')[0]??null) as T.MeshBasicMaterial|null;
    if(!arcadeNeonGlass||!arcadeNeonGlow)bail('neon');
    // the moored ferry (LIVE: swell, lock marker), today's block as is
    const {ferry,updateFerry}=yield* ferryBlock();
    const ferrySigns=nightSigns.slice(signs0);
    CAY_ARCH_LANTERNS.length=0;STATION_LANTERNS.length=0;
    // LIVE constructors. For now each runs WHOLE (its static pieces are dropped below; the live parts are placed with the leftovers):
    // café (drawFixtures redraws the chalkboard into the picture the table's café material shows), plaza flags, stadium roofs (per-frame
    // fade) + goal nets + night lights, the Island Line (update / boreDepth / tube + catenary / its boards' pictures).
    const noCafe=(()=>{try{return typeof localStorage!=='undefined'&&localStorage.getItem('fi-no-cafe')==='1';}catch{return false;}})();
    const tl:number[]=[performance.now()];let cafe:CafeBuild|null=null;if(!noCafe)try{cafe=(yield* buildSeasideCafe__steps({box,cylinder,put,line,lit,town,obstacles,walkSurfaces,buildings,textures,materials,nightSigns,prop}));}catch(error){console.error('Café by the Sea failed to build',error);}if(paceDue())yield;
    tl.push(performance.now());const plazaFlags=createPlazaFlags(plazaFlagPoles());textures.push(plazaFlags.texture);materials.push(plazaFlags.material);tl.push(performance.now());
    const stadiumRails:(Obstacle&{floor:number;top:number})[]=[];const {roofFade:stadiumRoofs,gateSign:stadiumGate0,goalNets:stadiumGoalNets}=(yield* buildStadium__steps({box,put,cylinder,sign,obstacles,walkSurfaces,rails:stadiumRails,surfaceAreas,add:o=>{if(STADIUM_BUILD){o.position.y+=STADIUM_BUILD;o.userData.ownHeight=true;if(!o.matrixAutoUpdate)o.updateMatrix();}town.add(o);},materials,prop}));
    const stadiumLights=(yield* buildStadiumLights__steps({obstacles,assets,add:o=>town.add(o),materials,roofFade:stadiumRoofs.fade}));if(paceDue())yield;
    tl.push(performance.now());let train:ReturnType<typeof buildTrainWorld>|null=null;const boards:T.Texture[]=[];
    const noTrain=(()=>{try{return typeof localStorage!=='undefined'&&localStorage.getItem('fi-no-train')==='1';}catch{return false;}})();
    // snap-next: the MINIMAL Island Line (liveOnly: tube + plug + catenary, update / boreDepth; no track, station, portal or board)
    if(!noTrain)try{train=(yield* buildTrainWorld__steps({put,lit,town,obstacles,walkSurfaces,liveOnly:true,boardMaterial:(draw,texId)=>{/* not called with liveOnly */const texture=bakedTexture(texId)??new T.CanvasTexture(draw());texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;textures.push(texture);releaseAfterUpload(texture);boards.push(texture);
      const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9});material.userData.nightGlow=STATION_SIGN_NIGHT;material.userData.nightShade=STATION_SIGN_SHADE;materials.push(material);nightSigns.push(material);return material;}}));}catch(error){console.error('Island Line failed to build',error);}
    if(train)train.addMoved(h.trainMoved-train.movedProps());tl.push(performance.now());if(paceDue())yield;
    // what the LIVE constructors made that is static (it is in the chunks / leftovers): out of the scene, never batched
    const liveByName=new Map<string,T.Object3D>();
    for(const o of [...town.children]){if(paceDue())yield;if(!before.has(o)&&o!==ferry){o.removeFromParent();if(o.name)liveByName.set(o.name,o);}}
    // nothing keeps the dropped pieces alive: elevation's piece list goes whole, as it does after the drape step that is skipped here (Dec 26
    // 2026: 624 pieces had stayed in it, and 2600 in a set of the dropped ones that lived on in the scope of a kept function; 34 MB of a phone's page)
    elevBuild.pieces.length=0;
    liveByName.set('plaza-flags',plazaFlags.mesh);snapLive=liveByName;
    // their pictures into the table's materials (placeholders until now)
    const fromLive=(id:string,info:SnapTexInfo):T.Texture|null=>{
      if(info.from==='cafe')return ((cafe?.signs.material as T.MeshStandardMaterial|undefined)?.map)??null;
      if(info.from==='stadium')return (stadiumGate0 as T.MeshStandardMaterial|undefined)?.map??null;
      if(info.from==='train'){const want=info.h;return boards.find(b=>(b.image as {height:number}|null)?.height===want)??null;}
      void id;return null;};
    for(const [id,p] of S.pending){if(paceDue())yield;const info=S.data.table.textures[id];const real=p.real??fromLive(id,info);if(!real)bail('tex '+(info.atlas??id));
      /* stadium-fix10 (memory): with the switch on, the gate sign's canvas is the fascia's (mount.ts resizes it to 1024 x 173 when the
         bowl mounts, AFTER this check; the switch-on bake recorded it after that resize). Its 512-wide canvas here is not a stale picture,
         so it is never a reason to drop the image mode: that bail sent every switch-on visitor to the DEVICE BUILD (pb:fallback snap: no
         area residency, the whole island held). */
      const s2Fascia=info.from==='stadium'&&!!S2M();
      if(!s2Fascia&&info.w&&real.image&&!(real as T.CompressedTexture).isCompressedTexture&&(real.image as {width:number}).width!==info.w)bail('tex size '+(info.atlas??id));p.real=real;}/* an atlas picture: its size was checked in the manifest (atlasOk) */
    for(const e of M.recipes){if(paceDue())yield;if(!e.tex)continue;const m=M.byKey.get(e.mat) as unknown as Record<string,unknown>;
      for(const [slot,id] of Object.entries(e.tex)){if(paceDue())yield;const p=S.pending.get(id);if(p&&m[slot]===p.ph)m[slot]=p.real;}}
    for(const m of M.byKey.values()){if(paceDue())yield;materials.push(m);}for(const t of M.textures.values()){if(paceDue())yield;if(!textures.includes(t))textures.push(t);}
    // module handles the skipped builders filled
    STATION_LANTERNS.length=0;for(const l of h.stationLanterns as typeof STATION_LANTERNS){if(paceDue())yield;STATION_LANTERNS.push(l);}
    CAY_ARCH_LANTERNS.length=0;for(const l of h.cayArchLanterns as typeof CAY_ARCH_LANTERNS){if(paceDue())yield;CAY_ARCH_LANTERNS.push(l);}
    SUMMIT_TREE_SITES.length=0;for(const s of h.summitTreeSites as typeof SUMMIT_TREE_SITES){if(paceDue())yield;SUMMIT_TREE_SITES.push(s);}
    // palette: cleanup's mat(colour) and the window sources answer with the chunk's material
    for(const [hex,m] of M.palette){if(paceDue())yield;palette.set(hex,m);}
    const windowSources=['#365b56','#3d625c','#274c48','#3e5f73'].map(color=>mat(color));
    const windowPaint=M.role('windowPaint')[0] as T.MeshStandardMaterial,lampLens=M.role('lampLens')[0] as T.MeshStandardMaterial,stadiumGateSign=M.role('stadiumGateSign')[0] as T.MeshStandardMaterial;
    if(!windowPaint||!lampLens||!stadiumGateSign)bail('roles');
    const gardenPlantMaterials=new Map<T.Material,T.MeshStandardMaterial>(M.role('gardenBedPaint').map(m=>[m,m as T.MeshStandardMaterial]));
    // night signs in world.ts's order: the table's (nightSign.i), the rest (signs on no chunk: the ferry's) from this build
    const N=S.data.table.nightSignsN??0,slots:(T.MeshStandardMaterial|undefined)[]=new Array(N);for(const s of M.nightSigns){if(paceDue())yield;slots[s.i]=s.material;}
    const bases=new Map(M.nightSigns.map(s=>[s.material,s.base]));let fq=0;
    for(let i=0;i<N;i++){if(paceDue())yield;if(!slots[i])slots[i]=i<signs0?nightSigns[i]:ferrySigns[fq++];}
    if(slots.some(m=>!m))bail('night signs');
    const signStates=(slots as T.MeshStandardMaterial[]).map(material=>({material,intensity:bases.get(material)??material.emissiveIntensity}));
    // the depth field: registered at the resume point from the baked 'pre' arrays (+ the crossings), as image mode does
    const depthCrossings:Crossing[]=h.depthCrossings.slice(),roadJunctions:RegionOut['roadJunctions']=[];
    const registerDepth=()=>setDepthStreets({roads,junctions:roadJunctions,crossings:depthCrossings,joins:[{x:CAUSEWAY.roadStart,z:CAUSEWAY.z}],hard:[...surfaceAreas.filter(a=>a.kind!=='garden'&&a.kind!=='grass'),...VENUES.map(v=>({kind:'pitch',x:v.x,z:v.z,w:v.width+6,d:v.length+6}))],
      keep:[...roadJunctions.flatMap(j=>[[-5.3,-5.3],[5.3,5.3]].map(([dx,dz])=>({x:j.x+dx,z:j.z+dz,w:.5,d:.5}))),...obstacles.filter(o=>o.w<4&&o.d<4)]});
    {const d=(i:number)=>Math.round(tl[i+1]-tl[i]);beacon(`snap:region ${Math.round(performance.now()-t0)}ms cafe${d(0)} flags${d(1)} stadium${d(2)} train${d(3)}`);}
    return {ar:KNOCKOUT_ROOF,ferry,updateFerry,destinations:[] as RegionOut['destinations'],gardenPlantMaterials,coralCay:{farmDecor:h.farmDecor} as unknown as RegionOut['coralCay'],cafe,
      westPark:h.westPark as unknown as RegionOut['westPark'],plazaFlags,stadium:h.stadium as unknown as RegionOut['stadium'],stadiumRoofs,stadiumGateSign,stadiumGoalNets,stadiumLights,train,roadJunctions,registerDepth,depth:null as RegionOut['depth'],
      signalHeads:[] as RegionOut['signalHeads'],squareArrival:{x:0,z:0},arcadeDoor:{x:0,z:0},windowSources,windowPaint,lampLens,lampSites:h.lampSites.slice() as unknown as RegionOut['lampSites'],signStates,
      roofObstacles:[] as RegionOut['roofObstacles'],bakedData:prebuiltWorldData(),canopies:[] as RegionOut['canopies']} as RegionOut;
  };
  const glow0=COMIC_GLOW_SPOTS.length;let regionGlow:typeof COMIC_GLOW_SPOTS|null=null;
  const {ar,ferry,updateFerry,destinations,gardenPlantMaterials,coralCay,cafe,westPark,plazaFlags,stadium,stadiumRoofs,stadiumGateSign,stadiumGoalNets,stadiumLights,train,roadJunctions,registerDepth,depth,signalHeads,squareArrival,arcadeDoor,windowSources,windowPaint,lampLens,lampSites,signStates,roofObstacles,bakedData,canopies}=snapIn?yield* snapRegion(snapIn):yield* staticRegion();
  // ?shore=1, snapshot mode: chunks, records and leftovers come raised from their bake; what is made live here goes up as in the region's own raise above
  {const U=shore();if(U&&!ctx.raised){holdLate(false);ctx.raised=true;U.raiseRecords(U.townLift,[COMIC_GLOW_SPOTS.slice(glow0),stadiumLights.lampSites/* the station lanterns come raised from the bake */]);liveRuns(U,plazaFlags,stadiumLights);
   const bank=scene.children.find(o=>o.name==='island-chunk-cove');if(bank)U.raiseCove(T,bank as T.Mesh,U.townLift,(x:number,z:number)=>regionLift(x,z)-U.townLift(x,z));
   const cb=(snapLive as Map<string,T.Object3D>|null)?.get('half-time-cafe-board');if(cb){const b=new T.Box3().setFromObject(cb),d=U.townLift((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2);cb.position.y+=d;if(!cb.matrixAutoUpdate)cb.updateMatrix();}}}
  // night-glow (Dec 6 2026, kick audit 2: on the default pre-built path 0 of 53 comic dress lamps glowed at night, 26 spots vs 170 on the
  // device path): the static builders the snapshot skips register their comic glow spots (comicProps.glowSpot) while they run. The bake
  // records the region's spots (handles.glowSpots, from nightRoot.userData.regionGlowSpots below); snapshot mode puts them back here, in
  // the device order, in place of any the LIVE constructors pushed again (matched by value; a live spot the bake lacks is kept).
  if(snapIn){const baked=(snapIn.data.handles as {glowSpots?:typeof COMIC_GLOW_SPOTS}).glowSpots;if(baked?.length){const live=COMIC_GLOW_SPOTS.splice(glow0),key=(g:typeof live[number])=>g.x+','+g.y+','+g.z+','+g.floor+','+g.r+','+g.halo,left=new Map<string,number>();
    for(const g of baked){if(paceDue())yield;left.set(key(g),(left.get(key(g))??0)+1);COMIC_GLOW_SPOTS.push({x:g.x,y:g.y,z:g.z,floor:g.floor,r:g.r,halo:g.halo});}
    for(const g of live){const k=key(g),n=left.get(k)??0;if(n>0)left.set(k,n-1);else COMIC_GLOW_SPOTS.push(g);}}}
  else regionGlow=COMIC_GLOW_SPOTS.slice(glow0).map(g=>({...g}));if(paceDue())yield;
  imgFree('batch-prep',true);wBeacon('w:batch-prep');
  // Image mode: every array the skipped steps would have produced, from the bake (in place; lib/town/prebuiltData.ts 'pre').
  if(bakedData){(yield* applyWorldData__steps({buildings,roofObstacles,obstacles,walkSurfaces,canopies,landingExclusions,surfaceAreas,roads,roadJunctions,destinations,assets,signalHeads,squareArrival,arcadeDoor,railAudit},bakedData,'pre'));if(depth||(snapIn&&townDepthOn()))registerDepth();}if(paceDue())yield;
  type Piece={object:T.Mesh;matrix:T.Matrix4;paint?:T.MeshStandardMaterial;fade?:T.Material;material:T.Material;stadiumPiece:boolean;px:number;pz:number;wind?:[number,number,number];/** finished at collection (cloth) */geom?:T.BufferGeometry};
  type Batch={material:T.Material;castShadow:boolean;geometries:T.BufferGeometry[];pieces:Piece[];mesh?:T.Mesh;starts?:number[];kinds:string[];depthPiece?:number;/** lampPost.ts far / near lamp pieces: 1 far, 2 near, 0 neither */lod?:number[];lamps?:number[]};
  // Where each tagged prop's pieces go: batch + index in that batch (→ vertex start once merged) + world bounds.
  const gashaponPieces=new Map<string,{batch:Batch;index:number}[]>();if(paceDue())yield;
  const propRecords=new Map<PropTag,{pieces:{batch:Batch;index:number;/** a vertex sub-run of the piece (dress lettering quads; count -1 = to the piece's end) */sub?:[number,number];/** the run's motion scale (a kit's rigid frame, dressReact.ts rigidFrame) */gain?:number}[];bounds:T.Box3}>();
  const batches=new Map<string,Batch>(),original:T.Mesh[]=[],mergedMeshes:T.Mesh[]=[];
  // Plain palette paints share the same shader. Store paint in linear vertex
  // colors so each neighborhood needs fewer draws, without changing its light.
  // Textures and animated emissive signs/lenses retain their own materials.
  const paints=new Set<T.Material>(palette.values());if(paceDue())yield;
  const paintBatches=new Map<string,T.MeshStandardMaterial>();
  const paintMaterials=new Map<T.Material,T.MeshStandardMaterial>();
  const fadeMaterials=new Set<T.Material>(),farFadeOf=(paint:T.MeshStandardMaterial)=>{const m=farFadeMaterial(paint);if(!fadeMaterials.has(m)){fadeMaterials.add(m);materials.push(m);}return m;};
  for(const source of paints){if(paceDue())yield;
    const m=source as T.MeshStandardMaterial;
    if(m.map||m.emissive.getHex()!==0||m.transparent||m.vertexColors)continue;
    const settings=m.toJSON();
    const key=JSON.stringify({...settings,uuid:undefined,metadata:undefined,color:undefined});
    let shared=paintBatches.get(key);
    if(!shared){shared=m.clone();shared.color.set(0xffffff);shared.vertexColors=true;townPaint(shared);/* cloth in the wind (clothWind.ts, comic look only): only marked vertices move *//* island wind (islandWind.ts): only marked vertices sway; night glow (machineNightGlow.ts): only marked vertices glow */paintBatches.set(key,shared);materials.push(shared);}
    paintMaterials.set(m,shared);
  }if(paceDue())yield;
  // Three original glass colors still appear by day, carried in vertex colors;
  // at night they share one warm emissive uniform and one batch per city chunk.
  for(const source of windowSources){if(paceDue())yield;paintMaterials.set(source,windowPaint);}
  const stadiumPaints=new Map<T.Material,T.MeshStandardMaterial>(),STADIUM_CELL=`${Math.floor(STADIUM.x/50)}:${Math.floor(STADIUM.z/50)}`;if(paceDue())yield;
  const stadiumPaintFor=(source:T.Material)=>{const shared=paintMaterials.get(source);if(!shared)return undefined;let twin=stadiumPaints.get(shared);
    if(!twin){twin=patchStadiumNight(shared.clone(),STADIUM_NIGHT_GAIN.paint,STADIUM_NIGHT_GAIN.turf);stadiumPaints.set(shared,twin);materials.push(twin);}return twin;};
  const position=new T.Vector3();
  // Richer baked light (Nov 20 2026, load time only, vertex colours of the same chunks: no draw, material, shader or per-frame cost).
  // The sun never moves (islandLighting.ts ISLAND_SUN_POSITION), so walls turned to it take a small warm tint and walls turned away a
  // cool one; each building gets a few percent of its own value and warmth so neighbours differ. Multipliers are in linear colour.
  const BAKE_SUN_X=ISLAND_SUN_POSITION[0]/Math.hypot(ISLAND_SUN_POSITION[0],ISLAND_SUN_POSITION[2]),BAKE_SUN_Z=ISLAND_SUN_POSITION[2]/Math.hypot(ISLAND_SUN_POSITION[0],ISLAND_SUN_POSITION[2]);if(paceDue())yield;
  const BAKE={warm:.12,cool:.06,jitterValue:.07,jitterWarmth:.04,canopyLow:.9,canopyHigh:1.24,leafUnder:.74,leafTop:1.22,paneSky:new T.Color('#9cc8e6'),paneSkyMix:.55,paneFoot:.5} as const;
  const bakeCells=new Map<string,number[]>();
  buildings.forEach((b,i)=>{for(let cx=Math.floor((b.x-b.w/2-.7)/16);cx<=Math.floor((b.x+b.w/2+.7)/16);cx++)for(let cz=Math.floor((b.z-b.d/2-.7)/16);cz<=Math.floor((b.z+b.d/2+.7)/16);cz++){const k=cx+':'+cz,list=bakeCells.get(k);if(list)list.push(i);else bakeCells.set(k,[i]);}});
  const buildingAt=(x:number,z:number)=>{const list=bakeCells.get(Math.floor(x/16)+':'+Math.floor(z/16));if(list)for(const i of list){const b=buildings[i];if(Math.abs(x-b.x)<=b.w/2+.7&&Math.abs(z-b.z)<=b.d/2+.7)return i;}return -1;};if(paceDue())yield;
  const bakeArray=(a:T.BufferAttribute|T.InterleavedBufferAttribute)=>{if(a instanceof T.BufferAttribute&&!a.normalized&&a.itemSize===3)return a.array;const out=new Float32Array(a.count*3);for(let i=0;i<a.count;i++){out[i*3]=a.getX(i);out[i*3+1]=a.getY(i);out[i*3+2]=a.getZ(i);}return out;};
  const bakeHash=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return (v-Math.floor(v))*2-1;};
  // Visited in traverse order, in slices (buildTownSteps): the callback only collects, it never changes the tree.
  const trimShadow=comicTrim('shadow');if(paceDue())yield;
  // Heat trim 3 (comicHeatTrim.ts): a batch of comic dressing that casts skips the shadow pass while all of it is further than
  // DRESS_SHADOW_NEAR m from the camera (a far parasol's shadow is a few pixels; the near ones are untouched).
  const bindShadowCut=(mesh:T.Mesh)=>{const g=mesh.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const sp=g.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld),cx=sp.center.x,cy=sp.center.y,cz=sp.center.z,r=sp.radius;
    mesh.onBeforeShadow=(_r,_o,camera)=>{const e=camera.matrixWorld.elements,d=Math.hypot(e[12]-cx,e[13]-cy,e[14]-cz)-r;if(d>DRESS_SHADOW_NEAR)g.setDrawRange(0,0);};mesh.onAfterShadow=()=>{g.setDrawRange(0,Infinity);};};if(paceDue())yield;
  /** The baked light of one painted piece (world-space positions / normals in geom) into colors (one rgb per vertex). */
  const bakePiece=(geom:T.BufferGeometry,colors:Float32Array,object:T.Mesh,paint:T.Material,stadiumPiece:boolean,px:number,pz:number)=>{
      const color=(object.material as T.MeshStandardMaterial).color;
      // Baked light (Nov 10 2026, load time only): walls darken toward their foot over the lowest 4 m (to 0.68 linear, ~0.84 on
      // screen), undersides 0.62, tops 1.03, measured from the piece's own base (roofs and Summit Isle are not at y=0). Flat trim (< 0.15 m) stays flat.
      // Nov 20 2026: sun-side warm / far-side cool tint on walls, a per-building jitter, tree and bush canopies on one smooth
      // foot-to-crown gradient (cooler below, yellower above) in place of the three steps, and window panes sky-blue at the top
      // fading to dark at the sill.
      // Inflate pass (Nov 27 2026, softBox.ts puffLevel): a puffed soft box carries {s, crown} and takes the pool-float light below, at any height.
      const puff=object.geometry.userData.puff as {s:number;crown:Float32Array}|undefined;
      geom.computeBoundingBox();const gb=geom.boundingBox!,gy=gb.min.y,gh=gb.max.y-gy,nrm=gh-footAdded(object)/* its height as designed */>=.15||puff?geom.getAttribute('normal'):undefined,pos=geom.getAttribute('position');
      // Nov 21 2026 (verifier): doors and tall glass (1.7 m and up, e.g. the Arcade's double door) keep their solid colour; the sky
      // gradient read as pale blue-grey metal on them. Windows and shopfronts (up to 1.65 m) keep the gradient.
      const pane=paint===windowPaint&&gh<1.7,canopy=!pane&&object.geometry instanceof T.IcosahedronGeometry&&color.g>color.r&&color.g>color.b;
      const home=pane||canopy||stadiumPiece?-1:buildingAt(px,pz),jv=home<0?1:1+BAKE.jitterValue*bakeHash(home),jw=home<0?1:1+BAKE.jitterWarmth*bakeHash(home+.5);
      const P=bakeArray(pos),N=nrm&&bakeArray(nrm),cr=color.r,cg=color.g,cb=color.b,len=colors.length;
      const own=object.userData.depthColors as Float32Array|undefined;// kerb depth pieces carry their own baked colours (townDepth.ts)
      const leafShade=object.userData.leafShade as Float32Array|undefined;// broadleafTrees.ts: clumped canopies carry their own occlusion
      if(own)colors.set(own);else if(leafShade&&N&&leafShade.length===len){const lo=BAKE.leafUnder,hi=BAKE.leafTop;
        // per facet (flat normals): lit tops, shaded undersides, warm sun side, cool far side, on top of the baked occlusion
        for(let i=0;i<len;i+=3){const ny=N[i+1],f=ny>=0?1+(hi-1)*ny:1+(1-lo)*ny,s=N[i]*BAKE_SUN_X+N[i+2]*BAKE_SUN_Z,w=s>0?BAKE.warm*1.3*s:0;
          colors[i]=cr*f*leafShade[i]*(1+w);colors[i+1]=cg*f*leafShade[i+1];colors[i+2]=cb*f*leafShade[i+2]*(s>0?1-w:1-BAKE.cool*s);}}
      else if(pane){const sky=BAKE.paneSky,ih=1/Math.max(gh,.01);
        for(let i=0;i<len;i+=3){const t=(P[i+1]-gy)*ih,k=BAKE.paneSkyMix*t*t,d=BAKE.paneFoot+(1-BAKE.paneFoot)*t;colors[i]=(cr+(sky.r-cr)*k)*d;colors[i+1]=(cg+(sky.g-cg)*k)*d;colors[i+2]=(cb+(sky.b-cb)*k)*d;}}
      else if(puff&&N&&puff.crown.length*3===len){const k=Math.min(1.3,puff.s/1.4),C=puff.crown,ih=1/Math.max(gh,.01),r=cr*jv*jw,g=cg*jv,b=cb*jv/jw;
        // lit crown, a soft highlight band on the upper curve, a shaded belly and a darker foot: reads round from the high play camera
        for(let i=0,v=0;i<len;i+=3,v++){const ny=N[i+1],t=(ny+1)/2,f=(.6+.48*Math.pow(t,1.25))*(.84+.16*Math.min(1,(P[i+1]-gy)*ih*1.6)),
          e=(ny-.6)/.22,gl=k*(.3*C[v]+.2*Math.exp(-e*e)),s=N[i]*BAKE_SUN_X+N[i+2]*BAKE_SUN_Z,wm=s>0?BAKE.warm*s:0,cl=s<0?-BAKE.cool*s:0;
          colors[i]=r*f*(1+wm)*(1-gl)+gl*.98;colors[i+1]=g*f*(1-gl)+gl*.95;colors[i+2]=b*f*(1-wm)*(1+cl)*(1-gl)+gl*.88;}}
      else if(!N){const r=cr*jv*jw,g=cg*jv,b=cb*jv/jw;for(let i=0;i<len;i+=3){colors[i]=r;colors[i+1]=g;colors[i+2]=b;}}
      else if(canopy){const ih=.5/gh,span=BAKE.canopyHigh-BAKE.canopyLow;
        for(let i=0;i<len;i+=3){const u=(P[i+1]-gy)*ih+.25*(N[i+1]+1),e=u*u*(3-2*u),f=BAKE.canopyLow+span*e,s=N[i]*BAKE_SUN_X+N[i+2]*BAKE_SUN_Z,w=s>0?BAKE.warm*s:0;
          colors[i]=cr*f*(.93+.14*e)*(1+w);colors[i+1]=cg*f;colors[i+2]=cb*f*(1.08-.18*e)*(s>0?1-w:1-BAKE.cool*s);}}
      else{const r=cr*jv*jw,g=cg*jv,b=cb*jv/jw,warm=stadiumPiece?0:BAKE.warm,cool=stadiumPiece?0:BAKE.cool;
        for(let i=0;i<len;i+=3){const ny=N[i+1];let f=1;
          if(ny<-.5)f=.62;else if(ny>.7)f=1.03;else if(ny<.5){let t=(P[i+1]-gy)*.25;if(t>1)t=1;f=.68+.32*t*t*(3-2*t);}
          const s=N[i]*BAKE_SUN_X+N[i+2]*BAKE_SUN_Z;
          if(s>0){colors[i]=r*f*(1+warm*s);colors[i+2]=b*f*(1-warm*s);}else{colors[i]=r*f;colors[i+2]=b*f*(1-cool*s);}
          colors[i+1]=g*f;}}
      // A piece's own per-vertex tint (linear rgb, one triple per vertex: the west terrace's coursed stone, westTerrain.ts blockFace), on top of the baked light.
      {const tint=object.userData.vertexTint as Float32Array|undefined;if(tint&&tint.length===len)for(let i=0;i<len;i++)colors[i]*=tint[i];}
  };if(paceDue())yield;
  /** A piece's paint, far-fade foot, uv slot and marks (view: a direct-merge view whose uv / colour slots already exist). */
  const finishPiece=(geom:T.BufferGeometry,d:Piece,view:boolean,colorsOut?:Float32Array)=>{const {object,paint,fade,material,px,pz}=d;
    if(paint){const colors=colorsOut??new Float32Array(geom.getAttribute('position').count*3);bakePiece(geom,colors,object,paint,d.stadiumPiece,px,pz);if(!view)geom.setAttribute('color',new T.BufferAttribute(colors,3));}
    if(fade){const n=geom.getAttribute('position').count,u=view?geom.getAttribute('uv').array as Float32Array:new Float32Array(n*2);for(let i=0;i<n;i++){u[i*2]=px;u[i*2+1]=pz;}if(!view)geom.setAttribute('uv',new T.BufferAttribute(u,2));}
    if(!geom.getAttribute('uv'))geom.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(geom.getAttribute('position').count*2),2));
    {const glow=object.userData.machineGlow as [number,boolean|'lantern']|undefined;if(glow&&paint)markMachineGlow(geom,glow[0],glow[1]);}// night glow (machineNightGlow.ts)
    {const at=object.userData.clothAt as [number,number,(x:number,y:number,z:number)=>readonly [number,number]]|undefined,cloth=(object.userData.cloth as Float32Array|undefined)??(at&&clothFromWorld(geom,at[0],at[1],at[2]));if(cloth&&paint&&!fade&&material.userData.clothWind)markCloth(geom,cloth);}// cloth in the wind (clothWind.ts): flags, bunting, washing; far-fade pieces keep their pivot in the slot and stay still
    {const rock=object.userData.swayRock as [number,number,number]|undefined;if(rock&&paint)markSway(geom,rock[0],rock[1],rock[2]);if(paint&&!fade)WALLS.m?.finishWall(geom,(colorsOut??geom.getAttribute('color').array) as Float32Array,object,buildings[buildingAt(px,pz)]?.name);}// soft sweep: the café rowboat rocks with the island wind (0 draws)
    if(!view&&!geom.index)geom.setIndex(Array.from({length:geom.getAttribute('position').count},(_,i)=>i));
  };if(paceDue())yield;
  const directMerge=geoMemOn('direct');
  const size=(b:Batch)=>b.geometries.length+b.pieces.length;
  /** World bounds of a piece's vertices (the same numbers as computeBoundingBox on its transformed clone). */
  const DIRECT_ATTRS=new Set(['position','normal','uv','color']);if(paceDue())yield;
  /** Every piece: only plain Float32 position / normal / uv / colour (no morphs), and the same final attribute set and colour width. */
  const directWhy=(pieces:readonly Piece[]):string=>{let sig='';
    for(const d of pieces){const g=d.object.geometry;if(Object.keys(g.morphAttributes).length||g.morphTargetsRelative)return 'morph';const names:string[]=[];
      for(const k in g.attributes){const a=g.attributes[k] as T.BufferAttribute&{isInstancedBufferAttribute?:boolean;isInterleavedBufferAttribute?:boolean;isBufferAttribute?:boolean};
        if(a.isInterleavedBufferAttribute)return 'interleaved:'+k;if(!a.isBufferAttribute)return 'notattr:'+k;
        // extra shader attributes (aVerge, aTree, aTrail...): copied as they are, like mergeGeometries does; same type / width in every piece
        if(!DIRECT_ATTRS.has(k)){if(!geoMemOn('kit'))return 'extra:'+k;/* prebuilt-3: extra attributes go direct only with mem_kit (pre-built line); the live line merges them with mergeGeometries */if(a.isInstancedBufferAttribute)return 'instanced';names.push(k+'/'+a.array.constructor.name+'/'+a.itemSize+'/'+a.normalized+'/'+(a as T.BufferAttribute&{gpuType?:number}).gpuType);continue;}/* not instanceof: BufferGeometryUtils' attributes come from another three instance in Node tests */if(a.isInstancedBufferAttribute)return 'instanced';if(a.normalized)return 'normalized:'+k;if(!(a.array instanceof Float32Array))return 'type:'+k+':'+a.array.constructor.name;
        if(a.itemSize!==(k==='uv'?2:k==='color'?a.itemSize:3)||k==='color'&&a.itemSize!==3&&a.itemSize!==4)return 'itemSize:'+k+a.itemSize;names.push(k);}
      if(!g.attributes.position)return 'noposition';
      const color=d.paint?3:(g.attributes.color?.itemSize??0),s2=names.filter(k=>k==='normal'||k.includes('/')).sort().join()+'|'+color;if(!sig)sig=s2;else if(sig!==s2)return 'mixed:'+sig+'/'+s2;}
    return '';};if(paceDue())yield;
  const directFits=(pieces:readonly Piece[])=>!directWhy(pieces);
  // Scratch for the attributes that are packed or copied at the end of each chunk (grown, reused: nothing per piece, nothing per chunk).
  let scrN=new Float32Array(0),scrC=new Float32Array(0),scrU=new Float32Array(0),scrI=new Uint32Array(0);
  const vA=new T.Vector3(),nM=new T.Matrix3();if(paceDue())yield;
  /** The finished corners [v0, v0 + n) of a guest's piece (placeGuest: the roofs' things, the lawns' plants; Dec 29 2026): corners equal in every number are kept once, in the order they come. `onceAt` says where each went;
   *  returns how many are left. Triangles, their order and what they look like stay; a phone holds and unpacks fewer numbers (areaPacks.ts NEAR_BUDGET counts them). */
  let onceAt=new Uint32Array(0),onceTab=new Int32Array(0),pieceCorners:number[]=[];
  const once=(v0:number,n:number,A:readonly (readonly [T.TypedArray,number])[]):number=>{let size=64;while(size<n*2)size*=2;if(onceTab.length<size)onceTab=new Int32Array(size);onceTab.fill(-1,0,size);if(onceAt.length<n)onceAt=new Uint32Array(n);
    let w=0;for(let i=0;i<n;i++){let h=0;for(const [a,s] of A)for(let q=(v0+i)*s,e=q+s;q<e;q++)h=Math.imul(h^a[q]*8192,16777619);let k=(h^h>>>15)&size-1,j=onceTab[k];
      for(;j>=0;k=k+1&size-1,j=onceTab[k]){let same=true;for(const [a,s] of A)for(let q=0;same&&q<s;q++)same=a[(v0+i)*s+q]===a[(v0+j)*s+q];if(same)break;}
      if(j<0){onceTab[k]=j=w++;if(j<i)for(const [a,s] of A)for(let q=0;q<s;q++)a[(v0+j)*s+q]=a[(v0+i)*s+q];}onceAt[i]=j;}
    return w;};
  /** The same for a piece that is merged as a geometry of its own (`&mem_direct=0`). */
  const onceOf=(g:T.BufferGeometry,u:Record<string,unknown>)=>{if(!u.guest&&!u.once)return g;g.userData.once=true;const A=Object.values(g.attributes) as T.BufferAttribute[],left=once(0,A[0].count,A.map(a=>[a.array,a.itemSize])),x=g.index!;for(let i=0;i<x.count;i++)x.setX(i,onceAt[x.getX(i)]);
    for(const k in g.attributes){const a=g.attributes[k] as T.BufferAttribute;g.setAttribute(k,new T.BufferAttribute(a.array.slice(0,left*a.itemSize),a.itemSize,a.normalized));}return g;};
  /** One chunk's merged geometry, written directly: positions into their final Float32 array, normals / colours / uv into scratch then
   *  packed (vertexPack.packValues), the index into scratch then Uint16 / Uint32 by the same rule as mergeGeometries. */
  const mergeDirect=(pieces:readonly Piece[],material:T.Material,pack:boolean,uvPack:boolean,dropUv:boolean):T.BufferGeometry=>{
    const g0=pieces[0].object.geometry,hasN=!!g0.attributes.normal,cw=pieces[0].paint?3:(g0.attributes.color?.itemSize??0);
    let V=0,I=0;for(const d of pieces){const g=d.object.geometry,n=g.attributes.position.count;V+=n;I+=g.index?g.index.count:n;}
    const P=new Float32Array(V*3);
    const extras:{k:string;out:T.TypedArray;item:number;src:T.BufferAttribute}[]=[];
    for(const k in g0.attributes)if(!DIRECT_ATTRS.has(k)){const a=g0.attributes[k] as T.BufferAttribute,C=a.array.constructor as new(n:number)=>T.TypedArray;extras.push({k,out:new C(V*a.itemSize),item:a.itemSize,src:a});}
    const copyExtras=(G:T.BufferGeometry,v:number,n:number)=>{for(const e of extras)e.out.set((G.attributes[e.k].array as T.TypedArray).subarray(0,n*e.item),v*e.item);};
    if(hasN&&scrN.length<V*3)scrN=new Float32Array(Math.ceil(V*3*1.25));if(cw&&scrC.length<V*cw)scrC=new Float32Array(Math.ceil(V*cw*1.25));
    if(scrU.length<V*2)scrU=new Float32Array(Math.ceil(V*2*1.25));if(scrI.length<I)scrI=new Uint32Array(Math.ceil(I*1.25));
    let v0=0,i0=0,maxIndex=0;pieceCorners=[];const sets:[T.TypedArray,number][]=[[P,3],[scrU,2]];if(hasN)sets.push([scrN,3]);if(cw)sets.push([scrC,cw]);for(const e of extras)sets.push([e.out,e.item]);
    for(const d of pieces){const g=d.object.geometry,sp=g.attributes.position as T.BufferAttribute,n=sp.count,m=d.matrix;
      if(d.geom){const G=d.geom,A=(k:string)=>G.attributes[k].array as Float32Array;P.set(A('position'),v0*3);if(hasN)scrN.set(A('normal'),v0*3);scrU.set(A('uv'),v0*2);if(cw)scrC.set(A('color'),v0*cw);copyExtras(G,v0,n);
        if(d.wind){const view=new T.BufferGeometry();view.setAttribute('position',new T.BufferAttribute(P.subarray(v0*3,(v0+n)*3),3));view.setAttribute('uv',new T.BufferAttribute(scrU.subarray(v0*2,(v0+n)*2),2));markSway(view,d.wind[0],d.wind[1],d.wind[2]);}
        const gi=G.index!;for(let j=0,c=gi.count;j<c;j++){const x=gi.getX(j)+v0;scrI[i0+j]=x;if(x>maxIndex)maxIndex=x;}i0+=gi.count;v0+=n;pieceCorners.push(n);continue;}
      copyExtras(g,v0,n);
      for(let i=0;i<n;i++){vA.fromBufferAttribute(sp,i).applyMatrix4(m);const o=(v0+i)*3;P[o]=vA.x;P[o+1]=vA.y;P[o+2]=vA.z;}
      const view=new T.BufferGeometry();view.setAttribute('position',new T.BufferAttribute(P.subarray(v0*3,(v0+n)*3),3));
      if(hasN){const sn=g.attributes.normal as T.BufferAttribute;nM.getNormalMatrix(m);for(let i=0;i<n;i++){vA.fromBufferAttribute(sn,i).applyNormalMatrix(nM);const o=(v0+i)*3;scrN[o]=vA.x;scrN[o+1]=vA.y;scrN[o+2]=vA.z;}
        view.setAttribute('normal',new T.BufferAttribute(scrN.subarray(v0*3,(v0+n)*3),3));}
      const su=g.attributes.uv as T.BufferAttribute|undefined,uvs=scrU.subarray(v0*2,(v0+n)*2);if(su)uvs.set((su.array as Float32Array).subarray(0,n*2));else uvs.fill(0);
      view.setAttribute('uv',new T.BufferAttribute(uvs,2));
      let colors:Float32Array|undefined;
      if(cw){colors=scrC.subarray(v0*cw,(v0+n)*cw);if(d.paint)colors.fill(0);else colors.set((g.attributes.color.array as Float32Array).subarray(0,n*cw));view.setAttribute('color',new T.BufferAttribute(colors,cw));}
      finishPiece(view,d,true,d.paint?colors:undefined);
      if(d.wind)markSway(view,d.wind[0],d.wind[1],d.wind[2]);
      const idx=g.index;if(d.object.userData.guest||d.object.userData.once){const left=once(v0,n,sets),c=idx?idx.count:n;for(let j=0;j<c;j++)scrI[i0+j]=v0+onceAt[idx?idx.getX(j):j];i0+=c;v0+=left;maxIndex=v0-1;pieceCorners.push(left);continue;}
      if(idx){for(let j=0,c=idx.count;j<c;j++){const x=idx.getX(j)+v0;scrI[i0+j]=x;if(x>maxIndex)maxIndex=x;}i0+=idx.count;}else{for(let j=0;j<n;j++)scrI[i0+j]=v0+j;i0+=n;if(v0+n-1>maxIndex)maxIndex=v0+n-1;}
      v0+=n;pieceCorners.push(n);}
    const less=v0<V;V=v0;const merged=new T.BufferGeometry();merged.setAttribute('position',new T.BufferAttribute(less?P.slice(0,V*3):P,3));
    if(hasN)merged.setAttribute('normal',packValues('normal',scrN.subarray(0,V*3),3,{pack,dropZeroUv:false})!);
    {const u=packValues('uv',scrU.subarray(0,V*2),2,{pack:uvPack,dropZeroUv:uvPack&&dropUv,material});if(u)merged.setAttribute('uv',u);}
    if(cw)merged.setAttribute('color',packValues('color',scrC.subarray(0,V*cw),cw,{pack,dropZeroUv:false})!);
    for(const e of extras){const a=new T.BufferAttribute(less?e.out.slice(0,V*e.item):e.out,e.item,e.src.normalized),gt=(e.src as T.BufferAttribute&{gpuType?:number}).gpuType;if(gt!==undefined)(a as T.BufferAttribute&{gpuType?:number}).gpuType=gt;merged.setAttribute(e.k,a);}
    merged.setIndex(new T.BufferAttribute(maxIndex>=65535?scrI.slice(0,I):Uint16Array.from(scrI.subarray(0,I)),1));
    return merged;};if(paceDue())yield;
  const worldBox=(o:T.Mesh)=>{if(o.geometry.userData.imgFreed){/* image mode: arrays freed; this record's bounds are replaced from the bake ('final') */const fb=o.geometry.boundingBox;return fb?fb.clone().applyMatrix4(o.matrixWorld):new T.Box3();}const p=o.geometry.getAttribute('position'),b=new T.Box3(),v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);b.expandByPoint(v.set(Math.fround(v.x),Math.fround(v.y),Math.fround(v.z)));}return b;};// fround: the clone stored Float32
  /** A guest's batch (placeGuest; guests are batched last, so they find what is there): with the cell's casting dressing, else in its plain batch, else
   *  in the nearest neighbour's. Only an island cell with nothing painted round it gets a batch for a guest. */
  const guestKey=(own:string,paint:string,cast:boolean,x:number,z:number)=>{const cx=Math.floor(x/50),cz=Math.floor(z/50),near:[number,number,number][]=[[0,cx,cz],[x-cx*50,cx-1,cz],[cx*50+50-x,cx+1,cz],[z-cz*50,cx,cz-1],[cz*50+50-z,cx,cz+1]];
    for(const [,i,j] of near.sort((a,b)=>a[0]-b[0])){const k=`${i}:${j}:${paint}:`;if(cast&&batches.has(k+'true:cd'))return k+'true:cd';if(batches.has(k+'true'))return k+cast;if(!cast&&batches.has(k+'false'))return k+'false';}return own;};
  const batchObject=(object:T.Object3D)=>{
    if(!(object instanceof T.Mesh)||object.userData.umbrellaAnimated||object.userData.ownDraw||object.parent===ferry||Array.isArray(object.material))return;
    // Heat trim 1 (comicHeatTrim.ts, comic look only): small comic dressing is painted and receives shadows but does not cast.
    if(trimShadow&&object.castShadow&&(object.userData.comicFlush===true||object.userData.comicDress===true&&!object.userData.lampFar&&!object.userData.lampNear&&comicSmallCaster(object,designedShape(object)))){object.castShadow=false;object.userData.paintNoShadow=true;}
    object.getWorldPosition(position);
    // West Stadium pieces (userData.stadiumPaint, stadiumWorld.ts) take a night-fill twin of their paint (stadiumNight.ts), shadowed
    // or not (the line markings), all keyed to the stadium's centre cell: two bowl-wide batches instead of a paint split per chunk.
    const stadiumPiece=object.userData.stadiumPaint===true;
    const paint=stadiumPiece?stadiumPaintFor(object.material):object.castShadow||object.userData.paintNoShadow===true?paintMaterials.get(object.material):undefined;// paintNoShadow (comic beach marks): painted, out of the shadow pass
    // Far fade (lib/graphics/farFade.ts, Nov 28 2026 budget pass): small comic dressing pieces go to their paint's far-fade twin (own batch
    // per chunk), shrinking to nothing 62 to 86 m from the camera; the uv slot carries the piece's foot (no wind, no glow on them).
    const fade=paint&&object.userData.farFade===true&&!stadiumPiece&&!object.userData.machineGlow&&!object.userData.swayRock?farFadeOf(paint):undefined;
    const material=fade??paint??object.material;
    // userData.batchCell (Nov 26 2026): a small piece that sits just over a cell border joins its neighbour's batch (no batch of its own)
    const own=`${stadiumPiece&&paint?(object.userData.batchCell as string|undefined)??STADIUM_CELL/* round3-merge: a stadium piece may name its own cell (the s2 screen frames) */:(object.userData.batchCell as string|undefined)??`${Math.floor(position.x/50)}:${PLAZA_ROAD&&position.x>-141&&position.x<-50&&position.z>-77&&position.z<-30?-2/* stadium-plaza (lag_stadium2): the plaza on the z -53.5 axis straddles the z -50 cell line: its pieces join the -2 row's batches (no second batch per material) */:Math.floor(position.z/50)}`}:${material.uuid}:${object.castShadow}${trimShadow&&object.castShadow&&object.userData.comicDress===true&&!object.userData.lampFar&&!object.userData.lampNear?':cd':''}`;// :cd = comic dressing that casts (heat trim 3: shadow cut-off by distance)
    const key=object.userData.guest===true?guestKey(own,material.uuid,object.castShadow,position.x,position.z):own;
    // Direct merge (vertexPack.ts, Nov 30 2026 memory lane C; `&mem_direct=0` = the clone-per-piece path): the piece is only described
    // here; the merge writes its transformed vertices straight into the chunk's final arrays (no clone, no filler, no merge copy).
    const d:Piece={object,matrix:directMerge?object.matrixWorld.clone():object.matrixWorld,paint,fade,material,stadiumPiece,px:position.x,pz:position.z};
    // Cloth pieces are finished here, in traverse order, even in the direct merge: clothWind's ids and seeds are handed out island-wide in call order.
    const eager=directMerge&&!!(object.userData.cloth||object.userData.clothAt),built=directMerge&&!eager?null:object.geometry.clone().applyMatrix4(object.matrixWorld);
    if(built)finishPiece(built,d,false);if(eager)d.geom=built!;const geom=eager||!built?null:onceOf(built,object.userData);
    let batch=batches.get(key);if(!batch){batch={material,castShadow:object.castShadow,geometries:[],pieces:[],kinds:[]};batches.set(key,batch);}if(geom)batch.geometries.push(geom);else batch.pieces.push(d);batch.kinds.push((object.userData.propTag as PropTag|undefined)?.kind??'');original.push(object);if(object.userData.depthColors)batch.depthPiece=size(batch)-1;
    {const far=object.userData.lampFar as number[]|undefined,near=object.userData.lampNear as number[]|undefined,lod=far?1:near?2:0;if(lod||batch.lod){batch.lod??=new Array(size(batch)-1).fill(0);batch.lod.push(lod);}
     if(near){batch.lamps??=[];const L=batch.lamps;let seen=false;for(let i=0;i<L.length;i+=3)if(L[i]===near[0]&&L[i+2]===near[2]){seen=true;break;}if(!seen)L.push(near[0],near[1],near[2]);}}
    const tag=(object.userData.propTag??object.userData.dressTag/* kick-react: comic dressing (dressReact.ts) */) as PropTag|undefined;
    const gid=object.userData.gashaponId as string|undefined;if(gid){let list=gashaponPieces.get(gid);if(!list)gashaponPieces.set(gid,list=[]);list.push({batch,index:size(batch)-1});}// gashapon live swap (gashaponStatic)
    // Dress lettering (dressReact.ts quadTagger): the quads of a tagged kit inside its place's one sign mesh join that kit's prop.
    {const runs=object.userData.propQuads as [PropTag,number,number][]|undefined;if(runs){const pa=object.geometry.getAttribute('position') as T.BufferAttribute,freed=!!object.geometry.userData.imgFreed,v=new T.Vector3();
     for(const [qt,first,count] of runs){const record=propRecords.get(qt);if(!record||first+count>pa.count&&!freed)continue;record.pieces.push({batch,index:size(batch)-1,sub:[first,count],...(qt.kind==='net'?{gain:.1}:{})/* kick-react2: a cage's name board hangs on its stiff frame (comicHarbour.ts FRAME_GAIN) */});
      if(!freed)for(let i=first;i<first+count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(object.matrixWorld);record.bounds.expandByPoint(v.set(Math.fround(v.x),Math.fround(v.y),Math.fround(v.z)));}}}}
    if(tag){let record=propRecords.get(tag);if(!record){record={pieces:[],bounds:new T.Box3()};propRecords.set(tag,record);}record.bounds.union(worldBox(object));const rg=tag.dress?object.geometry.userData.propRigid as [number,number]|undefined:undefined;/* kick-react2: the frame stiff, the rest moves */
     if(rg)record.pieces.push({batch,index:size(batch)-1,sub:[0,rg[0]],gain:rg[1]},{batch,index:size(batch)-1,sub:[rg[0],-1]});else record.pieces.push({batch,index:size(batch)-1});}
  };if(paceDue())yield;
  const imgOrder=image?traversalMaterialOrder(town):null;// stable material keys (prebuiltMeta.ts): the shells still carry their materials here
  {wBeacon('w:batch-objects');const all:T.Object3D[]=[],guests:T.Object3D[]=[];town.traverse(o=>{(o.userData.guest===true?guests:all).push(o);});for(const o of guests)all.push(o);
   // prebuilt-4 (Dec 1 2026, `&pb_slice=0` off): in image mode the pieces' arrays are already freed, so a 500-object slice is a few ms;
   // its 43 yields each waited for an idle period, which Safari (no requestIdleCallback) makes a 60 ms timer: 2.8 s in WebKit. Image
   // mode yields by time instead (a slice of at most IMG_SLICE_MS). The device build keeps its 500-object slices.
   const timed=image&&imgSliceOn();let t0=performance.now();
   for(let i=0;i<all.length;i++){if(paceDue())yield;batchObject(all[i]);if(timed?(i&63)===63&&(performance.now()-t0>IMG_SLICE_MS||paceDue()):i%500===499){yield;t0=performance.now();}}}if(paceDue())yield;
  // One batch for one paint in one cell (Dec 29 2026, comicTrim fold): what does not cast stood in a batch of its own beside the casting batch
  // of the same paint: two draws a frame for one paint. Its pieces now join that batch, behind everything that casts, and the shadow pass stops
  // before them (lod 3, shadowCount below), as it always did before the kerb piece. Not a `:cd` batch: its shadow is cut off as a whole.
  // The ready-made island was baked with the same rule (prebuiltIsland.ts prebuiltSlots knows it).
  const foldOn=comicTrim('fold');if(foldOn){const plain=new Set<T.Material>(paintBatches.values()),into=new Map<Batch,{twin:Batch;at:number}>();
   for(const [key,batch] of batches){if(paceDue())yield;if(batch.castShadow||!plain.has(batch.material)||!key.endsWith(':false')||batch.lod?.includes(1))continue;const twin=batches.get(key.slice(0,-5)+'true');if(!twin)continue;
    const at=size(twin),n=size(batch);twin.lod??=new Array(at).fill(0);for(let i=0;i<n;i++)twin.lod.push(batch.lod?.[i]===2?2:3);for(const g of batch.geometries)twin.geometries.push(g);for(const d of batch.pieces)twin.pieces.push(d);for(const k of batch.kinds)twin.kinds.push(k);
    if(batch.lamps){const L=twin.lamps??=[];for(let i=0;i<batch.lamps.length;i+=3){let seen=false;for(let j=0;j<L.length;j+=3)if(L[j]===batch.lamps[i]&&L[j+2]===batch.lamps[i+2]){seen=true;break;}if(!seen)L.push(batch.lamps[i],batch.lamps[i+1],batch.lamps[i+2]);}}
    into.set(batch,{twin,at});batches.delete(key);}
   if(into.size){const move=(list:{batch:Batch;index:number}[])=>{for(const p of list){const f=into.get(p.batch);if(f){p.batch=f.twin;p.index+=f.at;}}};for(const r of propRecords.values()){if(paceDue())yield;move(r.pieces);}for(const l of gashaponPieces.values()){if(paceDue())yield;move(l);}}}if(paceDue())yield;
  // Far lamps (Leftovers A, Nov 26 night; lampPost.ts LAMP_LOD): a batch holding lamps is ordered [far twins | the rest | what does not cast
  // (lod 3) | kerb piece | near lamps], so each frame draws ONE contiguous range: the near lamps (from the end of the twins) or the twins (up to the near
  // lamps). Every reference to a piece's index (prop records, gashapon pieces, kinds, the kerb piece) moves with it.
  {const moved=new Map<Batch,number[]>();
   for(const batch of batches.values()){if(paceDue())yield;const n=size(batch),kerbLate=foldOn&&batch.depthPiece!==undefined&&batch.depthPiece!==n-1;/* guests came after the kerb piece: it goes last again (comic look only: the shipped look stays byte for byte) */if(kerbLate)batch.lod??=new Array(n).fill(0);const lod=batch.lod;if(!lod||!kerbLate&&!lod.some(v=>v))continue;const order:number[]=[];
    for(let i=0;i<n;i++){if(paceDue())yield;if(lod[i]===1)order.push(i);}for(let i=0;i<n;i++){if(paceDue())yield;if(!lod[i]&&i!==batch.depthPiece)order.push(i);}for(let i=0;i<n;i++){if(paceDue())yield;if(lod[i]===3&&i!==batch.depthPiece)order.push(i);}if(batch.depthPiece!==undefined&&lod[batch.depthPiece]!==1&&lod[batch.depthPiece]!==2)order.push(batch.depthPiece);for(let i=0;i<n;i++){if(paceDue())yield;if(lod[i]===2)order.push(i);}
    const at=new Array(n);order.forEach((old,i)=>{at[old]=i;});if(batch.geometries.length)batch.geometries=order.map(i=>batch.geometries[i]);if(batch.pieces.length)batch.pieces=order.map(i=>batch.pieces[i]);batch.kinds=order.map(i=>batch.kinds[i]);batch.lod=order.map(i=>lod[i]);
    if(batch.depthPiece!==undefined)batch.depthPiece=at[batch.depthPiece];moved.set(batch,at);}
   if(moved.size){const fix=(list:{batch:Batch;index:number}[])=>{for(const p of list){const at=moved.get(p.batch);if(at)p.index=at[p.index];}};
    for(const r of propRecords.values()){if(paceDue())yield;fix(r.pieces);}for(const l of gashaponPieces.values()){if(paceDue())yield;fix(l);}}}if(paceDue())yield;
  // Island wind (Nov 8 2026, lib/graphics/islandWind.ts): trees, palms and bushes in the plain-paint chunks get per-vertex sway
  // weights (UV slot, unused there) from their own height; no new material, mesh or draw call.
  {const shared=new Set<T.Material>(paintBatches.values());for(const [tag,record] of propRecords){if(paceDue())yield;const amp=tag.dress?0/* kick-react: the dressing's wind stays as it was */:WIND_SWAY_KINDS[tag.kind];if(!amp)continue;
    const y0=record.bounds.min.y,h=record.bounds.max.y-y0;for(const piece of record.pieces){if(paceDue())yield;if(shared.has(piece.batch.material)){const g=piece.batch.geometries[piece.index];if(g){markSway(g,y0,h,amp);onceOf(g,g.userData);}else piece.batch.pieces[piece.index].wind=[y0,h,amp];}}}}
  yield;
  wBeacon('w:chunk-merge');dlMark('merge');/* dl-area ledger (off: nothing) */if(paceDue())yield;
  let merges=0;const packChunks=geoMemOn('pack'),packUv=geoMemOn('uv');
  // Image mode (lib/town/prebuiltIsland.ts): no merge. One mesh per baked chunk, material by stable key, filled from the streamed packs;
  // the build waits here for the last pack ("island ready"). A one-go build (Town took the warm island early) cannot wait: fallback.
  if(image){
    const order=[...imgOrder!,...[...batches.values()].map(b=>b.material as T.Material)],keyCtx={order},byKey=new Map<string,T.Material>(),byMat=new Map<string,T.Material>();
    for(const [key,batch] of batches){if(paceDue())yield;const mat=batch.material as T.Material,rest=key.replace(mat.uuid+':',''),parts=rest.split(':');const mk=stableMaterialKey(mat,keyCtx);byMat.set(mk,mat);byKey.set(chunkKey(parts[0]+':'+parts[1],mk,parts[2]==='true',rest.endsWith(':cd')),mat);}
    {const g=globalThis as unknown as {__pbKeyProbe?:boolean;__pbKeyRowsImage?:unknown};if(g.__pbKeyProbe)g.__pbKeyRowsImage=[...byKey].map(([key,mat])=>({key,sig:materialSignature(mat)}));}// key probe (scripts/pbexact-dump.cjs --compare-keys)
    for(const {mesh,neon} of prebuiltSlots(scene,snapIn?new Map()/* snapshot mode: every chunk binds by its table key only */:byKey,snapIn?snapIn.mats.byKey:byMat)){if(paceDue())yield;mergedMeshes.push(mesh);if(neon){arcadeNeonTubes=mesh;arcadeNeonSphere.center.copy(mesh.geometry.boundingSphere!.center);}}
    merges=mergedMeshes.length;const coarse=typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(pointer: coarse)').matches;
    void startPrebuiltStream(scene,{coarse,keepCpu:!!(globalThis as unknown as {__pbKeepCpu?:boolean}).__pbKeepCpu});
    while(prebuiltStreaming()){if(paceDue())yield;if(oneGo)throw new PrebuiltFallback('taken-early');yield prebuiltStreamPromise()!.catch(()=>undefined);}
    if(!prebuiltOn())throw new PrebuiltFallback('stream');// the stream failed (it has sent pb:fallback)
  }if(paceDue())yield;
  // snapshot mode: the leftovers in record order (pack meshes with the table's materials, the LIVE constructors' objects), after the
  // batching pass so it never sees them; the skipped builders' umbrella registrations (leftover canopies, baked target boxes)
  if(snapIn){const S=snapIn;try{
    placeSnapLeftovers(scene,S.data.handles,S.data.leftovers,k=>{const m=S.mats.byKey.get(k);if(!m)throw new Error('snap: no material '+k);return m;},r=>r.live==='ferry'||r.live==='trainTube'?'skip':snapLive?.get(r.name)??null);
    for(const u of S.data.handles.umbrellas??[]){if(paceDue())yield;const o=findByPath(scene,u.path.split('/')) as T.Mesh|null;if(!o)throw new Error('snap: umbrella '+u.path);{const l=shore()?0/* in its own bake already */:cove()?.liftWhole(o)??0;if(l)for(const b of u.boxes??[]){b[1]+=l;b[4]+=l;}}/* ?cove=1 */umbrellaReaction.register(o,u.floor??0,[],{boxes:u.boxes,radius:u.radius});}
    {const cb=(snapLive as Map<string,T.Object3D>|null)?.get('half-time-cafe-board');if(cb){town.add(cb);cb.updateMatrixWorld(true);}}/* snap-next: pb_tex's live chalkboard quad (café split; not in the snapshot, which was baked with pb_tex off) */
    ferry.updateMatrixWorld(true);snapLive=null;snapRelease();beacon('snap:placed');
  }catch(e){snapFallback('place',e);prebuiltFail('snap');throw new PrebuiltFallback('snap');}}if(paceDue())yield;
  for(const [key,batch] of (image?new Map<string,Batch>():batches)){if(paceDue())yield;const {material,castShadow}=batch;
    const baked:T.BufferGeometry|null=null;
    // Direct merge: a batch whose pieces fit the direct writer (plain Float32 position / normal / uv / colour, one attribute set) is written
    // straight into its final arrays; any other batch is cloned and merged as before (same content either way).
    if(batch.pieces.length){const why=directWhy(batch.pieces);if(!why)packStats.direct++;else{packStats.fallback++;const r=packStats.why as Record<string,number>;r[why]=(r[why]??0)+1;}}
    if(!baked&&batch.pieces.length&&!directFits(batch.pieces)){batch.geometries=batch.pieces.map(d=>{const g=d.geom??d.object.geometry.clone().applyMatrix4(d.matrix);if(!d.geom)finishPiece(g,d,false);if(d.wind)markSway(g,d.wind[0],d.wind[1],d.wind[2]);return onceOf(g,d.object.userData);});batch.pieces=[];}
    const geometries=batch.geometries,direct=batch.pieces.length>0;
    const counts=direct?batch.pieces.map(d=>d.object.geometry.getAttribute('position').count):geometries.map(g=>g.getAttribute('position').count),icounts=direct?batch.pieces.map((d,i)=>d.object.geometry.index?d.object.geometry.index.count:counts[i]):geometries.map(g=>g.index!.count);
    // Compact vertex formats (vertexPack.ts, Nov 30 2026 memory lane C): uv as exact half float or dropped when all zero (`&mem_uv=0` off);
    // normals Int16n + colours Uint16n only with `&mem_pack=1` (off by default until the fishing backdrop reads normalized attributes).
    const neon=material===arcadeNeonGlass/* its colours are rewritten as floats (applyArcadeNeon) */,dropUv=!fadeMaterials.has(material as T.Material)&&!samplesUv(material as T.Material);
    const merged=baked??(direct?mergeDirect(batch.pieces,material,packChunks&&!neon,packUv&&!neon,dropUv):(packChunks||packUv)&&!neon?mergePacked(geometries,mergeGeometries,{material,dropZeroUv:dropUv,nc:packChunks,uv:packUv}):mergeGeometries(geometries));
    let vertex=0;batch.starts=(direct?pieceCorners:counts).map(c=>{const start=vertex;vertex+=c;return start;});
    // Fishing backdrop (lib/graphics/fishingBackdrop.ts): where each source piece starts in the merged buffer and its prop kind, so the
    // low-detail skyline can drop whole small props (every lamp, bench, sign) instead of half of one. Two small arrays per chunk.
    // Kerb depth (townDepth.ts): the chunk's kerb / contact-shade piece is the LAST piece of its paint batch and is left out of the
    // shadow pass (a 15 cm kerb or a pebble is below the shadow map's resolution; its shade is baked): drawRange for the depth
    // draw only (three's onBeforeShadow / onAfterShadow), and the phone's merged shadow proxies read userData.shadowCount.
    const lod=batch.lod,icount=(i:number)=>icounts[i],farIdx=lod?lod.reduce((a,v,i)=>v===1?a+icount(i):a,0):0,nearIdx=lod?lod.reduce((a,v,i)=>v===2?a+icount(i):a,0):0,flatIdx=lod?lod.reduce((a,v,i)=>v===3&&i!==batch.depthPiece?a+icount(i):a,0):0;/* the folded pieces: drawn, not in the shadow pass */
    const depthIndices=batch.depthPiece!==undefined&&batch.depthPiece===counts.length-1-(lod?lod.filter(v=>v===2).length:0)&&merged?.index?icount(batch.depthPiece):0;
    if(merged){merged.computeBoundingSphere();strayCutMerged(merged);/* SEO-REL-21: the AUDIT20-FIX 8 cut, as the pre-built path */const mesh=new T.Mesh(merged,material);batch.mesh=mesh;if(depthIndices||nearIdx||flatIdx){const count=merged.index!.count-depthIndices-nearIdx-flatIdx;mesh.userData.shadowCount=count;mesh.onBeforeShadow=()=>{merged.setDrawRange(0,count);};mesh.onAfterShadow=()=>{merged.setDrawRange(0,Infinity);};}
    // far lamps (lampPost.ts): near range [far twins' end, all] while a lamp of this chunk is within LAMP_LOD m, else [0, near lamps' start]
    if(nearIdx&&batch.lamps){const L=new Float32Array(batch.lamps),total=merged.index!.count,farEnd=total-nearIdx;mesh.userData.lampLod={farIdx,nearIdx,lamps:L.length/3};
     mesh.onBeforeRender=(_r,_s,camera)=>{const e=camera.matrixWorld.elements,r2=lampNear2();let near=false;for(let i=0;i<L.length;i+=3){const dx=L[i]-e[12],dy=L[i+1]-e[13],dz=L[i+2]-e[14];if(dx*dx+dy*dy+dz*dz<r2){near=true;break;}}
      if(near)merged.setDrawRange(farIdx,total-farIdx);else merged.setDrawRange(0,farEnd);};}if(material===arcadeNeonGlass){arcadeNeonTubes=mesh;arcadeNeonSphere.center.copy(merged.boundingSphere!.center);}mesh.name='island-chunk-'+key;mesh.userData.mergeIndex=merges;mesh.userData.pieces={starts:batch.starts,kinds:batch.kinds};mesh.castShadow=castShadow||palmsCast(batch.kinds,mesh.userData.shadowCount as number|undefined);if(fadeMaterials.has(material as T.Material))bindFarFade(mesh);if(key.endsWith(':cd')&&castShadow&&mesh.userData.shadowCount===undefined)bindShadowCut(mesh);mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;scene.add(mesh);mergedMeshes.push(mesh);}
    geometries.forEach(g=>g.dispose());
    if(++merges%12===0)yield;if(merges%100===0)beacon(`w:merged-${merges}`);
  }if(paceDue())yield;
  // Preload pass (Oct 9 2026): one pass per parent instead of a children.indexOf + splice per mesh (thousands of them: quadratic).
  // Same result and the same removed / childremoved events as removeFromParent.
  {const byParent=new Map<T.Object3D,Set<T.Object3D>>();for(const m of original){if(paceDue())yield;const p=m.parent;if(!p)continue;let s=byParent.get(p);if(!s)byParent.set(p,s=new Set());s.add(m);}
   for(const [p,gone] of byParent){if(paceDue())yield;const kids=p.children;let w=0;for(let r=0;r<kids.length;r++){if(paceDue())yield;const c=kids[r];if(!gone.has(c))kids[w++]=c;}kids.length=w;
    for(const c of gone){if(paceDue())yield;c.parent=null;c.dispatchEvent({type:'removed'});p.dispatchEvent({type:'childremoved',child:c});}}
   for(const m of original){if(paceDue())yield;m.geometry.dispose();}}if(paceDue())yield;
  // key probe (scripts/pbexact-dump.cjs --compare-keys): the device build's stable chunk keys AT BUILD TIME (later, the day / night
  // and fade code animates emissiveIntensity, opacity and colours, which are part of the fingerprint)
  if(!image){const g=globalThis as unknown as {__pbKeyProbe?:boolean;__pbKeyRows?:unknown};if(g.__pbKeyProbe){const ctx={order:chunkMaterialOrder(mergedMeshes)};
   g.__pbKeyRows=[...mergedMeshes].sort((a,b)=>(a.userData.mergeIndex as number)-(b.userData.mergeIndex as number)).map(m=>({i:m.userData.mergeIndex as number,key:chunkKeyOf(m,ctx),sig:materialSignature(m.material as T.Material)}));}}
  yield;
  wBeacon('w:cleanup');if(paceDue())yield;
  // Heat audit Sep 30 2026: the batching pass leaves ~170 unnamed Groups with nothing left inside. They drew nothing, but the renderer
  // still refreshed their matrices and walked them in both passes every frame. Only groups whose whole subtree is empty groups go.
  {const empty=(o:T.Object3D):boolean=>o.children.every(c=>c.type==='Group'&&empty(c));let pruned=0;
   for(const o of [...town.children]){if(paceDue())yield;if(o.type==='Group'&&!o.name&&empty(o)){o.removeFromParent();pruned++;}}town.userData.prunedEmptyGroups=pruned;}if(paceDue())yield;
  if(train)scene.add(train.tubeRoot);// Island Line tunnel tube: its own mesh, shown only near the portals (trainWorld.ts)
  // Island Line Phase 2 (trainRunning.ts): the three running trains, the crossings' arms and lamps and the departure boards.
  fixColliders(obstacles);/* GROUND-FIX: boxes with nothing there (colliderFixes.ts) */
  let trainRun:TrainRunning|null=null;if(train)try{trainRun=createTrainRunning(scene,obstacles);}catch(error){console.error('Island Line trains failed to build',error);}
  // Coral Cay sharks: added after the static batching pass so their instanced meshes stay separate (caySharks.ts).
  const sharks=createCaySharks(scene);if(paceDue())yield;
  // Manta rays round Coral Cay and both sandbars (cayMantas.ts): same frame hook and sleep rules as the sharks.
  const mantas=createCayMantas(scene);
  // Summit Isle's whale shark (whaleShark.ts, Oct 14 2026): one mesh, same frame hook and sleep rules. Its sharks and mantas are
  // the two creatures above (a 'summit' region / island in each).
  const whaleShark=createWhaleShark(scene);if(paceDue())yield;
  // Farm decorative planting: instanced, thinned on warm heat tiers (farmDecor.ts). Added after batching, like the sharks.
  const farmDecor=createFarmDecor(scene,coralCay.farmDecor);
  // Ground decals (groundDecals.ts): static instanced pebbles, shells, tufts and flowers, added after batching (it would merge them).
  const groundDecals=buildIslandDecals(town,{obstacles,buildings,roads,surfaceAreas,paved:[...roadJunctions,TOWN_SQUARE_PLATE,...((town.userData.lawnLife as {plan?:{pts?:readonly (readonly [number,number])[]}[]}|undefined)?.plan??[]).flatMap(i=>(i.pts??[]).map(([x,z])=>({x,z,w:.9,d:.9})))]});if(paceDue())yield;
  // Walk pockets closed (PLAY-SNAGS2, Dec 7 2026; pocketBridges.data.ts): invisible boxes over gaps a walker could wedge into but never
  // pass, pushed AFTER the scatter passes above so the seeded scatter is unchanged. Comic look only (its colliders were scanned).
  // rc-28: the rows are a lazy chunk in the browser (pocketBridges.ts). A sliced device build waits here for them (started when this
  // module was evaluated, so normally already here); the prebuilt image build never waits (its baked gameplay data carries them).
  if(comicOn()){let B=pocketBridgesNow();
   if(!B&&!bakedData){startPocketBridges();const t0=performance.now();
    while(!(B=pocketBridgesNow())&&!pocketBridgesFailed()&&!oneGo&&performance.now()-t0<POCKET_BRIDGES_WAIT_MS)yield;
    beacon('w:bridges '+(B?'wait '+Math.round(performance.now()-t0):pocketBridgesFailed()?'failed':oneGo?'none one-go':'cap'));}
   /* stadium-join: the switch-on rows (pocketBridges.s2.data.ts) are regenerated from the joined world's final colliders: no old-bowl filter */if(B)for(const b of B)obstacles.push({x:b[0],z:b[1],w:b[2],d:b[3],pocket:true});}
  // East Jetty lighthouse beam (lighthouseBeam.ts, Oct 13 2026): a slow rotating sweep + flash, night only (Nov 8 2026), no scene
  // lights. Added after batching like the sharks/mantas so its two meshes stay separate (they animate every frame it's on).
  const lighthouseBeam=createLighthouseBeam(scene,{x:JETTY_BEACON.x,z:JETTY_BEACON.z},LIGHTHOUSE.lampY);// the lamp, 1 m above the gallery railing
  const nightRoot=new T.Group();nightRoot.name='night-atmosphere';scene.add(nightRoot);if(paceDue())yield;
  const nightPools=new T.Group();nightPools.name='night-light-pools';nightPools.visible=false;nightRoot.add(nightPools);
  // One 32px radial texture, generated once, for all selected ground pools.
  // Separate spatial chunks retain local culling instead of one island-sized bound.
  // Nov 27 2026 (owner 247 / 248: "the light's radiation needs to spread out more naturally and fade out. it also gets cut off by the
  // path and ground"): a 64 px texture with a bright core and a long skirt that reaches 0 with no visible edge; every pool is round
  // (slightly oval where a site asked for a strip: POOL_OVAL) and 1.4x wider, centred under its lamp; and the pool material pulls each
  // vertex POOL_BIAS m toward the eye along its own view ray (same pixel, nearer depth), so one pool carries on across deck / path /
  // lawn / sand steps of a few decimetres instead of being cut by the higher surface, and also warms post feet, trunks, bench legs and
  // people standing in it. No light, no new draw, no texture read added. `?look=comic`: two soft bands (core, skirt), warm to lavender.
  // Owner 253 (same day): "way too harsh in shape, it should be fading out and more blur": no band step in either look. A 128 px
  // texture computed per texel: a small bright core (a narrow gaussian), a long gaussian skirt and a faint tail that reaches 0 at the
  // rim with zero slope, a slight warm -> neutral shift outward, and +-1 level of noise so the slow gradient never bands.
  const poolCanvas=document.createElement('canvas');poolCanvas.width=poolCanvas.height=128;if(paceDue())yield;
  const poolCtx=poolCanvas.getContext('2d')!;
  const poolImg=typeof poolCtx.createImageData==='function'?poolCtx.createImageData(128,128):null;// headless test canvases have no image data: the pool keeps a blank texture there
  if(poolImg&&poolImg.data){const img=poolImg,px=img.data;let sd=977;
   for(let y=0;y<128;y++){if(paceDue())yield;for(let x=0;x<128;x++){if(paceDue())yield;const r=Math.min(1,Math.hypot(x-63.5,y-63.5)/64),rim=(1-r)*(1-r)*(3-2*(1-r));
    const a=(.5*Math.exp(-r*r/.012)+.42*Math.exp(-r*r/.075)+.1*Math.exp(-r*r/.3))*rim;sd=(sd*1664525+1013904223)>>>0;const n=(sd/4294967296-.5)*2.2,o=(y*128+x)*4;
    px[o]=255;px[o+1]=Math.round(196+34*r);px[o+2]=Math.round(112+78*r);px[o+3]=Math.max(0,Math.min(255,Math.round(a*.86*255+n)));}}
   poolCtx.putImageData(img,0,0);}if(paceDue())yield;
  const poolTexture=new T.CanvasTexture(poolCanvas);poolTexture.colorSpace=T.SRGBColorSpace;textures.push(poolTexture);
  // Comic look, Nov 28 2026 (owner 283, the park at night: "harsh rings", near-white centres, cool white on a blue scene, every lamp
  // the same; his approved spec: a third dimmer, warm cream / peach, wider, a smooth continuous falloff, slight variety a lamp). The
  // rings were the 8-bit alpha: the long skirt is a handful of levels, each a visible step once the dark scene is encoded for the
  // screen (the +-1 noise only made the steps ragged). The comic pool is a HALF-FLOAT texture (128 px, linear filtered: no levels
  // to step between), one wide soft profile with no bright core (two gaussians, zero slope at the centre and at the rim), peak
  // COMIC_POOL_PEAK (was ~0.88). Its colour is a deep amber in linear terms: the pools ADD to the encoded picture, and on the blue
  // night ground a pale cream adds up to cool white (the first try); amber adds up to warm cream on paving and warm sand on grass. Every pool, glow spot, lantern pool and train glow shares it (one lamp language).
  const comicPool=comicOn();let poolMap:T.Texture=poolTexture;if(paceDue())yield;
  if(comicPool){const N=128,px=new Uint16Array(N*N*4),hf=T.DataUtils.toHalfFloat;
   for(let y=0;y<N;y++){if(paceDue())yield;for(let x=0;x<N;x++){if(paceDue())yield;const r=Math.min(1,Math.hypot(x-63.5,y-63.5)/63.5),rim=(1-r*r)*(1-r*r),a=(.5*Math.exp(-r*r/.05)+.5*Math.exp(-r*r/.2))*rim*COMIC_POOL_PEAK,o=(y*N+x)*4;
    px[o]=hf(1);px[o+1]=hf(.38-.08*r);px[o+2]=hf(.09-.03*r);px[o+3]=hf(a);}}
   const t=new T.DataTexture(px,N,N,T.RGBAFormat,T.HalfFloatType);t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;textures.push(t);poolMap=t;}if(paceDue())yield;
  const poolMaterial=new T.MeshBasicMaterial({map:poolMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});materials.push(poolMaterial);
  const poolBias=`#include <project_vertex>\nmvPosition.xyz*=1.-min(${POOL_BIAS.toFixed(2)}/max(length(mvPosition.xyz),1e-3),.5);gl_Position=projectionMatrix*mvPosition;`;
  poolMaterial.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',poolBias);};poolMaterial.customProgramCacheKey=()=>'night-pool-bias-v1';
  // Comic look: the train's headlamp beam is ONE quad of this material (trainNightGlow.ts cone: instance colour r + 8 marks it), drawn
  // as a cone computed per pixel (float: no steps): brightest at the nose, widening and fading along the quad, soft edges. Same
  // draw, same texture read; only the instance-colour variant of the program carries it.
  if(comicPool){poolMaterial.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',poolBias).replace('#include <common>','#include <common>\nvarying float vBeam;').replace('#include <color_vertex>','#include <color_vertex>\nvBeam=0.;\n#ifdef USE_INSTANCING_COLOR\nvBeam=step(6.,instanceColor.r)+step(14.,instanceColor.r);vColor.r-=8.*vBeam;\n#endif');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vBeam;').replace('#include <map_fragment>',`vec4 sampledDiffuseColor=texture2D(map,vMapUv);
if(vBeam>1.5){vec2 fp=vMapUv*2.-1.;fp*=fp;float ff=clamp(1.-dot(fp,fp),0.,1.);sampledDiffuseColor=vec4(1.,.76,.44,ff*ff*(3.-2.*ff));}
else if(vBeam>.5){float bt=1.-vMapUv.y,bw=.34+.66*bt,bx=(vMapUv.x-.5)*2./bw,be=max(0.,1.-bx*bx),bf=1.-bt;sampledDiffuseColor=vec4(1.,.6,.26,be*be*smoothstep(0.,.07,bt)*bf*sqrt(sqrt(bf))*(.3+.1/bw));}
diffuseColor*=sampledDiffuseColor;`);};poolMaterial.customProgramCacheKey=()=>'night-pool-comic-v5';}if(paceDue())yield;
  trainRun?.useNightPool(poolMaterial);// POLISH 3: the trains' night glow shares this material (trainNightGlow.ts)
  const poolGeometry=new T.PlaneGeometry(1,1);poolGeometry.rotateX(-Math.PI/2);
  const poolChunks=new Map<string,typeof lampSites>();
  for(const x of [81.5,90.5]){if(paceDue())yield;for(const z of [-61.4,-56.6]){if(paceDue())yield;lampSites.push({x,z,ground:.085+lateLift(x,z),poolWidth:13,poolDepth:10});}}if(paceDue())yield;
  for(const site of lampSites){if(paceDue())yield;const key=site.chunk??Math.floor(site.x/50)+':'+Math.floor(site.z/50);let chunk=poolChunks.get(key);if(!chunk){chunk=[];poolChunks.set(key,chunk);}chunk.push(site);}
  const poolMatrix=new T.Matrix4(),poolPosition=new T.Vector3(),poolScale=new T.Vector3(10,1,10),poolRotation=new T.Quaternion();
  const poolInstances:{site:LampSite;mesh:T.InstancedMesh;index:number}[]=[],poolTint=new T.Color();
  for(const [key,sites] of poolChunks){if(paceDue())yield;
    const mesh=new T.InstancedMesh(poolGeometry,poolMaterial,sites.length);mesh.name='night-pool-chunk-'+key;
    for(let i=0;i<sites.length;i++){if(paceDue())yield;const site=sites[i];poolInstances.push({site,mesh,index:i});poolPosition.set(site.x,site.ground,site.z);{const pw=site.poolWidth??STREET_POOL_SIZE,pd=site.poolDepth??STREET_POOL_SIZE,big=Math.max(pw,pd);poolScale.set(Math.max(pw,big*POOL_OVAL)*POOL_SPREAD,1,Math.max(pd,big*POOL_OVAL)*POOL_SPREAD);}
     if(comicPool&&site.flood){poolScale.set(site.poolWidth??40,1,site.poolDepth??30);mesh.setColorAt(i,poolTint.setRGB(COMIC_FLOOD_PEAK+16,COMIC_FLOOD_PEAK,COMIC_FLOOD_PEAK));}/* instance colour r + 16 marks the wash */
     else if(comicPool){/* slight variety a lamp, picked by its position: size 0.9 .. 1.16, strength 0.78 .. 1 */const h=comicPoolVary(site.x,site.z);poolScale.x*=.9+.26*h[0];poolScale.z*=.9+.26*h[0];mesh.setColorAt(i,poolTint.setScalar(.78+.22*h[1]));}
     if(nightLightOn()&&!site.flood)poolScale.setScalar(0);poolMatrix.compose(poolPosition,poolRotation,poolScale);mesh.setMatrixAt(i,poolMatrix);}
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false;nightPools.add(mesh);if(nightLightOn()&&!sites.some(s=>s.flood))mesh.visible=false;/* the lamp map has them; the mesh stays for the kicked lamps' and the ready-made island's references */
  }if(paceDue())yield;
  const detailPools=new T.Group();detailPools.name='night-detail-pools';nightPools.add(detailPools);
  const bedPoolMaterial=poolMaterial.clone();bedPoolMaterial.opacity=.3;materials.push(bedPoolMaterial);
  const bedPools=new T.InstancedMesh(poolGeometry,bedPoolMaterial,12);bedPools.name='garden-bed-glows';
  for(let i=0;i<12;i++){if(paceDue())yield;poolPosition.set(192+(i%4)*10,.625,-28+Math.floor(i/4)*11);poolScale.set(5.5,1,5.5);poolMatrix.compose(poolPosition,poolRotation,poolScale);bedPools.setMatrixAt(i,poolMatrix);}if(paceDue())yield;
  bedPools.computeBoundingSphere();bedPools.matrixAutoUpdate=false;detailPools.add(bedPools);
  const wallPoolMaterial=poolMaterial.clone();wallPoolMaterial.opacity=.42;materials.push(wallPoolMaterial);
  const practicePools=new T.InstancedMesh(poolGeometry,wallPoolMaterial,4);practicePools.name='practice-wall-light-wash';
  for(let i=0;i<4;i++){if(paceDue())yield;
    const wall=i>=2;poolPosition.set(i%2?162:150,wall?1.2:-.017,wall?-29.31:-20);
    poolScale.set(wall?15:17,1,wall?4.4:21);
    poolRotation.setFromAxisAngle(new T.Vector3(1,0,0),wall?Math.PI/2:0);
    poolMatrix.compose(poolPosition,poolRotation,poolScale);practicePools.setMatrixAt(i,poolMatrix);
  }if(paceDue())yield;
  practicePools.computeBoundingSphere();practicePools.matrixAutoUpdate=false;detailPools.add(practicePools);
  nightRoot.userData.detailPoolCount=16;
  // Polish Nov 27 2026 (owner shot 198, night: "the station lanterns needs light"): every paper lantern (the stations' and the Coral
  // Cay arch's) gets, at night only (this group), a warm pool on the floor under it and a soft halo round it (two crossed vertical
  // quads of the same additive glow, each both ways round): ONE instanced draw island-wide on the lamp pools' material (no new program, texture or light),
  // 2 triangles an instance. The lanterns themselves glow from inside (machineNightGlow.ts lantern flag).
  // Comic look (stations, Nov 28 2026): the lanterns are lit at Sunset too (at DUSK_LIT of their night strength), so their pools and
  // halos live in their own group, shown at night, and at Sunset under ?look=comic (updateTrafficSignals). Same draw, same material.
  const lanternPools=new T.Group();lanternPools.name='night-lantern-pools';lanternPools.visible=false;nightRoot.add(lanternPools);if(paceDue())yield;
  const lanternGlowMaterial=poolMaterial.clone();lanternGlowMaterial.opacity=.8;materials.push(lanternGlowMaterial);// same program (a clone), a softer halo over the lit paper
  // A station lantern hangs 0.7 m in front of the house wall: its halo is a soft disc just behind it (never over the lit paper) and a
  // warm wash on the wall; a lantern in the open (the arch) has two crossed discs, each both ways round (the glow is front-sided).
  {type Spot={x:number;y:number;z:number;floor:number;r:number;wx?:number;wz?:number};const spots:Spot[]=STATION_LANTERNS.map(l=>({...l,r:1}));for(const a of CAY_ARCH_LANTERNS){if(paceDue())yield;spots.push({...a,r:.8});}
   const n=spots.reduce((s,l)=>s+(l.wx!==undefined?4:6),0);
   if(spots.length){const glows=new T.InstancedMesh(poolGeometry,lanternGlowMaterial,n);glows.name='lantern-glows';const q=new T.Quaternion(),yawQ=new T.Quaternion(),up=new T.Vector3(0,1,0),out=new T.Vector3();let k=0;
    // Leftovers B (Nov 27, "the platform pool is faint"): the floor pool is two stacked discs of the same glow, a wide soft falloff
    // (3.4 m) plus a tight warm core (1.5 m) right under the lantern: the centre reads ~2x, the edge stays soft (not a brighter flat
    // disc; the lantern's own emission stays as it was, no peach). +2 triangles a lantern, same draw.
    poolRotation.identity();// audit Nov 27: the practice pools above leave it at 90° (a wall pool last), which stood every lantern's floor pool on edge
    for(const l of spots){if(paceDue())yield;for(const [size0,lift] of [[3.4,.03],[1.5,.035]] as const){if(paceDue())yield;const size=nightLightOn()?0:comicPool?(size0>2?4.6:0):size0;/* comic: one wider disc, no stacked core (the hard dot) */poolPosition.set(l.x,l.floor+lift,l.z);poolScale.set(size*l.r,1,size*l.r);poolMatrix.compose(poolPosition,poolRotation,poolScale);glows.setMatrixAt(k++,poolMatrix);}
     if(l.wx!==undefined&&l.wz!==undefined){q.setFromUnitVectors(up,out.set(-l.wx,0,-l.wz));
      for(const [back,size,dy] of [[.3,1.25,0],[.66,2.1,-.25]] as const){if(paceDue())yield;poolPosition.set(l.x+l.wx*back,l.y+dy,l.z+l.wz*back);poolScale.set(size,1,size);poolMatrix.compose(poolPosition,q,poolScale);glows.setMatrixAt(k++,poolMatrix);}continue;}
     for(const [yaw,tilt] of [[Math.PI/4,1],[-Math.PI/4,1],[Math.PI/4,-1],[-Math.PI/4,-1]]){if(paceDue())yield;q.setFromAxisAngle(new T.Vector3(1,0,0),tilt*Math.PI/2);yawQ.setFromAxisAngle(up,yaw);q.premultiply(yawQ);poolPosition.set(l.x,l.y,l.z);poolScale.set(1.35*l.r,1,1.35*l.r);poolMatrix.compose(poolPosition,q,poolScale);glows.setMatrixAt(k++,poolMatrix);}}
    glows.instanceMatrix.needsUpdate=true;glows.computeBoundingSphere();glows.matrixAutoUpdate=false;lanternPools.add(glows);nightRoot.userData.lanternGlows=spots.length;}}if(paceDue())yield;
  wBeacon('w:comic-glow');// Comic look: the "lit at Sunset / Night" glow spots (comicProps.ts glowSpot): one instanced draw island-wide on a clone of the lamp
  // pools' material (same program), its own group so it can show at Sunset as well (softer); nothing is built without spots.
  const duskGlowMaterial=poolMaterial.clone();materials.push(duskGlowMaterial);const duskGlows=new T.Group();duskGlows.name='comic-glow-spots';duskGlows.visible=false;nightRoot.add(duskGlows);
  if(comicOn())for(const g of vendingGlowSpots()){if(paceDue())yield;COMIC_GLOW_SPOTS.push({...g,halo:0});}if(paceDue())yield;// the vending machines' warm spill on the pavement (vendingComic.ts)
  if(comicOn()&&COMIC_GLOW_SPOTS.length){/* Nov 28 (owner 285, pools drawn as flickering stripes; and his lamp-pool ruling: softer, warm, no hard dot): ONE ground quad a spot (the second, smaller quad stacked 5 mm over it was the hard bright dot), drawn with a polygon offset so it never fights the paving it lies on, in a warm cream / peach. */duskGlowMaterial.polygonOffset=true;duskGlowMaterial.polygonOffsetFactor=-2;duskGlowMaterial.polygonOffsetUnits=-24;/* the comic pool texture is itself cream / peach (above) */
   const n=COMIC_GLOW_SPOTS.reduce((s,g)=>s+1+(g.halo?4:0),0),ways=shore()?.lampWays([...COMIC_GLOW_SPOTS.filter(g=>g.halo),...lampSites.filter(s=>!s.flood).map(s=>({x:s.x,y:s.ground+3.98,z:s.z})),...CAY_ARCH_LANTERNS],onFixedLand)??[],mesh=new T.InstancedMesh(poolGeometry,duskGlowMaterial,n+ways.length+(ways.length?shore()!.SPARE_WAYS:0)),q=new T.Quaternion(),yawQ=new T.Quaternion(),up=new T.Vector3(0,1,0),flat=new T.Quaternion();let k=0;
   for(const g of COMIC_GLOW_SPOTS){if(paceDue())yield;for(const [size0,lift] of [[g.r*1.12,0]] as const){if(paceDue())yield;const size=nightLightOn()?0:size0*(1.25+.3*comicPoolVary(g.x,g.z)[0]);/* wider (the profile has no core), a little variety */poolPosition.set(g.x,g.floor+lift,g.z);poolScale.set(size,1,size);poolMatrix.compose(poolPosition,shore()?.lean(q,g.x,g.z,size)??flat,poolScale);mesh.setMatrixAt(k++,poolMatrix);}
    if(g.halo)for(const [yaw,tilt] of [[Math.PI/4,1],[-Math.PI/4,1],[Math.PI/4,-1],[-Math.PI/4,-1]]){if(paceDue())yield;q.setFromAxisAngle(new T.Vector3(1,0,0),tilt*Math.PI/2);yawQ.setFromAxisAngle(up,yaw);q.premultiply(yawQ);poolPosition.set(g.x,g.y,g.z);poolScale.set(g.halo,1,g.halo);poolMatrix.compose(poolPosition,q,poolScale);mesh.setMatrixAt(k++,poolMatrix);}}
   mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();if(ways.length){/* ?shore=1 (shoreAll/lampWays.ts): the lamps by the water lay their light on the sea, in this same draw, after the sea's sheets */for(const l of ways)mesh.setMatrixAt(k++,shore()!.wayMatrix(poolMatrix,l));shore()!.dressWays(duskGlowMaterial);shore()!.spareWays(mesh,k);mesh.renderOrder=3;}mesh.matrixAutoUpdate=false;mesh.name='comic-glow-spot-instances';duskGlows.add(mesh);nightRoot.userData.comicGlowSpots=COMIC_GLOW_SPOTS.length;}if(paceDue())yield;
  // ?shore=1: the light of the bulbs over the streets (comicStreetBunting.ts), ONE draw for all of them, shown and hidden with the glow spots. Made here from the strings' data, not read from the bake.
  {const U=shore(),l=U&&comicOn()&&comicDevFlag('bunting')!=='0'?streetBulbs():null;if(U&&l?.bulbs.length){const m=U.stringLights(T,poolGeometry,l,U.townLift,{glsl:CLOTH_GLSL,uniforms:CLOTH_WIND,slot:ride=>packCloth(0,pennantA(ride),0,0,0,CLOTH_PENNANT)},{night:MACHINE_NIGHT,dusk:COMIC_DUSK});materials.push(m.material as T.Material);duskGlows.add(m);}}if(paceDue())yield;
  if(regionGlow)nightRoot.userData.regionGlowSpots=regionGlow;// the snapshot bake reads it (scripts/bake-island-snap.cjs handles.glowSpots)
  if(nightLightOn()&&comicOn()){/* ?shore=1: the lamps' light lies on whatever stands in it (nightLight.ts) */const spots:LampSpot[]=[...streetSpots(lampSites),...glowLight(COMIC_GLOW_SPOTS)];
   spots.push(...doorLight(spots),...STATION_LANTERNS.map(l=>({x:l.x,z:l.z,ground:l.floor,r:7,k:.6})));
   const panes:T.Mesh[]=[];scene.traverse(o=>{if((o as T.Mesh).material===windowPaint)panes.push(o as T.Mesh);});
   for(const m of panes){if(paceDue())yield;const p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal');if(p?.array?.length&&n?.array?.length)spots.push(...windowSpots(p.array,n.array,m.geometry.index?.array??null,lateLift));}if(paceDue())yield;
   drawLampMap(spots);nightRoot.userData.lampSpots=spots.length;}if(paceDue())yield;
  COMIC_GLOW_SPOTS.length=0;// consumed: a rebuilt world registers its own
  // Kick reactions: each tagged prop's coalesced vertex runs in the merged chunk buffers, and a lamp's night pool instance.
  const propSpecs:PropSpec[]=[];
  // The comic dressing's props (dressReact.ts) wait in dressSpecs: appended after every other row (gashapon below), so the island's
  // own rows keep their order and the bake's prop table only grows at its end.
  const dressSpecs:PropSpec[]=[];
  for(const [tag,{pieces,bounds}] of propRecords){if(paceDue())yield;
    const parts:PropSpec['parts']=[];
    for(const {batch,index,sub,gain} of pieces){if(paceDue())yield;const attribute=batch.mesh?.geometry.getAttribute('position') as T.BufferAttribute|undefined;if(!attribute||!batch.starts)continue;
      const at0=batch.starts[index],all=(batch.starts[index+1]??attribute.count)-at0,subN=sub?(sub[1]<0?all-sub[0]:sub[1]):all;if(sub&&(sub[0]+subN>all||subN<=0))continue;
      const start=at0+(sub?sub[0]:0),count=subN,run=parts.find(p=>p.attribute===attribute&&p.start+p.count===start&&p.gain===gain);
      if(run)run.count+=count;else parts.push({attribute,start,count,...(gain!==undefined?{gain}:{})});}
    if(!parts.length)continue;
    const cx=(bounds.min.x+bounds.max.x)/2,cz=(bounds.min.z+bounds.max.z)/2;
    const pool=tag.kind==='lamp'?poolInstances.find(p=>Math.abs(p.site.x-cx)<.6&&Math.abs(p.site.z-cz)<.6):undefined;
    (tag.dress?dressSpecs:propSpecs).push({kind:tag.kind,...(tag.dress?{dress:true as const}:{}),...(tag.cue?{cue:tag.cue}:{}),parts,min:{x:bounds.min.x,y:bounds.min.y,z:bounds.min.z},max:{x:bounds.max.x,y:bounds.max.y,z:bounds.max.z},...(pool?{light:{mesh:pool.mesh,index:pool.index}}:{})});
  }if(paceDue())yield;
  propSpecs.push(...plazaFlags.propSpecs);// the plaza flags sway on their own mesh's buffer (pole + cloth together)
  // Kick audit (Nov 13 2026; docs/kick-reactions-audit.md). A run's world bounds, read from its own vertices (world-space buffers).
  const runBounds=(runs:readonly {attribute:T.BufferAttribute;start:number;count:number}[])=>{const min={x:Infinity,y:Infinity,z:Infinity},max={x:-Infinity,y:-Infinity,z:-Infinity};
    for(const r of runs)for(let v=r.start;v<r.start+r.count;v++){const x=r.attribute.getX(v),y=r.attribute.getY(v),z=r.attribute.getZ(v);
      if(x<min.x)min.x=x;if(y<min.y)min.y=y;if(z<min.z)min.z=z;if(x>max.x)max.x=x;if(y>max.y)max.y=y;if(z>max.z)max.z=z;}
    return {min,max};};if(paceDue())yield;
  // The stadium's lamp posts, stair bollards and uplight fixtures: runs of their one merged lamp mesh (stadiumLights.ts propRuns).
  {const attribute=stadiumLights.lamps.geometry.getAttribute('position') as T.BufferAttribute;
    for(const r of stadiumLights.propRuns){if(paceDue())yield;const parts=[{attribute,start:r.start,count:r.count}],b=runBounds(parts),cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2;
      const pool=r.kind==='lamp'?poolInstances.find(p=>Math.abs(p.site.x-cx)<.6&&Math.abs(p.site.z-cz)<.6):undefined;
      propSpecs.push({kind:r.kind,parts,...b,...(pool?{light:{mesh:pool.mesh,index:pool.index}}:{})});}}if(paceDue())yield;
  // The stadium goals: each net's run of the nets' LineSegments joins its frame's 'goal' prop (the net billows, the frame shivers).
  if(stadiumGoalNets.nets){const attribute=stadiumGoalNets.nets.geometry.getAttribute('position') as T.BufferAttribute;
    for(const r of stadiumGoalNets.runs){if(paceDue())yield;const goal=propSpecs.find(s=>s.kind==='goal'&&!s.offset&&r.x>=s.min.x&&r.x<=s.max.x&&Math.abs(r.z-(s.min.z+s.max.z)/2)<3);if(!goal)continue;
      for(const p of goal.parts){if(paceDue())yield;p.gain=.12;}const net={attribute,start:r.start,count:r.count},b=runBounds([net]);goal.parts.push(net);
      goal.min={x:Math.min(goal.min.x,b.min.x),y:Math.min(goal.min.y,b.min.y),z:Math.min(goal.min.z,b.min.z)};goal.max={x:Math.max(goal.max.x,b.max.x),y:Math.max(goal.max.y,b.max.y),z:Math.max(goal.max.z,b.max.z)};}}if(paceDue())yield;
  // Gashapon (Nov 9 2026): each island machine's vertex runs in the merged chunks. hide(id) folds them to one point (the open
  // machine is drawn by its animated live copy, lib/graphics/gashaponLive.ts), show(id) puts them back. Nothing per frame.
  const gashaponRuns=new Map<string,{attribute:T.BufferAttribute;start:number;count:number;saved?:Float32Array}[]>();
  for(const [id,pieces] of gashaponPieces){if(paceDue())yield;const runs:{attribute:T.BufferAttribute;start:number;count:number}[]=[];
    for(const {batch,index} of pieces){if(paceDue())yield;const attribute=batch.mesh?.geometry.getAttribute('position') as T.BufferAttribute|undefined;if(!attribute||!batch.starts)continue;
      const start=batch.starts[index],count=(batch.starts[index+1]??attribute.count)-start,run=runs.find(r=>r.attribute===attribute&&r.start+r.count===start);if(run)run.count+=count;else runs.push({attribute,start,count});}
    gashaponRuns.set(id,runs);
    // Kick audit (Nov 13 2026, owner: "when kicking the gashapon machine, it should shake"): the same runs (cabinet, capsules and
    // globe) are one 'gashapon' prop. Town settles any reaction before hide/show rewrites them (components/Town.tsx).
    if(runs.length)propSpecs.push({kind:'gashapon',parts:runs.map(r=>({attribute:r.attribute,start:r.start,count:r.count})),...runBounds(runs)});}if(paceDue())yield;
  propSpecs.push(...dressSpecs);// kick-react (Dec 6 2026): the comic dressing's rows last
  const gashaponStatic={
    hide(id:string){for(const r of gashaponRuns.get(id)??[]){if(r.saved)continue;const a=r.attribute.array as Float32Array,from=r.start*3,n=r.count*3;r.saved=a.slice(from,from+n);
      for(let i=from+3;i<from+n;i+=3){a[i]=a[from];a[i+1]=a[from+1];a[i+2]=a[from+2];}r.attribute.clearUpdateRanges();r.attribute.addUpdateRange(from,n);r.attribute.needsUpdate=true;}},
    show(id:string){for(const r of gashaponRuns.get(id)??[]){if(!r.saved)continue;(r.attribute.array as Float32Array).set(r.saved,r.start*3);r.attribute.clearUpdateRanges();r.attribute.addUpdateRange(r.start*3,r.saved.length);r.attribute.needsUpdate=true;r.saved=undefined;}},
    has:(id:string)=>(gashaponRuns.get(id)?.length??0)>0,
  };if(paceDue())yield;
  // Memory (QA Nov 14 2026, heap snapshot): every batched piece's world-space clone (batch.geometries, ~22k, ~48 MB) and the original
  // meshes it replaced (~21 MB) stayed reachable through this scope after the merge. Past this point only the merged meshes, batch.starts
  // / kinds (mesh.userData.pieces) and the vertex runs above are read, so the source lists go.
  for(const batch of batches.values()){if(paceDue())yield;batch.geometries.length=0;batch.pieces.length=0;}batches.clear();original.length=0;propRecords.clear();gashaponPieces.clear();if(paceDue())yield;
  nightRoot.userData.lampSites=lampSites;nightRoot.userData.lampCount=lampSites.length;nightRoot.userData.poolChunkCount=poolChunks.size;
  const sceneryRoots=scene.children.filter(root=>!existingRoots.has(root));
  // Coral Cay region gate (heat audit Sep 29 2026): the ~200 static batches east of x 250 (causeway, sandbars, cay) are
  // hidden with ONE frustum-box test per frame whenever that whole region is out of view, so the main island never pays
  // per-object culling for them. Visibility changes only on transitions; world.setVisible isolation still wins.
  // The East Jetty's chunks (x 250–400, z 0–150) sit outside that region box, so they keep ordinary per-object culling.
  // Summit Isle (Oct 12 2026): its chunks (x ≥ 400, z ≥ 0; the sandbar north of z 0 stays with the cay) get their own region box.
  const chunkCell=(m:T.Mesh)=>m.name.slice('island-chunk-'.length).split(':').map(Number);if(paceDue())yield;
  // minX 220: chunk island-chunk-5:-4's causeway geometry reaches x ≈ 226 (code review finding 15).
  const cayRegion=new T.Box3(new T.Vector3(220,-2,-330),new T.Vector3(800,16,20));let cayShown=true,sceneryShown=true;
  const isleRegion=new T.Box3(new T.Vector3(440,-2,-30),new T.Vector3(870,50,300));let isleShown=true;
  const westRegion=new T.Box3(new T.Vector3(S2L?S2L.S2_WEST_REGION_MIN_X:-420,-2,-330)/* lag_stadium2: the west extension reaches x -421 (stadium2Land.ts S2_WEST_REGION_MIN_X) */,new T.Vector3(-100,36,300));let westShown=true;if(paceDue())yield;
  // stadium-S1 (DARK, `&lag_stadium2=1`): the new two-deck stadium's meshes on the island's own shared paint (no new program), shown and
  // hidden with the west region through the old roofs' list (emptied above), its camera drop-out run with the roof fade's call
  // (Town.tsx), its colliders joined before Town builds its grids. Device build AND the pre-built path (stadium-join).
  {const s2m=S2M();/* stadium-join: the pre-built (image) path mounts the bowl too: the switch-on bake (FI_BAKE_S2) holds the island with the old bowl cut, and the bowl's colliders come back with its baked gameplay data */if(s2m)s2m.s2World(town,paintMaterials,textures,materials,stadiumGateSign,stadiumRoofs,obstacles,beacon,bakedData);/* week-W2 O1: the paint map (first value) + the baked data (the bowl's colliders are in it) */}
  if(gardenOn()){for(const [x,z,w,d] of GARDEN_SOLIDS)obstacles.push({x,z,w,d});/* no paving any more: one stands on the lawn there (groundDrop.ts reads these) */const i=surfaceAreas.findIndex(a=>a.kind==='path'&&a.x===208&&a.z===-15&&a.w===42);if(i>=0)surfaceAreas.splice(i,1);}
  if(!bakedData)fixIsland(obstacles,assets);/* GROUND-FIX: every box is there now: trees to their trunks, boxes for things drawn without one (the pack gets the same step in prebuiltData.ts) */
  // Nov 23 2026 (owner: "certain angles, it doesn't show the tracks"): a chunk joins a region only when ALL its geometry lies inside
  // that region's box. Chunks are keyed by their source mesh's ORIGIN cell, and the Island Line's 100 m track chunks reach far
  // outside it (island-chunk-5:4, the South beach line, hid with the Coral Cay box). Anything outside keeps per-object culling.
  const chunkBox=new T.Box3(),inside=(m:T.Mesh,box:T.Box3)=>{if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();const c=chunkBox.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);return c.min.x>=box.min.x-1&&c.max.x<=box.max.x+1&&c.min.z>=box.min.z-1&&c.max.z<=box.max.z+1;};if(paceDue())yield;// plan only (x, z): heights never decided membership
  const isleChunks=new Set(mergedMeshes.filter(m=>{const [cx,cz]=chunkCell(m);return cx>=8&&cz>=0&&inside(m,isleRegion);}));
  const cayChunks=new Set(mergedMeshes.filter(m=>{const [cx,cz]=chunkCell(m);return cx>=5&&!(cx<=7&&cz>=0&&cz<=2)&&!isleChunks.has(m)&&inside(m,cayRegion);}));
  // West Stadium (Nov 12 2026): the park, beach and stadium chunks west of x -100 (cx ≤ -3) get their own region box too.
  const westChunks=new Set(mergedMeshes.filter(m=>chunkCell(m)[0]<=-3&&inside(m,westRegion)));if(paceDue())yield;
  // Heat trim 4 (Nov 29 2026, comicHeatTrim.ts, comic look only): while the camera is deep in the Summit bore (BORE_HIDE.depth m past
  // the nearer mouth) the island chunks out of sight are not drawn: only those within BORE_HIDE.mouth m of a mouth (what shows through
  // the far opening) stay. Nothing is seen through the rock, so the picture does not change; ~400k triangles were drawn unseen.
  const trimBore=comicTrim('tunnel')&&!!train,boreHidden=new Set<T.Mesh>();let boreHide=false;if(paceDue())yield;
  if(trimBore){const {west:PW,east:PE}=TUNNEL,c=new T.Vector3();for(const m of mergedMeshes){if(paceDue())yield;if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();const b=m.geometry.boundingSphere!;c.copy(b.center).applyMatrix4(m.matrixWorld);
    if(Math.hypot(c.x-PW.x,c.z-PW.z)-b.radius>BORE_HIDE.mouth&&Math.hypot(c.x-PE.x,c.z-PE.z)-b.radius>BORE_HIDE.mouth)boreHidden.add(m);}}
  const boreOk=(m:T.Object3D)=>!boreHide||!boreHidden.has(m as T.Mesh);
  const applyCayVisibility=()=>{for(const m of cayChunks)m.visible=sceneryShown&&cayShown&&boreOk(m);for(const m of isleChunks)m.visible=sceneryShown&&isleShown&&boreOk(m);for(const m of westChunks)m.visible=sceneryShown&&westShown&&boreOk(m);for(const m of stadiumRoofs.roofs)m.visible=sceneryShown&&westShown;stadiumLights.lamps.visible=sceneryShown&&westShown;};if(paceDue())yield;
  // stadium-S1b F1 (lag_stadium2): while the player is INSIDE the new bowl the rest of the island is not drawn (every batched chunk whose
  // bounds lie wholly beyond S2_F1_KEEP m of the bowl's centre: the near ring stays for the open corners) and its per-frame updaters
  // here stop (trains' visual pass, sharks, mantas, whale shark); Town stops traffic, open sea, pond life and the orchard by name
  // (stadium2Lazy s2Skip). Leaving restores every mesh's own visibility at once (they were compiled and drawn before: no new program).
  const s2F1Step=town.userData.stadium2?S2M()!.f1Setup(mergedMeshes,STADIUM,applyCayVisibility):()=>false;
  /* CAM-P0k (audit 2 M1, "from the stands the stadium is not drawn": traced with &camtrace=1 on the phone profile): the west region cull below
     hid the bowl's chunks + stadium2-inner while the view was elsewhere (map travel to the Arcade); coming back straight INTO the bowl (a seat,
     map travel) the stadium's inside rule returned first every frame, so the region was never shown again until the bowl was left (the north
     screen floated over bare ground). Inside the bowl the west region is in view: shown before returning. */
  const updateCoralCay=(dt:number,reduced:boolean,camera:T.Camera,player:{x:number;z:number})=>{if(s2F1Step()){if(!westShown){westShown=true;applyCayVisibility();}return;}train?.update(camera);sharks.update(dt,reduced,camera,player);mantas.update(dt,reduced,sharks.frustum,player);whaleShark.update(dt,reduced,sharks.frustum,player);const show=sharks.frustum.intersectsBox(cayRegion),isle=sharks.frustum.intersectsBox(isleRegion),west=sharks.frustum.intersectsBox(westRegion);if(show!==cayShown||isle!==isleShown||west!==westShown){cayShown=show;isleShown=isle;westShown=west;applyCayVisibility();}
    if(trimBore){const deep=train!.boreDepth>BORE_HIDE.depth;if(deep!==boreHide){boreHide=deep;for(const m of boreHidden)if(!cayChunks.has(m)&&!isleChunks.has(m)&&!westChunks.has(m))m.visible=sceneryShown&&!deep;applyCayVisibility();}}};
  const noTrainFrame:TrainFrameResult={nudgeX:0,nudgeZ:0,walkInTrain:-1,walkInCar:-1,walkInDoor:-1,note:null,say:null,sayTrain:-1,cabX:0,cabY:0,cabZ:0,knock:null,knockX:0,knockZ:0,dirX:0,dirZ:0,knockV:0,knockTrain:-1};
  wBeacon('w:return');dropWaitingFacades();const lifted=(b:T.Box3)=>{const u=lateLift((b.min.x+b.max.x)/2,(b.min.z+b.max.z)/2);if(u){b.min.y+=u;b.max.y+=u;}return b;};/* ?shore=1 */const townOut={train,trainRun,updateTrains:(f:TrainFrame)=>trainRun?trainRun.update(f):noTrainFrame,signalHeads,sharks,mantas,railAudit,cafe,whaleShark,farmDecor,updateSharks:updateCoralCay,updateLighthouse:lighthouseBeam.update,cayChunkCount:cayChunks.size,westChunkCount:westChunks.size,westPark,plazaFlags,stadium,stadiumRoofs,stadiumLights,stadiumGateSign,get westShown(){return westShown;},get cayShown(){return cayShown;},ferry,ferryBounds:new T.Box3(new T.Vector3(241.5,-.4,190),new T.Vector3(250.5,5.1,208)),setVisible:(visible:boolean)=>{sceneryShown=visible;for(const root of sceneryRoots)root.visible=visible&&boreOk(root)&&(!cayChunks.has(root as T.Mesh)||cayShown)&&(!isleChunks.has(root as T.Mesh)||isleShown)&&(!westChunks.has(root as T.Mesh)||westShown);},dynamicScenery:town,umbrellaReaction,propSpecs,gashaponStatic,arenaBounds:lifted(new T.Box3(new T.Vector3(ar.x-ar.w/2,0,ar.z-ar.d/2),new T.Vector3(ar.x+ar.w/2,ar.height+5,ar.z+ar.d/2))),updateFerry,museumBounds:lifted(new T.Box3(new T.Vector3(152.7,0,176.2),new T.Vector3(183.3,MUSEUM_ACCENT.h+.2,185.5+MUSEUM_CANOPY.depth+.1))),museumWingBounds:lifted(new T.Box3(new T.Vector3(MUSEUM_WING.x-MUSEUM_WING.w/2-.3,0,MUSEUM_WING.z-MUSEUM_WING.d/2-.3),new T.Vector3(MUSEUM_WING.x+MUSEUM_WING.w/2,8,MUSEUM_WING.z+MUSEUM_WING.d/2+.3))),walkSurfaces,canopies,landingExclusions,updateWater:(dt:number,still:boolean)=>{stepWaterTime(dt,still);stepIslandWind(dt,still);stepClothWind(dt,still);},updateTrafficSignals:(mode:string)=>{const night=mode==='night',dusk=duskLights(mode);/* owner Dec 9 2026: artificial lights are night-only; Sunset = Day for them unless &sunsetlights=1 (sunsetLights.ts) */const glow=night?1.3:dusk?.26:0;const windowColor=night?'#ffc176':'#ffd294';windowPaint.emissive.set(windowColor);windowPaint.emissiveIntensity=glow;setWaterNight(mode);windowSources.forEach((material,i)=>{material.emissive.set(night?NIGHT_WINDOW_TONES[i%NIGHT_WINDOW_TONES.length]:windowColor);material.emissiveIntensity=glow;});lampLens.emissive.set(night?'#ffbd6a':'#ffd294');lampLens.emissiveIntensity=night?2.7:dusk?.6:0;for(const state of signStates){state.material.emissiveIntensity=Math.max(state.intensity,night?((state.material.userData.nightGlow as number|undefined)??.75)*1.2:dusk?.16:0);const shade=state.material.userData.nightShade as number|undefined;if(shade)state.material.color.setScalar(night?shade:1);}for(const material of gardenPlantMaterials.values())material.emissiveIntensity=night?.09:0;nightPools.visible=night;{const duskLanterns=dusk&&comicLookOn();lanternPools.visible=night||duskLanterns;lanternGlowMaterial.opacity=night?.8:.8*DUSK_LIT;LANTERN_DUSK.value=duskLanterns?DUSK_LIT:0;}{const cd=comicOn()&&dusk;COMIC_DUSK.value=cd?.9:0;duskGlows.visible=comicOn()&&(night||dusk)&&duskGlows.children.length>0;duskGlowMaterial.opacity=night?.8:.5;}arcadeNeonMode=lightMode(mode);arcadeNeonHaloBase=night?1:dusk?.9:.8;applyArcadeNeon(false);},coachesBounds:lifted(new T.Box3(new T.Vector3(149.7,0,-49.3),new T.Vector3(172.3,11,-36.4))),arcadeBounds:lifted(new T.Box3(new T.Vector3(95.7,0,-65.3),new T.Vector3(110.3,9.45,-52.3))),storeBounds:lifted(new T.Box3(new T.Vector3(77.7,0,-65.3),new T.Vector3(92.3,10.5,-52.4))),storeDoor:{x:85,z:-50},walls:[...buildings.map(b=>({...b,top:b.height,floor:0})),...roofObstacles,{x:156,z:-29.5,w:26,d:.35,top:2.4+lateLift(156,-29.5)/* ?shore=1: up with the town, or the ball finds no wall over the ground */,floor:lateLift(156,-29.5)}],obstacles,roofObstacles,oceanMat,islandShore,squareArrival,arcadeDoor,buildings,roads,roadJunctions,assets,surfaceAreas,destinations,// The roof neon is static (heat): kept as a no-op so callers need no change.
    updateArcade:(now:number,steady:boolean,camera:T.Camera)=>{
      if(!arcadeFlicker.due(now))return;
      let on=!steady&&!!arcadeNeonTubes;
      if(on&&camera.position.distanceTo(arcadeNeonSphere.center)>NEON_FLICKER_DISTANCE)on=false;
      if(on){arcadeNeonView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);arcadeNeonFrustum.setFromProjectionMatrix(arcadeNeonView);on=arcadeNeonFrustum.intersectsSphere(arcadeNeonSphere);}
      if(arcadeFlicker.step(now,on,arcadeNeonMode))applyArcadeNeon(true);
    },get arcadeNeon(){return arcadeFlicker;},dispose:()=>{train?.dispose();trainRun?.dispose();sharks.dispose();mantas.dispose();whaleShark.dispose();farmDecor.dispose();groundDecals.dispose();lighthouseBeam.dispose();nightPools.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});lanternPools.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});duskGlows.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});nightRoot.removeFromParent();poolGeometry.dispose();stadiumLights.dispose();umbrellaReaction.dispose();ferry.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points)o.geometry.dispose();});ferry.removeFromParent();water.removeFromParent();water.geometry.dispose();islandShore.dispose();shoreGroup.removeFromParent();for(const mesh of mergedMeshes){mesh.removeFromParent();mesh.geometry.dispose();}plazaFlags.mesh.removeFromParent();plazaFlags.mesh.geometry.dispose();textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}};if(paceDue())yield;
  // Image mode: propSpecs re-linked to the baked chunks, the gashapon swap's runs, the cloth-wind registry (prebuiltData.ts 'final').
  if(bakedData){(yield* applyWorldData__steps(townOut as unknown as Record<string,unknown>,bakedData,'final',{scene,chunks:prebuiltChunkMap()}));beacon('pb:data-final');}
  {const C=cove();if(C&&!(globalThis as {__fiBakeNoPlants?:boolean}).__fiBakeNoPlants/* the shore's own bake (scripts/bake-island.cjs): the page plants them, with their records */)yield* C.plantPalms(scene,townOut as never,lampNear2);}/* ?cove=1: its palms, last: in every way of building the island */
  {const U=shore();if(U&&!(globalThis as {__fiBakeNoPlants?:boolean}).__fiBakeNoPlants)yield* U.plantNorth(scene,townOut as never,fieldSurfaceHeight,lampNear2);}/* ?shore=1: palms, rocks and the footpath of the north hills */
  prebuiltDone();
  return townOut;
}
