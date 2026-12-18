// WALK-1 / WALK-2 (Dec 17 2026, owner: "fix the walking animation when see the angle of the player from the back. the player dribbling
// the ball looks jittery and not smooth"). Lazy: part of the camera-views chunk, so switch off = today's gait for ever. Measured (Behind
// you, :10122, 5 s per run, every rendered frame): the camera is rigidly on the interpolated root (0.000 cm relative jitter at 30 / 60
// fps); the steps were the BOOTS: (a) the swing curve ends moving with the hips (zero speed relative to the body = full running speed
// over the pitch) and the stance lock stops it dead in one frame: 4.2 m/s lost at a 3.7 m/s walk, 7.0 m/s at a 6 m/s sprint (240 fps
// replay); (b) the touch accent reached to the ball and pulled back in the air just before the boot landed: a 1.7 -> 4.2 m/s
// dip-and-lurch, then the stop; (c) WALK-2: the early touch-down lock (a late swing within 1.5 cm of the pitch) dropped the boot the
// last 1.4 cm and stopped its remaining 2.4 m/s in one frame: with the slot set the boot finishes its swing (it ends at the stance's
// speed, so the lock that follows has ~nothing left to stop). Plus the ball as drawn (the mesh only, never the game's ball state):
// the one-frame snaps of its place under the body (12 cm when a sprint ends) and the footprint's step up at a surface edge (14 cm in 3
// frames) are eased.
// First-load side: ONE slot, player.ts GaitSlot `g` on the local rig's own profile object (+19 B gzip, terser + gzip per file vs
// af402486e); NPCs / friends keep today's gait. This chunk imports no first-load module (CAM-P0b rule): it finds the rig on window.__fi2.
// Known: strafing (facing 90 deg off the travel) the side step's late tail skims the pitch ~3.4 cm before it lands (today 0.2); a
// lower lock height with the slot fixes it (1.8 cm) for +6 B more first-load (over the budget): left.
import type {DribbleFeel} from '../dribbleStop';
type Step=(f:DribbleFeel,dt:number,speed:number,yaw:number,target:number,phase:number,reduced:boolean,orig?:Step)=>void;
type V3={x:number;y:number;z:number};
/** Copies of dribbleStop.ts TOUCH_INSIDE / TOUCH_OUTSIDE / MOVE_ROLL (pinned by tests/walk1-gait-smooth.cjs). */
export const TOUCH={inside:1,outside:2,roll:0} as const;
const sm=(v:number)=>{const x=v<0?0:v>1?1:v;return x*x*(3-2*x);};
/** Share of today's forward reach the touch boot keeps (WALK-2, replay): at full reach the target passes the leg's reach, the reach
 *  clamp holds the boot (0.5 m/s over the pitch) and lets it go at touch-down (4.5 m/s stop when sprinting); .5 still 1.9-2.0 m/s;
 *  .35: 0.8-1.0 walking, 1.75 sprinting, no lurch. */
export const REACH=.35;
/** The push the reach was sized for (the touch sets the next one: no jump at the touch). */
const PUSH=new WeakMap<DribbleFeel,number>();
/** The touch accent: the boot eases out to the ball over the whole .4 step window and STAYS there through the touch until it sets down
 *  (.2 step after; the stance lock then owns it), instead of reaching and pulling back in the air. The lift rises and falls inside the
 *  window (sin^2: no kink). `stepF` = the step clock (dribbleStop.ts stepDribbleFeel). */
export function plantAccent(f:DribbleFeel,toNext:number,stepF:number,k:number){
 if(!(k>0))return;
 const since=stepF-f.touchStep;
 let a=0,lift=0,s=0,cut=0,push=f.push;
 if(toNext<=.4&&toNext>=0){PUSH.set(f,push);a=sm((.4-toNext)/.4);lift=Math.sin(Math.PI*(1-toNext/.4))**2;s=(f.touchStep+f.perTouch)%2?1:-1;cut=f.cutSign?(s===f.cutSign?.05:-.06):0;}
 else if(since>=0&&since<.5&&f.touchSide){a=1-sm((since-.3)/.2);push=PUSH.get(f)??push;s=f.touchSide;cut=f.style===TOUCH.outside?.05:f.style===TOUCH.inside?-.06:0;}
 if(!s)return;
 f.accSide=s;f.accFwd=REACH*(.06+.25*push)*a*k;f.accLift=.03*lift*k;f.accX=cut*a*k;
}
/** The swing-tangent weight: 1 = the boot ends its swing at the stance's speed (zero over the pitch), so finishing the swing (no early
 *  touch-down lock while the slot is set) lands it with ~nothing to stop. One number to tune. */
