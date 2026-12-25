/**
 * UNDER-ISLE (Dec 24 2026, on; `?under=0` or lag=0 = off): the big sea on the island's own renderer. isle.ts loads this file when you wade in.
 *
 *  getting ready  the sea, the diver, the vehicles and their programs are made a bite a picture inside the island's own frames (never more than a few ms),
 *                 the floor under the swimmer follows them
 *  down, 1.5 s    the island goes on running; the lens leaves its place and comes down behind you, you go under, the lens follows. Both worlds are
 *                 drawn with the same lens; what parts them is the water line on the glass (isleSeam.ts), so nothing is ever covered up
 *  below          the sea alone: its own loop, buttons and sharpness (page.ts); the island sleeps; it knows where you are (friends see a swimmer there)
 *  up, 1.8 s      a vehicle folds away, you float, the island wakes behind the picture where you are now, the lens rises and goes home
 */
import * as T from 'three';
import type {SandPorts,SandSlot} from '../town/sandLazy';
import {holdIslandCover} from '../videoPlayback';
import {cardHoldId,holdCardOffers} from '../town/cardOfferHold';
import {comicTimeOverride,plainCompile,plainRender} from '../graphics/comicLook';
import {readTimeOfDay} from '../town/fishing/timeOfDay';
import {distanceToLandableDeck} from '../town/landableDecks';
import {requestAnyOrientation} from '../orientationMode';
import {mountUnder as mountPage} from './page';
import type {OnIsle,UnderWorld} from './underWorld';
import {duck,give,had} from './isle';
import {createReefLife} from './reefLife';
import {CAM_VIEW_KEY,VIEWS,type EyeView} from './isleViews';
import {createRise,DIP,ease,freeSpot,glass,ORIGIN,round,SEA_LEVEL,seaHere,shown} from './isleSeam';

