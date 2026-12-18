// WALK-1 (Dec 17 2026, owner: "fix the walking animation when see the angle of the player from the back. the player dribbling the
// ball looks jittery and not smooth"). Lazy: part of the camera-views chunk, so switch off = today's gait for ever. Measured (Behind
// you, :10122, 5 s per run, every rendered frame): the camera is rigidly on the interpolated root (0.000 cm relative jitter at 30 / 60
// fps); the steps were the BOOTS: (a) the swing curve ends moving with the hips (zero speed relative to the body = full running speed
// over the pitch) and the stance lock stops it dead in one frame: 4.2 m/s lost at a 3.7 m/s walk, 7.0 m/s at a 6 m/s sprint (240 fps
// replay); (b) the touch accent reached to the ball and pulled back in the air just before the boot landed: a 1.7 -> 4.2 m/s
// dip-and-lurch, then the stop. This module only fills dribbleStop.ts GAIT_TUNE (found on globalThis: this chunk imports no
// first-load module, CAM-P0b rule).
import type {DribbleFeel} from '../dribbleStop';
type Tune={plant:number;acc?:(f:DribbleFeel,toNext:number,stepF:number,k:number)=>void};
/** Copies of dribbleStop.ts TOUCH_INSIDE / TOUCH_OUTSIDE (pinned by tests/walk1-gait-smooth.cjs). */
export const TOUCH={inside:1,outside:2} as const;
const sm=(v:number)=>{const x=v<0?0:v>1?1:v;return x*x*(3-2*x);};
/** The touch accent: the boot eases out to the ball over the first .2 step of the window and STAYS there through the touch until it
 *  sets down (.2 step after; the stance lock then owns it), instead of reaching and pulling back in the air. The lift rises and
 *  falls inside the window (sin^2: no kink). `stepF` = the step clock (dribbleStop.ts stepDribbleFeel). */
export function plantAccent(f:DribbleFeel,toNext:number,stepF:number,k:number){
 if(!(k>0))return;
 const since=stepF-f.touchStep;
 let a=0,lift=0,s=0,cut=0;
 if(toNext<=.4&&toNext>=0){a=sm((.4-toNext)/.2);lift=Math.sin(Math.PI*(1-toNext/.4))**2;s=(f.touchStep+f.perTouch)%2?1:-1;cut=f.cutSign?(s===f.cutSign?.05:-.06):0;}
 else if(since>=0&&since<.5&&f.touchSide){a=1-sm((since-.3)/.2);s=f.touchSide;cut=f.style===TOUCH.outside?.05:f.style===TOUCH.inside?-.06:0;}
 if(!s)return;
 f.accSide=s;f.accFwd=(.06+.25*f.push)*a*k;f.accLift=.03*lift*k;f.accX=cut*a*k;
}
/** The swing-tangent weight (player.ts): 1 = the boot ends its swing at the stance's speed. Measured (240 fps replay, dribbling): the
 *  one-frame stop at touch-down falls from 4.2 to 2.4 m/s (walk 3.7 m/s) and 7.0 to 3.9 m/s (sprint 6 m/s); the boot may then hover
 *  ~1 frame before the last 2 cm of its descent (<= 1.9 m/s regained). 0.5: stop 3.3 / 5.4 m/s, regain <= 1.6. One number to tune. */
export const PLANT=1;
/** Switch the smooth plant on (camera views booted) or off (0 / no hook = today's motion). */
export function gaitTune(on:boolean){
 const g=(globalThis as {__fiGait?:Tune}).__fiGait;if(!g)return false;
 g.plant=on?PLANT:0;g.acc=on?plantAccent:undefined;return true;
}
