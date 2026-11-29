import * as T from 'three';
import {LESSON_SURROUND} from '../town/lessonSurround';

/**
 * Lesson isolation (comic look, Nov 28 2026; owner in the 11v11 lesson on ?look=comic: "the entire island is showing when it should
 * only be the field. whales are showing through").
 *
 * The watch / quiz view (Town.tsx, `learningFormat`) hides the island by NAME: world.setVisible(false) for the roots buildTown added,
 * the other pitches' roots, and LEARNING_HIDE. Everything added to the scene by anything else stays drawn: the open-sea whales and
 * whale shark, the deep-sea boats, mantas, dive buoys and wreck tops, the east-pier target, beach finds, the street lamp heads.
 * With the sea gone (a world root), they float in the empty sky behind the pitch.
 *
 * This replaces the list with a rule that covers every root by construction: while a lesson is open, anything whose world bounds
 * lie wholly outside the watched pitch's footprint (+ LESSON_MARGIN_M) is not drawn. A group that straddles the edge is split into
 * its children (beach finds, lesson cues); an instanced mesh that straddles it is drawn only when one of its instances stands inside.
 * Kept always: lights, the sky dome (it follows the camera), anything flagged `userData.lessonKeep` (the lesson's own cue layer,
 * lib/town/lessonCues.ts, whose geometry is rewritten every frame so its bounds are stale), and what the caller keeps (the pitch roots and the island ground
 * Town shows under every lesson, lib/town/fields.ts). Like focusMode / viewGate, skipped objects are hidden for each render of the
 * scene only and restored in `finally`, so no system's own visibility (a whale's LOD, a lamp's night switch) is ever overwritten and
 * nothing can leak hidden after the lesson. The plan is made once per lesson / pitch (bounds of every root, a few ms).
 *
 * Only the field (Nov 28 2026, owner: "yes keep it simple only the field and not island"; and the leak fix applies to the shipped
 * look too): BOTH looks now run this, and the region is the pitch's own surround (lib/town/lessonSurround.ts: the slab's 3 m run-off
 * + 8 m of lawn tile), not pitch + 24 m. The island ground (land, lawn, sand) is no longer kept: it is an island-wide batch, so the
 * rule skips it, and the watched pitch's surround tile (`show`) is drawn in its place for each lesson render, hidden again after.
 * A straddling leaf is now drawn only when at least half its plan box lies inside (a road or verge crossing the tile no longer
 * floats over the sky beyond it). A pitch above the ground (the rooftop futsal court, `floor`) also skips what lies wholly below it.
 */
export const LESSON_MARGIN_M=LESSON_SURROUND.runoff+LESSON_SURROUND.grass;
/** Roots kept by name whatever their bounds say (the sky dome is a 100 m sphere centred on the camera). */
export const LESSON_KEEP_NAMES=['sky-dome'];

export type LessonArea={x:number;z:number;width:number;length:number;yaw?:number;/** The pitch's ground level (venue.elevation): anything wholly 1.5 m+ below it is skipped. */floor?:number};
const box=new T.Box3(),m=new T.Matrix4(),p=new T.Vector3();

/** The pitch footprint in plan (x, z), any yaw, grown by the margin. */
export function lessonBounds(area:LessonArea,margin=LESSON_MARGIN_M){
 const c=Math.abs(Math.cos(area.yaw??0)),s=Math.abs(Math.sin(area.yaw??0)),hx=(area.width*c+area.length*s)/2+margin,hz=(area.width*s+area.length*c)/2+margin;
 return {minX:area.x-hx,maxX:area.x+hx,minZ:area.z-hz,maxZ:area.z+hz};
}
type Bounds=ReturnType<typeof lessonBounds>&{floor:number};

