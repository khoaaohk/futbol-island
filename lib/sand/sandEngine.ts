/**
 * SAND-9 (Dec 21 2026, `lag_sand`): the ONE interface between the sandcastle view (lib/sand/sandRoom.ts) and whatever moves the sand and
 * the water. Two engines meet it:
 *  - CLASSIC (this file, the default): the 12.5 cm CPU grid (sandSim.ts) + the GPU detail layer (sandDetail.ts) + the drawn-frame
 *    blending (sandSurface.ts) on the 16 x 12 m plot, exactly as the room ran them before;
 *  - PHYSICS (lib/sand/sandEnginePhysics.ts, `&sand_engine=2`, its own lazy chunk): one GPU simulation of sand and water over all the
 *    sand on the screen (sandPhysics.ts).
 * The tools, goals, sound and HUD never know which one runs. tests/sand-engine.cjs drives both with the same strokes.
 */
import type * as T from 'three';
import {groundAt,baseAt,createSandSim,GRID_FINE,GRID_LIGHT,GRID_ULTRA,SAND_W,SAND_D,BEACH,type SandGrid,type SandSim,type SandTower,type SandWallSeg} from './sandSim';
import {loadSpot,saveSpot,clearSpot,type SandPreset,type SandSpot} from './sandSpots';
import {createSandPlan} from './sandPlan';
import type {PropsPort} from './sandProps';/* SAND-10 */
import {createSandDetail,pickDetailFormat,detailCaps,DETAIL_FINE,DETAIL_ULTRA,type SandDetail} from './sandDetail';
import {createSandSurface} from './sandSurface';
import {viewsFor,type SandPose} from './sandCamera';

/** What the tools, goals and sound use: the classic sim has all of it by itself. */
export type SandPlay=Pick<SandSim,'towers'|'walls'|'crumbs'|'tower'|'wallPath'|'dig'|'pile'|'smooth'|'rise'|'settle'|'snap'|'flagAt'|'canAdd'|'onBuilt'|'towerFits'|'towerPlace'|'nearest'|'towerHealth'|'goal'|'ball'|'place'/* SAND-10 */|'startWaves'|'stopWaves'|'bigWave'|'takeReport'|'seaState'>
 &{/** SAND-24: left out = this engine's sand cannot hold a rake's lines (the Rake smooths there); half its width */rake?(x:number,z:number,first?:boolean):number|null;readonly rakeR?:number;readonly rising:number;readonly asleep:boolean;readonly crumbCount:number;readonly sea:number;readonly seaTime:number};