export const PLANT=1;
/** player.ts swing curve smooth(recoveryT) (footZ = -reachZ + 2 reachZ * curve) + the stance's speed at both ends of the swing. */
export function swingCurve(rT:number,duty:number,t:number){const x=rT<0?0:rT>1?1:rT;return x*x*(3-2*x)-PLANT*(1-duty)/duty*t*(1-t)*(1-2*t);}
/** stepDribbleFeel, then the accent above in place of today's (rolling rhythm only: the stop / turn moves keep theirs). */
export const stepFeel:Step=(f,dt,speed,yaw,target,phase,reduced,orig)=>{
 orig!(f,dt,speed,yaw,target,phase,reduced);
 if(!(dt>0)||f.move!==TOUCH.roll)return;
 const stepF=phase/Math.PI+.2;
 f.accSide=0;f.accFwd=f.accX=f.accLift=0;
 plantAccent(f,f.touchStep+f.perTouch-stepF,stepF,sm((speed-.15)/.75)*(reduced?.5:1));
};
/** The one slot: a number first = the swing curve, else the dribble step. */
const slot=((a:number|DribbleFeel,b:number,c:number,d:number,e:number,f:number,g:boolean,h:Step)=>typeof a==='number'?swingCurve(a,b,c):stepFeel(a,b,c,d,e,f,g,h)) as unknown as Step;
type Rig={profile:{g?:unknown}};
/** Fill (on) or clear (off) the slot on a rig's CURRENT profile object (setProfile replaces it: call every frame; cheap). */
export function gaitOn(rig:Rig|undefined|null,on:boolean){
 const p=rig?.profile;if(!p)return false;
 if(!on){delete p.g;return true;}
 if(p.g!==slot)Object.defineProperty(p,'g',{value:slot,configurable:true,writable:true,enumerable:false});
 return true;
}
/** The ball as drawn while dribbling. `raw` = the ball's place this frame (the game's), `root` = the player's; returns the place to
 *  draw. Horizontal: a one-frame jump of the ball's place under the body that its own motion does not explain (> SNAP from the
 *  straight continuation) is kept out of the picture and eased back in (critically damped, ~.15 s). Vertical: the ball's height over
 *  the player follows at most RISE m/s (the footprint's step at a kerb / path edge), easing into the end. */
export const BALL={snap:.05,w:22,rise:.8,ease:14,reset:.6} as const;
export type BallEase={ok:boolean;rx:number;rz:number;vx:number;vz:number;ex:number;ez:number;evx:number;evz:number;y:number;ry:number};
export const ballEaseState=():BallEase=>({ok:false,rx:0,rz:0,vx:0,vz:0,ex:0,ez:0,evx:0,evz:0,y:0,ry:0});
export function easeBall(s:BallEase,raw:V3,root:V3,dt:number,on:boolean,out:V3):V3{
 const rx=raw.x-root.x,rz=raw.z-root.z,ry=raw.y-root.y;
 // off (kicked, picked up, a ride ...) with an offset still showing: it fades out (no jump); nothing showing = the raw ball
 if(!s.ok||!(dt>0)||dt>.1||Math.hypot(s.ex,s.ez)>BALL.reset||!on&&Math.hypot(s.ex,s.ez,s.y-ry)<.002){
  s.ok=on&&dt>=0&&dt<=.1;s.rx=rx;s.rz=rz;s.vx=s.vz=s.ex=s.ez=s.evx=s.evz=0;s.y=s.ry=ry;
  out.x=raw.x;out.y=raw.y;out.z=raw.z;return out;}
 const jx=rx-(s.rx+s.vx*dt),jz=rz-(s.rz+s.vz*dt);
 if(on&&Math.hypot(jx,jz)>BALL.snap){s.ex-=jx;s.ez-=jz;}else{s.vx=(rx-s.rx)/dt;s.vz=(rz-s.rz)/dt;}
 s.rx=rx;s.rz=rz;
 const w=BALL.w,k=Math.exp(-w*dt);
 // exact critically damped step (e'' = -w^2 e - 2 w e'): no overshoot, frame-rate independent
 for(const [e,v] of [['ex','evx'],['ez','evz']] as const){const c1=s[e],c2=s[v]+w*c1;s[e]=(c1+c2*dt)*k;s[v]=(c2-w*(c1+c2*dt))*k;}
 const dy=ry-s.y,lim=on?BALL.rise*dt:Infinity;s.y+=Math.max(-lim,Math.min(lim,dy*Math.min(1,BALL.ease*dt)));
 s.ry=ry;
 out.x=raw.x+s.ex;out.z=raw.z+s.ez;out.y=root.y+s.y;return out;
}
type Fi2={player?:Rig&{root:{position:V3}};ball?:{position:V3&{set(x:number,y:number,z:number):unknown}};walkBall?:{state:{mode:string}};rideRef?:{current:string}};
const BS=ballEaseState(),BO={x:0,y:0,z:0},BW={x:NaN,y:NaN,z:NaN},BR={x:0,y:0,z:0};
/** Once per frame from the camera views (after the game placed the ball mesh, before the render): fill the slot on the local rig and
 *  draw the ball eased. The mesh is set again by the game every frame (Town.tsx ball.position.set); if it was not, the last raw
 *  place is reused (never feeds the eased place back in). */
export function gaitFrame(F:Fi2|undefined,dt:number){
 if(!F)return;gaitOn(F.player,true);
 const b=F.ball,pl=F.player;if(!b||!pl)return;const p=b.position;
 if(p.x===BW.x&&p.y===BW.y&&p.z===BW.z){p.set(BR.x,BR.y,BR.z);}
 const on=F.walkBall?.state.mode==='attached'&&(F.rideRef?.current??'walk')==='walk';
 BR.x=p.x;BR.y=p.y;BR.z=p.z;
 easeBall(BS,p,pl.root.position,dt,on,BO);
 if(BS.ok&&(BO.x!==p.x||BO.y!==p.y||BO.z!==p.z)){p.set(BO.x,BO.y,BO.z);BW.x=BO.x;BW.y=BO.y;BW.z=BO.z;}else BW.x=NaN;
}
/** Switch the smooth plant on / off on a rig (tests; the chunk calls gaitFrame every frame). */
export function gaitTune(on:boolean,rig?:Rig){return gaitOn(rig,on);}
