/** The duck dive's side of rideHost.ts: joins lens, under-water world and sound, and answers the few questions the host asks. Every call is marked "DUCK hook" there. */
import type * as T from 'three';
import {DUCK,floorOf} from './duckSim';
import {createDuckCamera} from './duckCamera';
import {createDuckWorld,type DuckWorld} from './duckWorld';
import {createDuckAudio} from './duckAudio';
import type {createSurfer} from './rideSurfer';
import type {RideEvent,RideSim} from './rideSim';
import type {SurfWorld} from './surfWorld';
type State=RideSim['state'];
export function createDuckHost(world:SurfWorld,surfer:ReturnType<typeof createSurfer>){
 const lens=createDuckCamera(),audio=createDuckAudio(),ringOut={k:0,now:false};let under:DuckWorld|null=null,failed=false,was=false;
 return{lens,get world(){return under;},
  event(e:RideEvent,k:number,S:State,_friends:T.Object3D){if(e==='duckDown'){if(under?.ready)under.dive(S);surfer.burst(S,18,2.4);}else if(e==='duckUp'){surfer.burst(S,k>.5?46:26,3.4);}},
  /** Slow water while the wave rolls over: the moment you dive for. */
  pace:(S:State)=>1-.54*Math.min(1,Math.max(S.duck.over*1.3,S.duck.passed||S.duck.k<.5?0:(.7-S.duck.lead)*2))*(S.duck.rolled>.3?.4:1),
  move(C:Parameters<typeof lens.update>[0],S:State,dt:number,aspect:number,calm:boolean){
   if(!failed&&(S.phase==='sit'||S.phase==='paddle')&&S.time>.15&&!under?.ready)try{(under??=createDuckWorld(world,surfer.root)).prepare(S);}catch(e){failed=true;console.warn('duck: no under-water picture',e);}
   lens.update(C,S,dt,aspect,calm,-floorOf(S.spec.H),!!under?.ready);},
  sound(S:State,live:boolean,dt:number){audio.update(lens.under,S.duck,live,dt);},
  face:(S:State)=>S.duck.rolled>.2?'surprised' as const:S.duck.t<.7?'determined' as const:'happy' as const,
  offers:(S:State)=>S.phase==='duck'||(S.phase==='sit'||S.phase==='paddle')&&S.letGo&&S.duck.lead<DUCK.offer&&S.duck.lead>0,
  /** The ring closes on the moment to go down. */
  ring(S:State){if(!(S.phase==='sit'||S.phase==='paddle')||!S.letGo||S.duck.lead>DUCK.offer||S.duck.lead<=DUCK.clean[0])return null;ringOut.k=Math.max(0,Math.min(1,(S.duck.lead-DUCK.ideal)/(DUCK.offer-DUCK.ideal)));ringOut.now=S.duck.now;return ringOut;},
  /** True when the picture was drawn here: the lens is under water. */
  draw(S:State,dt:number){if(!under)return false;under.tick(dt);if(lens.k>0||lens.veil>0||was)under.wash(lens.veil,lens.clearing,lens.way,lens.under);
   if(lens.under){was=true;under.bubbles(S,dt);under.draw(S);return true;}if(was){was=lens.veil>0;under.leave();}return false;},
  dispose(){audio.dispose();under?.dispose();}};
}
export type DuckHost=ReturnType<typeof createDuckHost>;