/** Undo, Reset and the castle as built (sandPlan.ts). */
export type SandPlanApi={/** SAND-10: goal, ball and flags share the undo steps */props:PropsPort|null;readonly canUndo:boolean;readonly mine:boolean;readonly castle:{towers:SandTower[];walls:SandWallSeg[]};mark():void;begin():void;end(did:boolean):void;undo():boolean;reset(preset:SandPreset):'mended'|'fresh'};
export type SandBounds={x0:number;z0:number;w:number;d:number;/** how far past its back the picture may look: what is there is no beach any more (rails, a lawn) */look?:number;/** SAND-16: wet sand is seen from this z on (left out: SHORE_Z) */cut?:number;/** SAND-13: a sandbar: sea at the back too */bar?:boolean};
export type SandObstacle={x:number;z:number;w:number;d:number;cornerRadius?:number};
export type SandEngineCtx={renderer:T.WebGLRenderer;/** draws past the comic wrapper */render:(s:T.Scene,c:T.Camera)=>void;spot:SandSpot;/** a finger, not a mouse */coarse:boolean;/** width / height of the picture */aspect:number;/** what stands on the island's beach (island metres) */obstacles?:readonly SandObstacle[];/** SAND-13: the beach's own stones and driftwood (sandDress.ts), and which are solid for the water (plot metres) */dress?:readonly SandObstacle[];rocks?:readonly {x:number;z:number;r:number}[]};
export type SandEngine={
 kind:'classic'|'physics';area:SandBounds;/** metres a cell */readonly cell:number;play:SandPlay;plan:SandPlanApi;/** how many towers can stand */maxTowers:number;
 /** the untouched beach, and its smooth slope; the newest sand (bilinear; and the cell itself) */ground(x:number,z:number):number;base(z:number,x?:number):number;height(x:number,z:number):number;cellHeight(x:number,z:number):number;
 /** the sand as it is now, kept (a stroke's pen reads it) */frozen():(x:number,z:number)=>number;
 /** for the sound: wet 0..1 and metres of water */under(x:number,z:number):{wet:number;water:number};
 /** SAND-10: metres to what stands on the island's beach */clear(x:number,z:number):number;
 /** SAND-10: the water at a point: depth (m) and flow (m/s) */flow(x:number,z:number,out:{depth:number;vx:number;vz:number}):void;
 /** metres built over the beach (the goals look for moats) */up(x:number,z:number):number;
 /** shader switches and the uniforms that hold the fields (`bind` fills them before a draw) */defines:Record<string,string>;uniforms:Record<string,T.IUniform>;
 /** quads of the two meshes along x and z */sandMesh:[number,number];waterMesh:[number,number];
 /** The sea and the sand move on by a drawn frame. `hand` = a finger is on the sand, `dirty` = a tool changed it. True = the sand may have changed. */
 advance(dt:number,hand:boolean,dirty:boolean):boolean;
 views(aspect:number):readonly SandPose[];/** a camera that would show the plot's end is brought back (null = anything goes) */fit:((p:SandPose,aspect:number)=>void)|null;
 /** only what really stands on the ground is in the way: a test for a spot in island metres (small beach things are hidden while building) *//** SAND-19: the room closes: the sand as it lies now, waves and all, is kept for the island */keep?():void;clearGround?(stands:(x:number,z:number,r:number)=>boolean):void;/** the castle as built is stored *//** the room is closing: finish a save quickly */hurry?():void;save():void;/** seconds after the last touch at which the room stores it (0 = after waves, on Done and when the tab hides) */saveAfter:number;
 /** the frames got slow: a lighter tier, or false when there is none */lighter():boolean;
 readonly simSteps:number;stats():Record<string,unknown>;probe():unknown;/** probes only */sim:unknown;dispose():void};
const STEP=1/30;

