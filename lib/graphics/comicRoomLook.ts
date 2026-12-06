import {keepMuCoop} from '@/lib/muCoop';
import {carryQuery} from '@/lib/carryQuery';
import * as T from 'three';
import {comicOn,comicInkOn,comicTimeOverride,installComicLook,comicAaMode,COMIC_COMPOSITE_FRAG,COMIC_SMOOTH_FRAG,COMIC_GRAIN,COMIC_DEPTH} from './comicLook';
import {effectiveTier,subscribeHeatTier} from './heatTier';
import {readTimeOfDay,type TimeOfDay} from '../town/fishing/timeOfDay';
import {noBlockSoft,essMode} from './noBlockPrograms';
/**
 * The comic look inside a walk-in ROOM (Nov 28 2026; first user: the Konbini, lib/konbini/konbiniScene.ts; the Arcade room and the
 * Museum next). The rooms are their own pages with their own renderer and an ORTHOGRAPHIC dollhouse camera, so the island's
 * installer alone reaches them only half way: its banded light, tinted shade and AgX curve apply (they are shader chunks scoped to
 * the renderer), its ink pass does not (it needs a perspective depth). This file adds nothing new to the look: it calls
 * installComicLook() and then runs the SAME composite program (COMIC_COMPOSITE_FRAG / COMIC_SMOOTH_FRAG: ink colour, ink width,
 * paper grain, the phone edge smoother) with one line swapped: the depth read. A perspective depth is turned into 1/z there (zero Laplacian on a plane, and the
 * composite inks where the Laplacian RELATIVE to the centre value jumps); an orthographic depth is linear in metres, so it is read
 * as exp(metres / ROOM_INK_REF): a step of d metres then gives the same relative jump (d / REF) anywhere in the room, near the
 * camera or at the back wall, and a plane's own term ((slope per pixel / REF) squared) stays far under the crease threshold.
 * REF 5 = a 10 cm shelf step inks like a 10 cm step five metres away on the island.
 *
 * Heat: without `?look=comic` nothing here runs (installComicRoomLook returns null at once). With it: one render target (no MSAA on
 * phones, 4x on desktop: the island's own rule, comicAaMode) and one full-screen triangle, only on frames the room draws anyway
 * (the rooms sleep when nothing moves). Heat tier >= 2 and Battery saver draw straight to the canvas: bands stay, ink goes.
 */
export const ROOM_INK_REF=5;
// The island composite takes its 1 / depth constants as uLin (Nov 28 2026, comic-water lane); the room feeds uLin = (near, far - near)
// so the orthographic read is the same view depth as before.
const ORTHO_LIN=`float lin(float d){return exp((uLin.x+d*uLin.y)*${(1/ROOM_INK_REF).toFixed(4)});}`;
const PERSP_LIN='float lin(float d){return uLin.x-d*uLin.y;}';
/** The island composite with the orthographic depth read (pure: tests/comic-konbini.cjs checks the swap happened). */
export function roomCompositeFrag(smooth:boolean):string|null{const src=smooth?COMIC_SMOOTH_FRAG:COMIC_COMPOSITE_FRAG;return src.includes(PERSP_LIN)?src.replace(PERSP_LIN,ORTHO_LIN):null;}
/** The time of day a room shows under the comic look: the review override (`&time=`) or the player's own island setting. */
export function comicRoomTime():TimeOfDay{return comicTimeOverride()??readTimeOfDay();}
/** Carry the look (and a review time) across a room door: rooms are separate pages and the switch is read from the URL. */
export function withComicQuery(url:string):string{url=keepMuCoop(url);/* mem_unload test switch rides along (lib/muCoop.ts) */if(comicOn()&&!/[?&]look=/.test(url.split('#')[0])){const t=comicTimeOverride(),h=url.indexOf('#'),b=h<0?url:url.slice(0,h);url=`${b}${b.includes('?')?'&':'?'}look=comic${t&&!/[?&]time=/.test(b)?`&time=${t}`:''}${h<0?'':url.slice(h)}`;}return carryQuery(url);/* every per-device test switch rides along too (lib/carryQuery.ts, MU-RETURN-DEC3.md) */}
/** The room canvas's own MSAA (pass it as the room renderer's `antialias`; Nov 28 2026, room heat). Under the comic look the canvas
 *  only ever receives ONE full-screen triangle (the composite), so its MSAA smooths nothing, yet it cost the canvas a 4x buffer and
 *  its resolve every frame: about half of what the look added indoors (comic / current GPU 1.7-1.8 -> 0.8-1.2 on a phone canvas,
 *  2.1 -> 1.6 on a desktop one; pixel diff of the picture before / after: zero outside the moving beans). The scene's own
 *  antialiasing lives in the look's target (4x on desktop, the edge smoother on phones: comicAaMode, the island's rule). A room that
 *  OPENS at heat tier 2 / Battery saver (no ink pass: the scene goes straight to this canvas) keeps the canvas MSAA, so its picture
 *  is the one it had; a phone that only gets hot inside the room then draws unsmoothed until the next room (as the island's comic
 *  canvas, which has no MSAA at all: quality.ts). Without the switch: true, as before. `&roomaa=canvas` forces the old canvas MSAA
 *  (comparison only). */
