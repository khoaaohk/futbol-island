/**
 * The surf ride on the surf water: one object the page talks to. It drives surfWorld's clock (what is drawn is exactly where the ride
 * is), the bean, the cameras, the coach and the small set of things the HUD shows.
 */
import * as T from 'three';
import {createPlayer} from '../graphics/player';
import {BEAN_PRESETS,DEFAULT_CUSTOMIZATION,beanLookFor,playerOutfit,sanitizeCustomization,type CharacterCustomization} from '../town/customization';
import type {BeanExpression} from '../graphics/beanLook';
import {createSurfWorld,type SurfOptions,type SurfWorld} from './surfWorld';
import {WRAP} from './surfWave';
import {createRideSim,type RideEvent,type RideInput} from './rideSim';
import {createRideCamera} from './rideCamera';
import {createCoach} from './rideCoach';
import {createSurfer} from './rideSurfer';

export interface RideView{/** What the big button does now. */button:'wait'|'paddle'|'letgo'|'low'|'none';line:string;tunnel:boolean;eyes:boolean;riding:boolean}
export interface RideHostOptions{world?:SurfOptions;assist?:number;first?:boolean;seedLook?:Partial<CharacterCustomization>;onEvent?:(e:RideEvent,strength:number)=>void}
/** The look chosen on the island, read only: this page never writes it. */
function ownLook():CharacterCustomization{try{const raw=localStorage.getItem('futbol-island-customization-v1');if(raw)return{...sanitizeCustomization(JSON.parse(raw)),costume:'none'} as CharacterCustomization;}catch{/* private browsing */}return{...DEFAULT_CUSTOMIZATION,...BEAN_PRESETS.male} as CharacterCustomization;}

export function createRideHost(canvas:HTMLCanvasElement,o:RideHostOptions={}){
 const world:SurfWorld=createSurfWorld(canvas,o.world),coach=createCoach(),cam=createRideCamera(),input:RideInput={x:0,y:0,hold:false};
 const rig=createPlayer('surfer','home'),look={...ownLook(),...o.seedLook} as CharacterCustomization;rig.setAppearance(look);rig.setBeanLook(beanLookFor(look),{...playerOutfit(look),number:10});
 rig.root.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;}});
 const surfer=createSurfer(rig.root),sky=new T.HemisphereLight('#f4fbff','#4fa7ad',2.1),sun=new T.DirectionalLight('#fff1d2',2.3);sun.position.set(6,9,5);world.scene.add(surfer.root,sky,sun,sun.target);
 const events:((e:RideEvent,s:number)=>void)[]=[];if(o.onEvent)events.push(o.onEvent);
 let face:BeanExpression='neutral',eyes=false;const mood=(e:BeanExpression)=>{if(e!==face){face=e;rig.setExpression(e);}};
 const sim=createRideSim({spec:world.spec,assist:o.assist,first:o.first,onEvent:(e,s)=>{coach.event(e,sim.state);
  if(e==='stand')surfer.burst(sim.state,14,2.6);else if(e==='snap')surfer.burst(sim.state,20,3.4+2*s);else if(e==='fall')surfer.burst(sim.state,44,4.6);else if(e==='tunnelOut')surfer.burst(sim.state,30,4.4);else if(e==='surface')surfer.burst(sim.state,16,2.2);
  for(const f of events)f(e,s);}});
 const S=sim.state;const run=(()=>{let u:T.Vector4|undefined;world.scene.traverse(m=>{const k=(m as T.Mesh).material as T.ShaderMaterial|undefined;if(k?.uniforms?.uRun)u=k.uniforms.uRun.value as T.Vector4;});return u;})();
 let spec=S.spec;const still=typeof matchMedia!=='undefined'?matchMedia('(prefers-reduced-motion: reduce)'):null;
 const view:RideView={button:'wait',line:'',tunnel:false,eyes:false,riding:false};let shown:RideView={...view};const watchers=new Set<()=>void>(),frames=new Set<()=>void>();
 const target=new T.Vector3(),screen=new T.Vector3();
 // The ride moves first, then the water is drawn at that very moment: no frame of delay between the board and the wave.
 const draw=world.step;world.pace=0;world.autoCamera=false;
 let slow=1;
 world.step=dt=>{
  dt=Math.min(dt,.1);sim.update(dt*slow,input);
  if(S.spec!==spec){spec=S.spec;world.setSpec({H:spec.H,peelSpeed:spec.peelSpeed});}
  world.time=S.waveTime;const calm=!!still?.matches;
  cam.setFirstPerson(eyes);cam.update(S,dt*slow,world.camera.aspect,calm);
  const c=cam.view;world.camera.position.set(c.x,c.y,c.z);world.camera.up.set(0,1,0);world.camera.lookAt(target.set(c.lx,c.ly,c.lz));if(Math.abs(world.camera.fov-c.fov)>.01){world.camera.fov=c.fov;world.camera.updateProjectionMatrix();}
  surfer.update(S,dt*slow,calm,c.first,canvas.height,c.fov);
  mood(S.phase==='fall'?'surprised':S.phase==='back'||S.joy>.1||S.phase==='kickout'?'happy':S.lipNear>.2||S.foamNear>.2||S.wobble>.5?'surprised':S.inTunnel?'focused':S.phase==='paddle'||S.phase==='lift'?'determined':S.phase==='ride'?'happy':'neutral');
  coach.update(S,input.x,input.y,input.hold);
  view.line=coach.line;view.tunnel=S.inTunnel&&S.phase==='ride';view.eyes=eyes;view.riding=S.phase==='ride'||S.phase==='popup';
  view.button=S.phase==='ride'||S.phase==='popup'?'low':S.phase==='lift'||S.phase==='paddle'&&S.eta<.32?'letgo':(S.phase==='sit'||S.phase==='paddle')?S.letGo||S.eta>6?'wait':'paddle':'none';
  if(view.line!==shown.line||view.button!==shown.button||view.tunnel!==shown.tunnel||view.eyes!==shown.eyes||view.riding!==shown.riding){shown={...view};watchers.forEach(f=>f());}
  frames.forEach(f=>f());draw(dt);
 };
 const unhook=world.onFrame(()=>{if(run){run.x=S.time%3600;run.y=((S.seaX%WRAP)+WRAP)%WRAP;}});
 return{world,sim,state:S,input,rig,surfer,camera:cam.view,
  subscribe(f:()=>void){watchers.add(f);return()=>{watchers.delete(f);};},get view(){return shown;},
  /** Called every frame after the ride moved (the HUD's ring and clock: written straight to the page, no React). */
  onDraw(f:()=>void){frames.add(f);return()=>{frames.delete(f);};},
  toggleEyes(){eyes=!eyes;},
  /** Slow motion for looking closely. */
  setSlow(v:number){slow=v;},
  /** Where the surfer is on the screen, 0..1; z > 1 = behind. */
  surferOnScreen(out:{x:number;y:number}){screen.set(S.pos.x,S.pos.y+(S.phase==='sit'?.5:.2),S.pos.z).project(world.camera);out.x=screen.x*.5+.5;out.y=.5-screen.y*.5;return screen.z<1;},
  start(){world.start();},stop(){world.stop();},
  dispose(){unhook();world.stop();watchers.clear();frames.clear();surfer.dispose();rig.dispose();sky.dispose();sun.dispose();world.dispose();},
 };
}
export type RideHost=ReturnType<typeof createRideHost>;
