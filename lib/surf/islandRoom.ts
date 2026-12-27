/**
 * SURF-ISLE (Dec 23 2026, on; `?surf_sea=0` = off): the surf ride opened from The Point, on the island's own renderer. The island sleeps (its
 * loop, people, traffic, trains, matches, music) and is not drawn while you ride; ONE loop runs, surfWorld's. The ride itself, its rules
 * and its water are untouched: this file only hands it the island's renderer, clouds, time of day and character, and moves the camera.
 *
 *  getting ready  createSurfRoom(): water, surfer and programs are made while the player walks about the deck (nothing shows)
 *  in, 5.5 s     the player takes the board out of the backpack, runs down the ramp, leaps, lands on the belly and paddles out; the camera
 *                 follows in one move; while they paddle the island's sea hands over to the ride's along the swell, from the horizon
 *                 towards you (both drawn with the same camera, 1.1 s). 3 s from the second time on; a tap skips (paddleOut.ts, paddleActor.ts)
 *  behind it      the real island, photographed from the water (islandView.ts); the break lies so that its waves roll to North Beach
 *  ride           the surf alone; own sharpness (the island's rule sleeps), one step down when pictures keep coming late
 *  out, 2.9 s    a small wave runs up the lens and off it again; behind it you lie by the ramp: paddle, get up, back to the same spot, while the water runs off
 *                 the glass (Dec 27 2026; before, one picture faded over the other and there were two of you). Less motion: one plain fade
 */
import * as T from 'three';
import type {RideHost} from './rideHost';
import {createRideHost} from './rideHost';
import {SEAM,RATIOS,onLeave,visitOf,type Visit,ease,firstRatio,lateGuard,part,toIsland,toRide,yawOf} from './islandSeam';
import {BACK,HOME,LAND,OUT,POST,SIGN,WASH,lens,moveBack,moveOut,planBack,planOut,postFor,roll,washed,type Lens,type Root} from './paddleOut';
import {createPaddleActor} from './paddleActor';
import {createWaterline,GLASS,LASTS,type Pane} from '../under/waterline';
import {inked} from '../under/isleSeam';
import {seaColours} from '../graphics/seaTone';
import {WATER_UNIFORMS} from '../graphics/waterSurface';
import {SEA_SURF} from '../graphics/seaSurf';
import {horizonShift,type IslandTime} from './islandNight';
import {surfTurn} from './surfLight';
import {waveSpeed} from './waveShape';
import {hideRide,showRide} from './testHook';
import {createIslandView} from './islandView';
import type {SandPorts} from '../town/sandLazy';
import {SAND} from '../town/sandLazy';
import {holdIslandCover} from '../videoPlayback';
import {comicTimeOverride,plainCompile,plainRender} from '../graphics/comicLook';
import {effectiveTier} from '../graphics/heatTier';
import {xsClassPage} from '../graphics/pxClass';
import {SET_TIME_EVENT,readTimeOfDay} from '../town/fishing/timeOfDay';
import {requestAnyOrientation} from '../orientationMode';

export type SurfRoomPorts=SandPorts&{deck:T.Object3D;ball:T.Object3D;/** 0..1: the lens goes through the gate (islandLook.ts) */gate?:{value:number};/** the board's place in the island's sea */start:{x:number;z:number};onClosed:(best:Visit|null)=>void};
type RoomApi={readonly inside:boolean};
export type RoomState={phase:'ready'|'in'|'play'|'out'|'gone';paused:boolean};
type Hud=typeof import('../../components/surf/SurfIsland');
let ui:Promise<[Hud,typeof import('react'),typeof import('react-dom/client')]>|null=null;
/** The controls come with the ride's code: the tap waits for nothing. */
export const preload=()=>ui??=Promise.all([import('../../components/surf/SurfIsland'),import('react'),import('react-dom/client')]).catch(e=>{ui=null;throw e;});

/** The island's clouds: the picture is on the graphics chip already; and the clock they drift by. */
function islandClouds(scene:T.Scene){const s:{clouds:T.Texture|null;skyClock?:{value:number}}={clouds:null};scene.traverse(o=>{const u=((o as T.Mesh).material as T.ShaderMaterial|undefined)?.uniforms;if(u?.uAtlas?.value){s.clouds=u.uAtlas.value as T.Texture;s.skyClock=u.uTime as {value:number}|undefined;}});return s;}

