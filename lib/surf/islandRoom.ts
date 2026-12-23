/**
 * SURF-ISLE (Dec 23 2026, `?surf=1`, DARK): the surf ride opened from The Point, on the island's own renderer. The island sleeps (its
 * loop, people, traffic, trains, matches, music) and is not drawn while you ride; ONE loop runs, surfWorld's. The ride itself, its rules
 * and its water are untouched: this file only hands it the island's renderer, clouds, time of day and character, and moves the camera.
 *
 *  getting ready  createSurfRoom(): water, surfer and programs are made while the player walks about the deck (nothing shows)
 *  in, 1.75 s     the player hops off the deck; the camera swings from the island's view down behind the board; the new water opens in
 *                 a ring from the board outwards over the frozen island (both drawn with the same camera, islandSeam.ts)
 *  behind it      the real island, photographed from the water (islandView.ts); the break lies so that its waves roll to North Beach
 *  ride           the surf alone; own sharpness (the island's rule sleeps), one step down when pictures keep coming late
 *  out, 1.05 s    the same way back; the player stands where they stood: the island was never moved
 */
import * as T from 'three';
import type {RideHost} from './rideHost';
import {createRideHost} from './rideHost';
import {SEAM,RATIOS,onLeave,type Visit,ease,firstRatio,lateGuard,part,toIsland,toRide,turnFor,yawOf} from './islandSeam';
import {dimLamps,skyFor,horizonShift,RIM,type IslandTime} from './islandNight';
import {createIslandView} from './islandView';
import type {SandPorts} from '../town/sandLazy';
import {SAND} from '../town/sandLazy';
import {holdIslandCover} from '../videoPlayback';
import {comicTimeOverride,plainCompile,plainRender} from '../graphics/comicLook';
import {effectiveTier} from '../graphics/heatTier';
import {xsClassPage} from '../graphics/pxClass';
import {SET_TIME_EVENT,readTimeOfDay} from '../town/fishing/timeOfDay';
import {requestAnyOrientation} from '../orientationMode';

export type SurfRoomPorts=SandPorts&{deck:T.Object3D;ball:T.Object3D;/** the board's place in the island's sea */start:{x:number;z:number};onClosed:(best:Visit|null)=>void};
type RoomApi={readonly inside:boolean};
export type RoomState={phase:'ready'|'in'|'play'|'out'|'gone';paused:boolean};
type Hud=typeof import('../../components/surf/SurfIsland');
let ui:Promise<[Hud,typeof import('react'),typeof import('react-dom/client')]>|null=null;
/** The controls come with the ride's code: the tap waits for nothing. */
export const preload=()=>ui??=Promise.all([import('../../components/surf/SurfIsland'),import('react'),import('react-dom/client')]).catch(e=>{ui=null;throw e;});

/** The island's clouds: the picture is on the graphics chip already. */
function islandClouds(scene:T.Scene):T.Texture|null{let t:T.Texture|null=null;scene.traverse(o=>{const u=((o as T.Mesh).material as T.ShaderMaterial|undefined)?.uniforms;if(u?.uAtlas?.value)t=u.uAtlas.value as T.Texture;});return t;}

