import * as T from 'three';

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
 */
export const LESSON_MARGIN_M=24;
/** Roots kept by name whatever their bounds say (the sky dome is a 100 m sphere centred on the camera). */
export const LESSON_KEEP_NAMES=['sky-dome'];

export type LessonArea={x:number;z:number;width:number;length:number;yaw?:number};
const box=new T.Box3(),m=new T.Matrix4(),p=new T.Vector3();

/** The pitch footprint in plan (x, z), any yaw, grown by the margin. */
export function lessonBounds(area:LessonArea,margin=LESSON_MARGIN_M){
 const c=Math.abs(Math.cos(area.yaw??0)),s=Math.abs(Math.sin(area.yaw??0)),hx=(area.width*c+area.length*s)/2+margin,hz=(area.width*s+area.length*c)/2+margin;
 return {minX:area.x-hx,maxX:area.x+hx,minZ:area.z-hz,maxZ:area.z+hz};
}
type Bounds=ReturnType<typeof lessonBounds>;

/** Which objects a lesson on `area` does not draw. `keep`: roots always drawn (and never descended into). */
export function planLessonIsolation(scene:T.Object3D,area:LessonArea,keep:ReadonlySet<T.Object3D>=new Set(),margin=LESSON_MARGIN_M):T.Object3D[]{
 const b=lessonBounds(area,margin),skip:T.Object3D[]=[];
 scene.updateWorldMatrix(true,true);
 for(const root of scene.children)visit(root,b,keep,skip);
 return skip;
}
function kept(o:T.Object3D,keep:ReadonlySet<T.Object3D>){return keep.has(o)||(o as T.Light).isLight===true||(o as T.Camera).isCamera===true||LESSON_KEEP_NAMES.includes(o.name)||o.userData.lessonKeep===true;}
function visit(o:T.Object3D,b:Bounds,keep:ReadonlySet<T.Object3D>,skip:T.Object3D[]){
 if(kept(o,keep))return;
 box.makeEmpty();box.expandByObject(o,false);
 if(box.isEmpty())return;
 if(box.max.x<b.minX||box.min.x>b.maxX||box.max.z<b.minZ||box.min.z>b.maxZ){skip.push(o);return;}// wholly outside
 if(box.min.x>=b.minX&&box.max.x<=b.maxX&&box.min.z>=b.minZ&&box.max.z<=b.maxZ)return;// wholly inside
 // Straddles the edge: split it.
 if(o.children.length){for(const c of o.children)visit(c,b,keep,skip);return;}
 // A straddling leaf can't be split. A per-frame instanced batch (DynamicDrawUsage: the bean batch the lesson's players draw
 // through, lib/graphics/playerBatch.ts) holds whoever is drawn this frame, so it stays. A static instanced mesh is the pitch's when
 // at least half its instances stand inside (the island's 150 street-lamp heads: a few); any other leaf is the pitch's unless it is an
 // island-wide batch (plan area over ISLAND_BATCH x the lesson box: beach finds, scattered props), whose pieces would float with
 // their ground gone.
 const im=o as T.InstancedMesh;
 if(im.isInstancedMesh&&im.instanceMatrix.usage===T.DynamicDrawUsage)return;
 if(im.isInstancedMesh){let inside=0;for(let i=0;i<im.count;i++){im.getMatrixAt(i,m);p.setFromMatrixPosition(m).applyMatrix4(im.matrixWorld);if(p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ)inside++;}if(inside*2<im.count)skip.push(o);return;}
 if((box.max.x-box.min.x)*(box.max.z-box.min.z)>ISLAND_BATCH*(b.maxX-b.minX)*(b.maxZ-b.minZ))skip.push(o);
}
/** A straddling, unsplittable mesh this many times the lesson box's plan area is an island-wide batch (see visit). */
export const ISLAND_BATCH=4;

/** Render-time isolation for `scene`: while a plan is set, every render of that scene skips the planned objects. */
export function createLessonIsolation(scene:T.Scene,renderer:{render:(scene:T.Scene,camera:T.Camera)=>void}){
 let skip:T.Object3D[]=[];let key='';const hiddenNow:T.Object3D[]=[];const stats={planned:0,renders:0,hiddenLast:0};
 const original=renderer.render;
 renderer.render=function(this:unknown,target:T.Scene,cam:T.Camera){
  if(!skip.length||target!==scene)return original.call(this,target,cam);
  for(const o of skip)if(o.visible){o.visible=false;hiddenNow.push(o);}
  stats.renders++;stats.hiddenLast=hiddenNow.length;
  try{return original.call(this,target,cam);}finally{for(const o of hiddenNow)o.visible=true;hiddenNow.length=0;}
 };
 return {stats,
  get active(){return skip.length>0;},
  get skip(){return skip.slice();},
  /** Plan for this lesson pitch (re-planned only when the id changes). */
  enter(id:string,area:LessonArea,keep:ReadonlySet<T.Object3D>){if(key===id)return;key=id;skip=planLessonIsolation(scene,area,keep);stats.planned++;},
  exit(){key='';skip=[];},
  dispose(){skip=[];renderer.render=original;},
 };
}