/** Where the ride's lens waits: m behind you [upright, on its side], m over the island's zero, look and opening. */
const REST={far:[6.73,6.3],y:1.65,pitch:-.067,fov:[66,60]} as const;
/** s until the floor out there has gone over from the island's bank into the surf's own (surfLight.ts uShelf). */
const SHELF=9;
/** How often this page has been out: the first time you see all of it. */
let outings=0;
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
  /* the target stays: programs are made for the picture they will be drawn into */compile:{value:(...a:unknown[])=>{const tone=renderer.toneMapping;renderer.toneMapping=T.NoToneMapping;try{return (plainCompile(renderer) as unknown as (...a:unknown[])=>unknown).apply(renderer,a);}finally{renderer.toneMapping=tone;}}},setPixelRatio:{value:()=>{}},setSize:{value:()=>{}},toneMapping:{value:T.NoToneMapping,writable:true},dispose:{value:()=>{}}}) as T.WebGLRenderer;
 let api:RoomApi|undefined=undefined,linked=false;const made=performance.now();
 const ride:RideHost=createRideHost(renderer.domElement,{live:()=>api?.inside??false,world:{renderer:face,...islandClouds(island),ripples:SEA_SURF.m?.SEA_SURF_UNIFORMS.uSfRip.value,sky:time,backdrop:'none',phone,...(old?{tier:1 as const}:{})}});
 const world=ride.world;surfScene=world.scene;world.stop();
 /** The break lies on the island as surfLight.ts SURF_PLACE says: sun, sky and the real island agree with it. */
 const lay=()=>-surfTurn(world.spec.dir)*Math.PI/180;
 // the surf page's card is off (backdrop none): here stands the island as it is at this moment
 const isle=createIslandView({renderer,scene:island,plain,borrow,start:o.start,layers:town.layers.mask,own:()=>[...(o.people?.()??[]),o.deck].filter(Boolean) as T.Object3D[]});world.scene.add(isle.group);
 const stats={make:performance.now()-made,link:0,ratio:0,worstIn:0,frames:0};
 {const t=performance.now();void world.ready.then(()=>{stats.link=performance.now()-t;linked=true;},()=>{linked=true;});}

 const state:RoomState={phase:'ready',paused:false};let view:RoomState={...state};const listeners=new Set<()=>void>(),set=(c:Partial<RoomState>)=>{Object.assign(state,c);view={...state};listeners.forEach(f=>f());};
 /** The island's own buttons go and come softly (Dec 27 2026: they were cut off at the tap); what lies under a finger stops at once. */
 const PAGE='.town-app>:not(.town-scene):not([data-room-layer])';let veilT:ReturnType<typeof setTimeout>|undefined,veiled=false/* they are on their way back */;
 const veil=(on:boolean)=>{clearTimeout(veilT);veiled=!on;const app=document.querySelector('.town-app');if(!css){css=document.createElement('style');document.head.appendChild(css);}const sheet=css;sheet.textContent=`${PAGE},${PAGE} *{pointer-events:none!important}`+(on?`${PAGE}{opacity:0!important;transition:opacity .2s ease-out!important}`:`${PAGE}{transition:opacity .28s ease-out!important}`);
  if(on)veilT=setTimeout(()=>{app?.classList.add('room-inpage-inside');sheet.textContent+=`${PAGE} *{visibility:hidden!important}`;},230);else app?.classList.remove('room-inpage-inside');};
 let cover:(()=>void)|null=null,css:HTMLStyleElement|null=null,host:HTMLElement|null=null,root:{render(n:unknown):void;unmount():void}|null=null,freeTurn:(()=>void)|null=null;
 let t=0,ratioWas=0,shadowWas=true,restore:(()=>void)|null=null;
 // a picture laid over the one just drawn. `along` = the island over the ride: it gives way along the swell, from the horizon towards you, one wide soft change in the water's own unevenness; else a plain fade
 const mat=new T.ShaderMaterial({uniforms:{t:{value:null as T.Texture|null},k:{value:0},along:{value:0},eye:{value:new T.Vector3()},f:{value:new T.Vector3()},r:{value:new T.Vector3()},u:{value:new T.Vector3()},me:{value:new T.Vector2()},go:{value:new T.Vector2(0,-1)}},depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D t;uniform float k,along;uniform vec3 eye,f,r,u;uniform vec2 me,go;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),q=fract(p);q*=q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y);}
