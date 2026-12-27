/**
 * The surf ride on the surf water: one object the page talks to. It drives surfWorld's clock (what is drawn is exactly where the ride
 * is), the bean, the cameras, the coach and the small set of things the HUD shows.
 */
import * as T from 'three';
import {wearBackpack} from '../graphics/backpack';
import {createPlayer} from '../graphics/player';
import {gearOutfit,readIslandGear} from '../shop/islandGear';
import {BEAN_PRESETS,DEFAULT_CUSTOMIZATION,beanLookFor,playerOutfit,sanitizeCustomization,type CharacterCustomization} from '../town/customization';
import type {BeanExpression} from '../graphics/beanLook';
import type {Sea} from './waveShape';
import {createLensFloat,floatOn,onOpenSea} from './rideFloat';
import {createUnder} from './rideUnder';
import {createSurfWorld,type SurfOptions,type SurfWorld} from './surfWorld';
import {WRAP,sunPaths,waveParts} from './surfWave';
import {SURF_LIGHT} from './surfLight';
import {HOLLOWS,TUNNELS} from './rideWaves';
import {bestRide,createRideSim,type RideSim,type RideEvent,type RideInput} from './rideSim';
import {VIEWS,createRideCamera} from './rideCamera';
import {createCoach} from './rideCoach';
import {createSurfer} from './rideSurfer';
import {createFriends} from './rideFriends';
import {createRideAudio} from './rideAudio';
import {createDuckHost} from './duckHost';// DUCK hook
import {createShot} from './rideShot';// SHOT hook

export interface RideView{/** What the big button does now. */button:'wait'|'paddle'|'letgo'|'low'|'hold'|'pass'|'grab'|'dive'/* DUCK hook */|'none';line:string;tunnel:boolean;/** 0 behind, 1 side, 2 close and low, 3 your own eyes. */camera:number;/** The camera button starts the slow motion now. */film:boolean;riding:boolean;air:boolean}
export interface RideHostOptions{/** false = no sound yet (made ahead on the island's deck). */live?:()=>boolean;world?:SurfOptions;assist?:number;first?:boolean;seed?:number;level?:number;seedLook?:Partial<CharacterCustomization>;onEvent?:(e:RideEvent,strength:number)=>void}
/** The look chosen on the island, read only: this page never writes it. */
function ownLook():CharacterCustomization{try{const raw=localStorage.getItem('futbol-island-customization-v1');if(raw)return{...sanitizeCustomization(JSON.parse(raw)),costume:'none'} as CharacterCustomization;}catch{/* private browsing */}return{...DEFAULT_CUSTOMIZATION,...BEAN_PRESETS.male} as CharacterCustomization;}