/** Which objects a lesson on `area` does not draw. `keep`: roots always drawn (and never descended into). */
export function planLessonIsolation(scene:T.Object3D,area:LessonArea,keep:ReadonlySet<T.Object3D>=new Set(),margin=LESSON_MARGIN_M):T.Object3D[]{
 const b={...lessonBounds(area,margin),floor:(area.floor??0)>1?area.floor!-1.5:-Infinity},skip:T.Object3D[]=[];
 scene.updateWorldMatrix(true,true);
 for(const root of scene.children)visit(root,b,keep,skip);
 return skip;
}
function kept(o:T.Object3D,keep:ReadonlySet<T.Object3D>){return keep.has(o)||(o as T.Light).isLight===true||(o as T.Camera).isCamera===true||LESSON_KEEP_NAMES.includes(o.name)||o.userData.lessonKeep===true;}
function visit(o:T.Object3D,b:Bounds,keep:ReadonlySet<T.Object3D>,skip:T.Object3D[]){
 if(kept(o,keep))return;
 box.makeEmpty();box.expandByObject(o,false);
 if(box.isEmpty())return;
 if(box.max.x<b.minX||box.min.x>b.maxX||box.max.z<b.minZ||box.min.z>b.maxZ||box.max.y<b.floor){skip.push(o);return;}// wholly outside (or below a raised pitch)
 if(box.min.x>=b.minX&&box.max.x<=b.maxX&&box.min.z>=b.minZ&&box.max.z<=b.maxZ)return;// wholly inside
 // Straddles the edge: split it.
 if(o.children.length){for(const c of o.children)visit(c,b,keep,skip);return;}
 // A straddling leaf can't be split. A per-frame instanced batch (DynamicDrawUsage: the bean batch the lesson's players draw
 // through, lib/graphics/playerBatch.ts) holds whoever is drawn this frame, so it stays. A static instanced mesh is the pitch's when
 // at least half its instances stand inside (the island's 150 street-lamp heads: a few); any other leaf is drawn only when at least
 // half its plan box lies inside the region (the island ground and island-wide batches: a sliver; a road crossing the tile: less
 // than half), since with the ground gone its outside part would float over the backdrop.
 const im=o as T.InstancedMesh;
 if(im.isInstancedMesh&&im.instanceMatrix.usage===T.DynamicDrawUsage)return;
 if(im.isInstancedMesh){let inside=0;for(let i=0;i<im.count;i++){im.getMatrixAt(i,m);p.setFromMatrixPosition(m).applyMatrix4(im.matrixWorld);if(p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ)inside++;}if(inside*2<im.count)skip.push(o);return;}
 const ix=Math.min(box.max.x,b.maxX)-Math.max(box.min.x,b.minX),iz=Math.min(box.max.z,b.maxZ)-Math.max(box.min.z,b.minZ),ax=box.max.x-box.min.x,az=box.max.z-box.min.z;
 // plan overlap share (a flat or thin box: by its longer side)
 const share=ax>1e-3&&az>1e-3?ix*iz/(ax*az):ax>1e-3?ix/ax:az>1e-3?iz/az:1;
 if(share<LEAF_INSIDE)skip.push(o);
}
/** A straddling, unsplittable mesh is drawn when at least this share of its plan box lies inside the lesson region (see visit). */
export const LEAF_INSIDE=.5;

/** Render-time isolation for `scene`: while a plan is set, every render of that scene skips the planned objects. */
export function createLessonIsolation(scene:T.Scene,renderer:{render:(scene:T.Scene,camera:T.Camera)=>void}){
 let skip:T.Object3D[]=[];let key='';let show:T.Object3D|null=null;let warmed=false;const hiddenNow:T.Object3D[]=[];const stats={planned:0,renders:0,hiddenLast:0,planMs:0,warmMs:0};
 const original=renderer.render;
 renderer.render=function(this:unknown,target:T.Scene,cam:T.Camera){
  if(!key||target!==scene)return original.call(this,target,cam);
  for(const o of skip)if(o.visible){o.visible=false;hiddenNow.push(o);}
  const shown=show&&!show.visible?show:null;if(shown)shown.visible=true;
  stats.renders++;stats.hiddenLast=hiddenNow.length;
  try{return original.call(this,target,cam);}finally{for(const o of hiddenNow)o.visible=true;hiddenNow.length=0;if(shown)shown.visible=false;}
 };
 return {stats,
  get active(){return key!=='';},
  /** The lesson pitch planned for ('' outside a lesson). */
  get id(){return key;},
  get skip(){return skip.slice();},
  get shown(){return show;},
  /** Plan for this lesson pitch (re-planned only when the id changes). `surround`: drawn in its place for each lesson render only
   *  (the pitch's lawn tile, lib/town/lessonSurround.ts; kept invisible otherwise). */
  enter(id:string,area:LessonArea,keep:ReadonlySet<T.Object3D>,surround:T.Object3D|null=null){if(key===id)return;key=id;show=surround;const t=performance.now();skip=planLessonIsolation(scene,area,keep);stats.planMs=performance.now()-t;stats.planned++;},
  exit(){key='';skip=[];show=null;},
  /** Bounds of every mesh are computed (and cached by three) the first time a plan runs: 20-80 ms cold in Node, ~1 ms after. Town
   *  calls this once while a menu covers the island (the pitch card, a lesson picker), so the lesson's first frame has no hitch. */
  get warmed(){return warmed;},
  warm(){if(warmed)return;warmed=true;const t=performance.now();planLessonIsolation(scene,{x:0,z:0,width:1,length:1});stats.warmMs=performance.now()-t;},
  dispose(){skip=[];show=null;key='';renderer.render=original;},
 };
}
