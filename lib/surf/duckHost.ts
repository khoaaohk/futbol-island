/** The duck dive's side of rideHost.ts: joins lens, under-water world and sound, and answers the few questions the host asks. Every call is marked "DUCK hook" there. */
import type * as T from 'three';
import {DUCK,floorOf} from './duckSim';
import {createDuckCamera} from './duckCamera';
import {createDuckWorld,type DuckWorld} from './duckWorld';
import {createDuckAudio} from './duckAudio';
import {createDrops} from './shotDrops';
import type {Shot} from './rideShot';
import type {createSurfer} from './rideSurfer';
import {WIPE,type RideEvent,type RideSim} from './rideSim';
import {sunkBy} from './rideFloat';
import type {SurfWorld} from './surfWorld';
type State=RideSim['state'];
export function createDuckHost(world:SurfWorld,surfer:ReturnType<typeof createSurfer>){
 const lens=createDuckCamera(),audio=createDuckAudio(),ringOut={k:0,now:false};let under:DuckWorld|null=null,failed=false,was=false,fell=false;let shot:Shot|null=null,glass:ReturnType<typeof createDrops>|null=createDrops(world.scene)/* made now: at its first use it stopped the slow motion */;
 /** After a fall: the same water runs over the glass, and for half a second you are seen under it. */
 const below=(S:State)=>S.phase==='back'&&S.below>0&&!!under?.ready,after=(S:State)=>!!under?.ready&&(S.phase==='fall'&&S.cover>0||S.phase==='back'&&(S.below>0||S.pt<.32));
 return{/** rideShot.ts: may the lens go through the wall (the picture under water is there)? */get canPass(){return !!under?.ready;},/** Its flight begins here. */arrive(S:State){under?.dive(S,true);},pass(s:Shot){shot=s;},lens,get world(){return under;},
  event(e:RideEvent,k:number,S:State,_friends:T.Object3D){if(e==='duckDown'){if(under?.ready)under.dive(S);surfer.burst(S,18,2.4);}else if(e==='duckUp'){surfer.burst(S,k>.5?46:26,3.4);}},
  /** Slow water while the wave rolls over: the moment you dive for. */
  pace:(S:State)=>1-.54*Math.min(1,Math.max(S.duck.over*1.3,S.duck.passed||S.duck.k<.5?0:(.7-S.duck.lead)*2))*(S.duck.rolled>.3?.4:1),
  /** Things of the under-water picture made before the first picture, while the page waits anyway. False = all made. */
  spare(){if(failed)return false;try{return(under??=createDuckWorld(world,surfer.root)).make();}catch(e){failed=true;console.warn('duck: no under-water picture',e);return false;}},
  move(C:Parameters<typeof lens.update>[0],S:State,dt:number,aspect:number,calm:boolean){
   if(!failed&&(S.phase==='sit'||S.phase==='paddle')&&S.time>.15&&!under?.ready)try{(under??=createDuckWorld(world,surfer.root)).prepare(S);}catch(e){failed=true;console.warn('duck: no under-water picture',e);}
   lens.update(C,S,dt,aspect,calm,-floorOf(S.spec.H),!!under?.ready);},
  /** True while the fall's own picture is drawn here: the page needs no veil. */
  covers:after,
  /** The lens of that half second: a little under and beside you, looking the same way as before. */
  sink(C:Parameters<typeof lens.update>[0],S:State,tall:boolean){if(!below(S))return;const P=S.pos,d=S.spec.dir,y=1.3+sunkBy(S);C.x=P.x+(tall?3.9:3.4);C.y=Math.max(-floorOf(S.spec.H)+.5,-y-.2);C.z=P.z+d*1.5;C.lx=P.x-.2;C.ly=-y+(tall?.4:.42);C.lz=P.z+.35;C.fov=tall?62:54;C.roll=0;},
  sound(S:State,live:boolean,dt:number){audio.update(lens.under||S.shot===2,S.duck,live,dt);},
  face:(S:State)=>S.duck.rolled>.2?'surprised' as const:S.duck.t<.7?'determined' as const:'happy' as const,
  offers:(S:State)=>S.phase==='duck'||(S.phase==='sit'||S.phase==='paddle')&&S.letGo&&S.duck.lead<DUCK.offer&&S.duck.lead>0,
  /** The ring closes on the moment to go down. */
  ring(S:State){if(!(S.phase==='sit'||S.phase==='paddle')||!S.letGo||S.duck.lead>DUCK.offer||S.duck.lead<=DUCK.clean[0])return null;ringOut.k=Math.max(0,Math.min(1,(S.duck.lead-DUCK.ideal)/(DUCK.offer-DUCK.ideal)));ringOut.now=S.duck.now;return ringOut;},
  /** True when the picture was drawn here: the lens is under water. */
  draw(S:State,dt:number,real=dt){if(!under)return false;const s=shot?.busy&&(shot.on||!lens.under)?shot:null,v=s??lens,wet=v.under;under.tick(s?.on?real*.45:dt);
   if(after(S)){glass?.set(0,1);under.through(false);const sunk=below(S),t=WIPE.below-S.below;if(sunk&&!fell){fell=true;under.dive(S);}if(!sunk)fell=false;
    // the water line crosses the glass twice: over the picture kept from the moment before
    if(S.phase==='fall')under.wash(1,1,0,-1,false,S.cover>.4);else if(!sunk)under.wash(Math.min(1,S.pt/.3),-1,0,1,false,false);else under.wash(Math.min(1,t/.2),1,0,-1,true,S.below<.06);
    was=true;if(sunk){under.bubbles({...S,pos:{x:S.pos.x,y:S.pos.y-1.3-sunkBy(S),z:S.pos.z+.68}},dt*16);under.draw(S);return true;}under.leave();return false;}
   fell=false;/* every picture, also when nothing runs: a line that is through takes itself away */under.wash(s?s.line:lens.line,v.way,s?s.side.x:0,s?s.side.y:-lens.way,wet,!v.clearing&&v.veil>.5);
   if(s&&(s.wet>0||glass)){glass??=createDrops(world.scene);glass.set(wet?0:s.wet,world.camera.aspect);}else glass?.set(0,1);under.through(!!s&&wet);
   if(wet){was=true;if(s)under.fizzAt(S,real);else under.bubbles(S,dt);surfer.wash.mesh.layers.set(9);/* the foam along the board is painted for the eye above it */under.draw(S);surfer.wash.mesh.layers.set(0);return true;}if(was){was=v.veil>0;under.leave();}return false;},
  dispose(){audio.dispose();glass?.dispose();under?.dispose();}};
}
export type DuckHost=ReturnType<typeof createDuckHost>;