export function comicRoomCanvasAntialias():boolean{if(!comicOn()||!comicInkOn()/* outlines off (Dec 6 2026): the room draws straight to this canvas, as at tier 2 */||effectiveTier()>=2)return true;try{return new URLSearchParams(window.location.search).get('roomaa')==='canvas';}catch{return false;}}
/** The look's target MSAA in a room: none with the edge smoother (phones), 4x otherwise (desktop: the island's rule). */
export function roomTargetSamples(smooth:boolean):number{return smooth?0:4;}
/** `render` draws a scene through the look (what the wrapped renderer.render does); `warm` renders it into the look's target only (no
 *  canvas write: the in-page room host compiles + uploads a prepared room while the island still owns the canvas). */
export type ComicRoomLook={readonly pass:boolean;render(scene:T.Object3D,camera:T.Camera):void;warm(scene:T.Object3D,camera:T.Camera,w:number,h:number):void;dispose():void};
/** `wrap:false` (rooms R2, in-page room on the ISLAND's renderer): renderer.render is left alone (the island keeps its own render
 *  path); the room calls look.render() itself. Default true = the standalone room page, as before. */
const hostRenderers=new WeakSet<T.WebGLRenderer>();
/** Rooms R2: `renderer` is the island's (an in-page room host): installComicRoomLook then never wraps its render(). */
export function markRoomHostRenderer(renderer:T.WebGLRenderer){hostRenderers.add(renderer);}
export function installComicRoomLook(renderer:T.WebGLRenderer,opts:{wrap?:boolean}={}):ComicRoomLook|null{
 if(!comicOn()||!installComicLook(renderer))return null;
 const aa=comicAaMode(),smooth=aa==='ink'||aa==='moveink',frag=roomCompositeFrag(smooth);if(!frag)return null;
 /* outlines off (owner Dec 6 2026, comicLook.ts comicInkOn): the rooms run the island's own composite, so they drop it too (= heat tier 2) */
 const inkOn=comicInkOn();let passOn=inkOn&&effectiveTier()<2;const unsub=subscribeHeatTier(()=>{passOn=inkOn&&effectiveTier()<2;});
 let target:T.WebGLRenderTarget|null=null,drew=false;
 const quadScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1),geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const mat=new T.ShaderMaterial({toneMapped:false,depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;varying float vUwRow;void main(){vUv=position.xy*.5+.5;vUwRow=0.;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:frag,
  uniforms:{tColor:{value:null},tDepth:{value:null},uTexel:{value:new T.Vector2()},uNear:{value:1},uFar:{value:80},uLin:{value:new T.Vector2(1,79)},uRange:{value:new T.Vector4(COMIC_DEPTH.from,COMIC_DEPTH.to,90,220)},uUw:{value:new T.Vector4(-1e9,0,.75,COMIC_DEPTH.mix)},uW:{value:1},uGrain:{value:COMIC_GRAIN.clean},uOld:{value:1},uInk:{value:new T.Vector3(0x23/255,0x1a/255,0x2e/255)},uSoft:{value:0},uDof:{value:0},uHaze:{value:new T.Vector3(.8,.85,.95)},...(smooth?{uSmooth:{value:1}}:{})}});
 const quad=new T.Mesh(geo,mat);quad.frustumCulled=false;quadScene.add(quad);
 const vp=new T.Vector4(),inner=renderer.render.bind(renderer);// the island installer's wrapper: band chunks while it runs
 const makeTarget=(w:number,h:number)=>{
   // as the island's target: flagged XR so every program writes the finished picture (tone curve + sRGB) into plain RGBA8
   const t=new T.WebGLRenderTarget(w,h,{samples:roomTargetSamples(smooth),depthBuffer:true,colorSpace:T.SRGBColorSpace});t.texture.internalFormat='RGBA8';
   (t as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;t.depthTexture=new T.DepthTexture(w,h,T.FloatType);return t;};
 const draw=(scene:T.Object3D,camera:T.Camera)=>{
  const cam=camera as T.OrthographicCamera;
  if(!passOn||renderer.getRenderTarget()!==null||!cam.isOrthographicCamera||!(scene as T.Scene).isScene){drew=false;return inner(scene,camera);}
  renderer.getCurrentViewport(vp);const w=Math.max(1,vp.z|0),h=Math.max(1,vp.w|0);
  if(!target)target=makeTarget(w,h);
  else if(target.width!==w||target.height!==h)target.setSize(w,h);
  renderer.setRenderTarget(target);inner(scene,camera);const calls=renderer.info.render.calls,tris=renderer.info.render.triangles;renderer.setRenderTarget(null);
  const u=mat.uniforms;u.tColor.value=target.texture;u.tDepth.value=target.depthTexture;u.uTexel.value.set(1/w,1/h);
  u.uNear.value=cam.near;u.uFar.value=cam.far;u.uLin.value.set(cam.near,cam.far-cam.near);u.uW.value=Math.max(1,renderer.getPixelRatio()*.7);
  inner(quadScene,quadCam);renderer.info.render.calls+=calls;renderer.info.render.triangles+=tris;drew=true;
 };
 const look:ComicRoomLook={get pass(){return drew;},render:draw,
  warm(sc,cam,w,h){/* prepare-time only, never per frame */const prev=renderer.getRenderTarget();
   if(!inkOn){/* no ink pass: a plain throw-away target (what a room without the look warms into), no depth texture, no composite program */const t=new T.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{depthBuffer:true,colorSpace:T.SRGBColorSpace});(t as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;renderer.setRenderTarget(t);try{if(essMode()>0)noBlockSoft(renderer,()=>inner(sc,cam));else inner(sc,cam);}finally{renderer.setRenderTarget(prev);t.dispose();}return;}
   if(!target)target=makeTarget(Math.max(1,w|0),Math.max(1,h|0));renderer.setRenderTarget(target);try{if(essMode()>0)noBlockSoft(renderer,()=>inner(sc,cam));/* coldfreeze b (lib/graphics/coldFreeze.ts): a still-compiling program is skipped in this prepare draw, never waited for (XS: gashapon-glass 0.76-1.33 s at the Arcade door) */else inner(sc,cam);}finally{renderer.setRenderTarget(prev);}
   try{renderer.compile(quadScene,quadCam);}catch{/* compiled at the first draw */}},
  dispose(){unsub();target?.depthTexture?.dispose();target?.dispose();target=null;geo.dispose();mat.dispose();}};
 if(opts.wrap!==false&&!hostRenderers.has(renderer))renderer.render=draw;
 return look;
}
