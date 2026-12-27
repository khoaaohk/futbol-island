/**
 * Every shader of the surf is used once before the first wave, also those of what is hidden now (spray, trail, legs): the graphics chip finishes a shader at its first
 * drawing, and that was in the middle of a ride. One corner point (2 x 2) each, one thing after the other.
 *
 * All of them in one go stood still for 190 ms on the deck, after every ride again (a Mac, not slowed, Dec 27 2026): the question about the next shader is only answered when the
 * chip has finished the one before. So on the island a few go before each of its pictures, as many as fit into `ms` (islandRoom.ts `piece`: the island's own picture then covers
 * the corner; drawn between two pictures it would be on the screen for a moment, with nothing round it). The surf's own page does them all behind its card.
 */
import * as T from 'three';
type Thing=T.Object3D&{material?:T.Material|T.Material[]};
export function createWarm(renderer:Pick<T.WebGLRenderer,'getRenderTarget'|'setRenderTarget'|'setScissor'|'setScissorTest'|'render'>,scene:T.Scene,camera:T.Camera,now=()=>performance.now()){
 let cold:Thing[]|null=null;
 /** True when every thing has been drawn once. */
 return(ms:number):boolean=>{
  if(cold&&!cold.length)return true;
  const end=now()+ms,here:Thing[]=[],masks:number[]=[],shy:T.Object3D[]=[];
  /* a hidden lamp stays off: with another number of lamps every lit thing would get another shader. What is not its turn is on no layer: its children are drawn all the same when theirs comes */
  scene.traverse(o=>{if(!o.visible&&!(o as T.Light).isLight){shy.push(o);o.visible=true;}if((o as Thing).material){here.push(o as Thing);masks.push(o.layers.mask);o.layers.mask=0;}});
  cold??=here.slice();const home=new Set(here),target=renderer.getRenderTarget();
  renderer.setRenderTarget(null);renderer.setScissor(0,0,2,2);renderer.setScissorTest(true);
  try{
   do{const o=cold.shift();if(!o)break;if(!home.has(o))continue;const cut=o.frustumCulled;o.frustumCulled=false;o.layers.mask=camera.layers.mask;
    try{renderer.render(scene,camera);}catch(e){console.error('surf: warm',e);}finally{o.layers.mask=0;o.frustumCulled=cut;}}while(cold.length&&now()<end);
  }finally{renderer.setScissorTest(false);renderer.setRenderTarget(target);here.forEach((o,i)=>{o.layers.mask=masks[i];});for(const o of shy)o.visible=false;}
  return!cold.length;};
}