export function createClassicEngine({renderer,render,spot}:SandEngineCtx):SandEngine{
 // the finest grid this device steps comfortably (a 16-step timing with a wave running)
 const timeGrid=(g:SandGrid)=>{const s=createSandSim(g);s.startWaves(1,0);for(let i=0;i<24;i++)s.step(STEP);const t=performance.now();for(let i=0;i<16;i++)s.step(STEP);return (performance.now()-t)/16;};
 let grid:SandGrid=GRID_FINE,stepMs=timeGrid(GRID_FINE);
 try{const force=new URLSearchParams(window.location.search).get('sand_grid');
  if(force==='light'||(!force&&stepMs>3.2)){grid=GRID_LIGHT;stepMs=timeGrid(grid);}
  else if(force==='ultra'||(!force&&stepMs<1.1)){const u=timeGrid(GRID_ULTRA);if(force==='ultra'||u<2.6){grid=GRID_ULTRA;stepMs=u;}}}catch{/* no window: the default */}
 const sim:SandSim=createSandSim(grid),{cols,rows}=grid;
 const coarse=(()=>{try{return matchMedia('(pointer:coarse)').matches;}catch{return false;}})();
 // the field texture (SAND-6, sandSurface.ts: the last two sim states blended for every drawn frame, and the foam the water carries)
 const floatOk=(()=>{try{return renderer.extensions.has('OES_texture_float_linear');}catch{return false;}})();
 // SAND-2: the GPU detail layer (2-3 cm) on WebGL2 devices that do not need the light grid; `&sand_gpu=0|half|float` forces
 const gpuForce=(()=>{try{return new URLSearchParams(window.location.search).get('sand_gpu');}catch{return null;}})();
 const detailFormat=grid===GRID_LIGHT&&gpuForce!=='half'&&gpuForce!=='float'?null:(()=>{try{return pickDetailFormat(detailCaps(renderer.getContext()),gpuForce);}catch{return null;}})();
 const surf=createSandSurface({renderer,render,sim,floatOk,targets:(()=>{try{const c=detailCaps(renderer.getContext());return c.webgl2&&(c.colorHalf||c.colorFloat);}catch{return false;}})()}),field=surf.raw;
 let detail:SandDetail|null=null;
 if(detailFormat)try{detail=createSandDetail({renderer,render,sim,coarse:field,format:detailFormat,size:grid===GRID_ULTRA?DETAIL_ULTRA:DETAIL_FINE});sim.setHook(detail.hook);}catch(e){console.error('sand detail off',e);detail=null;}
 const plan=createSandPlan(sim,loadSpot(sim,spot));surf.push(0);
 const uniforms:Record<string,T.IUniform>={uField:{value:surf.field},uFoam:{value:surf.foam},uFlow:{value:surf.flow},uRaw:{value:field},uEdge:{value:surf.edge},uDetail:{value:(detail?detail.texture:field) as T.Texture},uDCell:{value:detail?detail.cellF:sim.cell},uCellM:{value:sim.cell}};
 const bilinear=(f:Float32Array,x:number,z:number)=>{const u=Math.max(0,Math.min(cols-1.001,x/sim.cell-.5)),v=Math.max(0,Math.min(rows-1.001,z/sim.cell-.5)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*cols+i;
  return (f[k]*(1-a)+f[k+1]*a)*(1-b)+(f[k+cols]*(1-a)+f[k+cols+1]*a)*b;};
 const cellOf=(x:number,z:number)=>Math.max(0,Math.min(rows-1,Math.floor(z/sim.cell)))*cols+Math.max(0,Math.min(cols-1,Math.floor(x/sim.cell)));
 let acc=0,steps=0;
 return {kind:'classic',area:{x0:0,z0:0,w:SAND_W,d:SAND_D},cell:sim.cell,play:sim,plan,maxTowers:80,
  ground:groundAt,base:z=>baseAt(z),height:(x,z)=>bilinear(sim.h,x,z),cellHeight:(x,z)=>sim.h[cellOf(x,z)],frozen(){const was=sim.h.slice();return (x,z)=>bilinear(was,x,z);},
  under(x,z){const i=cellOf(x,z);return {wet:sim.wet[i]||0,water:sim.w[i]||0};},clear:()=>99,flow(x,z,out){let d=0,a=0,b=0;for(let k=0;k<4;k++){const i=cellOf(x+(k&1?.09:-.09),z+(k&2?.09:-.09));d+=sim.w[i]/4;a+=sim.vx[i]/4;b+=sim.vz[i]/4;}out.depth=d;out.vx=a;out.vz=b;},up(x,z){const i=cellOf(x,z);return sim.h[i]-sim.base[i];},
  defines:{...(detail?{DETAIL:''}:{}),...(surf.ok?{SURFACE:''}:{})},uniforms,
  // GPU tier: the sand mesh is finer than the sim (6.25 cm on phones, 4.2 cm on desktops; normals come from the 2-3 cm texture)
  sandMesh:detail?(coarse?[255,191]:[383,287]):[cols-1,rows-1],waterMesh:[cols-1,rows-1],
  advance(dt,hand,dirty){// at most 2 steps a frame; the finger goes first: a slow phone lets the sea run late, not the sand under the finger
   acc=Math.min(acc+dt,hand?STEP:STEP*2);let stepped=false,simDt=0;while(acc>=STEP){acc-=STEP;if(sim.step(STEP)){stepped=true;steps++;simDt+=STEP;}else if(hand)stepped=true;}
   if(stepped||dirty)surf.push(simDt);if(detail){detail.flush(simDt);uniforms.uDetail.value=detail.texture;}
   surf.frame(acc,dt);uniforms.uField.value=surf.field;uniforms.uFoam.value=surf.foam;return stepped||dirty;},
  views:viewsFor,fit:null,save(){if(plan.mine)saveSpot(sim,spot,plan.castle);else clearSpot(spot);},saveAfter:0,lighter:()=>false,
  get simSteps(){return steps;},stats:()=>({grid:`${cols}x${rows}`,stepMs:+stepMs.toFixed(2),float:floatOk,detail:detail?{...detail.stats,grid:`${detail.cols}x${detail.rows}`}:null}),
  probe:()=>detail?detail.probe():null,sim,dispose(){detail?.dispose();sim.setHook(null);surf.dispose();}};}
/** The sea at rest, on both engines. */
export const SEA_REST=BEACH.sea;