void main(){float a=1.-k;if(along>.5){vec2 n=v*2.-1.;vec3 d=normalize(f+n.x*r+n.y*u);float m=6.6;if(d.y<-.0004){vec2 p=eye.xz+d.xz*(eye.y-(${SEAM.sea}))/-d.y-me;float s=dot(p,go),c=dot(p,vec2(-go.y,go.x));m=min(6.6,log2(1.+max(0.,s+11.)*.5));m+=(n2(vec2(c*.10,s*.34))-.5)*1.5*smoothstep(6.4,4.6,m);}
 float w=1.9,e=mix(6.6+w,1.6-w,k);a=1.-smoothstep(e-w,e+w,m);
 /* the swell that brings it: its near side is darker, its top lighter, what lies under it moves a little */float q=(m-e)/.5,face=exp(-q*q)*smoothstep(6.5,5.6,m)*smoothstep(0.,.1,k),top=exp(-(q-1.5)*(q-1.5)*1.6)*smoothstep(6.5,5.6,m),s=face*.30;vec3 c=texture2D(t,v+vec2(0.,.010*face)).rgb,z=c*(1.+.16*top);float A=a+(1.-a)*s;gl_FragColor=vec4((z*a*(1.-s)+c*.55*s)/max(A,.001),A);return;}gl_FragColor=vec4(texture2D(t,v).rgb,a);}`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat),flat=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;flat.add(quad);
 let shot:T.FramebufferTexture|null=null;const zero=new T.Vector2();
 // the water on the lens: the wave home, its bubbles, what runs off the glass
 const glass=createWaterline(renderer,plain,calm),pane:Pane={y:0,f:0,r:0,u:1,tx:1,ty:1},soak=()=>{const c=seaColours(now);glass.tint(c[2],c[1].lerp(c[2],.5));};soak();GLASS.set(face,glass);/* the ride's duck dive draws its line with it too (duckGlass.ts) */
 const p=new T.Vector3(),q=new T.Quaternion(),qy=new T.Quaternion(),up=new T.Vector3(0,1,0),cam=new T.PerspectiveCamera(),e0=new T.Euler(),me=ride.state.pos,S=ride.state;
 const body=o.people?.()[0],vehicle=o.people?.()[1],actor=body?createPaddleActor(body,island,ride.surfer.board):null,mount=ride.surfer.root.getObjectByName('surfer-mount')!;
 /** The way out to the waves, in the island. */
 const out=(()=>{const a=toIsland({x:me.x-1,y:0,z:me.z},me,{x:0,z:0},lay(),{x:0,y:0,z:0}),l=Math.hypot(a.x,a.z);return{x:a.x/l,z:a.z/l,yaw:yawOf(a.x,a.z)};})();
 /** Where the ride's surfer lies in the island now, and the lens the ride wants, told in the island beside them. */
 const at={x:LAND.x,z:LAND.z},rest_=lens(),want=lens(),beside={x:0,z:0},restAt={x:0,z:0};let goneX=0,goneZ=0,glide=0;
 const rideLens=(L:Lens,b:{x:number;z:number})=>{const c=world.camera;toIsland(c.position,me,{x:0,z:0},lay(),p);b.x=p.x;b.z=p.z;L.y=p.y;qy.setFromAxisAngle(up,lay());e0.setFromQuaternion(q.copy(qy).multiply(c.quaternion),'YXZ');L.yaw=e0.y;L.pitch=e0.x;L.roll=e0.z;L.fov=c.fov;};
 /** One lens for both worlds. */
 const aim=(L:Lens,both:boolean)=>{cam.position.set(L.x,L.y,L.z);cam.quaternion.setFromEuler(e0.set(L.pitch,L.yaw,L.roll,'YXZ'));cam.fov=L.fov;cam.aspect=world.camera.aspect;cam.near=town.near;cam.far=town.far;cam.layers.mask=town.layers.mask;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  if(!both)return;const c=world.camera;toRide(cam.position,me,at,lay(),c.position as unknown as {x:number;y:number;z:number});c.quaternion.copy(qy.setFromAxisAngle(up,-lay())).multiply(cam.quaternion);c.fov=L.fov;c.updateProjectionMatrix();c.updateMatrixWorld(true);};
 const lay4=new T.Matrix4(),mountAt=new T.Matrix4();
 const rideMount=()=>{mount.updateWorldMatrix(true,false);lay4.makeRotationY(lay());lay4.setPosition(at.x,SEAM.sea,at.z);mountAt.makeTranslation(-me.x,0,-me.z).premultiply(lay4).multiply(mount.matrixWorld);return mountAt;};
 let shade=0;/* the island is asleep: only its water and the shadow of the one who runs go on */
 const drawIsland=(dt:number,dry:boolean)=>{WATER_UNIFORMS.uWaterTime.value+=dt;if(dry&&(shade=1-shade))renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(null);renderer.render(island,cam);};
 const grab=(filter:T.MagnificationTextureFilter,was:T.FramebufferTexture|null)=>{const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;let s=was;if(!s||s.image.width!==W||s.image.height!==H){s?.dispose();s=new T.FramebufferTexture(W,H);s.minFilter=s.magFilter=filter;}renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(s,zero);return s;};
 const overlay=(pic:T.Texture,k:number,along:boolean)=>{const u=mat.uniforms;u.t.value=pic;u.k.value=k;u.along.value=along?1:0;if(along){const h=Math.tan(cam.fov*Math.PI/360),E=cam.matrixWorld.elements;(u.eye.value as T.Vector3).copy(cam.position);(u.f.value as T.Vector3).set(-E[8],-E[9],-E[10]);(u.r.value as T.Vector3).set(E[0],E[1],E[2]).multiplyScalar(h*cam.aspect);(u.u.value as T.Vector3).set(E[4],E[5],E[6]).multiplyScalar(h);(u.me.value as T.Vector2).set(at.x,at.z);(u.go.value as T.Vector2).set(out.x,out.z);}
  const tone=renderer.toneMapping,auto=renderer.autoClear;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=false;try{plain(flat,flatCam);}finally{renderer.toneMapping=tone;renderer.autoClear=auto;}};
 // --- the player leaves the deck and is back at the same spot
 const gate=o.gate??{value:0},stood=new T.Vector3(),from=lens();let faced=0,/** plain fades only: reduced motion, or nobody on foot to show */plainWay=calm;
 const back=()=>{actor?.restore();if(ball&&rolled>=0){ball.position.copy(ballAt);ball.quaternion.copy(ballQ);ball.updateMatrixWorld(true);rolled=-1;}};
 /** Your football: it rolls ahead to the gate as you run. The island asleep, nobody else moves it; `back` puts it where it lay. */const ball=o.people?.()[2],ballAt=new T.Vector3(),ballQ=new T.Quaternion(),spot={x:0,z:0},axis=new T.Vector3();let rolled=-1,mayRoll=false,ahead=0/* s: when it starts */,postX=0,still_=false;
 const rolls=(u:number)=>{if(!ball||!mayRoll||u<=0&&rolled<0)return;if(rolled<0){ballAt.copy(ball.position);ballQ.copy(ball.quaternion);rolled=0;}const was=rolled;rolled=roll(ballAt,postX,u,spot);ball.position.x=spot.x;ball.position.z=spot.z;const dx=postX-ballAt.x,dz=POST.z-ballAt.z,l=Math.hypot(dx,dz)||1;ball.quaternion.premultiply(q.setFromAxisAngle(axis.set(dz/l,0,-dx/l),(rolled-was)/.19));ball.updateMatrixWorld(true);};
 /** What the last touches threw up would hang still in the air as long as the island sleeps (stars round the ball, after a run through the gate). The island's own next step shows what is left of it. */const settle=()=>{still_=true;for(const c of island.children)for(const m of [c,...c.children])if(/^(ball-sparkle-trail|ball-trail-ribbon|ride-dust-trail|landing-dust)$/.test(m.name))m.visible=false;for(const m of inked(island))m.visible=false;};

 const setRatio=(r:number)=>{if(Math.abs(renderer.getPixelRatio()-r)<.01)return;const s=new T.Vector2();renderer.getSize(s);renderer.setPixelRatio(r);renderer.setViewport(0,0,s.x,s.y);};
 const guard=lateGuard(phone?1000/30:1000/60);let level=0,lastAt=0;
 const inner=world.step.bind(world);let over=0/* 0 the island, 1 the ride */,late=0/* s the paddling went on because the ride was not ready */;
 let way:ReturnType<typeof planOut>|null=null,home:ReturnType<typeof planBack>|null=null,move:ReturnType<typeof moveOut>|null=null;
 /* A still picture that fades: the last one of the ride on the way back, the last one of the way when a tap skips the rest. */
 let still:T.FramebufferTexture|null=null,fade=-1,tapped=false,wet0=false,dry=false/* nothing runs off the glass any more */;
 const readyNow=()=>linked&&isle.ready&&actorMade;
 /** 0..1: the swell that brings the ride's sea is under you. */
 const over_=(s:number)=>{const q=(s-way!.blend-.66*way!.over)/(.3*way!.over);return Math.abs(q)<2.4?Math.exp(-q*q)-.00315:0;};
 /** Where everything is `t` seconds into the way out. Called when the ride has set its surfer and lens (or before it runs), and draws the island if it is to be seen. */
 const outward=(dt:number)=>{const r:Root=way!.at(t),wet=t-way!.land;gate.value=SIGN.under(from)?ease(part(t,SIGN.opens)):0;rolls(part(t,[ahead,ahead+1.62]));if(t>.1&&!still_)settle();
  if(wet>=0){const x=S.x+S.seaX,z=S.z,c=Math.cos(lay()),s=Math.sin(lay()),g=OUT.glide*(1-Math.exp(-2.4*wet))/* the leap carries on over the water */;if(!wet0){wet0=true;goneX=x;goneZ=z;glide=0;/* the friends come after you, from behind the lens: they were not there from the deck */if(linked)ride.mates.follow(S,Math.tan(world.camera.fov*Math.PI/360)*world.camera.aspect);}const dx=x-goneX,dz=z-goneZ,d=g-glide;glide=g;goneX=x;goneZ=z;at.x+=dx*c+dz*s+out.x*d;at.z+=-dx*s+dz*c+out.z*d;if(!ran){at.x+=out.x*2*dt;at.z+=out.z*2*dt;}r.x=at.x;r.z=at.z;r.y=SEAM.sea;r.yaw=out.yaw;}
  if(ran)rideLens(want,beside);else{Object.assign(want,rest_);beside.x=restAt.x;beside.z=restAt.z;}want.y+=OUT.swell*.65*over_(t-late);const L=move!(t,r,want,beside.x,beside.z);aim(L,true);
  /* the corals under you stay where they are while the seas change: the ride's floor lies under the island's bank, which shows the same picture turned the same way (seaSurfText.ts DECK_REEF) */
  if(over<1){const c=Math.cos(lay()),s=Math.sin(lay());world.layReef(at.x*c-at.z*s-(me.x+S.seaX),at.x*s+at.z*c-me.z);world.shelf(shelf=1);}
  {const u=part(t-late,[way!.blend,way!.blend+way!.over]);over=u*u*(3-2*u);}
  if(over<1){actor!.update(r,dt,false,ran>0?{joints:ride.surfer.pose.joints,mount:rideMount(),k:ease(ran/.35),paddling:Math.min(1,S.paddling*1.2)}:undefined);actor!.near(cam.position);if(!readyNow())piece();drawIsland(dt,wet<.1);if(over>0)shot=grab(T.NearestFilter,shot);}};
 let stepDt=0,ran=0/* s the ride has moved since the landing */,shelf=0/* 1..0: how much of the island's bank the ride's floor still shows */;
 /** The ride's own first lens, before anything moves. While its programs are still being made: the same numbers by hand (upright, on its side). */
 const rideNow=()=>{if(linked){hold=true;inner(0);rideLens(rest_,restAt);}else{const tall=world.camera.aspect<1;Object.assign(rest_,{y:REST.y,yaw:out.yaw+Math.PI,pitch:REST.pitch,roll:0,fov:tall?REST.fov[0]:REST.fov[1]});restAt.x=-out.x*(tall?REST.far[0]:REST.far[1]);restAt.z=-out.z*(tall?REST.far[0]:REST.far[1]);}};
 /** The ride's clock waits for its programs; the way out does not. */
 const run=()=>{if(linked){world.start();return;}let was=0;const go=(now:number)=>{if(state.phase!=='in')return;if(linked){world.start();return;}requestAnimationFrame(go);if(was&&now-was<(phone?30:14))return;const dt=was?(now-was)/1000:1/60;was=now;if(!document.hidden)world.step(dt);};requestAnimationFrame(go);};
 // after the ride has set its camera, before the water is drawn
 const unhook=world.onFrame(()=>{isle.place(me,lay());if(state.phase==='in'&&fade<0&&way)outward(stepDt);});
 const startFade=()=>{still=grab(T.LinearFilter,still);fade=0;tapped=false;};
 const begin=()=>{/* the ride has the picture, and its own lens from the first drawing on */way=null;back();shot?.dispose();shot=null;still?.dispose();still=null;fade=-1;hold=false;ride.input.hold=false;ride.raise.y=0;level=firstRatio(phone,old,effectiveTier(),devicePixelRatio||1,ratioWas);setRatio(level);stats.ratio=level;inner(0);set({phase:'play'});if(leaving)room.close();};
 const stepIn=(dt:number)=>{
  if(fade>=0){/* a tap (or reduced motion): the picture as it was fades over the ride */fade+=dt;hold=false;ride.input.hold=false;ride.raise.y=0;inner(dt);const T_=calm?OUT.calm:OUT.fade;overlay(still!,ease(fade/T_),false);if(fade>=T_)begin();return;}
  t+=dt;const wet=t-way!.land;if(plainWay){aim(from,false);if(!readyNow())piece();drawIsland(dt,false);if(readyNow())startFade();return;}
  if(t-late>=way!.blend&&t-late-dt<way!.blend&&!readyNow())late+=dt;
  hold=t-late<way!.blend;stepDt=dt;
  if(wet>=0){const paddle=t-late<way!.rest;if(!wet0){ride.audio.event('fall',.5,S);ride.audio.event('land',.3,S);}ride.input.hold=paddle;if(linked){/* the first wave comes when you have sat up and looked round, not before */const far=way!.play-(t-late)+OUT.calmSea;if(over===0&&S.eta<far){const m=(far-S.eta)*waveSpeed(S.spec.H);S.x+=m;S.pos.x+=m;S.seaX-=m;ride.mates.jump(m);}ran+=dt;ride.raise.y=OUT.swell*over_(t-late);inner(dt);}else outward(dt);}else outward(dt);
  if(over>0&&over<1)overlay(shot!,over,true);
  if(tapped&&t>=OUT.skip&&readyNow()){startFade();return;}
  if(t-late>=way!.play)begin();};
 const stepOut=(dt:number)=>{
  if(fade>=0){if(!veiled)veil(false);fade+=dt;aim(from,false);drawIsland(dt,false);overlay(still!,ease(fade/(calm?OUT.calm:OUT.fade)),false);if(fade>=(calm?OUT.calm:OUT.fade))finish();return;}
  const was=t;t+=dt;const T_=t+WASH.up+WASH.full/2,off=T_-WASH.up-WASH.full-WASH.down/* s since the glass came out of the wave */;
  if(t<0)inner(dt);
  else{if(was<0){/* the glass is covered: from here on it is the island, and you lie on your board by the ramp */setRatio(ratioWas);actor!.begin();for(let i=0;i<14;i++)actor!.update(home!.at(0),.05,true);}
   gate.value=SIGN.under(from)?1-ease(part(t,[home!.total-SIGN.shuts[0],home!.total-SIGN.shuts[1]])):0;const r=home!.at(t);actor!.update(r,dt,true);beside.x=from.x-stood.x;beside.z=from.z-stood.z;aim(move!(t,r,from,beside.x,beside.z),false);actor!.near(cam.position);drawIsland(dt,t>home!.swim);if(t>home!.total-.3&&!veiled)veil(false);}
  if(off<LASTS.drops){const c=t<0?world.camera:cam,E=c.matrixWorld.elements,h=Math.tan(c.fov*Math.PI/360);pane.f=-E[9];pane.r=E[1]+.16*Math.sin(T_*7+1);pane.u=E[5];pane.tx=h*c.aspect;pane.ty=h;
   pane.y=off>=0?WASH.high+off*2:washed(T_);glass.copy();if(off<0)glass.wash(pane,1,T_,T_);else glass.drain(pane,off,T_);}else if(!dry){dry=true;glass.rest();}
  if(tapped&&off>0){startFade();back();return;}if(t>=home!.total)finish();};
 world.step=dt=>{const now=performance.now();stats.frames++;
  if(state.phase==='in'||state.phase==='out')stats.worstIn=Math.max(stats.worstIn,lastAt?now-lastAt:0);lastAt=now;
  if(state.phase==='in')stepIn(Math.min(dt,.05));else if(state.phase==='out')stepOut(Math.min(dt,.05));else{if(shelf>0){/* the floor under you goes over from the island's bank into the surf's own, evenly, while you wait out there */shelf=Math.max(0,shelf-dt/SHELF);world.shelf(shelf);}inner(dt);
   if(state.phase==='play'&&lastDraw&&guard(now-lastDraw)){const next=RATIOS.find(r=>r<level-.01);if(next){level=next;setRatio(next);stats.ratio=next;inner(0);}}}
  lastDraw=state.phase==='play'?now:0;};
 /** A tap anywhere shortens the way; Done and the keys have their own. */
 const tap=(e:Event)=>{if(state.phase!=='in'&&state.phase!=='out')return;const b=(e.target as Element|null)?.closest?.('button,a');if(b)return;if(e.type==='keydown'&&!/^( |Enter)$/.test((e as KeyboardEvent).key))return;e.preventDefault();e.stopPropagation();if((e as KeyboardEvent).repeat)return;if(fade<0&&(t>=(state.phase==='in'?OUT.skip:.8)-.35))tapped=true;};
 /* The first drawing of the ride costs a third of a second (programs, pictures and points go to the graphics chip). It is made ahead, one
    part a frame, into 2 x 2 points of the real picture (its own format, or the chip builds everything again), under the island's frame that follows. */
 /* the player's board, splash and wake: their programs beside the others, then one picture of the island with them in it */let actorMade=!actor,actorAsked=false,actorLinked=false;const soft=new T.WebGLRenderTarget(4,4);
 const warmActor=()=>{if(!actorAsked){actorAsked=true;const was=renderer.getRenderTarget();actor!.show(true);/* the island draws onto the screen or into its own picture first, by turns: a program for each */try{const jobs=[soft,null].map(w=>{renderer.setRenderTarget(w);return renderer.compileAsync(actor!.group,town,island);});void Promise.allSettled(jobs).then(()=>{actorLinked=true;});}catch{actorLinked=true;}finally{renderer.setRenderTarget(was);actor!.show(false);}return;}
  if(!actorLinked)return;actor!.show(true);try{renderer.setRenderTarget(null);renderer.render(island,town);}finally{actor!.show(false);}actorMade=true;};
 let warm:T.Object3D[]|null=null,small:T.FramebufferTexture|null=null;
 const piece=()=>{if(!linked)return false;warm??=[...world.scene.children.filter(c=>!(c as T.Light).isLight&&c!==isle.group),quad];const c=warm.shift();if(!c){if(!actorMade){warmActor();return false;}return isle.step();}
  const target=renderer.getRenderTarget();renderer.setRenderTarget(null);renderer.setScissor(0,0,2,2);renderer.setScissorTest(true);
  try{if(c===quad){small=new T.FramebufferTexture(8,8);renderer.copyFramebufferToTexture(small,zero);const was=mat.uniforms.t.value;mat.uniforms.t.value=small;face.render(flat,flatCam);mat.uniforms.t.value=was;glass.practise(small);}
   else{const seen=world.scene.children.map(k=>k.visible),culled:T.Object3D[]=[];for(const k of world.scene.children)if(!(k as T.Light).isLight)k.visible=k===c&&seen[world.scene.children.indexOf(k)];c.traverse(k=>{if(k.frustumCulled){k.frustumCulled=false;culled.push(k);}});
    try{face.render(world.scene,world.camera);}finally{world.scene.children.forEach((k,i)=>{k.visible=seen[i];});for(const k of culled)k.frustumCulled=true;}}}
  catch(e){console.error('surf: warm',e);}finally{renderer.setScissorTest(false);renderer.setRenderTarget(target);}
  if(!warm.length){small?.dispose();small=null;}return false;};
 let lastDraw=0,leaving=false;
 const visit=():Visit|null=>visitOf(ride.best());
 /** Another time of day while riding: sky, water, lamps and the island's picture follow at once. */
 const retime=()=>{const next=islandTime();if(next===now||state.phase==='gone')return;now=next;soak();world.setSky(next);isle.tint(horizonShift(time,next));};
 const timeEvent=()=>setTimeout(retime,0);
 const seen=()=>{if(document.hidden&&state.phase==='play'){world.stop();set({paused:true});}};
 const resize=()=>{requestAnimationFrame(()=>{if(state.phase==='gone'||state.phase==='ready')return;world.resize();shot?.dispose();shot=null;if(state.phase==='play')inner(0);});};
 function give(){/* the renderer, the page and the keys are the island's again */restore?.();restore=null;clearTimeout(veilT);css?.remove();css=null;document.querySelector('.town-app')?.classList.remove('room-inpage-inside');SAND.i=false;freeTurn?.();freeTurn=null;removeEventListener('pointerdown',tap,true);removeEventListener('keydown',tap,true);removeEventListener('resize',resize);removeEventListener(SET_TIME_EVENT,timeEvent);document.removeEventListener('visibilitychange',seen);root?.unmount();root=null;host?.remove();host=null;}
 /** What the ride held is given back. `gently`: a part every 40 ms, with the island already drawn again; all in one go, its first picture stood still for 60 ms until the graphics chip had let go of it (Dec 27 2026). */
 function drop(gently=false){unhook();hideRide();const parts=[()=>{still?.dispose();still=null;small?.dispose();soft.dispose();shot?.dispose();shot=null;mat.dispose();quad.geometry.dispose();},()=>{glass.dispose();actor?.dispose();},()=>isle.dispose(),()=>ride.dispose()];
  if(!gently){for(const f of parts)f();return;}ride.end();const next=()=>{parts.shift()?.();if(parts.length)setTimeout(next,40);};setTimeout(next,80);}
 function finish(){if(state.phase==='gone')return;gate.value=0;set({phase:'gone'});world.stop();const best=visit();back();give();/* the last picture is the island's own, from its own camera */try{renderer.setRenderTarget(null);renderer.render(island,town);}catch(e){console.error('surf: last picture',e);}
  const c=cover;cover=null;c?.();drop(true);o.onClosed(best);}
 const room={state,stats,ride,time,/** One piece of the island's picture, inside the island's frame before it draws. */get seenIsland(){return isle.fresh;},picture:piece,retake(){isle.again();},get view(){return view;},subscribe(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};},
  /** For films and tests: where lens and player are, how far the seas have changed. */probe:()=>({t:+t.toFixed(3),over:+over.toFixed(3),fade:+fade.toFixed(2),cam:[...cam.position.toArray(),cam.rotation.x,cam.rotation.y,cam.rotation.z,cam.fov],you:body?.position.toArray(),at:[at.x,at.z],ride:S.phase,eta:+S.eta.toFixed(2),up:+me.y.toFixed(3),off:[restAt.x,rest_.y,restAt.z,rest_.yaw,rest_.pitch,rest_.fov]}),
  get inside(){return state.phase==='in'||state.phase==='play'||state.phase==='out';},
  /** `going` (m/s): they come running through the gate, and the way out goes on from that. */async open(going?:{x:number;z:number}){if(state.phase!=='ready')return;const [H,React,Dom]=await preload();if(state.phase!=='ready')return;
      cover=holdIslandCover();SAND.i=true;showRide(ride);
   veil(true);
   shadowWas=renderer.shadowMap.autoUpdate;ratioWas=renderer.getPixelRatio();const target=renderer.getRenderTarget(),viewport=renderer.getViewport(new T.Vector4());renderer.shadowMap.autoUpdate=false;
   restore=()=>{renderer.shadowMap.autoUpdate=shadowWas;renderer.setRenderTarget(target);setRatio(ratioWas);renderer.setViewport(viewport);};
   town.updateMatrixWorld();town.getWorldPosition(cam.position);town.getWorldQuaternion(q);e0.setFromQuaternion(q,'YXZ');from.x=cam.position.x;from.y=cam.position.y;from.z=cam.position.z;from.yaw=e0.y;from.pitch=e0.x;from.roll=e0.z;from.fov=town.fov;if(body){stood.copy(body.position);faced=body.rotation.y;}plainWay=calm||!actor||!!vehicle?.visible;/* only a ball that lies on the deck near you, not behind you: it would roll through your legs */postX=postFor(stood);mayRoll=!!ball?.visible&&!plainWay&&Math.hypot(ball.position.x-stood.x,ball.position.z-stood.z)<4&&ball.position.z<stood.z+.25&&Math.hypot(ball.position.x-postX,ball.position.z-POST.z)<POST.from&&Math.abs(ball.position.y-stood.y-.19)<.35;still_=false;
   world.resize();world.camera.aspect=town.aspect;t=0;late=0;over=0;ran=0;fade=-1;tapped=false;wet0=false;at.x=LAND.x;at.z=LAND.z;freeTurn=requestAnyOrientation();addEventListener('pointerdown',tap,true);addEventListener('keydown',tap,true);addEventListener('resize',resize);addEventListener(SET_TIME_EVENT,timeEvent);document.addEventListener('visibilitychange',seen);
   host=document.createElement('div');host.setAttribute('data-surf-host','');document.body.appendChild(host);root=Dom.createRoot(host) as unknown as typeof root;const again=outings++>0;way=planOut(stood,faced,out.yaw,again,going?Math.hypot(going.x,going.z):0);move=moveOut(from,stood,way.land,again,going);ahead=going?0:way.take-.12/* the first step plays it; who comes running plays it aside at once */;rideNow();if(!plainWay)actor!.begin();set({phase:'in'});root!.render(React.createElement(H.default,{room,mute:o.mute}));ride.audio.wake();run();},
  close(){const w=onLeave(state.phase);if(w==='later')leaving=tapped=true;if(w!=='now')return;if(state.paused)set({paused:false});ride.input.hold=false;tapped=false;dry=false;
   home=planBack(stood,faced,out.yaw,outings>1);move=moveBack({...rest_,x:HOME.x+restAt.x,z:HOME.z+restAt.z},home.total);
   if(plainWay){setRatio(ratioWas);inner(0);still=grab(T.LinearFilter,still);fade=0;t=0;}else{fade=-1;t=-WASH.up-WASH.full/2;soak();}set({phase:'out'});ride.audio.event(plainWay?'paddle':'fall',plainWay?1:.6,S);world.start();},
  resume(){if(!state.paused)return;set({paused:false});lastDraw=0;world.start();},
  dispose(){if(state.phase==='gone')return;const open=room.inside;gate.value=0;set({phase:'gone'});world.stop();if(open){back();give();const c=cover;cover=null;c?.();}drop();}};
 api=room;return room;}
export type SurfRoom=ReturnType<typeof createSurfRoom>;
