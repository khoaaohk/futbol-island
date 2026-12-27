import * as T from 'three';
import {plainRender,comicTarget} from './comicLook';
import {shiningLights} from './sceneLights';
/**
 * What stands behind the houses is not drawn while the camera stands still (lane PLAY, Dec 27 2026; switch `lag_behind`, DARK until its pairs and
 * picture comparisons are done).
 *
 * At eye level in the streets 142 of 181 draws put not one point on the screen: whole blocks behind the first row of houses (294 of 432 thousand
 * triangles). While somebody reads, chats, waits or looks at a menu, the camera does not move, so what is behind a house stays behind it.
 *
 * THE QUESTION (once the camera has stood still for STILL ms, always just before the real picture and in the same place, so nobody sees it):
 *  1. only the island's baked pieces are drawn, with their own programs, in the picture's own size and target: that lays their depth. Nothing that moves by itself
 *     (people, cars, trains, the player) is among them: a piece behind a passing truck counts as visible;
 *  2. each piece is drawn once more over that depth inside an occlusion query (WebGL2): the same program and the same corners give the same depth, so a
 *     piece passes if and only if at least one of its points is in the picture. See-through pieces are not asked and always drawn.
 * THE ANSWER is read some pictures later, when the chip has it, a few at a time. A piece goes only after it was invisible in ASKS questions, some hundred ms
 * apart (leaves sway), and the question comes again every AGAIN ms: a piece that shows a single point once is drawn from then on.
 *
 * NEVER LATE: the pieces come back in the very picture in which anything changes, before it is drawn: the camera moves or turns by more than EPS, a visible piece
 * is swapped, hidden or made see-through, the caller says `busy` (a kicked tree, pieces arriving). So there is nothing that could pop up: while one walks or
 * turns, everything is drawn as before.
 * The shadow pass always sees every piece (as smart.ts and viewGate.ts do): what is hidden here still throws its shadow into the picture.
 */
export const BEHIND={STILL:600,GAP:350,AGAIN:2500,ASKS:2,READ:24,/* m, and parts of the turn / lens numbers: less than half a point at 100 m */EPS:1e-3,EPS_TURN:2e-5} as const;
type Asked={mesh:T.Mesh;q:WebGLQuery};
type Proof={mesh:T.Mesh;geometry:T.BufferGeometry;material:T.Material;opacity:number};
export const isPiece=(o:T.Object3D):o is T.Mesh=>(o as T.Mesh).isMesh&&o.name.startsWith('island-chunk-');
/** A piece the question may be about: one solid paint. A see-through one is always drawn. */
export const solid=(m:T.Mesh)=>{const a=m.material as T.Material;return !Array.isArray(m.material)&&a.visible&&!a.transparent&&a.depthTest&&a.depthWrite&&a.depthFunc===T.LessEqualDepth/* drawn twice at the same depth it must pass the second time too */&&!a.stencilWrite;};

