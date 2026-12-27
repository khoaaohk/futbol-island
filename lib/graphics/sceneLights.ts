import type * as T from 'three';
/**
 * calm-start (Dec 26 2026): three's `renderer.compile(object, camera, scene)` walks the WHOLE scene for its lights on every call, and the load warm, the link gate and the small warm-ups call it once per
 * object: 5 to 40 ms a call around the first picture (profile e1, CPU slowed 3x: 47 + 32 + 27 ms of the first second after control). The island has a sky light, a sun and the pitch pool: they are looked
 * up once, behind the card, and a compile for this scene (also through a stand-in that asks it for its lights) gets that list. Which of them shine is still asked every time (`visible`, up to the scene), in
 * the walk's own order, and the scene stays the compile's target: the same light state, the same programs (tests/scene-lights.cjs). A light that joins the scene later calls `holdSceneLights` again.
 */
type Any=T.Object3D&{isLight?:boolean};
type Renderer={compile:(object:never,camera:never,target?:never)=>unknown};
const held=new WeakMap<object,Any[]>(),wrapped=new WeakSet<object>();
const shines=(l:T.Object3D,scene:T.Object3D)=>{for(let a:T.Object3D|null=l;a;a=a.parent){if(!a.visible)return false;if(a===scene)return true;}return false;};
/** The scene's lights, found now; from here on `renderer.compile` asks this list. Returns how many. */
export function holdSceneLights(renderer:object,scene:T.Object3D):number{
 const list:Any[]=[];scene.traverse(o=>{if((o as Any).isLight)list.push(o);});held.set(scene,list);
 const r=renderer as Renderer;if(wrapped.has(r))return list.length;wrapped.add(r);const raw=r.compile;
 r.compile=function(this:unknown,object:never,camera:never,target?:never){
  const s=((target as unknown as {lightsOf?:T.Object3D}|undefined)?.lightsOf??target) as unknown as T.Object3D|undefined,l=s&&held.get(s);
  if(!l||s===object||Object.prototype.hasOwnProperty.call(s,'traverseVisible'))return raw.call(r,object,camera,target);
  s.traverseVisible=cb=>{for(const x of l)if(shines(x,s))cb(x);};
  try{return raw.call(r,object,camera,target);}finally{delete (s as {traverseVisible?:unknown}).traverseVisible;}
 };
 return list.length;}
/** The lights that shine now, in the walk's own order; null: nobody has looked them up (behindHouses.ts asks its question under the same light state). */
export const shiningLights=(scene:T.Object3D):T.Object3D[]|null=>held.get(scene)?.filter(l=>shines(l,scene))??null;
/** The island goes: its compiles walk the scene again. */
export const dropSceneLights=(scene:T.Object3D)=>{held.delete(scene);};