/** The player's Day / Sunset / Night. */
export const islandTime=()=>(comicTimeOverride()??readTimeOfDay()) as IslandTime;
export function createSurfRoom(o:SurfRoomPorts){
 const {renderer,scene:island,camera:town}=o,plain=plainRender(renderer),phone=matchMedia('(pointer: coarse)').matches,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const time=islandTime(),old=xsClassPage();let now=time;
 /** Runs `fn` with the renderer as the ride needs it (no comic pass, no tone curve), then puts the island's settings back. */
 const borrow=<R,>(fn:()=>R):R=>{const r=renderer as unknown as {render:unknown;compile:unknown},was={render:r.render,compile:r.compile,tone:renderer.toneMapping,auto:renderer.autoClear,target:renderer.getRenderTarget(),shadow:renderer.shadowMap.autoUpdate};
  r.render=plain;r.compile=plainCompile(renderer);renderer.toneMapping=T.NoToneMapping;renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(null);
  try{return fn();}finally{r.render=was.render;r.compile=was.compile;renderer.toneMapping=was.tone;renderer.autoClear=was.auto;renderer.shadowMap.autoUpdate=was.shadow;renderer.setRenderTarget(was.target);}};
 /** The renderer as the ride sees it: it draws plainly (no comic pass, no tone curve), and may neither resize it nor change the island's settings. */
 let hold=false,surfScene:T.Object3D|null=null;
 const face=Object.create(renderer,{render:{value:(s:T.Object3D,c:T.Camera)=>{if(hold&&s===surfScene)return;const tone=renderer.toneMapping,auto=renderer.autoClear,sh=renderer.shadowMap.autoUpdate;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;try{plain(s,c);}finally{renderer.toneMapping=tone;renderer.autoClear=auto;renderer.shadowMap.autoUpdate=sh;}}},
  compile:{value:(...a:unknown[])=>borrow(()=>(plainCompile(renderer) as unknown as (...a:unknown[])=>unknown).apply(renderer,a))},setPixelRatio:{value:()=>{}},setSize:{value:()=>{}},toneMapping:{value:T.NoToneMapping,writable:true},dispose:{value:()=>{}}}) as T.WebGLRenderer;
 let api:RoomApi|undefined=undefined,linked=false;const made=performance.now();
 const ride:RideHost=createRideHost(renderer.domElement,{live:()=>api?.inside??false,world:{renderer:face,clouds:islandClouds(island),sky:skyFor(time),phone,...(old?{tier:1 as const}:{})}});
 const world=ride.world;surfScene=world.scene;dimLamps(world.scene,time);world.stop();
 // no invented land: only what is built
 world.scene.traverse(m=>{if(((m as T.Mesh).material as T.ShaderMaterial|undefined)?.uniforms?.uSummit)m.visible=false;});
 const isle=createIslandView({renderer,scene:island,plain,borrow,start:o.start,layers:town.layers.mask,own:()=>[...(o.people?.()??[]),o.deck].filter(Boolean) as T.Object3D[]});world.scene.add(isle.group);
 const stats={make:performance.now()-made,link:0,ratio:0,worstIn:0,frames:0};
 {const t=performance.now();void world.ready.then(()=>{stats.link=performance.now()-t;linked=true;},()=>{linked=true;});}

 const state:RoomState={phase:'ready',paused:false};let view:RoomState={...state};const listeners=new Set<()=>void>(),set=(c:Partial<RoomState>)=>{Object.assign(state,c);view={...state};listeners.forEach(f=>f());};
 let cover:(()=>void)|null=null,css:HTMLStyleElement|null=null,host:HTMLElement|null=null,root:{render(n:unknown):void;unmount():void}|null=null,freeTurn:(()=>void)|null=null;
 let t=0,ratioWas=0,shadowWas=true,restore:(()=>void)|null=null;
 // the island's picture, laid over the surf with a round hole that grows
 const mat=new T.ShaderMaterial({uniforms:{t:{value:null as T.Texture|null},c:{value:new T.Vector2(.5,.4)},a:{value:1},r:{value:0},k:{value:0},f:{value:new T.Color(RIM[time])}},depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  /* the edge is a lapping rim of foam, not a fade */fragmentShader:'uniform sampler2D t;uniform vec2 c;uniform float a,r,k;uniform vec3 f;varying vec2 v;void main(){vec2 d=(v-c)*vec2(a,1.45);float n=atan(d.y,d.x),y=smoothstep(.02,.5,r),l=length(d)+y*(.035*sin(n*7.+k*3.)+.022*sin(n*13.-k*5.));float o=smoothstep(r-.012,r+.02,l),w=(1.-smoothstep(.0,.02+.055*y,abs(l-r-.03*y)))*step(.001,r);gl_FragColor=vec4(mix(texture2D(t,v).rgb,f,w*.9),max(o,w*.8));}'});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat),flat=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;flat.add(quad);
 let shot:T.FramebufferTexture|null=null;const zero=new T.Vector2();
 const from={p:new T.Vector3(),q:new T.Quaternion(),fov:50},p=new T.Vector3(),q=new T.Quaternion(),qy=new T.Quaternion(),up=new T.Vector3(0,1,0),look=new T.Vector3(),cam=new T.PerspectiveCamera(),e0=new T.Euler(),e1=new T.Euler();
 const me=ride.state.pos;
 /** Between the two cameras: k 0 = the island's own, 1 = the ride's. Sets both. */
 const place=(k:number)=>{const c=world.camera;
  const turn=SEAM.turn;
  toRide(from.p,me,o.start,turn,p);qy.setFromAxisAngle(up,-turn);q.copy(qy).multiply(from.q);
  // the lens comes down in a soft bow: sideways first, down last
  const y=p.y+(c.position.y-p.y)*Math.pow(k,1.25);p.lerp(c.position,k);p.y=y;/* turn, tilt and roll each on their own: the horizon stays level on the way round */e0.setFromQuaternion(q,'YXZ');e1.setFromQuaternion(c.quaternion,'YXZ');e0.set(e0.x+(e1.x-e0.x)*k,e0.y+turnFor(e0.y,e1.y)*k,e0.z+turnFor(e0.z,e1.z)*k,'YXZ');q.setFromEuler(e0);c.position.copy(p);c.quaternion.copy(q);c.fov=from.fov+(c.fov-from.fov)*k;c.updateProjectionMatrix();c.updateMatrixWorld(true);
  toIsland(c.position,me,o.start,turn,p);cam.position.copy(p);cam.quaternion.copy(qy.invert()).multiply(c.quaternion);cam.fov=c.fov;cam.aspect=c.aspect;cam.near=town.near;cam.far=town.far;cam.layers.mask=town.layers.mask;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);};
 const drawIsland=()=>{renderer.setRenderTarget(null);renderer.render(island,cam);};
 const copy=()=>{const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;if(!shot||shot.image.width!==W||shot.image.height!==H){shot?.dispose();shot=new T.FramebufferTexture(W,H);shot.minFilter=shot.magFilter=T.NearestFilter;mat.uniforms.t.value=shot;}renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(shot,zero);};
 const overlay=(r:number)=>{const u=mat.uniforms;u.a.value=cam.aspect;look.set(o.start.x,SEAM.sea+.3,o.start.z).project(cam);(u.c.value as T.Vector2).set(look.x*.5+.5,look.y*.5+.5);/* wide enough to pass the furthest corner */const cx=Math.max(Math.abs(look.x*.5+.5),Math.abs(look.x*.5-.5))*cam.aspect,cy=Math.max(Math.abs(look.y*.5+.5),Math.abs(look.y*.5-.5))*1.45;u.r.value=r*(Math.hypot(cx,cy)+.15);u.k.value=t*2;const tone=renderer.toneMapping,auto=renderer.autoClear;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=false;try{plain(flat,flatCam);}finally{renderer.toneMapping=tone;renderer.autoClear=auto;}};
 // --- the player leaves the deck and is back at the same spot
 const body=o.people?.()[0],vehicle=o.people?.()[1],stood=new T.Vector3(),faced=new T.Euler();let shown=true,hops=false;
 const hop=(k:number)=>{if(!body||!hops)return;const u=ease(k),x=stood.x+(o.start.x-stood.x)*u,z=stood.z+(o.start.z-stood.z)*u;body.position.set(x,stood.y+(SEAM.sea-.35-stood.y)*u*u+Math.sin(Math.PI*u)*1.5,z);body.rotation.y=faced.y+turnFor(faced.y,yawOf(o.start.x-stood.x,o.start.z-stood.z))*Math.min(1,k*3);body.visible=shown&&k<1;body.updateMatrixWorld(true);};
 const back=()=>{if(!body)return;body.position.copy(stood);body.rotation.copy(faced);body.visible=shown;body.updateMatrixWorld(true);};

 const setRatio=(r:number)=>{if(Math.abs(renderer.getPixelRatio()-r)<.01)return;const s=new T.Vector2();renderer.getSize(s);renderer.setPixelRatio(r);renderer.setViewport(0,0,s.x,s.y);};
 const guard=lateGuard(phone?1000/30:1000/60);let level=0,lastAt=0;
 const inner=world.step.bind(world);let reveal=0,islandDrawn=false;
 // after the ride has set its camera, before the water is drawn
 const unhook=world.onFrame(()=>{isle.place(me,SEAM.turn);if(state.phase!=='in'&&state.phase!=='out')return;const k=state.phase==='in'?t/SEAM.in:1-t/SEAM.out;place(calm?(k>.5?1:0):ease(k));reveal=ease(state.phase==='in'?part(k,SEAM.open):part(k,[.12,.9]));islandDrawn=reveal<1;if(islandDrawn){drawIsland();if(reveal>0)copy();}});
 world.step=dt=>{const now=performance.now();
  if(state.phase==='in'||state.phase==='out'){t+=Math.min(dt,.05);if(state.phase==='in')hop(part(t/SEAM.in,SEAM.hop));stats.worstIn=Math.max(stats.worstIn,lastAt?now-lastAt:0);}
  lastAt=now;stats.frames++;hold=(state.phase==='in'||state.phase==='out')&&reveal===0&&t<SEAM.in*.28&&state.phase==='in';
  inner(dt);
  if(islandDrawn&&reveal>0)overlay(reveal);islandDrawn=false;
  if(state.phase==='in'&&t>=SEAM.in){back();if(body)body.visible=false;shot?.dispose();shot=null;/* now nobody sees the island: the ride's own sharpness */level=firstRatio(phone,old,effectiveTier(),devicePixelRatio||1,ratioWas);setRatio(level);stats.ratio=level;inner(0);set({phase:'play'});if(leaving)room.close();}
  else if(state.phase==='out'&&t>=SEAM.out)finish();
  else if(state.phase==='play'&&lastDraw&&guard(now-lastDraw)){const next=RATIOS.find(r=>r<level-.01);if(next){level=next;setRatio(next);stats.ratio=next;inner(0);}}
  lastDraw=state.phase==='play'?now:0;};
 /* The first drawing of the ride costs a third of a second (programs, pictures and points go to the graphics chip). It is made ahead, one
    part a frame, into a tiny picture nobody sees, while the player walks about the deck. */
 let warm:T.Object3D[]|null=null,tiny:T.WebGLRenderTarget|null=null,small:T.FramebufferTexture|null=null;
 const piece=()=>{if(!linked)return false;warm??=[...world.scene.children.filter(c=>!(c as T.Light).isLight&&c!==isle.group),quad];const c=warm.shift();if(!c)return isle.step();
  tiny??=new T.WebGLRenderTarget(48,48,{samples:4});const target=renderer.getRenderTarget();renderer.setRenderTarget(tiny);
  try{if(c===quad){small=new T.FramebufferTexture(8,8);renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(small,zero);renderer.setRenderTarget(tiny);const was=mat.uniforms.t.value;mat.uniforms.t.value=small;face.render(flat,flatCam);mat.uniforms.t.value=was;}
   else{const seen=world.scene.children.map(k=>k.visible),culled:T.Object3D[]=[];for(const k of world.scene.children)if(!(k as T.Light).isLight)k.visible=k===c&&seen[world.scene.children.indexOf(k)];c.traverse(k=>{if(k.frustumCulled){k.frustumCulled=false;culled.push(k);}});
    try{face.render(world.scene,world.camera);}finally{world.scene.children.forEach((k,i)=>{k.visible=seen[i];});for(const k of culled)k.frustumCulled=true;}}}
  catch(e){console.error('surf: warm',e);}finally{renderer.setRenderTarget(target);}
  if(!warm.length){tiny.dispose();tiny=null;small?.dispose();small=null;}return false;};
 let lastDraw=0,leaving=false;
 /** The best ride of this visit. The ride may name it itself one day (`ride.visit()`); until then its own counters say it. */
 const visit=():Visit|null=>{const own=(ride as unknown as {visit?:()=>Visit|null}).visit;if(own)return own();const S=ride.state;return S.rides>0?{rides:S.rides,points:Math.max(S.bestScore,S.score),tunnel:S.tubeBest}:null;};
 /** Another time of day while riding: sky, water, lamps and the island's picture follow at once. */
 const retime=()=>{const next=islandTime();if(next===now||state.phase==='gone')return;now=next;world.setSky(skyFor(next));dimLamps(world.scene,next);(mat.uniforms.f.value as T.Color).set(RIM[next]);isle.tint(horizonShift(time,next));};
 const timeEvent=()=>setTimeout(retime,0);
 const seen=()=>{if(document.hidden&&state.phase==='play'){world.stop();set({paused:true});}};
 const resize=()=>{requestAnimationFrame(()=>{if(state.phase==='gone'||state.phase==='ready')return;world.resize();shot?.dispose();shot=null;if(state.phase==='play')inner(0);});};
 const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&room.inside){e.preventDefault();room.close();}};
 function give(){/* the renderer, the page and the keys are the island's again */restore?.();restore=null;css?.remove();css=null;document.querySelector('.town-app')?.classList.remove('room-inpage-inside');SAND.i=false;freeTurn?.();freeTurn=null;removeEventListener('resize',resize);removeEventListener('keydown',key);removeEventListener(SET_TIME_EVENT,timeEvent);document.removeEventListener('visibilitychange',seen);root?.unmount();root=null;host?.remove();host=null;}
 function drop(){tiny?.dispose();small?.dispose();unhook();isle.dispose();ride.dispose();shot?.dispose();shot=null;mat.dispose();quad.geometry.dispose();delete (window as unknown as {__surfRide?:unknown}).__surfRide;}
 function finish(){if(state.phase==='gone')return;set({phase:'gone'});world.stop();const best=visit();back();/* they stand on the deck, facing the sea they came from */if(body&&hops)body.rotation.y=yawOf(o.start.x-stood.x,o.start.z-stood.z);give();/* the last picture is the island's own, from its own camera */try{renderer.setRenderTarget(null);renderer.render(island,town);}catch(e){console.error('surf: last picture',e);}
  const c=cover;cover=null;c?.();drop();o.onClosed(best);}
 const room={state,stats,ride,time,/** One piece of the island's picture, inside the island's frame before it draws. */get seenIsland(){return isle.ready;},picture:piece,retake(){isle.again();},get view(){return view;},subscribe(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};},
  get inside(){return state.phase==='in'||state.phase==='play'||state.phase==='out';},
  async open(){if(state.phase!=='ready')return;const [H,React,Dom]=await preload();await world.ready;if(state.phase!=='ready')return;
   linked=true;if(!isle.ready){while(!piece());renderer.setRenderTarget(null);renderer.render(island,town);}
   cover=holdIslandCover();SAND.i=true;(window as unknown as {__surfRide?:unknown}).__surfRide=ride;
   document.querySelector('.town-app')?.classList.add('room-inpage-inside');css=document.createElement('style');css.textContent='.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]) *{visibility:hidden!important}';document.head.appendChild(css);
   shadowWas=renderer.shadowMap.autoUpdate;ratioWas=renderer.getPixelRatio();const target=renderer.getRenderTarget(),viewport=renderer.getViewport(new T.Vector4());renderer.shadowMap.autoUpdate=false;
   restore=()=>{renderer.shadowMap.autoUpdate=shadowWas;renderer.setRenderTarget(target);setRatio(ratioWas);renderer.setViewport(viewport);};
   town.updateMatrixWorld();town.getWorldPosition(from.p);town.getWorldQuaternion(from.q);from.fov=town.fov;if(body){stood.copy(body.position);faced.copy(body.rotation);shown=body.visible;hops=!vehicle?.visible;}
   world.resize();world.camera.aspect=town.aspect;t=0;freeTurn=requestAnyOrientation();addEventListener('resize',resize);addEventListener('keydown',key);addEventListener(SET_TIME_EVENT,timeEvent);document.addEventListener('visibilitychange',seen);
   host=document.createElement('div');host.setAttribute('data-surf-host','');document.body.appendChild(host);root=Dom.createRoot(host) as unknown as typeof root;set({phase:'in'});root!.render(React.createElement(H.default,{room,mute:o.mute}));ride.audio.wake();world.start();},
  close(){const w=onLeave(state.phase);if(w==='later')leaving=true;if(w!=='now')return;if(state.paused)set({paused:false});t=0;ride.setSlow(.3);setRatio(ratioWas);set({phase:'out'});inner(0);world.start();},
  resume(){if(!state.paused)return;set({paused:false});lastDraw=0;world.start();},
  dispose(){if(state.phase==='gone')return;const open=room.inside;set({phase:'gone'});world.stop();if(open){back();give();const c=cover;cover=null;c?.();}drop();}};
 api=room;return room;}
export type SurfRoom=ReturnType<typeof createSurfRoom>;