export function createBehindHouses(o:{renderer:T.WebGLRenderer;scene:T.Scene;camera:T.PerspectiveCamera;/** something still is moving, or arriving: ask nothing, hide nothing */busy:()=>boolean;now?:()=>number}){
 const {renderer,scene,camera}=o,now=o.now??(()=>performance.now()),gl=renderer.getContext() as WebGL2RenderingContext;
 const stats={on:typeof gl.createQuery==='function',questions:0,asked:0,hidden:0,pictures:0,withHidden:0,saved:0,askMs:0,back:{} as Record<string,number>};
 const pose=new Float64Array(32),frustum=new T.Frustum(),both=new T.Matrix4(),pool:WebGLQuery[]=[];
 let still=-Infinity,next=0,round=0,read=0,asking=false,off=false,open:Asked[]=[];
 let known:Set<T.Mesh>|null=null;const seen=new Set<T.Mesh>();let hidden:T.Mesh[]=[],proof:Proof[]=[];const out:T.Mesh[]=[];
 const forget=(why:string)=>{for(const a of open)pool.push(a.q);open=[];read=0;known=null;seen.clear();proof=[];round=0;next=0;if(hidden.length){hidden=[];stats.back[why]=(stats.back[why]??0)+1;}stats.hidden=0;};
 /** Has the camera stood where it was asked? (else: here, from now on) */
 function moved(){const e=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;let far=false;
  for(let i=0;i<16;i++)if(Math.abs(e[i]-pose[i])>(i>11?BEHIND.EPS:BEHIND.EPS_TURN)||Math.abs(p[i]-pose[16+i])>BEHIND.EPS_TURN){far=true;break;}
  if(far)for(let i=0;i<16;i++){pose[i]=e[i];pose[16+i]=p[i];}return far;}
 /** A changed wall can uncover its neighbour. A replaced hidden piece can itself become visible. */
 const holds=()=>{for(const p of proof)if(p.mesh.parent!==scene||p.mesh.geometry!==p.geometry||p.mesh.material!==p.material||!p.mesh.visible||!p.mesh.layers.test(camera.layers)||!solid(p.mesh)||p.material.opacity!==p.opacity)return false;return true;};

 function ask(){
  const lights=shiningLights(scene);if(!lights)return;const t0=now();
  both.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(both);
  // the first question is about every solid piece in the picture; the later ones draw only what is known to show and ask only about the rest
  const lay:T.Mesh[]=[],list:T.Mesh[]=[];
  if(known){for(const m of seen)lay.push(m);for(const m of known)if(!seen.has(m))list.push(m);}
  else for(const m of scene.children)if(isPiece(m)&&m.visible&&m.layers.test(camera.layers)&&m.geometry.attributes.position?.count&&solid(m)&&(!m.frustumCulled||frustum.intersectsObject(m))){lay.push(m);list.push(m);}
  // A recheck can have one visible wall and several pieces behind it.
  if(lay.length<(known?1:2)||!list.length){next=now()+BEHIND.AGAIN;return;}
  const target=comicTarget(renderer),was=renderer.getRenderTarget(),children=scene.children,walk=scene.matrixWorldAutoUpdate,before=scene.onBeforeRender,after=scene.onAfterRender;
  // the piece that is drawn last asks for the others: at that moment the whole depth is there and the lights are set
  const last=lay[0],order=last.renderOrder,hook=last.onAfterRender,asked:Asked[]=[];
  const question=()=>{for(const m of list){const g=m.geometry,a=m.material as T.Material,q=pool.pop()??gl.createQuery();if(!q)continue;
    m.onBeforeRender(renderer,scene,camera,g,a,null as unknown as T.Group);m.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,m.matrixWorld);m.normalMatrix.getNormalMatrix(m.modelViewMatrix);
    gl.beginQuery(gl.ANY_SAMPLES_PASSED,q);try{renderer.renderBufferDirect(camera,scene,g,a,m,null);}finally{gl.endQuery(gl.ANY_SAMPLES_PASSED);}
    if(m!==last)m.onAfterRender(renderer,scene,camera,g,a,null as unknown as T.Group);asked.push({mesh:m,q});}};
  asking=true;
  try{scene.children=[...lay,...lights];scene.matrixWorldAutoUpdate=false;scene.onBeforeRender=scene.onAfterRender=()=>{};last.renderOrder=1e6;last.onAfterRender=function(this:T.Object3D,...a:Parameters<T.Object3D['onAfterRender']>){hook.apply(this,a);question();};
   renderer.setRenderTarget(target);plainRender(renderer)(scene,camera);}
  finally{asking=false;scene.children=children;scene.matrixWorldAutoUpdate=walk;scene.onBeforeRender=before;scene.onAfterRender=after;last.renderOrder=order;last.onAfterRender=hook;renderer.setRenderTarget(was);}
  if(asked.length!==list.length){for(const a of asked)pool.push(a.q);next=now()+BEHIND.AGAIN;return;}// not drawn after all: no answer, nothing hidden
  // Save the identities when the first query is issued. Results can arrive several frames later.
  if(!known){known=new Set(list);proof=list.map(mesh=>({mesh,geometry:mesh.geometry,material:mesh.material as T.Material,opacity:(mesh.material as T.Material).opacity}));}
  open=asked;read=0;stats.questions++;stats.asked=known.size;stats.askMs=Math.max(stats.askMs,now()-t0);
 }
 function answers(){
  if(!read&&!gl.getQueryParameter(open[open.length-1].q,gl.QUERY_RESULT_AVAILABLE))return;
  for(let k=0;k<BEHIND.READ&&read<open.length;k++,read++)if(gl.getQueryParameter(open[read].q,gl.QUERY_RESULT))seen.add(open[read].mesh);
  if(read<open.length)return;
  for(const a of open)pool.push(a.q);open=[];read=0;round++;next=now()+(round<BEHIND.ASKS?BEHIND.GAP:BEHIND.AGAIN);
  hidden=round<BEHIND.ASKS?[]:[...known!].filter(m=>!seen.has(m));stats.hidden=hidden.length;
 }
 const show=()=>{for(const m of out)m.visible=true;out.length=0;};
 const render=renderer.render,shadow=renderer.shadowMap.render;
 const mine=function(this:unknown,s:T.Object3D,c:T.Camera){
  if(off||asking||!stats.on||s!==scene||c!==camera||camera.parent!==null/* where it stands is only known after the scene's walk */||renderer.getRenderTarget()!==null)return render.call(this,s,c);
  try{camera.updateMatrixWorld();const t=now();stats.pictures++;
   if(moved()){still=t;forget('moved');}else if(o.busy()){still=t;forget('busy');}else if(!holds()){still=t;forget('changed');}
   else{if(open.length)answers();else if(t-still>=BEHIND.STILL&&t>=next)ask();}
  }catch(e){off=true;forget('error');console.warn('[behindHouses] switched off:',e);}
  if(!hidden.length)return render.call(this,s,c);
  stats.withHidden++;stats.saved+=hidden.length;for(const m of hidden)if(m.visible){m.visible=false;out.push(m);}
  try{return render.call(this,s,c);}finally{show();}};
 renderer.render=mine as typeof renderer.render;
 // three has made its list of what to draw before the shadow pass: from here on every piece is there again
 const ownShadow=function(this:unknown,...a:unknown[]){if(asking)return;show();return (shadow as (...x:unknown[])=>void).apply(this,a);};
 renderer.shadowMap.render=ownShadow as typeof renderer.shadowMap.render;
 return {stats,get hidden():readonly T.Mesh[]{return hidden;},
  /** Everything is drawn again from the next picture on (tests, a new place). */forget:()=>forget('asked'),
  dispose(){off=true;forget('gone');for(const q of pool)gl.deleteQuery(q);pool.length=0;if(renderer.render===mine)renderer.render=render;if(renderer.shadowMap.render===ownShadow)renderer.shadowMap.render=shadow;}};
}