type Phase='making'|'ready'|'in'|'play'|'rise'|'out'|'gone';
/** ms of work a picture while getting ready. */
const BUDGET=5,/** ... and while Dive is pressed and you wait for it. */HURRY=11,/** The island's page while you are below: not seen, and its endless little animations stand still (the browser styled and put together the whole page 60 times a second for them, twice as often as the sea draws). */HIDE='.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]) *:not([data-job-wallet]):not([data-job-wallet] *):not(dialog[open]):not(dialog[open] *){visibility:hidden!important;animation-play-state:paused!important}.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]) :is(*,*)::before,.town-app.room-inpage-inside>:not(.town-scene):not([data-room-layer]) :is(*,*)::after{animation-play-state:paused!important}.town-app.town-app.room-inpage-inside.room-inpage-inside [data-job-wallet]{visibility:visible!important;pointer-events:none}/* one round button at each end of the row: its coin bar stands in the very middle (the rules of the island make room for two on the left) */.town-app.room-inpage-inside [data-job-wallet]'+'[data-job-wallet]'.repeat(6)+'{left:50%!important;right:auto!important;margin:0!important;transform:translateX(-50%)!important;width:max-content!important;max-width:calc(100% - 2*(var(--island-hud-edge,18px) + max(env(safe-area-inset-left,0px),env(safe-area-inset-right,0px)) + 44px + 8px))!important}/* its settings open over the water; two of their entries lead away over land */.town-app.town-app.room-inpage-inside.room-inpage-inside>dialog[open]{visibility:visible!important}.town-app.room-inpage-inside dialog[open] [data-dry]{display:none!important}';
/** The finds of the first reef have short names in the sea, long ones on the island. */
const HOME_FINDS=['relic','coral','clam','hidden-ball'];
export function createUnderRoom(o:SandPorts,slot:SandSlot,onGone:()=>void){
 const {renderer,scene:island,camera:town}=o,sea=o.sea!,plain=plainRender(renderer),calm=matchMedia('(prefers-reduced-motion: reduce)').matches,body=o.people?.()[0];
 let phase:Phase='making',hold=false,inIsland=false,t=0,last=0,waiting=false;const stats={make:0,down:0,/** ms until the last animal was ready too */all:0,worstMake:0,worst:0,both:0,born:performance.now()};/** Bites that took longer than they should [what, ms], and the longest of each sort [ms, how many, ms in all]: for the checks. */const slow:[string,number][]=[],took=new Map<string,[number,number,number]>();
 // ---- The renderer as the sea sees it: it draws plainly, and may neither resize it nor change the island's settings.
 const calmly=<R,>(f:()=>R):R=>{const tone=renderer.toneMapping,auto=renderer.autoClear,sh=renderer.shadowMap.autoUpdate;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;try{return f();}finally{renderer.toneMapping=tone;renderer.autoClear=auto;renderer.shadowMap.autoUpdate=sh;}};
 const face=Object.create(renderer,{render:{value:(s:T.Object3D,c:T.Camera)=>{if(!hold)calmly(()=>plain(s,c));}},compile:{value:(...a:unknown[])=>calmly(()=>(plainCompile(renderer) as unknown as (...a:unknown[])=>unknown).apply(renderer,a))},
  setPixelRatio:{value:()=>{}},setSize:{value:()=>{}},toneMapping:{value:T.NoToneMapping,writable:true},dispose:{value:()=>{}}}) as T.WebGLRenderer;
 // ---- Work, a bite at a time, inside the island's frames.
 /** One says true when it has more steps to do: it stays at the head. */const queue:{f:()=>boolean|void;n:string;d?:boolean}[]=[],bite=<R,>(f:()=>R,n='other',d=false)=>new Promise<R>((ok,no)=>{queue.push({n,d,f:()=>{try{ok(f());}catch(e){no(e as Error);}}});}),
 /** Work too large for one picture: as many of its steps as fit, the rest in the next one. */
 chew=<R,>(w:Generator<void,R>,n:string)=>new Promise<R>((ok,no)=>{queue.push({n,f:()=>{if(phase==='gone')return;try{const r=w.next();if(!r.done)return true;ok(r.value);}catch(e){no(e as Error);}}});}),
 /** The next step; false = none waits. */
 next=()=>{const j=queue[0];if(!j)return false;const b=performance.now();if(!j.f())queue.shift();const ms=performance.now()-b,t=took.get(j.n);if(t){t[0]=Math.max(t[0],ms);t[1]++;t[2]+=ms;}else took.set(j.n,[ms,1,ms]);if(ms>14)slow.push([j.n,Math.round(ms)]);return true;};
 const small=(draw:()=>void)=>{const was=renderer.getRenderTarget();renderer.setRenderTarget(null);renderer.setScissor(0,0,2,2);renderer.setScissorTest(true);try{draw();}finally{renderer.setScissorTest(false);renderer.setRenderTarget(was);}};
 const setRatio=(r:number)=>{if(Math.abs(renderer.getPixelRatio()-r)<.01)return;const s=new T.Vector2();renderer.getSize(s);renderer.setPixelRatio(r);renderer.setViewport(0,0,s.x,s.y);};
 // ---- The lens: between the island's own and the one behind the swimmer.
 const from={p:new T.Vector3(),q:new T.Quaternion(),fov:40},/** How the island's lens was moving when you dived (m/s). */drift=new T.Vector3(),p=new T.Vector3(),e0=new T.Euler(),e1=new T.Euler(),off=new T.Vector3(),F=new T.Vector3(),R=new T.Vector3(),V=new T.Vector3(),one=new T.Vector3(1,1,1),OV=new T.Vector3(),rise=createRise();
 let k=0,glassNow:0|.5|1=0,clock=0,sent=0,deepest=0,played=0;
 const near=(a:number,b:number)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;};
 /** The view is the island's too: the one you chose there goes down with you, the one you choose below comes up with you. */
 type Cam={view:string;setView(v:string,instant?:boolean):void;orbitBy(rad:number,held:boolean):void};const cam=()=>(globalThis as unknown as {__fiCV?:{d:Cam}}).__fiCV?.d,views={get:():EyeView=>{const v=cam()?.view as EyeView;return VIEWS.includes(v)?v:'behind';},set(v:EyeView){try{localStorage.setItem(CAM_VIEW_KEY,v);}catch{/* not remembered */}cam()?.setView(v,true);}};
 const lens=(c:T.PerspectiveCamera,dt:number)=>{clock+=dt;if(moved){c.fov=moved;moved=0;c.updateProjectionMatrix();}
  if(phase==='in'||phase==='out'||phase==='play'&&k<1){t+=Math.min(dt,.05);
   if(phase==='out'||phase==='in'&&!dived){town.updateMatrixWorld();drift.copy(from.p);town.matrixWorld.decompose(from.p,from.q,one);from.p.x-=ORIGIN.x;from.p.y-=SEA_LEVEL;from.p.z-=ORIGIN.z;from.fov=town.fov;if(t>.1)drift.sub(from.p).multiplyScalar(-1/Math.max(dt,.004)).clampLength(0,3);else drift.set(0,0,0);}
   /* once you dive, the island's lens is left where it was and runs out softly: it goes for its own swimmer as he sinks, from 6.5 m to 2.2 at 9 m/s, and this lens was dragged along (the kick on the way down: 10.9 cm in one picture; Dec 25 2026) */
   else if(phase==='in')from.p.addScaledVector(drift.multiplyScalar(Math.exp(-dt*6)),dt);
   k=phase==='out'?1-ease((t-DIP.settle)/DIP.out):ease(t/DIP.in);if(calm)k=phase==='out'?(t<DIP.settle?1:0):t<DIP.dive+.5?0:1;
   if(k<1){round(from.p,c.position,k,world!.state,p);e0.setFromQuaternion(from.q,'YXZ');e1.setFromQuaternion(c.quaternion,'YXZ');e0.set(e0.x+(e1.x-e0.x)*k,e0.y+near(e0.y,e1.y)*k,e0.z+near(e0.z,e1.z)*k,'YXZ');c.position.copy(p);c.quaternion.setFromEuler(e0);const f=from.fov+(c.fov-from.fov)*k;moved=c.fov;c.fov=f;c.updateProjectionMatrix();}}
  if(phase==='in'||phase==='out'){const ty=Math.tan(c.fov*Math.PI/360),tx=ty*c.aspect;c.getWorldDirection(F);R.set(1,0,0).applyQuaternion(c.quaternion);V.set(0,1,0).applyQuaternion(c.quaternion);glassNow=shown(glass(c.position.y,F.y,R.y,V.y,tx,ty));if(calm)glassNow=k>0?1:0;hold=glassNow===0;}
  else if(phase==='play'||phase==='rise')below(dt);};
 /** The sea's own lens keeps its opening for itself (eye.ts): given back after each picture. */let moved=0;
 // ---- The water line on the glass: the picture of the sea laid over the island's, below the line only.
 const mat=new T.ShaderMaterial({uniforms:{s:{value:null as T.Texture|null},y:{value:new T.Vector4()},t:{value:0},c:{value:new T.Color()}},depthTest:false,depthWrite:false,transparent:true,toneMapped:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  /* `y`: height of the middle of the glass over the water line, and how it goes up to the right and to the top; the last = metres across. The line has a skin: bright on the edge, a little dark under it, and it bends what is just below. */
  fragmentShader:'uniform sampler2D s;uniform vec4 y;uniform float t;uniform vec3 c;varying vec2 v;void main(){vec2 q=v*2.-1.;float x=q.x*y.w,h=y.x+y.y*q.x+y.z*q.y+.016*sin(x*11.+t*5.2)+.010*sin(x*23.-t*7.1)+.012*sin(x*5.3+t*3.1);float w=fwidth(h)*1.2,a=1.-smoothstep(-w,w,h),e=exp(-abs(h+.006)*150.),d=exp(-max(0.,-h)*26.)*a;vec3 m=texture2D(s,clamp(v+vec2(0.,d*.035),0.,1.)).rgb;m=m*(1.-.22*d)+c*e*.75;gl_FragColor=vec4(m,max(a,e*.55));}'});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat),flat=new T.Scene(),flatCam=new T.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;flat.add(quad);let shot:T.FramebufferTexture|null=null;const zero=new T.Vector2();
 const copy=()=>{const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;if(!shot||shot.image.width!==W||shot.image.height!==H){shot?.dispose();shot=new T.FramebufferTexture(W,H);shot.minFilter=shot.magFilter=T.LinearFilter;}renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(shot,zero);};
 const line=(c:T.PerspectiveCamera)=>{const u=mat.uniforms,g=DIP.glass,ty=Math.tan(c.fov*Math.PI/360)*g,tx=ty*c.aspect;u.s.value=shot;(u.y.value as T.Vector4).set(c.position.y+F.y*g,R.y*tx,V.y*ty,tx*2);u.t.value=clock;const m=world!.uniforms.uUp.value;(u.c.value as T.Color).setRGB(m.x*.6+.25,m.y*.6+.25,m.z*.6+.25).convertLinearToSRGB();const tone=renderer.toneMapping,auto=renderer.autoClear;renderer.toneMapping=T.NoToneMapping;renderer.autoClear=false;renderer.setRenderTarget(null);try{plain(flat,flatCam);}finally{renderer.toneMapping=tone;renderer.autoClear=auto;}};
 // ---- The sea and its page.
 const host=document.createElement('div');host.setAttribute('data-under-host','');document.body.appendChild(host);
 const hour=comicTimeOverride()??readTimeOfDay(),heat=sea.heat.tier,start={x:sea.at.x-ORIGIN.x,z:sea.at.z-ORIGIN.z,yaw:body?.rotation.y??0};
 const on:OnIsle={view:v=>views.set(v),reefs:h=>createReefLife(h,sea,calm),renderer:face,start,bite,chew,alone(){const f=after.shift();f?.();return !!f;},more:()=>below_()&&!queue[0]?.d&&next(),inks(){if(below_()&&queue[0]?.d)next();},small,lens,ratio(want){if(phase==='play'||phase==='rise')setRatio(want);return renderer.getPixelRatio();},clouds:()=>((island.getObjectByName('sky-dome') as T.Mesh|undefined)?.material as T.ShaderMaterial|undefined)?.uniforms?.uAtlas?.value??null};
 /** Under water long enough that the first pictures there are over. */const below_=()=>phase==='play'&&played>.3;let world:UnderWorld|null=null;const page=mountPage(host,{isle:{on,canvas:renderer.domElement,hour,tier:heat>=3?2:heat>=2?1:undefined,had:had(sea).map(id=>id.replace(/^ball-crate:/,'')),up:()=>up(),now:()=>comicTimeOverride()??readTimeOfDay(),/** The island's own button is pressed; its panels are real dialogs and lie over everything. */settings(shut){const b=document.querySelector<HTMLElement>('nav[data-hud-triggers] button[aria-label="Settings"]');b?.click();let seen=0,t=0;const look=window.setInterval(()=>{const on=!!document.querySelector('dialog[open]');if(on)seen++;if(on||!seen&&++t<12)return;clearInterval(look);shut();},100);},found(id){const [a,b]=HOME_FINDS.includes(id)?['ball-crate',id]:id.split(':');return b?give(sea,a,b):0;}}});
 void page.world.then(async w=>{if(phase==='gone')return;if(!w){dispose();return;}/* the overlay's own program */await bite(()=>calmly(()=>{(plainCompile(renderer) as unknown as (...a:unknown[])=>unknown).call(renderer,flat,flatCam);}));for(let i=0;i<4;i++)await bite(()=>{});if(phase as Phase==='gone')return;await bite(()=>small(()=>{const s=new T.FramebufferTexture(4,4);renderer.copyFramebufferToTexture(s,zero);mat.uniforms.s.value=s;calmly(()=>{renderer.autoClear=false;plain(flat,flatCam);});mat.uniforms.s.value=null;s.dispose();}));if(phase as Phase==='gone')return;world=w;phase='ready';stats.make=performance.now()-stats.born;if(waiting)dive();void w.later().then(()=>{stats.all=performance.now()-stats.born;});});
 // ---- Down.
 let cover:(()=>void)|null=null,css:HTMLStyleElement|null=null,ratioWas=1,freeTurn:(()=>void)|null=null,dived=false,begun=0,sx=0,sz=0;
 function dive(){if(phase!=='ready'||!world||!seaHere(sea.at.x,sea.at.z))return false;if(!world.ready&&!waiting&&world.hole<20)return false;
  waiting=false;sure();const W=world;W.setHour(comicTimeOverride()??readTimeOfDay(),true);W.near(sea.seen.x-ORIGIN.x,sea.seen.z-ORIGIN.z,body?.rotation.y??0);W.travel.cut('swim');W.setView(views.get());page.wake();off.copy(town.position).sub(p.set(sea.seen.x,0,sea.seen.z));ratioWas=renderer.getPixelRatio();
  if(sea.water.diveActive){/* already under, on the island's own short dive */W.state.y=-Math.max(.9,sea.water.state.dive);W.state.atTop=false;dived=true;W.cast.meet(W.uniforms.uTime.value,W.state);}else{dived=false;duck(sea);}
  t=0;k=0;clock=0;begun=performance.now();stats.worst=0;stats.both=0;moved=0;fresh=true;phase='in';sea.wake();watch();return true;}
  /** The picture of the touch has the island's own dive to do (page, sound): the sea starts with the next one. */let fresh=false;
  /** Where you float, and again 40 m on (not at every stroke: that would be steady work above): what the first picture below would have to make is made up here, a bite a picture. */const tried={x:1e9,z:0},practise=()=>{const x=sea.seen.x,z=sea.seen.z;if(!world?.ready||Math.hypot(x-tried.x,z-tried.z)<40)return;tried.x=x;tried.z=z;const w=world.practice();/* before what is only needed further out: you may dive at once */queue.unshift({n:'practice',f:()=>{if(phase!=='ready')return;const h=hold;hold=true;try{return !w.next().done;}finally{hold=h;}}});};
 /** What the crossing still has to do to the page, one thing a beat, each in a beat without a picture. */const after:(()=>void)[]=[];
  /** The lens is under water: the island goes to sleep, the sea's own loop takes over with its next picture (drawn once, in its new size). All in one it was a hitch: the sea drawn twice and the whole page styled anew for one look at a width. */
 function under(){phase='play';hands(true);hold=false;world!.sealed=true;world!.input.rise=0;const S=world!.state,v=Math.hypot(sea.v.x,sea.v.z);S.speed=Math.max(S.speed,Math.min(4,v));o.onOpen();cover=holdIslandCover();slot.i=1;deepest=0;played=0;sent=0;shot?.dispose();shot=null;world!.start(last,true);
   after.push(()=>{document.querySelector('.town-app')?.classList.add('room-inpage-inside');css=document.createElement('style');css.textContent=HIDE;document.head.appendChild(css);freeTurn=requestAnyOrientation();},()=>{page.enter();addEventListener('resize',turned);});stats.down=performance.now()-begun;}
 /* a new size is an empty picture: drawn again at once (not step(0): that is a cut for the lens) */const turned=()=>requestAnimationFrame(()=>{if(phase==='play'||phase==='rise'){world!.resize();world!.step(1e-4);}});
 /** Once a picture while you are below: where you are, for the island and for friends; and whether you want up. */
 function below(dt:number){if(!world||dt<=0)return;const W=world,S=W.state;played+=dt;sent-=dt;if(sent<=0){sent=.25;const x=S.x+ORIGIN.x,z=S.z+ORIGIN.z;place(x,z);if(body){body.position.set(x,SEA_LEVEL-1,z);body.rotation.y=S.yaw;body.updateMatrixWorld(true);}}
  const d=-W.floor(S.x,S.z);deepest=Math.max(deepest,d);
  /* dived right beside the beach: the first seconds carry you out softly, down the slope, until there is room to swim (2.4 m) */if(phase==='play'&&played<3.2&&d<2.4&&deepest<2.6&&W.travel.goal==='swim'){let q=d,gx=0,gz=0;for(let k=0;k<8;k++){const a=k*Math.PI/4,x=Math.sin(a),z=Math.cos(a),e=-W.floor(S.x+x*3,S.z+z*3);if(e>q+.05){q=e;gx=x;gz=z;}}const v=Math.min(1.7,1.2*(2.6-d)+.4)*dt;S.x+=gx*v;S.z+=gz*v;}
  if(phase==='rise'){W.input.rise=S.atTop?0:1;if(W.travel.goal!=='swim')W.travel.go('swim');/* a little before the top: the water line comes down over the glass with the island behind it */if((S.atTop||S.y>-DIP.meet)&&W.travel.settled&&!S.air||performance.now()-begun>9000){/* the sea's own buttons go first, in the beat before: their styles, the new size and the waking island in one were a hitch */if(!left){left=true;after.push(()=>page.leave());}else if(!after.length)surface();}return;}
  if(rise(dt,{top:S.atTop&&!S.air,up:W.input.rise??0,fast:S.speed>3.4&&W.travel.goal!=='swim',steers:W.input.hold,shallow:W.travel.goal==='swim'&&d<DIP.stand&&(deepest>1.9||played>4)}))up();}
 /** The sea's page is away already. */let left=false;const place=(x:number,z:number)=>{for(const q of [sea.at,sea.prev,sea.seen]){q.x=x;q.z=z;}sea.v.x=sea.v.z=0;};
 // ---- A finger or key that brought you up is still down when the island's buttons are back in the same places: letting go must press nothing there
 // (the up arrow lies where the island's ride button is: you flew off with the jetpack).
 const down=new Set<number>(),keysDown=new Set<string>(),UPKEYS=/^(KeyQ|KeyE|KeyZ|KeyR|Space|Escape|PageUp)$/;let guardOn=false,quiet=0;
 const press=(e:PointerEvent)=>{if(inside())down.add(e.pointerId);},lift=(e:PointerEvent)=>{if(down.delete(e.pointerId)&&!inside())quiet=performance.now()+120;},inside=()=>phase==='play'||phase==='rise',mute=(e:Event)=>{if(!inside()&&performance.now()<quiet){if(e.cancelable)e.preventDefault();if(e.type==='click')e.stopImmediatePropagation();}},
  key=(e:KeyboardEvent)=>{if(!UPKEYS.test(e.code))return;if(e.type==='keyup')keysDown.delete(e.code);else if(inside())keysDown.add(e.code);else if(e.repeat&&keysDown.has(e.code)){e.preventDefault();e.stopImmediatePropagation();}};
 const hands=(on:boolean)=>{if(on===guardOn)return;guardOn=on;const f=on?addEventListener:removeEventListener,c={capture:true,passive:false};f('pointerdown',press as EventListener,c);f('pointerup',lift as EventListener,c);f('pointercancel',lift as EventListener,c);f('touchend',mute,c);f('click',mute,c);f('keydown',key as EventListener,c);f('keyup',key as EventListener,c);down.clear();keysDown.clear();quiet=0;};
 /** Up: whatever carries you folds into the backpack on the way. */
 function up(){if(phase!=='play')return;phase='rise';begun=performance.now();}
 const free=(x:number,z:number)=>{if(distanceToLandableDeck(x,z)<1.6)return false;sea.probe.sample(x,z,0,true);return !sea.probe.land&&sea.probe.depth>=DIP.stand&&sea.allow(x,z);};
 function surface(){for(const f of after.splice(0))f();const W=world!,S=W.state;W.stop();W.sealed=false;removeEventListener('resize',turned);phase='out';solid=0;held=12;const at=freeSpot(S.x+ORIGIN.x,S.z+ORIGIN.z,free)??{x:sea.at.x,z:sea.at.z};sea.probe.sample(at.x,at.z,0,true);sx=S.x;sz=S.z;
  sure();t=0;k=1;/* this is in the middle of a step of the sea: it draws itself, in the new size, right after (a second drawing here made this the longest picture of the way up) */setRatio(ratioWas);W.resize();size=sizeNow();W.input.x=W.input.y=0;W.input.hold=false;if(!left)page.leave();left=false;hidden=0;due=null;{/* the island looks the way you looked below */const v=views.get();if(v==='behind'||v==='eye'){town.getWorldDirection(F);cam()?.orbitBy(near(W.heading,Math.atan2(F.x,F.z)),false);}}place(at.x,at.z);if(body){body.rotation.y=S.yaw;}town.position.set(at.x,0,at.z).add(off);t=0;k=1;begun=performance.now();stats.worst=0;last=0;
  {/* you float already: the island's swimmer too, no second way up */const w=sea.water;w.surfaceDive();w.state.rootY+=w.state.dive;w.state.dive=0;w.state.under=Math.min(w.state.under,.01);}const c=cover;cover=null;c?.();sea.wake();watch();}
 /** The water line is off the glass: the island's own buttons and keys again. */
 function home(){if(!css)return;css.remove();css=null;document.querySelector('.town-app')?.classList.remove('room-inpage-inside');slot.i=false;freeTurn?.();freeTurn=null;}
 // ---- Inside the island's frame, in place of its drawing.
 const r=renderer as unknown as {render:(s:T.Object3D,c:T.Camera)=>void};let probing=false,moving=0,calls=0,seenCalls=-1,mineNow:unknown=null,unhook=()=>{};
 /** On the way up the island works a picture out in one beat and draws it in the next, which has none (30 pictures a second on a screen of 60 beats): its own work and the drawing of two worlds in one beat were 10 to 14 ms. A picture that waits: how long since the one before. */let due:{dt:number}|null=null,/** A screen of 30 beats (low power), or a graphics chip that is behind, has no beat to spare: then the next picture comes while this one still waits, and two become one. So many pictures are drawn in their own beat again, twice as many each time it happens. */solid=0,held=12,/** The canvas as it was last drawn: with a new size it is empty, so it is drawn in the same beat. */size=0,/** How often the island was drawn behind the sea. */hidden=0;const sizeNow=()=>renderer.domElement.width*16384+renderer.domElement.height;
