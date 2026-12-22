/**
 * SAND-10 (Dec 21 2026, `lag_sand`): the ball in the water. PURE (tests/sand-grab.cjs). A wave that reaches it rolls it a little, deep enough
 * water lifts it, dry sand stops it. The sea never keeps it: where the beach lies under the sea at rest it drifts back to the shoreline.
 * Cost: one water reading a drawn frame; the rest only while it is wet or rolling.
 */
import type {Spot} from './sandProps';
export type Water={depth:number;vx:number;vz:number};
const PUSH=.4,/** m/s */FASTEST=.9,ASHORE=.3,DRAUGHT=.1;
const ease=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
export function createSandBall(o:{water(x:number,z:number,out:Water):void;/** water over the untouched beach with the sea at rest (m) */rest(x:number,z:number):number;/** may it lie here (towers, walls, posts, the beach's edge)? */free(x:number,z:number):boolean;/** out of the picture: the way back into it (a unit direction), else null */home?(x:number,z:number):Spot|null}){
 const w:Water={depth:0,vx:0,vz:0};let vx=0,vz=0,lift=0,time=0;
 return {/** how far the water holds it over the sand */get lift(){return lift;},get speed(){return Math.hypot(vx,vz);},stop(){vx=vz=0;},
  /** Moves `at` by one drawn frame; returns the metres it rolled (0 = at rest). */
  step(dt:number,at:Spot):number{dt=Math.min(dt,.1);if(!(dt>0))return 0;time+=dt;o.water(at.x,at.z,w);const depth=Number.isFinite(w.depth)?w.depth:0,wet=ease(.03,.16,depth);
   const up=Math.max(0,depth-DRAUGHT)+(depth>DRAUGHT+.03?.012*Math.sin(time*2.6):0);lift+=(up-lift)*(1-Math.exp(-dt*9));if(lift<.001)lift=0;
   if(wet>0){const sea=ease(.02,.12,o.rest(at.x,at.z)),k=1-Math.exp(-dt*3.2*wet);vx+=((w.vx||0)*PUSH-vx)*k;vz+=((w.vz||0)*PUSH*(1-.6*sea)+ASHORE*sea-vz)*k;const back=o.home?.(at.x,at.z);if(back){vx+=(back.x*ASHORE*1.6-vx)*k;vz+=(back.z*ASHORE*1.6-vz)*k;}}
   const slow=Math.exp(-dt*3.4*(1-wet));vx*=slow;vz*=slow;let v=Math.hypot(vx,vz);if(v>FASTEST){vx*=FASTEST/v;vz*=FASTEST/v;v=FASTEST;}if(v<.015){if(wet<=0)vx=vz=0;return 0;}
   const x=at.x+vx*dt,z=at.z+vz*dt;if(o.free(x,z)||!o.free(at.x,at.z)){at.x=x;at.z=z;return v*dt;}
   if(o.free(x,at.z)){at.x=x;vz=0;return Math.abs(vx)*dt;}if(o.free(at.x,z)){at.z=z;vx=0;return Math.abs(vz)*dt;}vx=vz=0;return 0;}};
}