/** The spray wears the water's own colours, day or sunset. */
const waterColours=(world:SurfWorld)=>{let u:Record<string,{value:unknown}>|undefined;world.scene.traverse(m=>{const k=(m as T.Mesh).material as T.ShaderMaterial|undefined;if(k?.uniforms?.uFoam)u=k.uniforms;});return u?{foam:u.uFoam.value as T.Color,shade:u.uShade.value as T.Color,sun:u.uSunCol.value as T.Color}:undefined;};
const NOTHING:RideInput={x:0,y:0,hold:false,touch:false,dive:false};// SHOT hook
const VIEW_KEY='futbol-island-surf-view';
/** The light on everybody who surfs, by the time of day: sky, water from below, its strength, sun or moon, its strength, where it stands. */
const FIGURES:Record<string,readonly [string,string,number,string,number,readonly [number,number,number]]>={day:['#f4fbff','#4fa7ad',2.1,'#fff1d2',2.3,[6,9,5]],sunset:['#ffe4da','#8a86b4',2.05,'#ffc48c',2.3,[8,6.5,2]],night:['#c4d2ff','#4a6aa8',1.8,'#dbe6ff',1.75,[6,9,-3]]};
export function createRideHost(canvas:HTMLCanvasElement,o:RideHostOptions={}){
 const world:SurfWorld=createSurfWorld(canvas,{...o.world,spare:()=>duck.spare()/* DUCK hook */}),coach=createCoach(),now={} as Sea,/** The sea as it is about to be drawn: the ride has moved on, world.sea is still the last picture's. */sea=()=>now,afloat=createLensFloat(),cam=createRideCamera((x,z,S)=>afloat.at(x,z,S,now)),input:RideInput={x:0,y:0,hold:false,touch:false};
 const rig=createPlayer('surfer','home'),look={...ownLook(),...o.seedLook} as CharacterCustomization;rig.setAppearance(look);/* out of The Point: the shirt and boots worn on the island, and no number, as the island draws your back */const outfit=o.live?{...gearOutfit(playerOutfit(look),readIslandGear()),number:null}:{...playerOutfit(look),number:10};rig.setBeanLook(beanLookFor(look),outfit);
 rig.root.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;}});
 /* the player's own backpack, as on the island: closed, in the kit's colours */const pack=wearBackpack(rig.root,outfit);
 const surfer=createSurfer(rig.root,undefined,waterColours(world),sea),sky=new T.HemisphereLight('#f4fbff','#4fa7ad',2.1),sun=new T.DirectionalLight('#fff1d2',2.3);sun.position.set(6,9,5);const friends=createFriends({sky,sun},{foam:surfer.lather,colours:waterColours(world),sea,spray:surfer.spray}),audio=createRideAudio(o.live);world.scene.add(surfer.root,friends.root,sky,sun,sun.target);
 const under=createUnder(world,surfer,rig.root,friends,sea);/* legs and board through the water */
 const duck=createDuckHost(world,surfer),shot=createShot();// DUCK hook, SHOT hook
 /** A big wave throws its water higher. */const heft=()=>Math.min(1.5,Math.pow(sim.state.spec.H/2.8,.35));
 const events:((e:RideEvent,s:number)=>void)[]=[];if(o.onEvent)events.push(o.onEvent);
 let breath=0;let face:BeanExpression='neutral',camera=0;try{camera=Math.max(0,VIEWS.indexOf(localStorage.getItem(VIEW_KEY) as typeof VIEWS[number]));}catch{/* private browsing */}const feel:RideInput={x:0,y:0,hold:false,touch:false};const mood=(e:BeanExpression)=>{if(e!==face){face=e;rig.setExpression(e);}};
 const sim=createRideSim({spec:world.spec,assist:o.assist,first:o.first,seed:o.seed??Math.floor(Math.random()*1e6),level:o.level,onEvent:(e,s)=>{coach.event(e,sim.state,s);audio.event(e,s,sim.state);
  if(e==='stand')surfer.burst(sim.state,14,2.6);else if(e==='snap')surfer.fan(sim.state,90,(3.2+2.6*s)*heft());else if(e==='turn')surfer.fan(sim.state,170,(3.8+3.2*s)*heft());else if(e==='cutback')surfer.fan(sim.state,110,3.6*heft());else if(e==='air'){surfer.fan(sim.state,60,(3.6+2.6*s)*heft());if(!still?.matches)surfer.tear(sim.state,s);}else if(e==='land'){surfer.fan(sim.state,60,(3+1.4*s)*heft());surfer.wings(sim.state,still?.matches?.2:s);}else if(e==='bicycle')surfer.burst(sim.state,16,3);else if(e==='fall')surfer.burst(sim.state,44,4.6);else if(e==='tunnelOut'){surfer.spit(sim.state,s);cam.breathe(.6+.4*s);breath=.0001;}else if(e==='surface')surfer.burst(sim.state,16,2.2);
  duck.event(e,s,sim.state,friends.root);/* DUCK hook */for(const f of events)f(e,s);}});
 const S=sim.state;const run=(()=>{let u:T.Vector4|undefined;world.scene.traverse(m=>{const k=(m as T.Mesh).material as T.ShaderMaterial|undefined;if(k?.uniforms?.uRun)u=k.uniforms.uRun.value as T.Vector4;});return u;})();
 const deep={x:0,y:0,z:2/* one size of the big patterns for the whole visit: when it stepped with the first big wave all corals were other ones in one frame */},big=(()=>{let u:T.Vector4|undefined;world.scene.traverse(m=>{const k=(m as T.Mesh).material as T.ShaderMaterial|undefined;if(k?.uniforms?.uBig)u=k.uniforms.uBig.value as T.Vector4;});return u;})();
 const near=(()=>{let u:T.Vector4[]|undefined;world.scene.traverse(m=>{for(const k of [(m as T.Mesh).material].flat() as (T.ShaderMaterial|undefined)[])if(k?.uniforms?.uNear)u=k.uniforms.uNear.value as T.Vector4[];});return u;})();/* where the water stands back from the boards: surfWave.ts */
 let spec=S.spec;world.setSpec(spec);/* the first small wave is drawn small too */const still=typeof matchMedia!=='undefined'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const view:RideView={button:'wait',line:'',tunnel:false,camera,film:false,riding:false,air:false};let shown:RideView={...view};const watchers=new Set<()=>void>(),frames=new Set<()=>void>();
 let lit='';/** The sky's time changed: everybody is lit by the new sky, spray and foam take its colours. */
 const relight=()=>{const t=world.sky as string;if(t===lit)return;lit=t;const f=FIGURES[t]??FIGURES.sunset;sky.color.set(f[0]);sky.groundColor.set(f[1]);sky.intensity=f[2];sun.color.set(f[3]);sun.intensity=f[4];sun.position.set(...f[5]);{const w=waterColours(world);const glow=t==='day'?1:t==='night'?.5:.8;if(w)surfer.relight(w,glow);friends.relight(w,glow);}/* the light in the two curves the waves of a visit have: not in the picture a wave comes */const [x,y]=SURF_LIGHT[world.sky].through;for(const h of HOLLOWS)sunPaths(h,{x,y});};relight();
 const target=new T.Vector3(),screen=new T.Vector3();
 // The ride moves first, then the water is drawn at that very moment: no frame of delay between the board and the wave.
 const draw=world.step;world.pace=0;world.autoCamera=false;/** m: how high the island's swell lifts you on the way out */const raise={y:0},seat=surfer.root.getObjectByName('surfer-mount')!;
 let slow=1,pace=1,ringUp=.5;/** 0..1: the top of a jump hangs in the air. */const topOf=(u:number)=>{const k=Math.max(0,Math.min(1,(u-.14)/.2,(.8-u)/.26));return k*k*(3-2*k);};
 world.step=dt=>{
  // Time itself breathes: half a second of slow water as the tunnel lets you go, a little of it at the top of a jump.
  dt=Math.min(dt,.1);if(breath>0){breath+=dt;if(breath>1.1)breath=0;}
  const wanted=shot.on?shot.pace/* SHOT hook */:breath>0&&breath<.42?.4:S.phase==='air'?.94-(still?.matches?0:.4)*topOf(S.airU):S.phase==='duck'?duck.pace(S)/* DUCK hook */:1;pace+=(wanted-pace)*(1-Math.exp(-dt*(wanted<pace?16:4.5)));
  const real=dt;dt*=pace;const own=shot.on?NOTHING:input;/* SHOT hook: the ride steers itself *//* seen from the side the wave stands behind you: only up and down steer there */feel.x=camera===1&&S.phase==='ride'?0:own.x;feel.y=own.y;feel.hold=own.hold;feel.touch=own.touch;feel.dive=own.dive;/* DUCK hook */sim.update(dt*slow,feel);
  relight();if(S.spec!==spec){if(S.sea.no!==world.sea.no)world.nextWave();spec=S.spec;world.setSpec(spec);}
  {const q=world.sea,m=S.sea;q.no=m.no;q.was=m.was;q.gap=m.gap;q.first=m.first;q.each=m.each;q.heights=m.heights;// the sea behind this wave belongs to the ride: the next one stands where it will come from
   if(big){const go=(a:number,b:number)=>a+Math.max(-.5*real,Math.min(.5*real,b-a)),H=spec.H;deep.x=deep.x?go(deep.x,Math.max(1.4,.8*H)):Math.max(1.4,.8*H);deep.y=go(deep.y||.25*H,Math.min(1.8,Math.max(.5,.25*H)));big.x=deep.x;big.y=deep.y;big.z=deep.z;}}/* the floor of the sea sinks and rises slowly, it does not jump with the wave */
  world.time=S.waveTime;const calm=!!still?.matches;
  Object.assign(now,world.sea);now.clock=S.time%3600;now.run=((S.seaX%WRAP)+WRAP)%WRAP;if(onOpenSea(S))floatOn(S,S,now);for(const m of sim.mates.all)if(m.seen>0&&m.pos.y===0&&(m.phase==='sit'||m.phase==='paddle'))floatOn(m,S,now);
  afloat.step(S,dt*slow);cam.setView(shot.view(camera,S)/* SHOT hook */);cam.update(S,dt*slow,world.camera.aspect,calm);
  duck.move(cam.view,S,dt*slow,world.camera.aspect,calm);duck.sink(cam.view,S,world.camera.aspect<.8);// DUCK hook
  if(shot.look(S,cam.view.inside,real,!calm&&duck.canPass))duck.arrive(S);shot.update(cam.view,S,real,dt*slow,world.camera.aspect);duck.pass(shot);// SHOT hook
  ringUp+=((S.phase==='sit'?.5:.2)-ringUp)*(1-Math.exp(-dt*3.2));const c=cam.view;world.camera.position.set(c.x,c.y,c.z);world.camera.up.set(0,1,0);world.camera.lookAt(target.set(c.lx,c.ly,c.lz));if(c.roll)world.camera.rotateZ(c.roll);if(Math.abs(world.camera.fov-c.fov)>.01){world.camera.fov=c.fov;world.camera.updateProjectionMatrix();}
  mood(S.phase==='duck'?duck.face(S)/* DUCK hook */:S.phase==='fall'?'surprised':S.phase==='back'||S.joy>.1||S.phase==='kickout'?'happy':S.lipNear>.2||S.foamNear>.2||S.wobble>.5?'surprised':S.inTunnel?'focused':S.phase==='paddle'||S.phase==='lift'?'determined':S.phase==='ride'?'happy':'neutral');
  surfer.update(S,dt*slow,calm,/* hidden only while the lens is really in your head: seen from outside you are always whole, also when the view changes on the way */c.first>.9||S.phase==='duck'&&c.first>.5&&Math.hypot(c.x-S.pos.x,c.y-S.pos.y,c.z-S.pos.z)<1.6||Math.hypot(c.x-S.pos.x-S.normal.x*1.1,c.y-S.pos.y-S.normal.y*1.1,c.z-S.pos.z-S.normal.z*1.1)<.9);
  if(raise.y)seat.position.y+=raise.y;/* the swell of the way out (islandRoom.ts), before the friends' draw takes your body along: straps and board went up without it */
  // The long white line you draw on the wave (surf water's own trail): not in the tunnel, there it would lie under the lens.
  if((S.phase==='ride'||S.phase==='popup')&&!S.inTunnel&&S.D>-.5)world.trail.push(S.D-.5/S.spec.H,S.t,.4+.6*S.carve);else world.trail.lift();friends.update(S,sim.mates,dt*slow,calm,world.camera.position,under.together(S,sim.mates,c.first>.3));under.update(S,sim.mates,dt*slow,world.camera.position);audio.update(S,real);duck.sound(S,audio.running,real);/* DUCK hook */
  coach.update(S,input.x,input.y,input.hold);
  view.line=coach.line;view.tunnel=S.inTunnel&&S.phase==='ride';view.camera=camera;view.film=S.film;view.air=S.phase==='air';view.riding=S.phase==='ride'||S.phase==='popup'||S.phase==='air';
  view.button=S.phase==='air'?'grab':S.phase==='ride'&&sim.mates.ball.place==='yours'&&!S.inTunnel&&sim.mates.ready()>=0?'pass':view.riding?'low':S.phase==='lift'||S.phase==='paddle'&&!S.letGo&&S.eta<.32&&S.eta>-.5?'letgo':(S.phase==='sit'||S.phase==='paddle')?'paddle'/* always answers: out to meet the next wave, or with the one that is yours */:'none';
  if(duck.offers(S))view.button='dive';// DUCK hook
  if(shot.on){view.button='none';view.line='';view.tunnel=false;}// SHOT hook
  if(view.line!==shown.line||view.button!==shown.button||view.tunnel!==shown.tunnel||view.camera!==shown.camera||view.film!==shown.film||view.riding!==shown.riding){shown={...view};watchers.forEach(f=>f());}
  if(near){near[0].set(S.pos.x,S.pos.y,S.pos.z,S.phase==='air'?0:.5);for(let i=1;i<3;i++){const m=sim.mates.all[i-1];if(m&&m.seen>.5)near[i].set(m.pos.x,m.pos.y,m.pos.z,.5);else near[i].w=0;}}
  frames.forEach(f=>f());if(!duck.draw(S,dt*slow,real))draw(dt);duck.over(real);// DUCK hook
 };
 {// Friends and legs once, near and far, before the shaders are asked for: their first drawing finishes their materials and meshes, and that was in the first picture and in later ones.
  for(const L of TUNNELS)waveParts(world.tier,L);sim.step(NOTHING);Object.assign(now,world.sea);now.clock=now.run=0;const M=sim.mates,here=S.pos as unknown as T.Vector3,away=new T.Vector3(0,99,0);
  friends.update(S,M,0,false,here,null);friends.update(S,M,0,false,away,null);friends.update(S,M,0,false,away,under.together(S,M,false));under.update(S,M,0,here);under.together(S,M,true);}
 const unhook=world.onFrame(()=>{if(run){run.x=S.time%3600;run.y=((S.seaX%WRAP)+WRAP)%WRAP;}});
 return{world,sim,state:S,input,rig,surfer,raise,camera:cam.view,
  subscribe(f:()=>void){watchers.add(f);return()=>{watchers.delete(f);};},get view(){return shown;},
  /** Called every frame after the ride moved (the HUD's ring and clock: written straight to the page, no React). */
  onDraw(f:()=>void){frames.add(f);return()=>{frames.delete(f);};},
  /** A tap skips what only needs watching. */
  skip(){sim.skip();shot.skip();/* SHOT hook */},
  /** The words on the screen: seconds left, whether they ask for something at once, whether they came this very moment, a little longer, and away with them. */
  get wordsLeft(){return coach.left;},get wordsUrgent(){return coach.urgent;},get wordsFresh(){return coach.fresh;},wordsStay(s:number){coach.stay(s);},hush(){coach.hush();},
  /** For films: a fall, now, for this reason. */
  wipe:sim.fall,
  /** The camera button: the next of the four views, kept for the next visit. In the tunnel the lens gets there in slow motion, through the wall of the wave (true); pressed again meanwhile, that is over. */
  nextView(){if(shot.on){shot.skip();return false;}const slow_=shot.ask(camera,S);this.setView((camera+1)%VIEWS.length);return slow_;},
  setView(n:number){camera=n;try{localStorage.setItem(VIEW_KEY,VIEWS[n]);}catch{/* private browsing */}},
  /** Slow motion for looking closely. */
  setSlow(v:number){slow=v;},
  /** Where the surfer is on the screen, 0..1; z > 1 = behind. */
  surferOnScreen(out:{x:number;y:number}){/* through your own eyes you are not in the picture: the ring closes in its middle, round the coming wave */if(cam.view.first>.5){out.x=.5;out.y=.42;return true;}screen.set(S.pos.x,S.pos.y+ringUp,S.pos.z).project(world.camera);out.x=screen.x*.5+.5;out.y=.5-screen.y*.5;return screen.z<1;},
  audio,mates:sim.mates,friends,duck,shot,
  /** 0..1: the light that meets you at the mouth of the tunnel. */
  /** 0..1 how much the page itself has to cover (only without the under-water picture). */
  get veil(){return duck.covers(sim.state)?0:sim.state.cover;},
  /** The ring that closes on the right moment: to stand up (on you) or to pass (on your friend). `k` 1 = far, 0 = now. False = no ring. */
  ring(out:{x:number;y:number;k:number;now:boolean}){const w=sim.mates.ready();if(w>=0){const m=sim.mates.all[w],b=sim.mates.ball;screen.set(m.pos.x,m.pos.y+.75,m.pos.z).project(world.camera);out.x=screen.x*.5+.5;out.y=.5-screen.y*.5;out.k=Math.max(0,1-b.ring);out.now=b.ring>.62;return screen.z<1;}
   {const r=duck.ring(S);if(r){out.k=r.k;out.now=r.now;return this.surferOnScreen(out);}}// DUCK hook
   if(S.letGo||!(S.phase==='paddle'||S.phase==='sit'||S.phase==='lift')||S.eta>=1.6||S.phase!=='lift'&&S.eta<-.35/* gone by, or the ride is over */)return false;out.k=Math.max(0,Math.min(1,S.eta/1.6));out.now=S.eta<.65;return this.surferOnScreen(out);},
  start(){world.start();},stop(){world.stop();},
  /** The best ride of this visit, for the end screen or the island. */
  best:()=>bestRide(S),
  /** Done: the picture stands still and the sea falls silent. Nothing starts again after this but a new ride host. */
  end(){world.stop();audio.dispose();},
  dispose(){unhook();world.stop();duck.dispose();/* DUCK hook */watchers.clear();frames.clear();under.dispose();surfer.dispose();friends.dispose();pack?.dispose();audio.dispose();rig.dispose();sky.dispose();sun.dispose();world.dispose();},
 };
}
export type RideHost=ReturnType<typeof createRideHost>;