const hook=()=>{const was=r.render,mine=(s:T.Object3D,c:T.Camera)=>{if(probing){probing=false;return;}calls++;if(phase==='gone'||inIsland||s!==island||c!==town||renderer.getRenderTarget()){was.call(renderer,s,c);return;}
  const now=performance.now(),beat=last?now-last:0,dt=last?Math.min(.1,beat/1000):1/30;if(phase!=='making'&&phase!=='ready'&&last)stats.worst=Math.max(stats.worst,now-last);last=now;const own=()=>{inIsland=true;try{was.call(renderer,s,c);}finally{inIsland=false;}};
  if((phase!=='ready'&&phase!=='making')!==crossing)cross(!crossing);
  if(guardOn&&phase==='ready'&&!down.size&&!keysDown.size&&now>quiet)hands(false);
  if(phase==='making'||phase==='ready'){const a=now;do{if(!next()&&!world?.work())break;}while(performance.now()-a<(waiting?HURRY:BUDGET));stats.worstMake=Math.max(stats.worstMake,performance.now()-a);
   if(world&&now>moving){moving=now+400;if(waiting&&phase==='ready'&&world.hole>=20&&dive())return mine(s,c);if(seaHere(sea.at.x,sea.at.z)&&sea.water.inWater){if(queue[0]?.n!=='practice')world.near(sea.seen.x-ORIGIN.x,sea.seen.z-ORIGIN.z,body?.rotation.y??0);practise();}}own();return;}
  if(phase!=='in'&&phase!=='out'||!world){own();return;}
  if(phase==='in'&&fresh){fresh=false;own();return;}
  if(phase==='out'&&due){solid=held;held*=2;}
  if(phase==='out'&&!due&&solid--<=0&&world.roomy&&(beat?beat>24:world.stats.fps<45)&&size===sizeNow()){const q=due={dt};requestAnimationFrame(()=>{if(due!==q)return;due=null;if(phase==='out')both(q.dt);else if(phase!=='gone')own();});return;}
  {const q=due;due=null;both(q?Math.min(.1,q.dt+dt):dt);}
  function both(dt:number){const W=world!,S=W.state,settling=phase==='out'&&t<DIP.settle;
  if(phase==='in'){S.x=sea.seen.x-ORIGIN.x;S.z=sea.seen.z-ORIGIN.z;S.yaw=body?.rotation.y??S.yaw;if(!dived&&t>=DIP.dive){dived=true;W.dive();}if(dived)W.input.rise=-1;/* until the lens is under */}
  else{W.input.rise=S.atTop?0:1;const u=ease(t/DIP.settle);S.x=sx+(sea.seen.x-ORIGIN.x-sx)*u;S.z=sz+(sea.seen.z-ORIGIN.z-sz)*u;}
  const C=W.camera;/* the island is drawn behind the sea first: what it still has to make is made there. A few times, not in every picture: through its own lens, then through the one it will be seen through. Not in the first picture: it has the sea's new size */if(settling&&!calm&&t>.02){hidden++;if(hidden===1||hidden===3)own();else if(hidden===6||hidden===9||t>DIP.settle-.07)shared(false);}
  renderer.setRenderTarget(null);W.step(dt);
  if(glassNow<1){if(glassNow>0){copy();stats.both++;}shared(glassNow>0);}
  /** The island through the lens both have, and the sea laid over it below the line. */function shared(over:boolean){const P=town.position,x=P.x,y=P.y,z=P.z,q0=town.quaternion.clone(),f=town.fov,n=town.near;P.set(C.position.x+ORIGIN.x,Math.max(C.position.y,.10)/* never into its own water: the bed showed as a dark edge beside the line */+SEA_LEVEL,C.position.z+ORIGIN.z);town.quaternion.copy(C.quaternion);town.fov=C.fov;town.near=Math.min(n,.12+Math.max(0,C.position.y-2)*.06);town.updateProjectionMatrix();town.updateMatrixWorld(true);
   /* one swimmer, not two: under the line it is the diver's turn. Going down the island's stays until the line has passed over it: the sea's picture covers it there, and nobody is gone for a moment */const seaOver=()=>{OV.set(S.x,S.y+.75,S.z).sub(C.position);const f=OV.dot(F);return f>.05&&C.position.y+OV.y*DIP.glass/f<-.04;},me=body&&body.visible&&(glassNow>0&&(phase==='in'?dived&&seaOver():S.y<-.4)||/* from your own eyes and back into them: never through your own head */Math.hypot(P.x-body.position.x,P.z-body.position.z)<1.5&&Math.abs(P.y-body.position.y-1)<1.7)?body:null;if(me)me.visible=false;own();if(me)me.visible=true;P.set(x,y,z);town.quaternion.copy(q0);town.fov=f;town.near=n;town.updateProjectionMatrix();town.updateMatrixWorld(true);if(over)line(C);}
  if(moved){C.fov=moved;moved=0;C.updateProjectionMatrix();}
  if(phase==='in'&&(glassNow===1&&k>.55||t>DIP.in+1.2))under();
  else if(phase==='out'){if(glassNow===0||t>DIP.settle+DIP.out)home();if(t>=DIP.settle+DIP.out)finish();}size=sizeNow();}};
 r.render=mineNow=mine;unhook=()=>{if(r.render===mine)r.render=was;};};hook();
 /* The island's load reports (lib/graphics/loadDiag.ts) put render back to what it was at the start, half a minute in: taken again when no frame comes by here. */
 const guard=setInterval(()=>{if(phase!=='play'&&phase!=='rise'&&r.render!==mineNow&&calls===seenCalls)hook();seenCalls=calls;},200);
 /** Before a crossing: does the island's drawing still come by here? Asked with an empty scene into a picture nobody sees. */
 const none=new T.Scene(),dot=new T.WebGLRenderTarget(1,1),sure=()=>{const was=renderer.getRenderTarget();renderer.setRenderTarget(dot);probing=true;try{r.render(none,flatCam);}finally{renderer.setRenderTarget(was);}if(probing){probing=false;hook();}};
 /** While both worlds take turns nothing may come between: looked at every picture, not five times a second. */
 const watch=()=>{let n=calls,still=0;const f=()=>{if(phase!=='in'&&phase!=='out')return;still=calls===n?still+1:0;n=calls;if(still>1&&r.render!==mineNow){hook();still=0;}requestAnimationFrame(f);};requestAnimationFrame(f);};
 function finish(){if(world)world.input.rise=0;home();phase='ready';hold=false;shot?.dispose();shot=null;moving=0;}
 /** The island's Explore button hangs over the dive spot: not on the glass while you go down and come up. */
 let crossing=false;/** An explore ball earns a card: its window (it takes every touch) waits until you are up again. */const cards=cardHoldId('under');function cross(on:boolean){crossing=on;holdCardOffers(cards,on);const b=document.querySelector<HTMLElement>('[data-dive-go]');if(b)b.style.visibility=on?'hidden':'';}
 function dispose(){if(phase==='gone')return;cross(false);const inside=phase==='play'||phase==='rise';phase='gone';after.length=0;removeEventListener('resize',turned);if(inside||css){setRatio(ratioWas);home();const c=cover;cover=null;c?.();}slot.i=false;clearInterval(guard);hands(false);unhook();page.dispose();host.remove();shot?.dispose();dot.dispose();mat.dispose();quad.geometry.dispose();queue.length=0;onGone();}
 return{dive,/** Dive as soon as the sea is there. */wait(on_:boolean){waiting=on_;},dispose,stats,slow,took,up,get world(){return world;},get phase(){return phase;},get glass(){return glassNow;},get k(){return k;},get inside(){return phase!=='making'&&phase!=='ready'&&phase!=='gone';}};
}
export type UnderRoom=ReturnType<typeof createUnderRoom>;
